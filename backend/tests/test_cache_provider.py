"""Deterministic cache contract tests (ADR-003); no network or wall-clock waiting."""

import logging
import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest

from fuelroute.domain.models import (
    FuelProduct,
    Municipality,
    Province,
    SourceMetadata,
    StationBatch,
)
from fuelroute.providers.base import (
    CacheState,
    ProviderHTTPError,
    ProviderInvalidJSONError,
    ProviderResult,
    ProviderSchemaError,
    ProviderSemanticError,
    ProviderTimeoutError,
    ProviderUnavailableError,
)
from fuelroute.providers.cache import CachingFuelPriceProvider


class Clock:
    def __init__(self) -> None:
        self.value = datetime(2026, 9, 26, tzinfo=UTC)

    def now(self) -> datetime:
        return self.value

    def advance(self, seconds: int) -> None:
        self.value += timedelta(seconds=seconds)


class ManualExecutor:
    """Queue background refreshes so each test decides when they run."""

    def __init__(self) -> None:
        self.tasks: list[Callable[[], None]] = []
        self._lock = threading.Lock()

    def __call__(self, task: Callable[[], None]) -> None:
        with self._lock:
            self.tasks.append(task)

    def run_all(self) -> int:
        with self._lock:
            tasks, self.tasks = self.tasks, []
        for task in tasks:
            task()
        return len(tasks)


class FakeProvider:
    def __init__(self) -> None:
        self.calls: list[tuple[str, ...]] = []
        self.failure: Exception | None = None
        self.product = FuelProduct("1", "Gasolina")
        self.batch = StationBatch((), SourceMetadata(None, "unknown", None))
        self._calls_lock = threading.Lock()

    def _call(self, *key: str) -> None:
        with self._calls_lock:
            self.calls.append(key)
        if self.failure is not None:
            raise self.failure

    def get_products(self) -> ProviderResult[tuple[FuelProduct, ...]]:
        self._call("products")
        return ProviderResult((self.product,))

    def get_provinces(self) -> ProviderResult[tuple[Province, ...]]:
        self._call("provinces")
        return ProviderResult((Province("51", "Ceuta"),))

    def get_municipalities(
        self, province_id: str | None = None
    ) -> ProviderResult[tuple[Municipality, ...]]:
        self._call("municipalities", province_id or "all")
        return ProviderResult((Municipality(province_id or "0", "Town", province_id),))

    def get_stations(self) -> ProviderResult[StationBatch]:
        self._call("stations")
        return ProviderResult(self.batch)

    def get_stations_for_municipality_product(
        self, municipality_id: str, product: FuelProduct
    ) -> ProviderResult[StationBatch]:
        self._call("filtered", municipality_id, product.id, product.name)
        return ProviderResult(self.batch)


class BlockingProvider(FakeProvider):
    """get_stations blocks until released, to hold a load in flight."""

    def __init__(self) -> None:
        super().__init__()
        self.entered = threading.Event()
        self.release = threading.Event()

    def get_stations(self) -> ProviderResult[StationBatch]:
        self._call("stations")
        self.entered.set()
        assert self.release.wait(timeout=5)
        return ProviderResult(self.batch)


def _cache(
    upstream: FakeProvider, clock: Clock, executor: ManualExecutor | None = None
) -> CachingFuelPriceProvider:
    return CachingFuelPriceProvider(
        upstream, now=clock.now, refresh_executor=executor or ManualExecutor()
    )


def test_fresh_entry_is_a_hit_up_to_the_ttl_boundary() -> None:
    clock, upstream, executor = Clock(), FakeProvider(), ManualExecutor()
    cached = _cache(upstream, clock, executor)
    first = cached.get_products()
    assert first.freshness is not None
    assert first.freshness.state is CacheState.MISS
    upstream.product = FuelProduct("2", "Diesel")
    clock.advance(600)
    hit = cached.get_products()
    assert hit.value == first.value
    assert hit.freshness is not None
    assert hit.freshness.state is CacheState.HIT
    assert hit.freshness.age == timedelta(minutes=10)
    assert hit.freshness.fetched_at == first.freshness.fetched_at
    assert upstream.calls == [("products",)]
    assert executor.tasks == []


def test_expired_entry_is_served_stale_at_once_and_refreshed_in_background() -> None:
    clock, upstream, executor = Clock(), FakeProvider(), ManualExecutor()
    cached = _cache(upstream, clock, executor)
    first = cached.get_products()
    assert first.freshness is not None
    upstream.product = FuelProduct("2", "Diesel")
    clock.advance(601)
    stale = cached.get_products()
    assert stale.value == first.value
    assert stale.freshness is not None
    assert stale.freshness.state is CacheState.STALE
    assert stale.freshness.is_stale
    assert stale.freshness.age == timedelta(seconds=601)
    assert stale.freshness.fetched_at == first.freshness.fetched_at
    assert upstream.calls == [("products",)]
    # A second request while the refresh is pending starts no other refresh.
    again = cached.get_products()
    assert again.freshness is not None
    assert again.freshness.state is CacheState.STALE
    assert executor.run_all() == 1
    assert upstream.calls == [("products",), ("products",)]
    refreshed = cached.get_products()
    assert refreshed.value == (upstream.product,)
    assert refreshed.freshness is not None
    assert refreshed.freshness.state is CacheState.HIT
    assert refreshed.freshness.age == timedelta(0)
    assert refreshed.freshness.fetched_at > first.freshness.fetched_at
    assert executor.tasks == []


def test_concurrent_requests_on_expired_entry_start_exactly_one_refresh() -> None:
    clock, upstream, executor = Clock(), FakeProvider(), ManualExecutor()
    cached = _cache(upstream, clock, executor)
    cached.get_stations()
    clock.advance(601)
    workers = 16
    barrier = threading.Barrier(workers)
    states: list[CacheState] = []
    states_lock = threading.Lock()

    def request() -> None:
        barrier.wait(timeout=5)
        result = cached.get_stations()
        assert result.freshness is not None
        with states_lock:
            states.append(result.freshness.state)

    threads = [threading.Thread(target=request) for _ in range(workers)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=5)
        assert not thread.is_alive()
    assert states == [CacheState.STALE] * workers
    assert len(executor.tasks) == 1
    assert executor.run_all() == 1
    assert upstream.calls == [("stations",), ("stations",)]


def test_concurrent_misses_share_one_upstream_load() -> None:
    clock, upstream = Clock(), BlockingProvider()
    cached = _cache(upstream, clock)
    states: list[CacheState] = []
    states_lock = threading.Lock()

    def request() -> None:
        result = cached.get_stations()
        assert result.freshness is not None
        with states_lock:
            states.append(result.freshness.state)

    owner = threading.Thread(target=request)
    owner.start()
    assert upstream.entered.wait(timeout=5)
    waiters = [threading.Thread(target=request) for _ in range(5)]
    for thread in waiters:
        thread.start()
    upstream.release.set()
    for thread in [owner, *waiters]:
        thread.join(timeout=5)
        assert not thread.is_alive()
    assert upstream.calls == [("stations",)]
    # The owner and every waiter that joined the load see MISS; a waiter that
    # only started after the release sees the stored entry as a HIT.
    assert len(states) == 6
    assert CacheState.MISS in states
    assert set(states) <= {CacheState.MISS, CacheState.HIT}


@pytest.mark.parametrize(
    "error",
    [
        ProviderTimeoutError("products", "timeout"),
        ProviderUnavailableError("products", "offline"),
        ProviderHTTPError("products", 503),
        ProviderHTTPError("products", 408),
        ProviderHTTPError("products", 429),
    ],
)
def test_failed_background_refresh_keeps_the_entry(
    error: Exception, caplog: pytest.LogCaptureFixture
) -> None:
    clock, upstream, executor = Clock(), FakeProvider(), ManualExecutor()
    cached = _cache(upstream, clock, executor)
    first = cached.get_products()
    assert first.freshness is not None
    clock.advance(601)
    upstream.failure = error
    cached.get_products()
    with caplog.at_level(logging.WARNING, logger="fuelroute.providers.cache"):
        assert executor.run_all() == 1
    assert f"background refresh failed: {type(error).__name__}" in caplog.text
    clock.advance(1)
    again = cached.get_products()
    assert again.value == first.value
    assert again.freshness is not None
    assert again.freshness.is_stale
    assert again.freshness.age == timedelta(seconds=602)
    assert again.freshness.fetched_at == first.freshness.fetched_at
    # The failed refresh released the flight, so a new one is scheduled.
    assert executor.run_all() == 1
    assert len(upstream.calls) == 3


@pytest.mark.parametrize(
    "error",
    [
        ProviderHTTPError("products", 400),
        ProviderHTTPError("products", 404),
        ProviderInvalidJSONError("products", "invalid JSON"),
        ProviderSchemaError("products", "shape drift"),
        ProviderSemanticError("products", "failed query"),
        RuntimeError("bug"),
    ],
)
def test_non_transient_background_error_is_raised_by_the_next_request(
    error: Exception,
) -> None:
    clock, upstream, executor = Clock(), FakeProvider(), ManualExecutor()
    cached = _cache(upstream, clock, executor)
    cached.get_products()
    clock.advance(601)
    upstream.failure = error
    stale = cached.get_products()
    assert stale.freshness is not None
    assert stale.freshness.is_stale
    assert executor.run_all() == 1
    with pytest.raises(type(error)) as captured:
        cached.get_products()
    assert captured.value is error
    assert executor.tasks == []
    upstream.failure = None
    recovered = cached.get_products()
    assert recovered.freshness is not None
    assert recovered.freshness.state is CacheState.REFRESHED


def test_beyond_max_stale_age_refreshes_synchronously() -> None:
    clock, upstream, executor = Clock(), FakeProvider(), ManualExecutor()
    cached = _cache(upstream, clock, executor)
    first = cached.get_products()
    assert first.freshness is not None
    upstream.product = FuelProduct("2", "Diesel")
    clock.advance(1801)
    refreshed = cached.get_products()
    assert refreshed.value == (upstream.product,)
    assert refreshed.freshness is not None
    assert refreshed.freshness.state is CacheState.REFRESHED
    assert refreshed.freshness.age == timedelta(0)
    assert refreshed.freshness.fetched_at > first.freshness.fetched_at
    assert executor.tasks == []
    assert upstream.calls == [("products",), ("products",)]


def test_max_stale_boundary_and_no_usable_entry() -> None:
    clock, upstream, executor = Clock(), FakeProvider(), ManualExecutor()
    cached = _cache(upstream, clock, executor)
    upstream.failure = ProviderTimeoutError("products", "timeout")
    with pytest.raises(ProviderTimeoutError) as captured:
        cached.get_products()
    assert captured.value is upstream.failure
    upstream.failure = None
    cached.get_products()
    upstream.failure = ProviderUnavailableError("products", "offline")
    clock.advance(1800)
    boundary = cached.get_products()
    assert boundary.freshness is not None
    assert boundary.freshness.state is CacheState.STALE
    assert executor.run_all() == 1
    clock.advance(1)
    # Past max_stale_age the request waits and gets the current public error.
    with pytest.raises(ProviderUnavailableError) as unavailable:
        cached.get_products()
    assert unavailable.value is upstream.failure
    assert executor.tasks == []


def test_refresh_not_started_keeps_serving_stale_and_retries_later(
    caplog: pytest.LogCaptureFixture,
) -> None:
    clock, upstream = Clock(), FakeProvider()
    attempts: list[int] = []

    def broken_executor(_task: Callable[[], None]) -> None:
        attempts.append(1)
        raise RuntimeError("cannot schedule new futures after shutdown")

    cached = CachingFuelPriceProvider(
        upstream, now=clock.now, refresh_executor=broken_executor
    )
    cached.get_products()
    clock.advance(601)
    with caplog.at_level(logging.WARNING, logger="fuelroute.providers.cache"):
        stale = cached.get_products()
    assert stale.freshness is not None
    assert stale.freshness.is_stale
    assert "background refresh not started: RuntimeError" in caplog.text
    again = cached.get_products()
    assert again.freshness is not None
    assert again.freshness.is_stale
    assert len(attempts) == 2
    assert upstream.calls == [("products",)]


def test_a_failing_clock_after_a_load_still_releases_waiters() -> None:
    clock, upstream = Clock(), FakeProvider()
    calls = 0

    def flaky_now() -> datetime:
        nonlocal calls
        calls += 1
        if calls == 2:  # the timestamp taken right after the upstream load
            return datetime(2026, 9, 26)  # naive: rejected by the cache
        return clock.now()

    cached = CachingFuelPriceProvider(
        upstream, now=flaky_now, refresh_executor=ManualExecutor()
    )
    with pytest.raises(ValueError, match="timezone-aware"):
        cached.get_products()
    finished = threading.Event()

    def retry() -> None:
        cached.get_products()
        finished.set()

    threading.Thread(target=retry, daemon=True).start()
    assert finished.wait(timeout=5), "a later request stayed blocked"
    assert upstream.calls == [("products",), ("products",)]


def test_refresh_cancelled_by_executor_shutdown_releases_its_flight() -> None:
    clock, upstream = Clock(), FakeProvider()
    pool = ThreadPoolExecutor(max_workers=1)
    gate = threading.Event()
    cached = CachingFuelPriceProvider(
        upstream, now=clock.now, refresh_executor=pool.submit
    )
    cached.get_products()
    pool.submit(gate.wait, 5)  # occupy the only worker
    clock.advance(601)
    stale = cached.get_products()  # its refresh stays queued
    assert stale.freshness is not None
    assert stale.freshness.is_stale
    pool.shutdown(wait=False, cancel_futures=True)
    gate.set()
    clock.advance(1200)  # past max_stale_age: the next request must load itself
    finished = threading.Event()
    states: list[CacheState] = []

    def request() -> None:
        result = cached.get_products()
        assert result.freshness is not None
        states.append(result.freshness.state)
        finished.set()

    threading.Thread(target=request, daemon=True).start()
    assert finished.wait(timeout=5), "request waited for a cancelled refresh"
    assert states == [CacheState.REFRESHED]
    assert upstream.calls == [("products",), ("products",)]


def test_logs_carry_state_but_no_key_parameters(
    caplog: pytest.LogCaptureFixture,
) -> None:
    clock, upstream = Clock(), FakeProvider()
    cached = _cache(upstream, clock)
    with caplog.at_level(logging.INFO, logger="fuelroute.providers.cache"):
        cached.get_stations_for_municipality_product("8110", upstream.product)
        cached.get_stations_for_municipality_product("8110", upstream.product)
    assert "key=stations_municipality_product state=miss" in caplog.text
    assert "key=stations_municipality_product state=hit" in caplog.text
    assert "8110" not in caplog.text


def test_empty_result_and_all_operation_keys() -> None:
    clock, upstream = Clock(), FakeProvider()
    upstream.batch = StationBatch((), SourceMetadata(None, "source date", None))
    cached = _cache(upstream, clock)
    assert cached.get_provinces().value == cached.get_provinces().value
    assert cached.get_municipalities().value != cached.get_municipalities("51").value
    cached.get_municipalities("02")
    product = upstream.product
    filtered = cached.get_stations_for_municipality_product("8110", product)
    assert filtered.value.stations == ()
    cached.get_stations_for_municipality_product("8110", product)
    cached.get_stations_for_municipality_product("9999", product)
    cached.get_stations_for_municipality_product(
        "8110", FuelProduct(product.id, "Renamed")
    )
    general = cached.get_stations()
    hit = cached.get_stations()
    assert general.freshness is not None
    assert general.freshness.state is CacheState.MISS
    assert hit.freshness is not None
    assert hit.freshness.state is CacheState.HIT
    assert hit.value.source.raw_reported_at == "source date"
    assert upstream.calls == [
        ("provinces",),
        ("municipalities", "all"),
        ("municipalities", "51"),
        ("municipalities", "02"),
        ("filtered", "8110", "1", "Gasolina"),
        ("filtered", "9999", "1", "Gasolina"),
        ("filtered", "8110", "1", "Renamed"),
        ("stations",),
    ]


def test_configuration_and_clock_validation() -> None:
    upstream = FakeProvider()
    with pytest.raises(ValueError, match="fresh_ttl"):
        CachingFuelPriceProvider(upstream, fresh_ttl=timedelta(0))
    with pytest.raises(ValueError, match="max_stale_age"):
        CachingFuelPriceProvider(
            upstream,
            fresh_ttl=timedelta(minutes=10),
            max_stale_age=timedelta(minutes=9),
        )
    cached = CachingFuelPriceProvider(upstream, now=lambda: datetime(2026, 9, 26))
    with pytest.raises(ValueError, match="timezone-aware"):
        cached.get_products()
    assert upstream.calls == []
