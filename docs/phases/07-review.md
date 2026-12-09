# Revisión 07 — Fase 5b | Uso fuera de casa sin coste

Hallazgos del subagente `revisor`, verificados por el ejecutor antes de registrarlos. Severidades: Bloqueante / Corregir antes de cierre / Limitación aceptable / Nota.

## Incremento B — [PR #28](https://github.com/KastaTM/fuelroute-es/pull/28) (`phase5b/home-server`)

Revisor: `revisor` con `sonnet`, sobre `aedef18`. Ejecutó `scripts/check.ps1 -Only backend` (319 passed). No ejecutó los scripts que cambian la configuración del sistema.

| ID | Severidad | Archivo | Hallazgo | Verificación del ejecutor | Resolución |
|---|---|---|---|---|---|
| R1 | Corregir antes de cierre | `backend/fuelroute/server.py` (`_IPV4_CANDIDATE`) | Una IPv4 seguida de punto final no se tapaba | Reproducido: `redact_ips('connected to 100.101.102.103.')` devolvía el texto sin cambios | El lookahead pasa a `(?!\w\|\.\d)`. Tests: IP al final de frase, y «1.2.3.4.5» se conserva |
| R2 | Corregir antes de cierre | `backend/fuelroute/server.py` (`RedactIpFilter`, `build_log_config`) | El filtro solo tapaba el mensaje: la traza de una excepción y los loggers sin configurar (raíz, `asyncio`, `httpx`) quedaban sin tapar | Reproducido: `logger.exception` con `OSError('bind 100.101.102.103')` mostraba la IP en la traza | `RedactingFormatter` tapa la salida completa (mensaje, traza y *stack*). La raíz usa los mismos handlers a nivel WARNING. Test con `exc_info`. Frase del README ajustada |
| R3 | Corregir antes de cierre | `docs/status.md` | La fila de B no enlazaba el PR ni decía que B1–B3 están Pendientes | Confirmado | Corregido |
| R4 | Limitación aceptable | `scripts/uninstall-server-task.ps1` | El filtro de procesos sobrantes solo miraba la línea de comandos | Confirmado; ya pedía confirmación por proceso y excluía `$PID` | Además se limita a `powershell.exe`, `python.exe` y `uv.exe` |
| R5 | Limitación aceptable | `scripts/serve.ps1` (`Write-SupervisorLog`) | Un error al escribir `supervisor.log` mataba el supervisor | Confirmado por lectura | Escritura en `try/catch`; recrea la carpeta si falta |
| R6 | Limitación aceptable | `scripts/install-server-task.ps1` | `-WindowStyle Hidden` hace parpadear una consola al iniciar sesión; `-Force` reemplaza la tarea existente | Confirmado | Aceptado. El script muestra lo que va a registrar y pide confirmación |
| R7 | Nota | `scripts/serve.ps1` | Códigos de salida, `Out-Host` y backoff correctos en PowerShell 5.1 | — | Sin acción |
| R8 | Nota | `backend/fuelroute/server.py` | Escucha solo en la IP de Tailscale validada; sin IP versionada; los tests existentes no se ven afectados | — | Sin acción |
| R9 | Nota | README | Coherente con el código; frase sobre IP en los logs | — | Ajustada con R2 |
| R10 | Nota | `mobile/tsconfig.json` | Cambio local sin commitear (lo añade `expo start`), fuera del PR | Confirmado: no está en el diff | Sin acción |

Bloqueantes: ninguno.

## Incremento C — [PR #29](https://github.com/KastaTM/fuelroute-es/pull/29) (`phase5b/eas-update`)

Revisor: `revisor` con `sonnet`, sobre `7d2ae58`. Ejecutó `scripts/check.ps1 -Only mobile` (VERIFICADO) y `gh pr checks 29` (backend, mobile y security en pass). No ejecutó `publish-update.ps1` ni `eas update`, ni leyó `.env*`.

| ID | Severidad | Archivo | Hallazgo | Verificación del ejecutor | Resolución |
|---|---|---|---|---|---|
| R1 | Corregir antes de cierre | `scripts/publish-update.ps1` (sesión de EAS) | `whoami \| Select-Object -First 1` cortaba el pipeline: `$LASTEXITCODE` no era fiable y un «Not logged in» por stdout pasaba el control | Confirmado por lectura | Se captura toda la salida antes de leer `$LASTEXITCODE` y se rechaza «Not logged in». Comprobado: `code=0 first=kastatm` |
| R2 | Nota | README y `publish-update.ps1` | Con `--environment production`, no está comprobado si una `EXPO_PUBLIC_API_URL` del entorno de EAS ganaría a la del proceso | `eas update` informó de que el entorno `production` de EAS no tiene variables; el `expo export` local con la variable del proceso llevaba el nombre MagicDNS | README: no definir esa variable en EAS. C2 (búsqueda con datos móviles) lo confirmará en el update de `main` |
| R3 | Nota | `scripts/publish-update.ps1` | La salida de `eas update` se muestra al final, sin progreso en vivo | Confirmado | Aceptado: hace falta para tapar el host |
| R4 | Nota | `scripts/publish-update.ps1` | `tailscale status --json` sin control de errores | Confirmado | `try/catch` con un mensaje claro |
| R5 | Nota | README | Límites del plan Free y cambio de Expo Go de mayo de 2026 tomados de expo.dev, no verificables desde el repo | Fuentes: expo.dev/pricing y el changelog de Expo de mayo de 2026 (investigación del 07/12) | Sin acción |
| R6 | Nota | `mobile/tsconfig.json` | Cambio local de `expo start` fuera del PR | Confirmado | Restaurarlo antes de C1 (el script lo exige) |

Bloqueantes: ninguno.

## Hallazgo posterior al merge de B (07/12/2026): log de la tarea

Durante la prueba de C en el iPhone, el ejecutor creyó que el backend lanzado por la tarea programada no escribía en `server.log`: su sesión no veía líneas nuevas y el archivo no aparecía abierto por ningún proceso.

**Causa:** artefacto del sandbox de la sesión del ejecutor, no un fallo del backend. El primer `server.log` lo creó un arranque manual lanzado desde ese sandbox (B1), y desde entonces la sesión ve una copia privada del archivo. El archivo tiene un permiso extra de un SID de AppContainer (`S-1-15-3-…`) que los demás logs no tienen.

**Comprobación** (diagnóstico temporal, ya revertido): el propio proceso de la tarea informó de lo que ve en el archivo real.
- `RotatingFileHandler` configurado con la ruta correcta.
- `size=26965 lines=208 raw_ipv4=0 serving=10 stations=45`, frente a las 113 líneas que veía la sesión.

**Consecuencias:**
- La evidencia de B2 «`server.log`: 0 IPv4 sin tapar» se leyó de la copia del sandbox. Ahora queda **verificada sobre el archivo real**: 0 IPv4 en 208 líneas.
- Para leer el log real de la tarea, hay que hacerlo desde una terminal del propietario, no desde la sesión del ejecutor.

No hace falta corregir el código.

## Incremento D, fase 1 — [PR #31](https://github.com/KastaTM/fuelroute-es/pull/31) (`phase5b/stale-window`)

Revisor: `revisor` con `sonnet`, sobre `5fa1174`. Ejecutó `check.ps1 -Only backend` (VERIFICADO) y `-Report` con un log sintético. No tocó la sonda real.

| ID | Severidad | Archivo | Hallazgo | Verificación del ejecutor | Resolución |
|---|---|---|---|---|---|
| R1 | Bloqueante | `scripts/probe-miteco.ps1` | `28079` es el código del INE de Madrid, no el ID de MITECO | Confirmado: la sonda corta dio HTTP 502. `/municipalities?province_id=28` → Madrid es `4354`, con 230 estaciones de G95E5 | ID `4354`. Sonda corta tras el cambio: HTTP 200 dos veces |
| R2 | Bloqueante | `scripts/probe-miteco.ps1` (`-Report`) | `ReadAllLines` falla mientras el backend tiene `server.log` abierto | Reproducido por el revisor | Lectura con `FileShare.ReadWrite`. Probado con el log abierto en escritura |
| R3 | Corregir antes de cierre | `scripts/probe-miteco.ps1` | Los cambios tras un hueco entraban en los intervalos | Confirmado | Se cuentan aparte. Los intervalos se calculan solo dentro de tramos continuos. Probado: 4 cambios observados y 1 tras hueco; intervalos de 30 y 15 min |
| R4 | Corregir antes de cierre | sonda | Mide un municipio, no el listado nacional | Confirmado | Limitación documentada en el README y en el informe de D. Las búsquedas reales de la app añaden líneas `operation=stations` |
| R5 | Nota | `provider.py` | El hash se calcula siempre (unos 2 ms con 46 000 filas) | Estimación del revisor | Sin acción |
| R6 | Nota | `test_miteco_provider.py` | Las aserciones de privacidad del test son mínimas | Confirmado | Sin acción: el formato del mensaje solo admite `reported_at` y `prices_sha` |
| R7 | Nota | `docs/status.md` | Quedaba el marcador `PR_D` | Confirmado | Enlace al #31 |
| R8 | Limitación aceptable | `-Report` | En el cambio de hora, un hueco negativo sumaba a las horas cubiertas | Confirmado | Un hueco ≤ 0 cuenta como hueco |
| R9 | Nota | README | Faltaba decir que una consulta con la caché fresca no deja línea | Confirmado | Añadido |

Bloqueantes: ninguno abierto.

## Incremento E, parte 1 — [PR #34](https://github.com/KastaTM/fuelroute-es/pull/34) (`phase5b/close`)

Revisor: `revisor` con `sonnet`, sobre `b83a1d1`. Ejecutó `check.ps1 -Only mobile` (VERIFICADO) y contrastó el runbook con los scripts y el README. No ejecutó scripts que cambien el sistema ni que publiquen.

| ID | Severidad | Archivo | Hallazgo | Verificación del ejecutor | Resolución |
|---|---|---|---|---|---|
| R1 | Corregir antes de cierre | `docs/status.md` | Quedaba el marcador `PR_E` | Confirmado | Enlace al #34 |
| R2 | Nota | `docs/status.md` | «Verificado» repetido en la fila D | Confirmado; #31 y #33 están fusionados (`gh pr view`) | Repetición eliminada |
| R3 | Nota | `docs/runbook.md` | Los mensajes de la app estaban parafraseados y faltaba el de 5xx | Confirmado en `mobile/src/api/userMessage.ts` | Textos exactos y nueva fila para «El servicio no está disponible temporalmente» |
| R4 | Nota | `docs/runbook.md` | Puerto ocupado por otro proceso: solo se indica cómo verlo | Confirmado | Sin acción |
| R5 | Limitación aceptable | `docs/runbook.md` | Ruta de Tailscale fija | Coincide con la ruta alternativa de los scripts | Sin acción |
| R6 | Nota | `mobile/src/app/index.tsx` | La etiqueta no depende de `app.json`, de forma intencionada | Confirmado | Sin acción |

Bloqueantes: ninguno.
