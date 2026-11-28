# AGENTS.md — FuelRoute ES

Instrucciones únicas para los agentes que trabajan en este repositorio (Claude Code como ejecutor; la revisión independiente la hace el subagente `revisor` de Claude Code y la decide el propietario. Desde el 29/11/2026 no se usa Codex). `mobile/AGENTS.md` lo generó Expo: no lo modifiques.

## Qué leer antes de actuar

1. `PROJECT_CONTEXT.md`: visión, alcance, decisiones de producto y protocolo de trabajo.
2. `README.md`: requisitos, comandos y ejecución.
3. `docs/decisions/`: ADR vigentes.
4. `docs/phases/`: brief de la fase activa (`NN-brief.md`), informes y revisiones.
5. `docs/status.md` y `docs/governance.md`: estado actual, ramas y reglas de PR.

El brief de la fase activa manda sobre cualquier otra instrucción salvo las del propietario.

## Plataforma

iOS es la plataforma prioritaria. La validación física se hace en el iPhone del propietario con Expo Go. Android sigue siendo compatible, pero no se valida en un dispositivo físico. No hay Mac ni iOS Simulator.

## Validación

Comando único en Windows, desde la raíz (equivale a los jobs `backend` y `mobile` de CI):

```powershell
powershell -ExecutionPolicy Bypass -File scripts/check.ps1            # todo
powershell -ExecutionPolicy Bypass -File scripts/check.ps1 -Only backend
powershell -ExecutionPolicy Bypass -File scripts/check.ps1 -Only mobile
```

Pasos, idénticos a `.github/workflows/ci.yml` y al README:

- `backend/`: `uv sync --locked`, `uv run --locked ruff format --check .`, `uv run --locked ruff check .`, `uv run --locked mypy`, `uv run --locked python -m pytest -q`.
- `mobile/`: `npm ci`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test`, `npx expo install --check`, `npm run bundle` (Android), `npx expo export --platform ios`.

En PowerShell usa `npm.cmd` y `npx.cmd`. El job `security` solo corre en CI. La CI de GitHub sobre el SHA final de cada PR es la evidencia que cuenta.

## Reglas fijas

- Incrementos pequeños. Push y PR en borrador desde el primer commit, para que CI corra en cada push.
- No hagas merge, force push ni cambios de configuración remota. El merge lo hace el propietario.
- No hagas refactors fuera del alcance. No añadas ni actualices dependencias salvo que el brief lo indique.
- No versiones secretos, `.env.local`, IP de la LAN ni coordenadas personales.
- Copia la salida real de los comandos. Lo que no se ha ejecutado se marca como «No ejecutado».
- Ante una decisión de alcance o de arquitectura, para y pregunta al propietario.
- Ramas: `phaseN/<tema>` para fases y `chore/<tema>` para mantenimiento, siempre con PR contra `main`.

## Vocabulario de estados

| Estado | Significado |
|---|---|
| Verificado | Comprobado con evidencia (salida real, run de CI, API de GitHub) |
| Fallido | Ejecutado y con resultado negativo |
| No ejecutado | No se ha corrido o comprobado |
| Pendiente | Depende de una acción que aún no ha ocurrido |
| No aplicable | No procede en este contexto |

Un estado desconocido nunca cuenta como aprobado.

## Privacidad

- Nada de IP de la LAN, coordenadas reales, `.env*` ni secretos en Git, en PR, en issues ni en logs pegados.
- No leas ni muestres `.env`, `.env.*` ni `mobile/.env.local`.
- Al pegar logs (por ejemplo, de uvicorn), tapa `lat`, `lon` y direcciones IP.
