"""Tailscale-only launcher: address discovery, log redaction and arguments."""

import logging
import logging.config
import logging.handlers
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pytest
import uvicorn

from fuelroute import server
from fuelroute.server import (
    DEFAULT_PORT,
    EXIT_TAILSCALE_UNAVAILABLE,
    RedactingFormatter,
    RedactIpFilter,
    TailscaleUnavailableError,
    build_log_config,
    default_log_dir,
    find_tailscale,
    parse_args,
    parse_tailscale_ipv4,
    redact_ips,
    run_command,
    tailscale_ipv4,
)

# Documentation-style addresses: 100.64.0.0/10 is Tailscale's CGNAT range.
TAILSCALE_IP = "100.101.102.103"
LAN_IP = "192.168.1.20"


def _runner(output: str) -> Any:
    calls: list[list[str]] = []

    def run(command: Sequence[str]) -> str:
        calls.append(list(command))
        return output

    run.calls = calls  # type: ignore[attr-defined]
    return run


def test_parse_returns_the_tailscale_address() -> None:
    assert parse_tailscale_ipv4(f"{TAILSCALE_IP}\n") == TAILSCALE_IP


def test_parse_ignores_blank_lines_spaces_and_other_ranges() -> None:
    output = f"\n  {LAN_IP}  \nnot-an-ip\n  {TAILSCALE_IP}\r\n"
    assert parse_tailscale_ipv4(output) == TAILSCALE_IP


@pytest.mark.parametrize("output", ["", "\n  \n", f"{LAN_IP}\n", "100.128.0.1\n"])
def test_parse_rejects_output_without_a_tailscale_address(output: str) -> None:
    with pytest.raises(TailscaleUnavailableError) as raised:
        parse_tailscale_ipv4(output)
    assert "Tailscale" in str(raised.value)
    assert LAN_IP not in str(raised.value)


def test_tailscale_ipv4_runs_ip_dash_4_with_the_found_binary() -> None:
    run = _runner(f"{TAILSCALE_IP}\n")
    assert tailscale_ipv4(run=run, find=lambda: "tailscale.exe") == TAILSCALE_IP
    assert run.calls == [["tailscale.exe", "ip", "-4"]]


def test_tailscale_ipv4_fails_clearly_when_not_installed() -> None:
    with pytest.raises(TailscaleUnavailableError, match="No se encuentra Tailscale"):
        tailscale_ipv4(run=_runner(TAILSCALE_IP), find=lambda: None)


@pytest.mark.parametrize(
    "error", [OSError("boom"), subprocess.TimeoutExpired(cmd="tailscale", timeout=1)]
)
def test_tailscale_ipv4_wraps_execution_errors(error: Exception) -> None:
    def run(command: Sequence[str]) -> str:
        raise error

    with pytest.raises(TailscaleUnavailableError, match=type(error).__name__):
        tailscale_ipv4(run=run, find=lambda: "tailscale")


def test_run_command_reports_a_non_zero_exit(monkeypatch: pytest.MonkeyPatch) -> None:
    def fake_run(*args: Any, **kwargs: Any) -> subprocess.CompletedProcess[str]:
        return subprocess.CompletedProcess(args=[], returncode=1, stdout="", stderr="")

    monkeypatch.setattr(subprocess, "run", fake_run)
    with pytest.raises(TailscaleUnavailableError, match="código 1"):
        run_command(["tailscale", "ip", "-4"])


def test_find_tailscale_prefers_path(tmp_path: Path) -> None:
    assert find_tailscale(lambda name: "/usr/bin/tailscale", tmp_path / "x") == (
        "/usr/bin/tailscale"
    )


def test_find_tailscale_falls_back_to_the_windows_install(tmp_path: Path) -> None:
    exe = tmp_path / "tailscale.exe"
    exe.write_bytes(b"")
    assert find_tailscale(lambda name: None, exe) == str(exe)
    assert find_tailscale(lambda name: None, tmp_path / "missing.exe") is None


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        (f"Uvicorn running on http://{TAILSCALE_IP}:8000", "http://<ip>:8000"),
        (f"client {LAN_IP} connected", "client <ip> connected"),
        ("peer fd7a:115c:a1e0::1 connected", "peer <ip> connected"),
        ("http://[fd7a:115c:a1e0:ab12::3]:8000", "http://[<ip>]:8000"),
        (f"connected to {TAILSCALE_IP}.", "connected to <ip>."),
    ],
)
def test_redact_ips_hides_addresses(text: str, expected: str) -> None:
    redacted = redact_ips(text)
    assert expected in redacted
    assert TAILSCALE_IP not in redacted
    assert LAN_IP not in redacted


@pytest.mark.parametrize(
    "text",
    [
        "cache stale age 12:30:45",
        "download_ms=2000 parse_ms=661 stations=11544",
        "fastapi 0.165.0",
        "release 1.2.3.4.5",
    ],
)
def test_redact_ips_keeps_text_without_addresses(text: str) -> None:
    assert redact_ips(text) == text


def test_filter_redacts_formatted_arguments_and_colour_message() -> None:
    record = logging.LogRecord(
        "uvicorn.error",
        logging.INFO,
        __file__,
        1,
        "Uvicorn running on %s://%s:%d",
        ("http", TAILSCALE_IP, 8000),
        None,
    )
    record.color_message = "Uvicorn running on %s://%s:%d"
    assert RedactIpFilter().filter(record) is True
    assert record.getMessage() == "Uvicorn running on http://<ip>:8000"
    assert "color_message" not in record.__dict__


def test_log_config_redacts_both_handlers_and_bounds_the_file(tmp_path: Path) -> None:
    config = build_log_config(tmp_path / "server.log")
    handlers = config["handlers"]
    assert all(h["filters"] == ["redact_ip"] for h in handlers.values())
    assert handlers["file"]["class"] == "logging.handlers.RotatingFileHandler"
    assert handlers["file"]["maxBytes"] * (handlers["file"]["backupCount"] + 1) <= (
        5_000_000
    )
    for name in ("uvicorn", "uvicorn.access", "fuelroute"):
        assert config["loggers"][name]["handlers"] == ["console", "file"]
    assert config["root"]["handlers"] == ["console", "file"]
    assert all(f["()"] is RedactingFormatter for f in config["formatters"].values())


def test_formatter_redacts_tracebacks() -> None:
    formatter = RedactingFormatter("%(message)s")
    try:
        raise OSError(f"bind {TAILSCALE_IP}")
    except OSError:
        record = logging.LogRecord(
            "asyncio", logging.ERROR, __file__, 1, "fail", None, sys.exc_info()
        )
    output = formatter.format(record)
    assert "OSError: bind <ip>" in output
    assert TAILSCALE_IP not in output


def test_rotating_file_handler_writes_redacted_lines(tmp_path: Path) -> None:
    log_file = tmp_path / "server.log"
    handler = logging.handlers.RotatingFileHandler(log_file, encoding="utf-8")
    handler.addFilter(RedactIpFilter())
    test_logger = logging.getLogger("fuelroute.tests.server")
    test_logger.addHandler(handler)
    test_logger.propagate = False
    try:
        test_logger.warning("listening on %s", TAILSCALE_IP)
    finally:
        test_logger.removeHandler(handler)
        handler.close()
    content = log_file.read_text(encoding="utf-8")
    assert "listening on <ip>" in content
    assert TAILSCALE_IP not in content


def test_parse_args_defaults(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    args = parse_args([])
    assert args.port == DEFAULT_PORT
    assert args.log_dir == tmp_path / "FuelRouteES" / "logs"


def test_parse_args_accepts_port_and_log_dir(tmp_path: Path) -> None:
    args = parse_args(["--port", "8123", "--log-dir", str(tmp_path)])
    assert args.port == 8123
    assert args.log_dir == tmp_path


@pytest.mark.parametrize("port", ["0", "65536", "abc"])
def test_parse_args_rejects_invalid_ports(port: str) -> None:
    with pytest.raises(SystemExit):
        parse_args(["--port", port])


def test_default_log_dir_without_localappdata() -> None:
    assert default_log_dir({}) == Path.home() / ".local" / "state" / "FuelRouteES" / (
        "logs"
    )


def test_main_exits_with_a_clear_message_without_tailscale(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    def unavailable() -> str:
        raise TailscaleUnavailableError("No se encuentra Tailscale.")

    def must_not_serve(*args: Any, **kwargs: Any) -> None:
        raise AssertionError("uvicorn must not start without Tailscale")

    monkeypatch.setattr(server, "tailscale_ipv4", unavailable)
    monkeypatch.setattr(uvicorn, "run", must_not_serve)
    code = server.main(["--log-dir", str(tmp_path)])
    assert code == EXIT_TAILSCALE_UNAVAILABLE
    assert "ERROR: No se encuentra Tailscale." in capsys.readouterr().err


def test_main_serves_on_the_tailscale_address_without_access_log(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    served: dict[str, Any] = {}
    applied: list[dict[str, Any]] = []

    def fake_run(app: Any, **kwargs: Any) -> None:
        served.update(kwargs)

    monkeypatch.setattr(server, "tailscale_ipv4", lambda: TAILSCALE_IP)
    monkeypatch.setattr(uvicorn, "run", fake_run)
    monkeypatch.setattr(logging.config, "dictConfig", applied.append)
    assert server.main(["--port", "8123", "--log-dir", str(tmp_path / "logs")]) == 0
    assert served == {
        "host": TAILSCALE_IP,
        "port": 8123,
        "access_log": False,
        "log_config": None,
    }
    assert (tmp_path / "logs").is_dir()
    assert applied[0]["handlers"]["file"]["filename"] == str(
        tmp_path / "logs" / "server.log"
    )
