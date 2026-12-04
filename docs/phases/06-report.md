# Informe 06 — Fase 5 | «Ir» con Google Maps, robustez de la búsqueda y cierre del flujo MVP en iPhone

| Campo | Valor |
|---|---|
| Brief | [06-brief.md](06-brief.md) |
| Ejecutor | Claude Code (Claude Opus 5.5) |
| Revisor | Subagente `revisor`: `opus` en B, `sonnet` en C, D, E y el PR de formato de números |
| Fechas | 2026-11-29 a 2026-12-04 |
| `main` probado en el smoke final | `ba73447` (squash del PR #25), CI en success ([run 47390606280](https://github.com/KastaTM/fuelroute-es/actions/runs/47390606280)) |
| Estado propuesto | Lista para cierre por el orquestador |

## 1. Resumen

- Los incrementos A–E están en `main`, cada uno con su PR, CI en success sobre el SHA final, revisión del `revisor` sin bloqueantes abiertos (B–E) y comprobación puntual en el iPhone antes del merge (B–E).
- Flujo funcional completo en el iPhone con datos reales: configurar el vehículo → buscar cerca o por municipio → ordenar (incluido «Recomendado») → ver el detalle → «Ir» abre Google Maps con destino a la estación.
- Smoke final sobre `ba73447` ([phase5-smoke.md](../phase5-smoke.md)): E1–E13, G1, G2 y G4–G7 en PASS; G3 «No ejecutado» (justificado).
- Hallazgos pendientes de la fase 4: H2 y H3 corregidos (B y E); el margen residual de H1 queda resuelto con la caché *stale-while-revalidate* (B, G7).

## 2. Cambios de orden y de proceso respecto al brief

Todos los aprobó el propietario en el chat de Claude Code.

| Cambio | Motivo |
|---|---|
| **Corrección de A3** en el [PR #18](https://github.com/KastaTM/fuelroute-es/pull/18): `requires-python = ">=3.13.15,<3.14"` | El actualizador de Dependabot para uv usa Python 3.13.18 y fallaba con `==3.13.15`. `.python-version` y CI siguen fijando 3.13.15 |
| **Formato de números** ([PR #22](https://github.com/KastaTM/fuelroute-es/pull/22)), fuera de los incrementos | Petición del propietario del 30/11: coma decimal; precio por litro con 3 decimales, importes con 2 y el resto con un máximo de 2. Revisado por el `revisor` y comprobado en el iPhone |
| **Parches de Expo SDK 58 y `cross-spawn`** ([PR #24](https://github.com/KastaTM/fuelroute-es/pull/24)), como excepción a la regla de dependencias | Desde el 30/11, `expo install --check` pedía `expo` 58.1.1, `expo-location` 58.0.24 y `expo-router` 58.0.34, y `npm audit` daba un aviso crítico en `cross-spawn` 7.0.6. Se detectó en el PR #23. Aprobado por el propietario el 04/12 |
| **Modelo del ejecutor**: Opus 5.5 en C, D, E y F (el brief asigna Sonnet 5.5) | La sesión siguió con Opus tras B; se avisó al propietario antes de D. No cambia la evidencia |
| **`revisor` con `opus` en B** mediante el parámetro de la invocación | Brief §10 |
| **Merge de los PR** por el propietario | La regla `deny` de `.claude/settings.json` bloquea `gh pr merge` al ejecutor; no se ha modificado |

## 3. Criterios de aceptación

| Nº | Criterio | Evidencia | Estado |
|---|---|---|---|
| A1 | PR de A fusionado con CI en success | [PR #15](https://github.com/KastaTM/fuelroute-es/pull/15) → `9d19f33`; CI de `main` [run 46311044072](https://github.com/KastaTM/fuelroute-es/actions/runs/46311044072) | Verificado |
| A2 | `revisor.md` contiene el protocolo de §4.A.1 | Diff del PR #15 (`.claude/agents/revisor.md`) | Verificado |
| A3 | `dependabot.yml` válido para los 3 ecosistemas; *major* y SDK ignorados | Primeros runs de Dependabot el 30/11 en success para npm, github-actions y uv (este último tras el PR #18); PR abiertos #16, #17 y #20 | Verificado |
| A4 | CI programada y lanzada con `workflow_dispatch` sobre `main` con éxito | [Run 46311071333](https://github.com/KastaTM/fuelroute-es/actions/runs/46311071333) (`workflow_dispatch`); run programado del 30/11 [46464741518](https://github.com/KastaTM/fuelroute-es/actions/runs/46464741518) en success | Verificado |
| B1 | 3 mediciones reales de `download_ms` y `parse_ms`; el log no contiene coordenadas, IP ni parámetros | Líneas de log en el [PR #19](https://github.com/KastaTM/fuelroute-es/pull/19); tabla de mediciones en [ADR-003](../decisions/003-politica-datos-antiguos.md) (descarga ~2 s, *parse* ~0,7 s) | Verificado |
| B2 | ADR-003 aceptado, con alternativas y consecuencias | [ADR-003](../decisions/003-politica-datos-antiguos.md) | Verificado |
| B3 | Tests de §4.B.3 en verde, incluido el de concurrencia con 1 refresco | `backend/tests/test_cache_provider.py` y `test_cache_warmup.py` (`test_warmup_and_a_concurrent_search_download_stations_once`); CI del PR #19 | Verificado |
| B4 | Diagnóstico de R16 documentado con evidencia | Sección en el PR #19: el firewall descarta el SYN con uvicorn parado; Safari en el iPhone tarda ~1 min y muestra «el servidor no responde» | Verificado |
| B5 | Mensajes de inaccesible y timeout distintos, con sus tests | `mobile/tests/api.test.ts` (bloque de accesibilidad del backend); comprobación de `/health` con 3 s antes de cada búsqueda; G6 en el iPhone | Verificado |
| C1 | `buildGoogleMapsDirectionsUrl` probado | `mobile/tests/googleMapsDirections.test.ts` (16 tests) | Verificado |
| C2 | «Ir» en resultados cercanos y manuales y en el detalle, con manejo de error | `goButton.test.tsx`, `stationDetail.test.tsx`, `manualResults.test.tsx`; [PR #21](https://github.com/KastaTM/fuelroute-es/pull/21) | Verificado |
| D1 | `sort_by=recommended` con criterio aplicado expuesto y desempates deterministas | `backend/tests/test_api.py` y `test_personalized_nearby.py`; [PR #23](https://github.com/KastaTM/fuelroute-es/pull/23) | Verificado |
| D2 | «Recomendado» por defecto en el móvil, con el texto según el criterio | `resultsScreen.test.tsx`, `nearbyFlow.test.tsx`; G4 en el iPhone | Verificado |
| E1 | Detección de ubicación aproximada y aviso probados | `currentLocation.test.ts`, `expoLocationGateway.test.ts`, `nearbyFlow.test.tsx`, `resultsScreen.test.tsx`; [PR #25](https://github.com/KastaTM/fuelroute-es/pull/25); G5 en el iPhone | Verificado |
| F1 | CI en success en el SHA final de cada PR; PR de código con revisión del `revisor` sin bloqueantes abiertos | Tabla del §4; [06-review.md](06-review.md) | Verificado |
| F2 | E1–E13 y G1, G2, G4–G7 en PASS en el iPhone sobre el SHA final de `main`; G3 en PASS o «No ejecutado» justificado | [phase5-smoke.md](../phase5-smoke.md), sobre `ba73447`: E1–E13, G1, G2 y G4–G7 en PASS; G3 «No ejecutado» porque no se desinstaló la app de Google Maps | Verificado |
| F3 | `06-report.md` y `docs/status.md` actualizados | Este informe y [status.md](../status.md) | Verificado |

## 4. PR de la fase

| PR | Contenido | Merge en `main` | CI de `main` | Revisión | iPhone |
|---|---|---|---|---|---|
| [#15](https://github.com/KastaTM/fuelroute-es/pull/15) | A: `revisor`, Dependabot, CI programada | `9d19f33` | [46311044072](https://github.com/KastaTM/fuelroute-es/actions/runs/46311044072) | No aplicable (`chore/`) | No aplicable |
| [#16](https://github.com/KastaTM/fuelroute-es/pull/16) | Dependabot: `setup-uv` 10.4.0 | `18d3afb` | [46311778065](https://github.com/KastaTM/fuelroute-es/actions/runs/46311778065) | No aplicable | No aplicable |
| [#18](https://github.com/KastaTM/fuelroute-es/pull/18) | Corrección de A3 (`requires-python`) | `e9d5f1b` | [46312018534](https://github.com/KastaTM/fuelroute-es/actions/runs/46312018534) | No aplicable | No aplicable |
| [#19](https://github.com/KastaTM/fuelroute-es/pull/19) | B: caché SWR y errores rápidos | `d989d0b` | [46478089900](https://github.com/KastaTM/fuelroute-es/actions/runs/46478089900) | `opus`, R1–R8 resueltos | Verificado (R16) |
| [#21](https://github.com/KastaTM/fuelroute-es/pull/21) | C: botón «Ir» | `489d964` | [46522397830](https://github.com/KastaTM/fuelroute-es/actions/runs/46522397830) | `sonnet`, sin bloqueantes | Verificado (abre la app) |
| [#22](https://github.com/KastaTM/fuelroute-es/pull/22) | Formato de números | `24b8e7b` | [46525010897](https://github.com/KastaTM/fuelroute-es/actions/runs/46525010897) | `sonnet`, sin bloqueantes | Verificado |
| [#24](https://github.com/KastaTM/fuelroute-es/pull/24) | Parches de Expo 58 y `cross-spawn` | `d458c53` | [47378872650](https://github.com/KastaTM/fuelroute-es/actions/runs/47378872650) | No aplicable (`chore/`) | Verificado con el PR #23 |
| [#23](https://github.com/KastaTM/fuelroute-es/pull/23) | D: orden «Recomendado» | `a9e12ce` | [47385281432](https://github.com/KastaTM/fuelroute-es/actions/runs/47385281432) | `sonnet`, sin bloqueantes | Verificado |
| [#25](https://github.com/KastaTM/fuelroute-es/pull/25) | E: aviso de ubicación aproximada | `ba73447` | [47390606280](https://github.com/KastaTM/fuelroute-es/actions/runs/47390606280) | `sonnet`, sin bloqueantes | Verificado |

## 5. Hallazgos

| ID | Origen | Estado |
|---|---|---|
| H1 (residual) | Fase 4: primera búsqueda tras caducar la caché dependía de MITECO | Resuelto en B: se sirven datos antiguos y se refresca en segundo plano (ADR-003); G7 |
| H2 | Fase 4: con el backend caído salía el mensaje de timeout | Corregido en B: comprobación de `/health` con 3 s; E11 y G6 |
| H3 | Fase 4: sin aviso de ubicación aproximada | Corregido en E; G5 |
| R16 | Fase 4: con uvicorn parado, el firewall descarta el SYN y el error tardaba | Diagnosticado y mitigado en B (timeout de `/health`) |

Sin hallazgos nuevos en el smoke final.

## 6. Incidencias

- **Deriva de dependencias externa (04/12):** parches de Expo SDK 58 y aviso crítico de `cross-spawn`. Corregido en el PR #24.
- **`mobile/.env.local` ausente (30/11):** la app no hacía peticiones hasta que el propietario lo creó. Es configuración local, no versionada; el README ya lo documenta.
- **El ejecutor sacó de borrador el PR #23 con la CI en rojo** por un fallo en su propio comando; lo devolvió a borrador en cuanto lo vio y no hubo merge.
- **Perfil de red Público en Windows:** el README pide Privado. Funciona por la regla del firewall de `python.exe`; no se cambió.

## 7. Limitaciones y deuda

- **G3 no ejecutado:** no se desinstaló la app de Google Maps. La URL es la universal de Google Maps, que iOS abre en Safari cuando no hay app (ADR-004).
- **Dependabot:** PR #17 (npm) y #20 (uv) abiertos, con decisión del propietario pendiente.
- **Avisos moderados de npm** (`glob`, `minimatch`, cadena de Jest) sin corrección compatible.
- **Notas de revisión aceptadas** sin cambios: C R3, D R1–R3 y E R1–R4 ([06-review.md](06-review.md)).
- `mobile/tsconfig.json` lo reescribe `expo start` en cada arranque; no se versiona ese cambio.

## 8. Siguiente fase

Pendiente del orquestador. Lo ya acordado para la fase 6 está en [05-report.md](05-report.md) §5 (reserva configurable, radio guardado, `near_limit` y multivehículo) y en el [brief 06](06-brief.md) §5 (dashboard nacional).
