"""FuelRoute ES HTTP application and owned provider composition."""

import logging
import threading
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager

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


def create_app(
    *,
    client_factory: Callable[[], httpx.Client] = httpx.Client,
    warm_cache: bool = False,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        with client_factory() as client:
            provider = CachingFuelPriceProvider(MitecoFuelPriceProvider(client))
            application.state.fuel_price_provider = provider
            if warm_cache:
                # The full MITECO station download takes ~25 s; do it in the
                # background so startup and /health stay immediate.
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
