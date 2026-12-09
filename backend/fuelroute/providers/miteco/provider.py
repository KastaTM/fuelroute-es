"""Synchronous MITECO HTTP provider; its client lifecycle belongs to the caller."""

import hashlib
import logging
import math
import re
import time
from collections.abc import Callable
from typing import TypeVar, cast

import httpx

from fuelroute.domain.models import FuelProduct, Municipality, Province, StationBatch
from fuelroute.providers.base import (
    ProviderHTTPError,
    ProviderInvalidJSONError,
    ProviderResult,
    ProviderSchemaError,
    ProviderSemanticError,
    ProviderTimeoutError,
    ProviderUnavailableError,
)
from fuelroute.providers.miteco.parser import (
    MitecoParseError,
    MitecoResultError,
    parse_general_stations,
    parse_municipalities,
    parse_product_stations,
    parse_products,
    parse_provinces,
)

BASE_URL = (
    "https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/"
)
_ID = re.compile(r"[0-9]+\Z")
T = TypeVar("T")
logger = logging.getLogger(__name__)


def _elapsed_ms(start: float) -> int:
    return round((time.perf_counter() - start) * 1000)


def _item_count(value: object) -> int:
    if isinstance(value, StationBatch):
        return len(value.stations)
    if isinstance(value, tuple):
        return len(value)
    return 0


def prices_fingerprint(batch: StationBatch) -> str:
    """Short hash of (station, product, price): changes only when prices change.

    Used to measure MITECO's real publication cadence (brief 07, D). It has no
    coordinates, addresses or municipality IDs.
    """
    rows = sorted(
        f"{station.id}|{price.product.id}|{price.price_eur_l}"
        for station in batch.stations
        for price in station.prices
    )
    return hashlib.sha256("\n".join(rows).encode("utf-8")).hexdigest()[:12]


def _source_fields(value: object) -> str:
    if not isinstance(value, StationBatch):
        return ""
    reported_at = value.source.reported_at
    reported = reported_at.isoformat() if reported_at is not None else "none"
    return f" reported_at={reported} prices_sha={prices_fingerprint(value)}"


def _id_segment(value: str) -> str:
    if _ID.fullmatch(value) is None:
        raise ValueError("official ID must contain only ASCII digits")
    return value


class MitecoFuelPriceProvider:
    """Normalize official responses through an injected, caller-owned HTTP client."""

    def __init__(self, client: httpx.Client, *, timeout: float = 15.0) -> None:
        if not math.isfinite(timeout) or timeout <= 0:
            raise ValueError("timeout must be positive and finite")
        self._client = client
        self._timeout = timeout

    def _get_json(self, path: str) -> tuple[object, int, int, int]:
        """Return the payload, its size in bytes, download and JSON decode times."""
        started = time.perf_counter()
        try:
            response = self._client.get(
                BASE_URL + path,
                headers={"Accept": "application/json"},
                timeout=self._timeout,
            )
        except httpx.TimeoutException as exc:
            raise ProviderTimeoutError(path, "request timed out") from exc
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(path, "request failed") from exc
        download_ms = _elapsed_ms(started)
        if not 200 <= response.status_code < 300:
            raise ProviderHTTPError(path, response.status_code)
        started = time.perf_counter()
        try:
            payload = cast(object, response.json())
        except ValueError as exc:
            raise ProviderInvalidJSONError(path, "invalid JSON") from exc
        return payload, len(response.content), download_ms, _elapsed_ms(started)

    def _load(self, operation: str, path: str, parser: Callable[[object], T]) -> T:
        # Log the operation name only: paths may carry municipality IDs.
        payload, size, download_ms, decode_ms = self._get_json(path)
        started = time.perf_counter()
        try:
            value = parser(payload)
        except MitecoResultError as exc:
            raise ProviderSemanticError(path, str(exc)[:160]) from exc
        except MitecoParseError as exc:
            raise ProviderSchemaError(path, str(exc)[:160]) from exc
        parse_ms = _elapsed_ms(started)
        logger.info(
            "miteco fetch operation=%s bytes=%d download_ms=%d decode_ms=%d "
            "parse_ms=%d items=%d%s",
            operation,
            size,
            download_ms,
            decode_ms,
            parse_ms,
            _item_count(value),
            _source_fields(value),
        )
        return value

    def get_products(self) -> ProviderResult[tuple[FuelProduct, ...]]:
        return ProviderResult(
            self._load("products", "Listados/ProductosPetroliferos/", parse_products)
        )

    def get_provinces(self) -> ProviderResult[tuple[Province, ...]]:
        return ProviderResult(
            self._load("provinces", "Listados/Provincias/", parse_provinces)
        )

    def get_municipalities(
        self, province_id: str | None = None
    ) -> ProviderResult[tuple[Municipality, ...]]:
        path = (
            "Listados/Municipios/"
            if province_id is None
            else f"Listados/MunicipiosPorProvincia/{_id_segment(province_id)}"
        )
        return ProviderResult(self._load("municipalities", path, parse_municipalities))

    def get_stations(self) -> ProviderResult[StationBatch]:
        products = self.get_products().value
        return ProviderResult(
            self._load(
                "stations",
                "EstacionesTerrestres/",
                lambda payload: parse_general_stations(payload, products),
            )
        )

    def get_stations_for_municipality_product(
        self, municipality_id: str, product: FuelProduct
    ) -> ProviderResult[StationBatch]:
        path = (
            "EstacionesTerrestres/FiltroMunicipioProducto/"
            f"{_id_segment(municipality_id)}/{_id_segment(product.id)}"
        )
        return ProviderResult(
            self._load(
                "stations_municipality_product",
                path,
                lambda payload: parse_product_stations(payload, product),
            )
        )
