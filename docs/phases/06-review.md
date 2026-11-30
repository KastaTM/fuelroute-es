# Revisión 06 — Fase 5

Revisiones del subagente `revisor` ([`.claude/agents/revisor.md`](../../.claude/agents/revisor.md)) para los incrementos B, C, D y E del [brief 06](06-brief.md). El ejecutor verifica cada hallazgo antes de registrarlo aquí.

## Incremento B — [PR #19](https://github.com/KastaTM/fuelroute-es/pull/19) (`phase5/cache-latency`)

- Revisado: `08123a8`, con el modelo `opus` (brief §10).
- Ejecutado por el revisor:
  - `scripts/check.ps1`: VERIFICADO (backend 268 passed; mobile 176 passed, bundles de Android e iOS).
  - `gh pr checks 19`: backend, mobile y security en pass.
  - Scripts propios sin red: 20 intentos con 64 hilos y un `ThreadPoolExecutor` real dieron exactamente 1 refresco cada uno; 500 repeticiones del test de cargas simultáneas, 0 fallos; configuración de logging bajo la de uvicorn.
- No ejecutado por el revisor: mediciones contra MITECO, prueba de R16 en el iPhone, comprobación puntual en el iPhone y job `security` en local.
- Veredicto: sin bloqueantes.

| ID | Clasificación | Hallazgo | Verificación del ejecutor | Estado |
|---|---|---|---|---|
| R1 | Corregir antes de cierre | Faltaba en el PR la evidencia de B1 (líneas de log) y B4 (diagnóstico de R16) | Confirmado: la descripción era provisional | Corregido en la descripción del PR, con la prueba de R16 en el iPhone del 30/11 (Safari, ~1 min, «el servidor no responde») |
| R2 | Nota | En `cache.py`, si el reloj fallaba después de una carga correcta, la carga quedaba sin resolver y bloqueaba las peticiones siguientes | Confirmado: el test nuevo `test_a_failing_clock_after_a_load_still_releases_waiters` falla sin la corrección | Corregido en `de42ad7` |
| R3 | Nota | Un refresco en cola cancelado al apagar el ejecutor no liberaba su carga | Confirmado: el test nuevo `test_refresh_cancelled_by_executor_shutdown_releases_its_flight` falla sin la corrección | Corregido en `de42ad7` |
| R4 | Limitación aceptable | El timeout de 15 s de httpx es por fase, no total; el ADR decía lo contrario | Confirmado (`provider.py`, `timeout=self._timeout`) | Redacción corregida en el ADR-003 y en `app.py` |
| R5 | Nota | Ningún test cubría la línea `miteco fetch` ni `configure_logging` | Confirmado | Tests añadidos: `test_fetch_log_has_timings_but_no_path_or_ids` y `test_configure_logging_shows_info_lines_once` |
| R6 | Nota | `test_concurrent_misses_share_one_upstream_load` podía fallar si un hilo llegaba después de liberar la carga | Confirmado leyendo el código (no reproducido) | El test acepta `hit` para los hilos que llegan tarde y sigue exigiendo 1 descarga |
| R7 | Limitación aceptable | Con una Wi‑Fi en la que `/health` tarde más de 3 s se muestra «No se puede conectar»; cada búsqueda suma una petición | Confirmado; coherente con el brief §4.B.4 | Documentado en el README |
| R8 | Nota | El comentario «~25 s» de `app.py` estaba desactualizado | Confirmado | Corregido |
