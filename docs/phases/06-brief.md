# Brief 06 — Fase 5 | «Ir» con Google Maps, robustez de la búsqueda y cierre del flujo MVP en iPhone

> **Para Claude Code.** Este archivo lo dejó el orquestador en `docs/phases/06-brief.md`, sin commitear.
> - Inclúyelo tal cual en el primer PR (incremento A).
> - Empieza cada incremento en *plan mode* y espera la aprobación del propietario.
> - Lee antes `AGENTS.md`, `PROJECT_CONTEXT.md`, el README, `docs/decisions/`, `docs/phases/05-report.md` (§4, §5 y §9) y `docs/phase4-smoke.md`.

## 1. Identificación

| Campo | Valor |
|---|---|
| Fase | 5 — Google Maps y cierre del flujo funcional del MVP |
| Brief | 06 |
| Estado | En ejecución (abierta por el orquestador el 29/11/2026) |
| Ejecutor | Claude Code, en el PC Windows del propietario |
| Revisor | Subagente `revisor` (`.claude/agents/revisor.md`) |
| Orquestador | Chat del Project FuelRoute-ES |
| Ramas | Una por incremento: `chore/phase5-tooling` (A), `phase5/cache-latency` (B), `phase5/go-button` (C), `phase5/recommended-sort` (D), `phase5/approximate-location` (E), `phase5/close` (F) |

## 2. Contexto comprobado (29/11/2026)

| Hecho | Estado |
|---|---|
| Fase 4 aprobada y cerrada por el orquestador | Verificado. Se hace efectiva al fusionar el PR #14 |
| `main` = `feae623` (PR #13), CI run 46202344483 en success | Verificado |
| PR #14 (`phase4/close-evidence`) @ `48e4f76`, CI run 46264083184 en success, todavía sin fusionar | Verificado. **Prerrequisito: fusionarlo antes de empezar A** |
| Stack: Expo SDK 58, RN 0.88, React 19.3, Jest 30; Python 3.13.15 + uv 0.12.10; Node 24.19.0 | Verificado (repo) |
| Caché: frescura de 10 min; los datos antiguos solo se sirven si falla el refresco, hasta 30 min; warm-up al arrancar; el refresco al caducar es **síncrono** | Verificado (código y re-smoke S4) |
| Refresco síncrono medido: unos 3 s el 29/11 y entre 24 y 33 s el 28/11. El warm-up completo tarda unos 2,6 s, lo que pone en duda que el parseo tarde 24–33 s | Verificado (medidas) / causa sin determinar |
| Con el backend parado: la búsqueda cercana tarda unos 30 s en dar el error de conexión; la manual, unos 15 s (R16) | Verificado (re-smoke S5) |
| La línea INFO «cache warm-up completed» no se ve con el comando documentado | Verificado (re-smoke S1) |
| `.claude/agents/revisor.md` es genérico: habla de PDF y de «vender o publicar» | Verificado |

**Decisiones vigentes:** ADR M-001..M-006 (en `PROJECT_CONTEXT.md`; M-004 = Google Maps mediante enlace), ADR-001, ADR-002 (iOS como plataforma prioritaria) y las decisiones del orquestador del 29/11 (`05-report.md` §5 y §9).

**Decisiones nuevas de este brief:**
1. **Regla de merge.** Los PR que cambian código solo se fusionan después de la revisión del `revisor` y, si tocan la app o el backend, de una comprobación en el iPhone. El ejecutor solo puede fusionar los PR `chore/` de CI o dependencias con CI verde y autorización expresa del propietario en ese PR.
2. **Orden por defecto de los resultados: «Recomendado».** Usa el coste efectivo cuando hay litros y consumo. Si no, usa el precio, y la interfaz explica qué criterio se ha aplicado.
3. **«Ir»** usa siempre la URL universal de Google Maps (ver C).

El propietario puede vetar cualquiera de las tres.

No hay ningún gasto autorizado.

## 3. Objetivo

Que en `main` el **flujo funcional completo del MVP** funcione en el iPhone con datos reales:

configurar el vehículo → buscar cerca o por municipio → ordenar (incluido «Recomendado») → ver el detalle → **«Ir» abre Google Maps con destino a la estación**

Además, búsquedas sin esperas evitables y errores rápidos y claros. El backend sigue en la LAN; el alojamiento no entra en esta fase.

## 4. Alcance por incrementos (en este orden; un PR por incremento)

### A. `chore/phase5-tooling`

1. **Adaptar `.claude/agents/revisor.md` al proyecto.**
   - Entrada: el brief y el PR o diff que se revisan.
   - Debe leer `AGENTS.md`.
   - Debe ejecutar `scripts/check.ps1` o las suites afectadas.
   - Debe revisar:
     - alcance;
     - dependencias;
     - casos límite (nulos, coordenadas, costes, ranking, caché, errores, timeouts);
     - privacidad (coordenadas en logs y en Git, `.env*`);
     - coherencia con los ADR.
   - Debe clasificar los hallazgos en Bloqueante / Corregir antes de cierre / Limitación aceptable / Nota, con archivo:línea y la evidencia.
   - Debe decir qué ejecutó y qué no.
   - No modifica archivos.
2. **Dependabot** (`.github/dependabot.yml`) para `mobile/` (npm), `backend/` (comprobando qué ecosistema admite Dependabot hoy para `uv.lock`) y `github-actions`.
   - Frecuencia semanal, con las actualizaciones agrupadas por ecosistema y un límite de PR abiertos.
   - Las actualizaciones *major* y los cambios de SDK de Expo, ignorados. Se tratan a mano.
3. **CI programada.** Añade a `ci.yml` un `schedule` semanal sobre `main`, más `workflow_dispatch`, con los mismos jobs. Así se detecta la deriva de `expo install --check` y `npm audit` antes de que bloquee un PR (R12).
4. Incluye `docs/phases/06-brief.md` y actualiza `docs/status.md` (fase 5 activa).

### B. `phase5/cache-latency`: robustez y latencia (lógica crítica)

1. **Medir antes de cambiar.**
   - Instrumenta el proveedor y la caché con logs estructurados de nivel INFO: `download_ms`, `parse_ms`, número de estaciones, estado de caché (HIT/MISS/REFRESHED/STALE) y tamaño del payload.
   - Sin coordenadas, sin IP y sin parámetros de consulta.
   - Configura el logging para que esas líneas, y la del warm-up, se vean con el comando documentado de uvicorn.
   - Haz **3 mediciones reales** contra MITECO (en frío y tras caducar la caché) y regístralas en el PR.
2. **ADR-003: política de datos antiguos** (`docs/decisions/003-politica-datos-antiguos.md`).
   - Opción recomendada: *stale-while-revalidate*.
     - Si la entrada está caducada pero tiene menos de `max_stale_age` (30 min), se sirve al momento marcada como STALE y se lanza **un solo** refresco en segundo plano (single-flight).
     - Si supera `max_stale_age`, el refresco es síncrono.
     - Si el refresco falla, se mantiene la entrada que había.
   - El indicador de frescura sigue siendo veraz.
   - Recoge las alternativas (refresco periódico, refresco síncrono actual) y sus consecuencias.
   - Si la medición del punto 1 muestra que el parseo es un cuello de botella real (más de 2 s), propón también una optimización acotada. No la implementes sin aprobación.
3. **Implementar el ADR-003** en `backend/fuelroute/providers/cache.py`, con el reloj y el ejecutor de refresco inyectables para los tests. Tests mínimos:
   - Dato fresco → HIT.
   - Caducado pero dentro de `max_stale_age` → STALE inmediato + un refresco.
   - N peticiones concurrentes sobre una entrada caducada → **1** refresco.
   - Refresco fallido → se conserva la entrada.
   - Más allá de `max_stale_age` → refresco síncrono y, si falla, el error público vigente.
   - El warm-up no provoca descargas duplicadas.
4. **H2 y R16: errores rápidos y distinguibles.**
   - Primero diagnostica por qué un backend parado tarda unos 30 s: ¿el firewall de Windows descarta los paquetes en silencio o hay un RST? Pega la evidencia.
   - Después implementa la solución que propongas y apruebe el propietario. Por ejemplo, una comprobación previa de `/health` con timeout corto antes de la búsqueda cercana, manteniendo el timeout largo solo cuando el backend responde.
   - Los mensajes de «no se puede conectar» y «tarda demasiado» deben ser distintos y no deben mostrar URL ni traza.
   - Tests con un `fetch` falso para los casos: inaccesible, lento, timeout y abortado por el usuario.

### C. `phase5/go-button`: botón «Ir»

1. **Función pura** `buildGoogleMapsDirectionsUrl(station)` que devuelva `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lon>&travelmode=driving`.
   - Coordenadas de la **estación** con punto decimal y precisión fija.
   - **Nunca** incluye la ubicación del usuario.
   - Coordenadas ausentes o inválidas → `null` y el botón deshabilitado con explicación.
   - Tests: precisión, signos, límites, valores nulos, NaN e Infinity, y que no se cuele nada del usuario.
2. **Botón «Ir»** en las tarjetas de resultados (cercana y manual) y en el detalle. Usa `Linking.openURL`, con manejo de errores y un mensaje apto para el usuario si falla. Tests de componente.
3. **Documentación.** Actualiza `PROJECT_CONTEXT.md` (implementación de M-004 en iOS: la URL universal abre la app de Google Maps si está instalada y, si no, la web; no hace falta `LSApplicationQueriesSchemes`) y el README.

### D. `phase5/recommended-sort`: orden «Recomendado»

1. **Backend:** `sort_by=recommended` en `/stations/nearby`.
   - Con litros y consumo, ordena por `estimated_effective_cost`; si no, por precio.
   - Desempates deterministas: después, por distancia y por `station.id`.
   - La respuesta indica qué criterio se aplicó, por ejemplo `applied_sort: "effective_cost" | "price"`.
   - Tests de contrato y de desempates.
2. **Móvil:**
   - «Recomendado» es el orden por defecto y la primera opción.
   - Un texto breve explica el criterio aplicado («Menor coste estimado total, incluido el desplazamiento en línea recta» o «Más barata por litro: indica litros y consumo para tener en cuenta el desplazamiento»).
   - Los demás órdenes se mantienen.
   - Tests.
3. **Documentación:** README y `PROJECT_CONTEXT.md` (decisiones de la fase 5).

### E. `phase5/approximate-location`: aviso de ubicación aproximada (H3)

1. Detecta la ubicación aproximada usando lo que ofrezca `expo-location` en SDK 58. Comprueba la API en la documentación versionada (`mobile/AGENTS.md`). Por ejemplo, la precisión de iOS en la respuesta de permisos y/o `coords.accuracy` por encima de un umbral justificado.
2. Muestra un aviso en los resultados cercanos: «Tu ubicación es aproximada: las distancias pueden variar varios km». Sin bloquear la búsqueda.
3. Tests de la lógica de detección y del aviso.

### F. `phase5/close`: smoke final e informe

1. **Smoke en el iPhone sobre el SHA final de `main`**, con la skill `ios-smoke-record`. Pasos:
   - E1–E13 de `docs/phase4-smoke.md`.
   - G1: «Ir» desde un resultado cercano abre Google Maps con destino a la estación.
   - G2: «Ir» desde un resultado manual y desde el detalle.
   - G3: si es posible, «Ir» sin la app de Google Maps abre la web. Si no se puede comprobar, se registra como «No ejecutado».
   - G4: «Recomendado» con litros y consumo, y sin ellos (cambia el texto explicativo).
   - G5: con la ubicación precisa desactivada aparece el aviso.
   - G6: con el backend parado aparece el error de conexión en ≤ 6 s; tras arrancarlo, el reintento funciona.
   - G7: tras 11 min o más sin actividad, la búsqueda cercana responde en ≤ 3 s. El log muestra STALE + refresco en segundo plano.
2. `docs/phases/06-report.md` con la tabla criterio → evidencia → estado, el `06-review.md` del `revisor` para B, C, D y E, y `docs/status.md`.

## 5. Fuera de alcance

- Alojamiento del backend, HTTPS público, túneles, EAS Build, EAS Update, Apple Developer Program y cualquier gasto.
- Navegación propia, API de rutas, Apple Maps y elegir aplicación de mapas.
- Dashboard nacional (fase 6).
- Reserva configurable, radio persistido, `near_limit`, varios vehículos y ahorro (fase 6 o excluidos).
- Cambios de SDK de Expo.
- Renumerar los ADR.
- Optimizar el parser sin aprobación.
- Hooks, servidores MCP o subagentes nuevos.

## 6. Archivos y áreas previsibles

Antes de tocar nada, confirma la estructura real.

- **A:** `.claude/agents/revisor.md`, `.github/dependabot.yml`, `.github/workflows/ci.yml`, `docs/`.
- **B:** `backend/app.py`, `backend/fuelroute/providers/{cache.py,miteco/provider.py}`, tests del backend, `mobile/src/api/{http.ts,client.ts,userMessage.ts,nearbyUserMessage.ts}`, tests móviles, `docs/decisions/003-*`, README.
- **C:** `mobile/src/` (nueva utilidad de navegación, `components/`, `app/results.tsx`, `manual-results.tsx`, `station.tsx`, `manual-station.tsx`), tests, `PROJECT_CONTEXT.md`, README.
- **D:** `backend/fuelroute/{api.py,services/personalized_nearby.py}`, tests, `mobile/src/app/results.tsx`, `mobile/src/domain/nearbyQuery.ts`, DTO, tests.
- **E:** `mobile/src/location/`, `results.tsx`, tests.
- **F:** `docs/`.

## 7. Criterios de aceptación

| Nº | Criterio | Evidencia esperada |
|---|---|---|
| A1 | PR de A fusionado con CI en success | Número de PR + enlace al run |
| A2 | `revisor.md` contiene el protocolo de §4.A.1 | Diff |
| A3 | `dependabot.yml` válido para los 3 ecosistemas; *major* y SDK ignorados | Diff + la pestaña Insights → Dependency graph → Dependabot, o el primer run, sin errores de configuración |
| A4 | Existe la CI programada y se lanzó manualmente con `workflow_dispatch` sobre `main` con éxito | Enlace al run con evento `workflow_dispatch` |
| B1 | Las 3 mediciones reales de `download_ms` y `parse_ms` están registradas y el log no contiene coordenadas, IP ni parámetros de consulta | Líneas de log pegadas en el PR |
| B2 | ADR-003 aceptado, con alternativas y consecuencias | `docs/decisions/003-*.md` |
| B3 | Tests del §4.B.3 en verde, incluido el de concurrencia con **1** refresco | Nombres de los tests + run de CI |
| B4 | Diagnóstico de R16 documentado con evidencia | Sección en el PR |
| B5 | Mensajes de inaccesible y timeout distintos, con sus tests | Tests + diff |
| C1 | `buildGoogleMapsDirectionsUrl` probado (precisión, límites, nulos, NaN/Infinity, sin datos del usuario) | Tests |
| C2 | «Ir» presente en los resultados cercanos y manuales y en el detalle, con su manejo de error | Tests de componente |
| D1 | `sort_by=recommended` con criterio aplicado expuesto y desempates deterministas | Tests de contrato |
| D2 | «Recomendado» por defecto en el móvil, con el texto explicativo según el criterio | Tests |
| E1 | La detección de ubicación aproximada y su aviso están probados | Tests |
| F1 | CI en success en el SHA final de cada PR; los PR de código tienen revisión del `revisor` sin bloqueantes abiertos | Runs + `06-review.md` |
| F2 | E1–E13 y G1, G2, G4, G5, G6 y G7 en PASS en el iPhone sobre el SHA final de `main`; G3 en PASS o «No ejecutado» justificado | Tabla en `docs/phase4-smoke.md` o `docs/phase5-smoke.md` con fecha, versiones y SHA |
| F3 | `06-report.md` y `docs/status.md` actualizados, con la correspondencia completa | Diff |

## 8. Validación

- `scripts/check.ps1` en local.
- CI sobre el SHA final de cada PR.
- Revisión del `revisor` antes del merge en B, C, D y E.
- Comprobación puntual en el iPhone antes del merge cuando el PR cambie la app o el backend.
- Smoke completo en F.
- Un estado desconocido nunca cuenta como aprobado.

## 9. Riesgos

- **Concurrencia en la caché (B):** condiciones de carrera, refrescos duplicados, hilos que no terminan o fallos que se pierden en silencio. Es la lógica más delicada de la fase.
- **El indicador de frescura** puede quedar incoherente al servir datos antiguos.
- **Latencia variable de MITECO.**
- **Firewall y perfil de red de Windows** (R16).
- **`Linking.openURL` y la URL universal en Expo Go:** puede abrir Safari en lugar de la app; registrar qué ocurre.
- **API de precisión de `expo-location` en SDK 58:** sin verificar todavía.
- **Dependabot:** ruido de PR y compatibilidad con `uv.lock`.
- **Privacidad:** el destino de Google Maps son las coordenadas de la estación; nunca hay que enviar la ubicación del usuario.

## 10. Agente, modelo y esfuerzo

| Trabajo | Modelo (Claude Code) | Esfuerzo | Por qué |
|---|---|---|---|
| A, C, D, E y F | Claude Sonnet 5.5 | Medio | Cambios acotados con tests claros |
| B | **Claude Opus 5.5** | Alto | Concurrencia, política de caché y diagnóstico de red: la lógica más crítica |
| `revisor` en B | Ejecutar con `opus` (ajusta `model` en la invocación o en la definición) | Alto | Revisión de alto riesgo; el orquestador hará además una revisión profunda del diff |
| `revisor` en C, D y E | `sonnet` | Medio | Riesgo moderado |

Usa *plan mode* al empezar cada incremento.

## 11. Reglas fijas para el ejecutor

- Incrementos pequeños: un PR por incremento, en borrador desde el primer commit.
- No hagas merge salvo lo que permite la regla de merge del §2. No hagas force push ni cambies la configuración remota.
- No hagas refactors fuera del alcance. No añadas dependencias sin justificarlo en el plan y sin aprobación del propietario.
- No versiones secretos, `.env.local`, IP de la LAN ni coordenadas personales. Al pegar logs, tapa `lat`/`lon` y las IP.
- Copia la salida real de los comandos. Lo que no se ejecutó se marca «No ejecutado».
- Ante una decisión de alcance o arquitectura, para y pregunta.

## 12. Entrega al orquestador

El propietario avisa con «PR #N listo» (en especial el de B, que el orquestador revisa a fondo) o con «fase 5 lista para cierre». El orquestador lee la evidencia en GitHub. En el chat solo se pega lo que no esté allí.
