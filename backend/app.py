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

logger = logging.getLogger(__name__)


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


app = create_app(warm_cache=True)
