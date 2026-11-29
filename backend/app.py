"""FuelRoute ES HTTP application and owned provider composition."""

import logging
import threading
from collections.abc import AsyncIterator, Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager, contextmanager

import httpx
from fastapi import FastAPI

from fuelroute.api import provider_error_handler, router
from fuelroute.providers.base import FuelPriceProvider, FuelPriceProviderError
from fuelroute.providers.cache import CachingFuelPriceProvider
from fuelroute.providers.miteco.provider import MitecoFuelPriceProvider

logger = logging.getLogger("fuelroute.app")
LOG_FORMAT = "%(levelname)s:     [%(name)s] %(message)s"


class _FuelRouteLogHandler(logging.StreamHandler):  # type: ignore[type-arg]
    """Marker class so configure_logging() stays idempotent."""


def configure_logging() -> None:
    """Show FuelRoute INFO lines with the documented uvicorn command.

    uvicorn configures only its own loggers, so ``fuelroute.*`` INFO records
    were dropped. Idempotent: a second call adds no handler.
    """
    package_logger = logging.getLogger("fuelroute")
    package_logger.setLevel(logging.INFO)
    if not any(isinstance(h, _FuelRouteLogHandler) for h in package_logger.handlers):
        handler = _FuelRouteLogHandler()
        handler.setFormatter(logging.Formatter(LOG_FORMAT))
        package_logger.addHandler(handler)


def _warm_cache(provider: FuelPriceProvider) -> None:
    """Fill the cache used by nearby searches; failures only delay the first search."""
    try:
        provider.get_products()
        provider.get_stations()
    except Exception as error:  # noqa: BLE001 - warm-up must never break the app
        logger.warning("cache warm-up failed: %s", type(error).__name__)
    else:
        logger.info("cache warm-up completed")


@contextmanager
def refresher_shutdown(executor: ThreadPoolExecutor) -> Iterator[None]:
    try:
        yield
    finally:
        executor.shutdown(wait=False, cancel_futures=True)


def create_app(
    *,
    client_factory: Callable[[], httpx.Client] = httpx.Client,
    warm_cache: bool = False,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        # One worker for background cache refreshes (ADR-003), shut down with
        # the app. A running refresh is not interrupted: each MITECO request
        # phase (connect, each read) is bounded by 15 s, the whole load is not.
        refresher = ThreadPoolExecutor(
            max_workers=1, thread_name_prefix="cache-refresh"
        )
        with refresher_shutdown(refresher), client_factory() as client:
            provider = CachingFuelPriceProvider(
                MitecoFuelPriceProvider(client), refresh_executor=refresher.submit
            )
            application.state.fuel_price_provider = provider
            if warm_cache:
                # The MITECO station download took ~3 s on 2026-11-29 and up to
                # 33 s on 2026-11-28; do it in the background so startup and
                # /health stay immediate.
                warmup = threading.Thread(
                    target=_warm_cache,
                    args=(provider,),
                    name="cache-warmup",
                    daemon=True,
                )
                application.state.cache_warmup = warmup
                warmup.start()
            yield
            del application.state.fuel_price_provider

    application = FastAPI(title="FuelRoute ES", lifespan=lifespan)
    application.include_router(router)
    application.add_exception_handler(FuelPriceProviderError, provider_error_handler)

    @application.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return application


configure_logging()
app = create_app(warm_cache=True)
