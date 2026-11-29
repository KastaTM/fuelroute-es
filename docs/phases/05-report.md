# Informe 05 — Fase 4 | Cierre del MVP móvil (iOS) + flujo de agentes v2

| Campo | Valor |
|---|---|
| Brief | [05-brief.md](05-brief.md) |
| Ejecutor | Claude Code (Claude Opus 5.5) |
| Fecha | 2026-11-28 |
| `main` al cierre del informe | `ec1fe03` (squash del PR #7) más el PR de este informe |
| Estado propuesto | Lista para revisión del orquestador. H1 y H4 corregidos (PR #11). Revisión del PR #7 hecha ([05-review.md](05-review.md)); R1 corregido (PR #13). Pendiente solo la decisión del orquestador sobre las desviaciones del MVP (§5) |

## 1. Resumen

- El código de la fase 4 está en `main` con CI verde ([PR #7](https://github.com/KastaTM/fuelroute-es/pull/7)), migrado a Expo SDK 58 y con la documentación adaptada a iOS.
- El smoke en un iPhone 17 físico (iOS 27.2.1, Expo Go 58.0.5), con backend en la LAN y datos reales de MITECO, da E1–E13 en PASS.
- El flujo de agentes v2 está instalado ([PR #4](https://github.com/KastaTM/fuelroute-es/pull/4)).
- La revisión independiente del PR #7 la hizo el subagente `revisor` ([05-review.md](05-review.md)): sin bloqueantes. El único hallazgo para corregir antes del cierre (R1) está corregido en el PR #13.

## 2. Cambios de orden y de proceso respecto al brief

Todos fueron aprobados por el propietario en el chat de Claude Code el 2026-11-28.

| Cambio | Motivo |
|---|---|
| **Incremento A0** ([PR #5](https://github.com/KastaTM/fuelroute-es/pull/5), parches de Expo SDK 57 en `main`), como excepción a la regla de dependencias | Los jobs `mobile` (`expo install --check`) y `security` (`npm audit`: 1 crítica y 4 altas) fallaban en `main` por deriva de dependencias |
| **C antes de B**, como PR contra `phase4/mobile-mvp` ([PR #6](https://github.com/KastaTM/fuelroute-es/pull/6)) | Expo Go del iPhone solo admite SDK 58. Además, con SDK 57 `phase4` no pasaba `npm ci` (`ERESOLVE`: `expo-router` 57.0.32 arrastra `react-native-reanimated` 4.8.0) ni `security` (`decode-uri-component` a través de `expo-router` 57) |
| **El ejecutor revisa y fusiona los PR de CI/CD** | Instrucción del propietario. Los PR #5 y #6 los fusionó el ejecutor; el #6, sin revisión de Codex. Los PR contra `main` desde ramas con `.claude/settings.json` (#4, #7) los fusionó el propietario, porque la regla `deny` bloquea `gh pr merge` y no se ha modificado |
| **PR #7 fusionado antes del smoke y de la revisión independiente** | Decisión del propietario. El smoke se hizo después, sobre `ec1fe03`, y la revisión, en [05-review.md](05-review.md) |

## 3. Criterios de aceptación

| Nº | Criterio | Evidencia | Estado |
|---|---|---|---|
| A1 | PR de A fusionado con CI en success | PR #4 → `a800aaf`; CI de `main` [run 46156846435](https://github.com/KastaTM/fuelroute-es/actions/runs/46156846435) en success | Verificado |
| A2 | Una sesión nueva de Claude Code carga `AGENTS.md` | 2026-11-29: el panel **Memoria** (`/memory`) de una sesión de Claude Code abierta por el propietario en el repo muestra «Instrucciones del proyecto · `C:\Projects\fuelroute-es\AGENTS.md` · 62 líneas · leído al iniciar la sesión», con el contenido de `AGENTS.md` (primera línea `# AGENTS.md — FuelRoute ES`). El 28/11 no se pudo comprobar porque la CLI no tenía sesión iniciada | Verificado |
| A3 | `scripts/check.ps1` con código 0 | Salida en el PR #4: 12/12 Verificado, `LASTEXITCODE=0` | Verificado |
| A4 | `/quality-gates` produce la tabla con salida real | Tabla pegada en el PR #4 | Verificado |
| A5 | `deny` bloquea el force push | Denegaciones reales en Bash y PowerShell con `--dry-run`, pegadas en el PR #4 | Verificado |
| A6 | El diff de A no toca dependencias, `backend/` ni `mobile/src/` | `git diff --stat` en el PR #4: 10 archivos de documentación y configuración | Verificado |
| B1 | PR de la fase 4 contra `main`, con plantilla y actualizado con `main` | PR #7; merge de `main` en `e913b15`; SHA final `2ea01f4` | Verificado |
| B2 | CI del SHA final: `backend`, `mobile` y `security` en success | [run 46163034924](https://github.com/KastaTM/fuelroute-es/actions/runs/46163034924) | Verificado |
| B3 | El log del job `mobile` muestra los exports de Android e iOS | Paso «Export iOS bundle»: `iOS Bundled 13895ms … (1169 modules)` · `Exported: dist`, además de `npm run bundle` (Android) | Verificado |
| B4 | ADR 002 aceptado; README, `PROJECT_CONTEXT.md` y smoke reflejan iOS | `docs/decisions/002-ios-plataforma-prioritaria.md`, `README.md` («Ejecución en iPhone»), `PROJECT_CONTEXT.md` (decisiones de la fase 4), `docs/phase4-smoke.md` | Verificado |
| B5 | Sin `.env.local` ni IP personal versionados | `git ls-files` solo devuelve `mobile/.env.example`; `git grep` de IPs privadas solo encuentra `10.0.2.2` y patrones de ejemplo; job `security` en success | Verificado |
| B6 | Compatibilidad de Expo Go registrada | iPhone 17, iOS 27.2.1, Expo Go 58.0.5 (admite SDK 58.0.0). SDK 57: incompatible («The installed version of Expo Go is for SDK 58.0.0»). SDK 58: la app abre | Verificado |
| C1 | PR separado; `expo install --check` y `expo-doctor` sin errores; CI verde; sin cambios funcionales | PR #6: `Dependencies are up to date`, `20/20 checks passed`, [run 46161756267](https://github.com/KastaTM/fuelroute-es/actions/runs/46161756267) en success; solo `package.json` y el lock (npm 8.19.2, `lockfileVersion` 2). Revisión del ejecutor en lugar de Codex | Verificado (sin Codex) |
| D1 | E1–E13 en PASS en el iPhone | [`docs/phase4-smoke.md`](../phase4-smoke.md), sobre `ec1fe03`, el 2026-11-28. E5, E11 y E12 en PASS con hallazgos u observaciones. Re-smoke parcial sobre `feae623` el 2026-11-29: S3 (E5–E7), S4, S5 (E11–E12) y S6 (E13) en PASS; S1 medido (~2,6 s); S2 no reproducible; S7 no ejecutado (cubierto por test) | Verificado |
| D2 | E14, E15 y el log de uvicorn registrados | E14 y el log: hallazgos H3 y H4. E15: PASS. Línea del log tapada en el smoke | Verificado |
| E1 | Revisión independiente; cada bloqueante resuelto o escalado | [05-review.md](05-review.md): la hizo el subagente `revisor` en lugar de Codex, por decisión del propietario del 29/11/2026. Sin bloqueantes; R1 (búsqueda manual inaccesible sin vehículo) se corrigió en el PR #13 por decisión del propietario; R2, R3, R5 y R6 son limitaciones aceptadas por el orquestador (29/11) | Verificado |
| E2 | Desviaciones clasificadas y justificadas | §5 | Verificado |
| E3 | `05-report.md` y `docs/status.md` actualizados | Este informe y `docs/status.md` | Verificado |

## 4. Hallazgos del smoke

**Actualización 2026-11-29:** el propietario aprobó corregir H1 y H4, y quedan corregidos en el [PR #11](https://github.com/KastaTM/fuelroute-es/pull/11):
- H1: precalentamiento de la caché al arrancar y timeout de 30 s en la búsqueda cercana. Con la caché caliente, la primera búsqueda tarda 0,04 s.
- H4: `--no-access-log` en los comandos documentados.

Queda un margen residual de H1: el backend tarda entre 24 y 33 s en procesar el listado de MITECO, que se descarga en 1,6 s. H2 y H3 pasan a la fase 5, por decisión del orquestador del 29/11/2026. El margen residual de H1 queda como **prioridad 5.0 de la fase 5** (§9).

| ID | Hallazgo | Evidencia | Clasificación propuesta | Recomendación |
|---|---|---|---|---|
| H1 | Con el backend en marcha, la búsqueda cercana a veces da timeout («El servicio tarda demasiado en responder») y hacen falta 1–2 reintentos | E5 y E12. El cliente corta a los 10 s (`mobile/src/api/http.ts:44`); la caché del backend está fresca 10 min (`backend/fuelroute/providers/cache.py:19`). En el log solo consta la petición que terminó | **Corregir antes de cierre** (afecta al flujo principal) | Medir primero la latencia de `/stations/nearby` con la caché vacía y con la caché caliente. Según el resultado: subir el timeout solo de esa llamada, precalentar la caché al arrancar, o ambas cosas. Es un cambio pequeño y requiere aprobación |
| H2 | Con el backend caído, la búsqueda cercana muestra el mensaje de timeout y no el de conexión | E11 | Limitación aceptable | Revisarlo junto con H1, para distinguir «no se puede conectar» de «tarda demasiado» |
| H3 | Sin «Ubicación precisa», la app no avisa de que la ubicación es aproximada | E14 | Limitación aceptable para la fase 4 | Mostrar un aviso cuando iOS conceda solo ubicación aproximada, en la fase 5 o 6, porque afecta a la distancia y al alcance |
| H4 | El log de acceso de uvicorn registra `lat` y `lon` con la precisión completa y la IP del cliente | Línea tapada en `docs/phase4-smoke.md` | **Corregir antes de cierre** (privacidad: §35 «No guardar GPS histórico sin necesidad», «Minimizar datos personales») | Desactivar el log de acceso de uvicorn (`--no-access-log`) en el comando documentado, o filtrar los parámetros de consulta en `/stations/nearby`. Es un cambio pequeño y requiere aprobación |

## 5. Desviaciones del MVP (brief §4.E.2)

Solo se clasifican; no se ha implementado ninguna. El orquestador decidió el 29/11/2026 (última columna).

| Desviación | Referencia | Clasificación propuesta | Recomendación | Decisión del orquestador (29/11) |
|---|---|---|---|---|
| No existe la ordenación «Recomendado» | §5.1 (ordenaciones mínimas) y §20 («en la primera versión puede ser equivalente a `Coste efectivo`») | Requiere cambio (menor) | Añadir «Recomendado» como alias explícito de coste efectivo cuando haya litros y consumo, y explicar en la UI qué significa. Puede ir en la fase 6 si el orquestador lo acepta como limitación | **Fase 5** |
| La reserva de seguridad no es configurable en la UI (fija en el 20 % del backend) | §21 («La reserva será modificable») y §22 (persistencia de la reserva) | Limitación aceptable | El 20 % es un valor prudente. Dejar el campo y su persistencia para la fase 6 | **Limitación aceptada; fase 6** |
| Falta el estado `near_limit` | §21 (estados de alcance) | Limitación aceptable | `possibly_reachable` ya descuenta la reserva. Antes de implementarlo hay que definir el umbral de «cerca del límite», que es una decisión de producto | **Limitación aceptada; fase 6** |
| No hay varios vehículos para elegir el activo | §5.2 («al menos un vehículo guardado») | Limitación aceptable | El MVP exige al menos uno. La clave versionada `fuelroute.vehicle.v1` permite migrar más adelante | **Limitación aceptada; fase 6** |
| El radio no se guarda (fijo en 25 km) | §22 (persistencia del «radio favorito») | Limitación aceptable | Se muestra en resultados («Radio de búsqueda: 25 km en línea recta»). Dejar el selector y su persistencia para la fase 6 | **Limitación aceptada; fase 6** |
| No se calcula ahorro | §7 (indicador de ahorro) | Limitación aceptable (decisión vigente) | La decisión de la fase 3 lo excluye hasta que haya una referencia de comparación definida. Se mantiene | **Excluido** |

## 6. Incidencias

- **Deriva de dependencias en `main`**, resuelta en el PR #5: `expo install --check` y `npm audit` fallaron sin cambios en el código.
- **npm 8.19.2 devuelve exit 0 en `npm audit --package-lock-only` aunque haya avisos críticos;** npm 11 (el de la CI) devuelve 1. El audit se valida con npm 11 o en la CI.
- **SDK 57 no se podía instalar con limpieza** después de sus últimos parches (`ERESOLVE` de `react-native-reanimated`). Se resolvió con el PR #6 (SDK 58).
- **Migración a SDK 58:** `expo install expo@^58.0.0 --fix` falló con `ERESOLVE` (peer opcional `expo-symbols`). Se resolvió regenerando el lock desde cero.
- **Expo Go en iOS** exige la misma cuenta en Expo Go y en Expo CLI (`npx expo login`).
- **Con el comando documentado, la línea «cache warm-up completed» no se ve:** se escribe a nivel INFO con el logger `app`, que uvicorn no configura. En el re-smoke se usó un wrapper con `logging.basicConfig(level=logging.INFO)`. Arreglarlo exige tocar código y queda para la fase 5.
- **Al arrancar, `expo start` reescribe `mobile/tsconfig.json`** (añade `include` para las rutas tipadas). No se ha versionado; está documentado en el README.
- **La regla `deny` de `gh pr merge` solo actúa en las ramas que contienen `.claude/settings.json`.** El PR #5 se fusionó desde una rama que todavía no lo tenía, a petición del propietario.
- **En el PC, la red tenía el perfil «Público» en Windows.** El propietario la cambió a «Privado» para el smoke. El backend se probó en la IP de la LAN, que no se ha registrado.

## 7. Riesgos

- **Expo Go y el SDK:** cuando Expo publique un SDK nuevo, el iPhone dejará de abrir el proyecto hasta que se actualice ([ADR-002](../decisions/002-ios-plataforma-prioritaria.md)).
- **MITECO:** H1 indica que la latencia en frío puede superar el timeout del cliente.
- **La revisión del PR #7 se hizo después del merge:** R1 se corrigió con un PR posterior sobre `main` (#13).
- **Avisos moderados de npm** (`glob` y `minimatch`, a través de `@expo/*`) sin corrección compatible con SDK 58.

## 8. Deuda técnica

- Decidir si se versiona el `include` que añade Expo en `mobile/tsconfig.json`.
- npm 8.19.2 en el entorno local frente a npm 11 en la CI: fallos silenciosos del audit en local.
- Sin Dependabot (fuera de alcance; irá en un PR posterior).
- El margen residual de H1 pasó a §9 como prioridad 5.0 de la fase 5 (decisión del orquestador del 29/11/2026).

## 9. Prerrequisitos para la fase 5 en iOS

- **Google Maps y el botón «Ir»:** en iOS, Google Maps puede no estar instalado. Hay que declarar `LSApplicationQueriesSchemes` (`comgooglemaps`) en `app.json` (`ios.infoPlist`) y prever un fallback a la URL web de Google Maps o a Apple Maps. En Expo Go no se pueden probar esquemas propios declarados; habrá que validar con `Linking.canOpenURL` y el fallback.
- **Prioridad 5.0: margen residual de H1.** El refresco de la caché es síncrono al caducar (10 min de frescura, `backend/fuelroute/providers/cache.py:19`), así que tras 10 min de inactividad la primera búsqueda cercana espera a que se descargue y procese el listado de MITECO, sin margen si MITECO va lento. **Mediciones:** el 28/11, entre 24 y 33 s (al borde del timeout de 30 s del cliente). El 29/11, en el re-smoke S4 sobre `feae623`, tras 17 min sin actividad: ~3 s, con resultados y sin reintentos (el log confirma la descarga síncrona provocada por la búsqueda). El tiempo depende de la latencia de MITECO, así que el riesgo se mantiene. Opciones: refresco en segundo plano antes de que caduque o servir el dato stale mientras se refresca, y optimizar el parser.
- **Fase 5, decididas por el orquestador el 29/11/2026:** ordenación «Recomendado» (§5), H2 (distinguir el mensaje de conexión del de timeout) y H3 (aviso de ubicación aproximada).
- **H1 y H4** corregidos en el PR #11.
- **Uso fuera de casa:** decidir dónde se aloja el backend. Hoy solo funciona en la LAN. Una build propia exigiría HTTPS (ATS) y Apple Developer Program, que no están autorizados.
- **R1** (búsqueda manual sin vehículo) corregido en el PR #13.
