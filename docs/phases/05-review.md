# Revisión 05 — PR #7 (fase 4, MVP móvil)

| Campo | Valor |
|---|---|
| PR revisado | [#7](https://github.com/KastaTM/fuelroute-es/pull/7), diff `a800aaf..ec1fe03` |
| Fecha | 2026-11-29 |
| Revisor | Subagente `revisor` de Claude Code, sin el contexto de la sesión. Sustituye a Codex por decisión del propietario del 29/11/2026 |
| Verificación | El ejecutor comprobó en el código cada hallazgo antes de registrarlo. Las columnas indican qué está verificado |
| Referencias | `docs/phases/05-brief.md`, `PROJECT_CONTEXT.md`, ADR-001 y ADR-002 |

**Ejecutado por el revisor:** `npm.cmd run test` (16 suites, 165 tests OK) y `uv run --locked pytest` (261 OK). No ejecutó lint, typecheck, bundles, la app ni el backend contra la red, ni leyó `package-lock.json`. Se excluyeron los hallazgos ya conocidos del smoke (H1–H4).

## Bloqueantes

Ninguno.

## Corregir antes de cierre

| ID | Hallazgo | Evidencia | Verificado |
|---|---|---|---|
| R1 | **La búsqueda manual solo es accesible con un vehículo guardado y cargado.** Sin vehículo, o si falla la lectura (`kind: 'invalid'` o error), Inicio solo ofrece «Configurar vehículo» o «Reintentar». Con el almacenamiento roto, el usuario se queda sin ninguna búsqueda | `mobile/src/app/index.tsx:76` es el único `router.push('/manual')` desde Inicio, y está dentro de la rama `state.vehicle !== null`. La búsqueda manual no usa el vehículo (`searchStationsByMunicipality` solo envía municipio y combustible). Choca con ADR-001 y con `PROJECT_CONTEXT.md` §5.4 (búsqueda manual sin GPS). No hay test que lo cubra: `manualScreen.test.tsx` monta la pantalla directamente | Sí (ejecutor). **Corregido el 2026-11-29 en el [PR #13](https://github.com/KastaTM/fuelroute-es/pull/13):** Inicio muestra «Buscar por municipio» también sin vehículo y con error de lectura (`read` o `invalid`). Lo cubre `mobile/tests/homeManualAccess.test.tsx` |

## Limitaciones aceptables

El orquestador aceptó R2, R3, R5 y R6 como limitaciones el 29/11/2026.

| ID | Hallazgo | Evidencia | Verificado |
|---|---|---|---|
| R2 | El PR #7 mezcla B con la migración C (Expo 57→58, RN 0.86→0.88, React 19.2→19.3, Jest 29→30) | Se debe al orden aprobado por el propietario: C se integró en `phase4/mobile-mvp` mediante el PR #6, revisado aparte. Consta en `05-report.md` §2. Las dependencias nuevas de la fase 4 (`async-storage`, `expo-location`, `expo-router` y sus peers) son necesarias; no hay nada de la fase 5 | Sí (diff) |
| R3 | Los resultados manuales se muestran en el orden del proveedor, sin ordenar | `manual-results.tsx` pinta `response.items` tal cual y el backend no ordena. ADR-001 no exige orden. No se ha comprobado si MITECO devuelve algún orden | Sí (código) |
| R5 | `useFuelCatalog.retry` no cancela la petición anterior ni descarta respuestas antiguas | `mobile/src/hooks/useFuelCatalog.ts`. Una respuesta tardía de `getFuels()` puede pisar a otra posterior. Efecto menor: solo afecta al catálogo | Del revisor; no reproducido |
| R6 | Las coordenadas de la última búsqueda siguen en memoria hasta `clearSearch`, que solo se llama desde «Volver a Inicio» | `NearbySearchContext` y `results.tsx`. No se persisten: solo `vehicleRepository` usa AsyncStorage y no hay `console.*` en `src/`. Es coherente con «efímeras» (§45). Con el gesto de atrás del sistema, la sesión sigue en memoria mientras viva el proceso | Del revisor |

## Notas

| ID | Nota |
|---|---|
| R4 | `results.tsx:164` comprueba `is_stale \|\| state === 'stale'`; el resto de pantallas solo `is_stale`. **No tiene efecto:** el backend calcula `is_stale` como `state is CacheState.STALE` (`backend/fuelroute/providers/base.py:34`). Bajado de «Limitación aceptable» a Nota tras la verificación |
| R7 | `index.tsx:~77`: si `buildNearbyQuery` devuelve `null`, vuelve sin mensaje. En la práctica no se alcanza, porque `acquireCurrentLocation` ya valida las coordenadas |
| R8 | `distance_km`, `usable_autonomy_km` y los importes se muestran tal cual llegan de la API, sin formatear en el cliente. Los importes son strings decimales validados |
| R9 | `year` del vehículo acepta cualquier entero positivo (por ejemplo, 5). No interviene en ningún cálculo |
| R10 | Alcance y coherencia correctos, según el revisor: no hay Google Maps ni botón «Ir», la distancia se etiqueta siempre «en línea recta», hay avisos de estimación y de «confirma la ruta real», no se calcula ahorro, `null` se muestra como «sin dato» (un coste 0 sí se mostraría), se rechazan NaN, Infinity y valores fuera de rango, la URL base se valida y no hay secretos en `EXPO_PUBLIC_API_URL` |
| R11 | Manejo de errores correcto, según el revisor: se distinguen timeout, red, HTTP y payload; el abort del llamante es distinto del timeout; las respuestas tardías se descartan con `generation` y `signal.aborted`; el permiso denegado, los servicios apagados y el timeout de ubicación tienen estado propio |
| R12 | Tests: cubren dominio, repositorio, API, ubicación, los flujos cercano y manual, el detalle y la privacidad de Inicio. Huecos: R1 y `state: 'stale'` con `is_stale=false` (este último no puede darse, ver R4) |

## Veredicto

Aceptable para el cierre de la fase 4. **R1** se corrigió el 2026-11-29 por decisión del propietario (PR #13). R2, R3, R5 y R6 son limitaciones aceptadas por el orquestador (29/11/2026).
