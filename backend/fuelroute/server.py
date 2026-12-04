"""Serve the API on this machine's Tailscale address only (phase 5b, ADR-004).

Run from ``backend/`` with ``uv run --locked python -m fuelroute.server``.
The address is read at runtime with ``tailscale ip -4``; no IP or MagicDNS
name is stored anywhere. Log lines go to the console and to a size-bounded
rotating file, with any IP address redacted.
"""

import argparse
import ipaddress
import logging
import logging.config
import os
import re
import shutil
import subprocess
import sys
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

import uvicorn

TAILSCALE_NETWORK = ipaddress.IPv4Network("100.64.0.0/10")
WINDOWS_TAILSCALE = Path(r"C:\Program Files\Tailscale\tailscale.exe")
DEFAULT_PORT = 8000
TAILSCALE_TIMEOUT_SECONDS = 10
LOG_FILE_NAME = "server.log"
LOG_MAX_BYTES = 1_000_000
LOG_BACKUP_COUNT = 3
# serve.ps1 waits and retries on this code instead of restarting at once.
EXIT_TAILSCALE_UNAVAILABLE = 3

REDACTED = "<ip>"
_IPV4_CANDIDATE = re.compile(r"(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?!\w|\.\d)")
_IPV6_CANDIDATE = re.compile(r"(?<![\w:])[0-9A-Fa-f]{0,4}(?::[0-9A-Fa-f]{0,4}){2,7}")

logger = logging.getLogger("fuelroute.server")

Runner = Callable[[Sequence[str]], str]


class TailscaleUnavailableError(RuntimeError):
    """Tailscale is missing, stopped or logged out. The message never has an IP."""


def _redact_if_ip(match: re.Match[str]) -> str:
    try:
        ipaddress.ip_address(match.group(0))
    except ValueError:
        return match.group(0)
    return REDACTED


def redact_ips(text: str) -> str:
    """Replace every valid IPv4 or IPv6 address in ``text`` with ``<ip>``."""
    text = _IPV4_CANDIDATE.sub(_redact_if_ip, text)
    return _IPV6_CANDIDATE.sub(_redact_if_ip, text)


class RedactIpFilter(logging.Filter):
    """Redact IP addresses from a record before any handler formats it."""

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        redacted = redact_ips(message)
        if redacted != message:
            record.msg = redacted
            record.args = None
        # uvicorn's coloured formatter would rebuild the message from this.
        record.__dict__.pop("color_message", None)
        return True


class RedactingFormatter(logging.Formatter):
    """Redact the whole formatted output, tracebacks and stack info included."""

    def format(self, record: logging.LogRecord) -> str:
        return redact_ips(super().format(record))


def find_tailscale(
    which: Callable[[str], str | None] = shutil.which,
    windows_path: Path = WINDOWS_TAILSCALE,
) -> str | None:
    found = which("tailscale")
    if found:
        return found
    if windows_path.is_file():
        return str(windows_path)
    return None


def run_command(command: Sequence[str]) -> str:
    completed = subprocess.run(
        list(command),
        capture_output=True,
        text=True,
        timeout=TAILSCALE_TIMEOUT_SECONDS,
        check=False,
    )
    if completed.returncode != 0:
        raise TailscaleUnavailableError(
            f"`tailscale ip -4` terminó con código {completed.returncode}. "
            "Comprueba que Tailscale está en marcha y con la sesión iniciada."
        )
    return completed.stdout


def parse_tailscale_ipv4(output: str) -> str:
    """Return the first address of ``tailscale ip -4`` inside 100.64.0.0/10."""
    for line in output.splitlines():
        try:
            address = ipaddress.IPv4Address(line.strip())
        except ValueError:
            continue
        if address in TAILSCALE_NETWORK:
            return str(address)
    raise TailscaleUnavailableError(
        "`tailscale ip -4` no devolvió ninguna dirección de Tailscale "
        "(100.64.0.0/10). Inicia sesión en Tailscale y vuelve a intentarlo."
    )


def tailscale_ipv4(
    *,
    run: Runner = run_command,
    find: Callable[[], str | None] = find_tailscale,
) -> str:
    executable = find()
    if executable is None:
        raise TailscaleUnavailableError(
            "No se encuentra Tailscale. Instálalo e inicia sesión "
            "(ver «Servidor en casa con Tailscale» en el README)."
        )
    try:
        output = run([executable, "ip", "-4"])
    except (OSError, subprocess.TimeoutExpired) as error:
        raise TailscaleUnavailableError(
            f"No se pudo ejecutar `tailscale ip -4` ({type(error).__name__})."
        ) from error
    return parse_tailscale_ipv4(output)


def default_log_dir(environ: dict[str, str] | None = None) -> Path:
    env = os.environ if environ is None else environ
    base = env.get("LOCALAPPDATA")
    root = Path(base) if base else Path.home() / ".local" / "state"
    return root / "FuelRouteES" / "logs"


def build_log_config(log_file: Path) -> dict[str, Any]:
    """Console + rotating file, both redacted, for every logger.

    uvicorn and fuelroute log INFO; any other logger (asyncio, httpx...)
    reaches the same handlers through the root logger at WARNING.
    """
    handler_names = ["console", "file"]
    return {
        "version": 1,
        "disable_existing_loggers": False,
        "filters": {"redact_ip": {"()": RedactIpFilter}},
        "formatters": {
            "console": {
                "()": RedactingFormatter,
                "fmt": "%(levelname)s:     [%(name)s] %(message)s",
            },
            "file": {
                "()": RedactingFormatter,
                "fmt": "%(asctime)s %(levelname)s [%(name)s] %(message)s",
            },
        },
        "handlers": {
            "console": {
                "class": "logging.StreamHandler",
                "formatter": "console",
                "filters": ["redact_ip"],
                "stream": "ext://sys.stderr",
            },
            "file": {
                "class": "logging.handlers.RotatingFileHandler",
                "formatter": "file",
                "filters": ["redact_ip"],
                "filename": str(log_file),
                "maxBytes": LOG_MAX_BYTES,
                "backupCount": LOG_BACKUP_COUNT,
                "encoding": "utf-8",
            },
        },
        "loggers": {
            name: {"handlers": handler_names, "level": "INFO", "propagate": False}
            for name in ("uvicorn", "uvicorn.access", "fuelroute")
        },
        "root": {"handlers": handler_names, "level": "WARNING"},
    }


def _port(value: str) -> int:
    port = int(value)
    if not 1 <= port <= 65535:
        raise argparse.ArgumentTypeError("el puerto debe estar entre 1 y 65535")
    return port


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="python -m fuelroute.server",
        description="Sirve la API de FuelRoute ES solo en la IP de Tailscale.",
    )
    parser.add_argument("--port", type=_port, default=DEFAULT_PORT)
    parser.add_argument("--log-dir", type=Path, default=None)
    args = parser.parse_args(argv)
    if args.log_dir is None:
        args.log_dir = default_log_dir()
    return args


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        host = tailscale_ipv4()
    except TailscaleUnavailableError as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return EXIT_TAILSCALE_UNAVAILABLE

    log_dir: Path = args.log_dir
    log_dir.mkdir(parents=True, exist_ok=True)
    # Importing app adds its own console handler to "fuelroute"; dictConfig
    # replaces it, so every line goes through the redacting handlers.
    from app import app as application

    logging.config.dictConfig(build_log_config(log_dir / LOG_FILE_NAME))
    logger.info("serving on the Tailscale address only, port %d", args.port)
    uvicorn.run(
        application, host=host, port=args.port, access_log=False, log_config=None
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
