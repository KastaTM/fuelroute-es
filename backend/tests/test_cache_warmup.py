"""Startup cache warm-up: background, non-fatal, and reused by nearby searches."""

import json
import logging
import threading
from pathlib import Path
from typing import Any, cast

import httpx
import pytest
from fastapi.testclient import TestClient

from app import create_app

FIXTURES = Path(__file__).parent / "fixtures"
PRODUCTS_PATH = "/Listados/ProductosPetroliferos/"
STATIONS_PATH = "/EstacionesTerrestres/"


def _fixture(name: str) -> dict[str, Any]:
    return cast(
        dict[str, Any], json.loads((FIXTURES / name).read_text(encoding="utf-8"))
    )


def _general_stations() -> dict[str, Any]:
    sample = _fixture("miteco_ceuta.json")
    return {
        "Fecha": sample["observed_fecha"],
        "ListaEESSPrecio": sample["stations"],
        "Nota": None,
        "ResultadoConsulta": "OK",
    }


def _join_warmup(application: Any) -> None:
    warmup = cast(threading.Thread, application.state.cache_warmup)
    warmup.join(timeout=5)
    assert not warmup.is_alive()


def test_warmup_fills_cache_so_first_nearby_search_is_a_hit() -> None:
    catalogs = _fixture("miteco_catalogs.json")
    general = _general_stations()
    paths: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        paths.append(request.url.path)
        if request.url.path.endswith(PRODUCTS_PATH):
            return httpx.Response(200, json=catalogs["products"])
        assert request.url.path.endswith(STATIONS_PATH)
        return httpx.Response(200, json=general)

    http_client = httpx.Client(transport=httpx.MockTransport(handler))
    application = create_app(client_factory=lambda: http_client, warm_cache=True)
    with TestClient(application) as client:
        _join_warmup(application)
        upstream_after_warmup = list(paths)
        response = client.get(
            "/stations/nearby",
            params={"lat": 35.889, "lon": -5.32, "fuel": "1", "radius_km": 25},
        )
    assert any(path.endswith(STATIONS_PATH) for path in upstream_after_warmup)
    assert response.status_code == 200
    assert response.json()["freshness"]["state"] == "hit"
    assert paths == upstream_after_warmup


def test_warmup_failure_is_logged_and_does_not_break_the_app(
    caplog: pytest.LogCaptureFixture,
) -> None:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(503)

    http_client = httpx.Client(transport=httpx.MockTransport(handler))
    application = create_app(client_factory=lambda: http_client, warm_cache=True)
    with caplog.at_level(logging.WARNING, logger="fuelroute.app"):
        with TestClient(application) as client:
            _join_warmup(application)
            health = client.get("/health")
    assert health.json() == {"status": "ok"}
    assert "cache warm-up failed: ProviderHTTPError" in caplog.text


def test_warmup_is_off_unless_requested() -> None:
    def no_network(_request: httpx.Request) -> httpx.Response:
        raise AssertionError("no warm-up expected")

    http_client = httpx.Client(transport=httpx.MockTransport(no_network))
    application = create_app(client_factory=lambda: http_client)
    with TestClient(application) as client:
        assert client.get("/health").json() == {"status": "ok"}
    assert not hasattr(application.state, "cache_warmup")


def test_warmup_and_a_concurrent_search_download_stations_once() -> None:
    catalogs = _fixture("miteco_catalogs.json")
    general = _general_stations()
    paths: list[str] = []
    entered, release = threading.Event(), threading.Event()

    def handler(request: httpx.Request) -> httpx.Response:
        paths.append(request.url.path)
        if request.url.path.endswith(PRODUCTS_PATH):
            return httpx.Response(200, json=catalogs["products"])
        entered.set()
        assert release.wait(timeout=5)
        return httpx.Response(200, json=general)

    http_client = httpx.Client(transport=httpx.MockTransport(handler))
    application = create_app(client_factory=lambda: http_client, warm_cache=True)
    states: list[str] = []
    with TestClient(application):
        # The warm-up holds the station load in flight.
        assert entered.wait(timeout=5)
        provider = application.state.fuel_price_provider

        def search() -> None:
            result = provider.get_stations()
            states.append(result.freshness.state.value)

        searcher = threading.Thread(target=search)
        searcher.start()
        searcher.join(timeout=0.1)  # let the search reach the shared load
        release.set()
        searcher.join(timeout=5)
        assert not searcher.is_alive()
        _join_warmup(application)
    assert sum(path.endswith(STATIONS_PATH) for path in paths) == 1
    assert states in (["miss"], ["hit"])
