"""In-memory cache decorator: stale-while-revalidate, single-flight (ADR-003)."""

import logging
import threading
from collections.abc import Callable
from concurrent.futures import Future
from dataclasses import dataclass, replace
from datetime import UTC, datetime, timedelta
from threading import Lock
from typing import TypeVar, cast

from fuelroute.domain.models import FuelProduct, Municipality, Province, StationBatch
from fuelroute.providers.base import (
    CacheState,
    Freshness,
    FuelPriceProvider,
    ProviderHTTPError,
    ProviderResult,
    ProviderUnavailableError,
)

DEFAULT_FRESH_TTL = timedelta(minutes=10)
DEFAULT_MAX_STALE_AGE = timedelta(minutes=30)
T = TypeVar("T")
CacheKey = tuple[str | None, ...]
RefreshExecutor = Callable[[Callable[[], None]], object]
logger = logging.getLogger(__name__)


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _start_daemon_thread(task: Callable[[], None]) -> None:
    threading.Thread(target=task, name="cache-refresh", daemon=True).start()


@dataclass(frozen=True, slots=True)
class _Entry:
    value: object
    fetched_at: datetime
    # Set after a non-transient refresh failure so the next request refreshes
    # synchronously and the error is not hidden (ADR-003, rule 4).
    sync_refresh_required: bool = False


class CachingFuelPriceProvider:
    """Cache immutable provider values with stale-while-revalidate (ADR-003).

    - age <= fresh_ttl: HIT.
    - fresh_ttl < age <= max_stale_age: STALE at once plus one background
      refresh through ``refresh_executor``.
    - no entry, age > max_stale_age or a pending non-transient failure: the
      caller waits for the load (MISS/REFRESHED); transient errors fall back
      to a bounded STALE entry, others are raised.

    At most one load per key is in flight and concurrent callers share it. The
    lock guards the dictionaries only, never the provider call.
    """

    def __init__(
        self,
        provider: FuelPriceProvider,
        *,
        fresh_ttl: timedelta = DEFAULT_FRESH_TTL,
        max_stale_age: timedelta = DEFAULT_MAX_STALE_AGE,
        now: Callable[[], datetime] = _utc_now,
        refresh_executor: RefreshExecutor = _start_daemon_thread,
    ) -> None:
        if fresh_ttl <= timedelta(0):
            raise ValueError("fresh_ttl must be positive")
        if max_stale_age < fresh_ttl:
            raise ValueError("max_stale_age must be at least fresh_ttl")
        self._provider = provider
        self._fresh_ttl = fresh_ttl
        self._max_stale_age = max_stale_age
        self._now = now
        self._refresh_executor = refresh_executor
        self._entries: dict[CacheKey, _Entry] = {}
        self._inflight: dict[CacheKey, Future[_Entry]] = {}
        self._lock = Lock()

    def _time(self) -> datetime:
        now = self._now()
        if now.tzinfo is None or now.utcoffset() is None:
            raise ValueError("cache clock must return a timezone-aware datetime")
        return now.astimezone(UTC)

    @staticmethod
    def _age(entry: _Entry, now: datetime) -> timedelta:
        return max(timedelta(0), now - entry.fetched_at)

    @staticmethod
    def _result(entry: _Entry, age: timedelta, state: CacheState) -> ProviderResult[T]:
        return ProviderResult(
            cast(T, entry.value),
            Freshness(entry.fetched_at, age, state),
        )

    @staticmethod
    def _can_fallback(error: ProviderUnavailableError | ProviderHTTPError) -> bool:
        if isinstance(error, ProviderUnavailableError):
            return True
        return error.status_code in (408, 429) or 500 <= error.status_code <= 599

    def _is_transient(self, error: BaseException) -> bool:
        if isinstance(error, ProviderUnavailableError | ProviderHTTPError):
            return self._can_fallback(error)
        return False

    @staticmethod
    def _log(key: CacheKey, state: CacheState, age: timedelta) -> None:
        # Only the operation name: other key parts may be municipality IDs.
        logger.info(
            "cache key=%s state=%s age_s=%d", key[0], state.value, age.total_seconds()
        )

    def _get(
        self, key: CacheKey, fetch: Callable[[], ProviderResult[T]]
    ) -> ProviderResult[T]:
        now = self._time()
        created = False
        with self._lock:
            entry = self._entries.get(key)
            age = None if entry is None else self._age(entry, now)
            fresh = age is not None and age <= self._fresh_ttl
            usable_stale = (
                entry is not None
                and age is not None
                and not fresh
                and age <= self._max_stale_age
                and not entry.sync_refresh_required
            )
            flight = self._inflight.get(key)
            if not fresh and flight is None:
                flight = Future()
                self._inflight[key] = flight
                created = True
        if entry is not None and age is not None and (fresh or usable_stale):
            state = CacheState.HIT if fresh else CacheState.STALE
            if created and flight is not None:
                self._schedule(key, fetch, flight)
            self._log(key, state, age)
            return self._result(entry, age, state)
        if flight is None:  # pragma: no cover - not fresh always has a flight
            raise RuntimeError("cache load missing")
        if created:
            self._load(key, fetch, flight)
        return self._await_load(key, entry, flight)

    def _load(
        self,
        key: CacheKey,
        fetch: Callable[[], ProviderResult[T]],
        flight: Future[_Entry],
    ) -> None:
        """Run one upstream load and resolve ``flight``; never raises."""
        try:
            fetched = fetch()
            replacement = _Entry(fetched.value, self._time())
        except BaseException as error:  # noqa: BLE001 - waiters must be released
            with self._lock:
                if self._inflight.get(key) is flight:
                    del self._inflight[key]
                current = self._entries.get(key)
                if current is not None and not self._is_transient(error):
                    self._entries[key] = replace(current, sync_refresh_required=True)
            flight.set_exception(error)
            return
        with self._lock:
            self._entries[key] = replacement
            if self._inflight.get(key) is flight:
                del self._inflight[key]
        flight.set_result(replacement)

    def _schedule(
        self,
        key: CacheKey,
        fetch: Callable[[], ProviderResult[T]],
        flight: Future[_Entry],
    ) -> None:
        def refresh() -> None:
            self._load(key, fetch, flight)
            error = flight.exception()
            if error is None:
                logger.info("cache key=%s background refresh completed", key[0])
            else:
                # The previous entry is kept (ADR-003, rule 4).
                logger.warning(
                    "cache key=%s background refresh failed: %s",
                    key[0],
                    type(error).__name__,
                )

        try:
            handle = self._refresh_executor(refresh)
        except Exception as error:  # noqa: BLE001 - e.g. executor already shut down
            self._release(key, flight, error)
            logger.warning(
                "cache key=%s background refresh not started: %s",
                key[0],
                type(error).__name__,
            )
            return
        if isinstance(handle, Future):
            # A queued refresh cancelled by executor shutdown never runs: release
            # its flight so later callers do not wait for it forever.
            def release_if_cancelled(done: Future[object]) -> None:
                if done.cancelled():
                    self._release(
                        key,
                        flight,
                        ProviderUnavailableError(str(key[0]), "refresh cancelled"),
                    )

            handle.add_done_callback(release_if_cancelled)

    def _release(
        self, key: CacheKey, flight: Future[_Entry], error: BaseException
    ) -> None:
        with self._lock:
            if self._inflight.get(key) is flight:
                del self._inflight[key]
        if not flight.done():
            flight.set_exception(error)

    def _await_load(
        self, key: CacheKey, entry: _Entry | None, flight: Future[_Entry]
    ) -> ProviderResult[T]:
        try:
            loaded = flight.result()
        except (ProviderUnavailableError, ProviderHTTPError) as error:
            if entry is None or not self._can_fallback(error):
                raise
            age = self._age(entry, self._time())
            if age > self._max_stale_age:
                raise
            self._log(key, CacheState.STALE, age)
            return self._result(entry, age, CacheState.STALE)
        state = CacheState.MISS if entry is None else CacheState.REFRESHED
        age = self._age(loaded, self._time())
        self._log(key, state, age)
        return self._result(loaded, age, state)

    def get_products(self) -> ProviderResult[tuple[FuelProduct, ...]]:
        return self._get(("products",), self._provider.get_products)

    def get_provinces(self) -> ProviderResult[tuple[Province, ...]]:
        return self._get(("provinces",), self._provider.get_provinces)

    def get_municipalities(
        self, province_id: str | None = None
    ) -> ProviderResult[tuple[Municipality, ...]]:
        key = (
            ("municipalities_all",)
            if province_id is None
            else ("municipalities_province", province_id)
        )
        return self._get(key, lambda: self._provider.get_municipalities(province_id))

    def get_stations(self) -> ProviderResult[StationBatch]:
        return self._get(("stations",), self._provider.get_stations)

    def get_stations_for_municipality_product(
        self, municipality_id: str, product: FuelProduct
    ) -> ProviderResult[StationBatch]:
        key = (
            "stations_municipality_product",
            municipality_id,
            product.id,
            product.name,
            product.abbreviation,
        )
        return self._get(
            key,
            lambda: self._provider.get_stations_for_municipality_product(
                municipality_id, product
            ),
        )
