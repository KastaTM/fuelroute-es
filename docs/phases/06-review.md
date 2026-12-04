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

## Incremento C — [PR #21](https://github.com/KastaTM/fuelroute-es/pull/21) (`phase5/go-button`)

- Revisado: `ca71c2b`, con el modelo `sonnet` (brief §10).
- Ejecutado por el revisor: `scripts/check.ps1 -Only mobile`, VERIFICADO (los 8 pasos); `gh pr checks 21`, backend, mobile y security en pass; lectura completa del diff y de los tests.
- No ejecutado por el revisor: prueba física en el iPhone.
- Comprobado sin hallazgos: formato exacto de la URL, precisión fija con punto decimal, signos, límites, valores nulos, NaN, Infinity, texto, 0,0 y -0; la ubicación del usuario no puede colarse; manejo de error sin URL ni traza; integración en las cuatro pantallas; sin cambios en `app.json` ni en dependencias; coherencia con ADR-002 y ADR-004.
- Criterios: C1 y C2 Verificados.
- Veredicto: sin bloqueantes.
- Comprobación puntual en el iPhone del propietario (30/11, `2c371a2`, Expo Go): «Ir» desde la tarjeta y el detalle de la búsqueda cercana y de la manual lleva a la estación y abre la app de Google Maps. Verificado.

| ID | Clasificación | Hallazgo | Verificación del ejecutor | Estado |
|---|---|---|---|---|
| R1 | Nota | El párrafo de Fase 4 de `PROJECT_CONTEXT.md` decía, sin fecha, que «Ir» no estaba implementado | Confirmado | Fechado («A esa fecha…») con remisión a las decisiones de Fase 5 |
| R2 | Nota | La explicación del botón deshabilitado no estaba enlazada al botón para el lector de pantalla | Confirmado | `accessibilityHint` añadido (nueva prop opcional de `ActionButton`) y probado en `goButton.test.tsx` |
| R3 | Limitación aceptable | En iOS, `openURL` con https casi nunca falla (abre la web si no hay app); el mensaje de error cubre fallos raros | Confirmado | Sin cambios |

## Formato de números — [PR #22](https://github.com/KastaTM/fuelroute-es/pull/22) (`phase5/number-format`)

Petición del propietario del 30/11, fuera de los incrementos del brief.

- Revisado: `98e09c9`, con el modelo `sonnet`.
- Ejecutado por el revisor: `scripts/check.ps1 -Only mobile`, VERIFICADO; lectura del diff, de `numbers.ts` y de los tests; grep de números sin formatear en `src/app` y `src/components` (ninguno).
- No ejecutado por el revisor: comprobación en el iPhone.
- Comprobación en el iPhone del propietario (30/11, `75e39a6`, Expo Go): inicio, búsqueda cercana (tarjeta, detalle y costes) y búsqueda manual muestran los números con el formato acordado. Verificado.
- Criterios del propietario: coma decimal, precio con 3 decimales, euros con 2, cantidades con máximo 2, coordenadas y formularios sin cambios, sin dependencias ni backend. Todos Verificados.
- Veredicto: sin bloqueantes.

| ID | Clasificación | Hallazgo | Verificación del ejecutor | Estado |
|---|---|---|---|---|
| R1 | Nota | Un valor no válido se muestra tal cual (`NaN`, `abc`) | Confirmado; el DTO ya valida los campos | Sin cambios |
| R2 | Nota | Números ≥ 1e21 quedan en notación exponencial | Confirmado; irrelevante para km, litros y euros | Sin cambios |
| R3 | Nota | Faltaban tests de acarreo en `formatEuros` y `formatPricePerLiter` | Confirmado | Añadidos (`9.999` → `10,00`; `1.9996` → `2,000`) |
| R4 | Nota | La CI del último SHA estaba en curso | La CI de `98e09c9` terminó en success | Resuelto |

## Incremento D — [PR #23](https://github.com/KastaTM/fuelroute-es/pull/23) (`phase5/recommended-sort`)

- Revisado: `85044b7`, con el modelo `sonnet` (brief §10).
- Ejecutado por el revisor: `scripts/check.ps1` completo, VERIFICADO (13 pasos); `gh pr checks 23`, backend, mobile y security en pass; lectura completa del diff; grep de `distance` como orden por defecto en `mobile/src` (sin restos).
- No ejecutado por el revisor: comprobación en el iPhone.
- Comprobación en el iPhone del propietario (04/12, `85044b7`, Expo Go): «Recomendado» sale primero y seleccionado; sin litros ordena por precio y muestra «Más barata por litro…»; con litros muestra «Menor coste estimado total…»; al cambiar a otro orden el texto desaparece. Verificado.
- Repetida tras integrar `main` con los parches de Expo del PR #24 (04/12, `5d61a10`, Expo Go): la app abre sin errores, la búsqueda cercana con ubicación y «Recomendado» funcionan y «Ir» abre Google Maps. Verificado.
- Comprobado sin hallazgos: `resolve_sort` (coste efectivo solo con litros y consumo), desempates por distancia e ID en los tres criterios, límite tras ordenar, `applied_sort` obligatorio en OpenAPI, orden por defecto del móvil, texto tomado de la respuesta (también la cacheada), sin dependencias ni datos personales en logs.
- Criterios: D1 y D2 Verificados.
- Veredicto: sin bloqueantes.

| ID | Clasificación | Hallazgo | Verificación del ejecutor | Estado |
|---|---|---|---|---|
| R1 | Nota | El texto para `applied_sort=distance` es inalcanzable con «Recomendado» | Confirmado; lo exige el tipo `Record<AppliedSort, string>` | Sin cambios |
| R2 | Nota | El texto explicativo también se muestra con resultados vacíos | Confirmado; es coherente con tomarlo de la respuesta | Sin cambios |
| R3 | Nota | Un backend sin `applied_sort` se rechaza como error de payload | Confirmado; móvil y backend se despliegan juntos | Limitación aceptable |

## Incremento E — [PR #25](https://github.com/KastaTM/fuelroute-es/pull/25) (`phase5/approximate-location`)

- Revisado: `3f80eb5`, con el modelo `sonnet` (brief §10).
- Ejecutado por el revisor: `scripts/check.ps1 -Only mobile`, VERIFICADO; `gh pr checks 25` (en curso al revisar; terminó en success en los tres jobs); lectura del diff; grep de `console.` y `accuracy` en `mobile/src`.
- No ejecutado por el revisor: comprobación en el iPhone.
- Comprobación en el iPhone del propietario (04/12, `3f80eb5`, Expo Go): con «Ubicación precisa» desactivada, Resultados muestra el aviso y la búsqueda funciona; con ella activada, no hay aviso. Verificado.
- Comprobado sin hallazgos: la precisión se reduce a un booleano dentro de `acquireCurrentLocation`; la marca vive en la sesión en memoria y la consulta al backend no cambia (test); sin logs ni persistencia; 1000 m exactos no avisa; `null`, NaN e Infinity no avisan salvo permiso reducido; permiso denegado sigue en `denied`; sin cambios de dependencias ni de backend.
- Criterio: E1 Verificado.
- Veredicto: sin bloqueantes.

| ID | Clasificación | Hallazgo | Verificación del ejecutor | Estado |
|---|---|---|---|---|
| R1 | Nota | `mobile/tsconfig.json` modificado en local sin commit | Confirmado; lo reescribe `expo start` en cada arranque (README) | Fuera del PR; no se versiona |
| R2 | Nota | CI de `3f80eb5` en curso al revisar | La CI terminó en success | Resuelto |
| R3 | Nota | `accuracyMeters` no sale de `acquireCurrentLocation` | Confirmado | Sin cambios |
| R4 | Nota | Caso de test con permiso denegado y `reduced` → `approximate: true` en el gateway | Confirmado; `acquireCurrentLocation` devuelve `denied` antes | Sin cambios |

El revisor indicó que faltaba un test de Infinity para la precisión: sí existe (`Number.POSITIVE_INFINITY` en la tabla de `currentLocation.test.ts`).
