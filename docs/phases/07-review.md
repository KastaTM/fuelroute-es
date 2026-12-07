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
