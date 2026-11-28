# Brief 05 — Fase 4 | Cierre del MVP móvil (iOS) + flujo de agentes v2

> **Para Claude Code.** Este archivo ya está en `docs/phases/05-brief.md`, todavía sin commitear. Lo dejó ahí el orquestador.
> - Inclúyelo tal cual en el primer PR (incremento A). No lo modifiques sin aprobación del propietario.
> - Empieza por el incremento A en *plan mode*: presenta el plan y espera la aprobación del propietario.

## 1. Identificación

| Campo | Valor |
|---|---|
| Fase | 4 — MVP móvil, cierre |
| Brief | 05 |
| Estado | En ejecución |
| Ejecutor | Claude Code, en el PC Windows del propietario |
| Revisor independiente | Codex |
| Orquestador | Chat de Claude del Project FuelRoute-ES |
| Ramas | `chore/agent-workflow` (A) · `phase4/mobile-mvp` (B) · `chore/expo-sdk-58` (C, condicional) |

## 2. Contexto comprobado (28/11/2026)

| Hecho | Estado |
|---|---|
| `main` = `5194634` (squash del PR #3) | Verificado (API de GitHub) |
| CI de `main`, run 36316953381, en success | Verificado |
| `main` protegida: checks `backend`, `mobile` y `security`; se exige rama actualizada; 0 aprobaciones | Verificado |
| `phase4/mobile-mvp` con HEAD `1a98cc7`, 7 commits (incrementos 4.1–4.7), unas 9.300 líneas | Observado en local |
| `phase4/mobile-mvp` en el remoto | Pendiente: el propietario hace el push |
| PR y CI de la fase 4 | No ejecutado |
| Smoke manual (`docs/phase4-smoke.md`) | No ejecutado |
| ¿Abre el Expo Go de la App Store el proyecto SDK 57? | Pendiente (lo comprueba el propietario). SDK 58 salió el 15/10/2026 y el nuevo Expo Go solo admitirá SDK 58 |

**Decisiones vigentes.** Están en `PROJECT_CONTEXT.md` (§45, decisiones de las fases 3 y 4), `docs/decisions/` y el README. Hay dos decisiones nuevas, aprobadas el 28/11/2026, que deben quedar documentadas en esta fase:
1. **iOS es la plataforma prioritaria.**
   - Android sigue siendo compatible, pero no se valida en un dispositivo físico.
   - La validación física se hace en el iPhone del propietario con Expo Go.
   - El smoke en Android Emulator pasa a ser opcional.
   - No hay Mac, así que tampoco hay iOS Simulator.
2. **Flujo de agentes v2.**
   - El orquestador está en Claude (chat del Project).
   - Claude Code es el ejecutor con acceso al repositorio.
   - Codex es el revisor independiente.
   - Ya no hay chats de fase.
   - La evidencia vive en GitHub (PR, CI y `docs/phases/`).

No hay ningún gasto autorizado: ni Apple Developer Program, ni EAS de pago, ni alojamiento.

## 3. Objetivo

Dejar la fase 4 lista para su cierre formal. Eso significa:
- El código de la fase 4 está integrado en un PR con CI verde.
- La documentación está adaptada a iOS.
- El flujo completo está validado en el iPhone físico con backend y MITECO reales.
- El flujo de trabajo v2 está instalado en el repositorio.

## 4. Alcance por incrementos (en este orden)

### A. `chore/agent-workflow`: PR pequeño contra `main`, antes que nada

1. **`AGENTS.md` en la raíz.** Es la única fuente de instrucciones para los agentes: Claude Code lo lee de forma nativa y Codex también. Debe ser breve y contener:
   - Las rutas que hay que leer: `PROJECT_CONTEXT.md`, README, `docs/decisions/`, `docs/phases/`.
   - Los comandos exactos de validación, idénticos a los de CI y el README.
   - Las reglas fijas de la sección 11 de este brief.
   - El vocabulario de estados: Verificado / Fallido / No ejecutado / Pendiente / No aplicable.
   - Las reglas de privacidad: nada de IP de la LAN, coordenadas, `.env*` ni secretos en Git o en los logs.
   - Que iOS es la plataforma prioritaria.
   - No modifiques `mobile/AGENTS.md` (lo generó Expo).
2. **`scripts/check.ps1`.**
   - Ejecuta en orden los mismos pasos que los jobs `backend` y `mobile` de CI.
   - Se para en el primer fallo y devuelve un código de salida distinto de 0.
   - Al final imprime un resumen con el estado de cada paso.
   - Admite `-Only backend` o `-Only mobile`.
3. **`.claude/skills/quality-gates/SKILL.md`.**
   - Ejecuta `scripts/check.ps1`.
   - Devuelve una tabla con cada paso, su estado y la salida real (las últimas líneas cuando falle).
   - Nunca marca PASS sin haber visto la salida.
4. **`.claude/skills/ios-smoke-record/SKILL.md`.**
   - Guía el registro del smoke en el iPhone, paso a paso, usando la tabla de la sección 4.D.
   - Pide al propietario lo observado, sin inventarlo.
   - Escribe en `docs/phase4-smoke.md` sin IP ni coordenadas exactas.
5. **`.claude/settings.json` con permisos del proyecto.**
   - Denegar: `git push --force` y sus variantes, `git merge` hacia `main`, `gh pr merge` y la lectura de `.env`, `.env.*` y `mobile/.env.local`.
   - Comprueba la sintaxis con la [documentación de permisos](https://code.claude.com/docs/en/permissions) y enlaza la página en el PR.
   - Nada de `allow` amplios.
6. **`docs/phases/README.md`.** Describe la convención: `NN-brief.md`, `NN-report.md` y `NN-review.md`. Incluye además `docs/phases/05-brief.md` (este archivo).
7. **`docs/status.md`.** Registro de estado con la estructura del orquestador (PROYECTO, FASE ACTIVA, …, PRÓXIMA ACCIÓN), solo con hechos verificados de la sección 2.
8. **Documentación de gobierno.**
   - `docs/governance.md`: nombres de rama reales (`phaseN/*` y `chore/*`) y el flujo v2.
   - `PROJECT_CONTEXT.md`: actualiza solo las secciones de metodología (§31, §33, §42 y §45, puntos 1–5) para reflejar el flujo v2. No toques las decisiones de producto.

### B. `phase4/mobile-mvp`: PR contra `main`

1. **Push y PR en borrador** con la plantilla del repo. Después de fusionar A, actualiza la rama con `main` mediante merge (no rebase ni force push).
2. **`docs/decisions/002-ios-plataforma-prioritaria.md`.**
   - Usa la plantilla `000-template.md`, estado aceptado, fecha 2026-11-28.
   - Alternativas: Android, iOS, ambas.
   - Consecuencias:
     - Expo Go y el desfase de versiones de SDK.
     - Sin iOS Simulator.
     - Una build instalable requiere Apple Developer Program (el gasto no está decidido).
     - ATS exige HTTPS en las builds.
     - Fase 5: Google Maps puede no estar instalado, hay que declarar los esquemas consultados y prever fallback web.
3. **Documentación.**
   - `PROJECT_CONTEXT.md`: actualiza las decisiones operativas de la fase 4.
   - README: sección «Ejecución en iPhone»:
     - Login en Expo CLI y en Expo Go.
     - Misma Wi‑Fi.
     - Permiso de «Red local».
     - Backend escuchando en la IP de la LAN, solo en redes privadas.
     - Comprobar `/health` desde Safari.
   - `docs/phase4-smoke.md`: sección iPhone obligatoria; la de Android pasa a ser opcional.
4. **CI.** Añade al job `mobile` el bundle iOS (`expo export --platform ios`) sin quitar el de Android. Si falla en Linux, informa con la salida real; no lo sortees.

### C. Condicional: `chore/expo-sdk-58`

Solo si Expo Go no abre SDK 57.
- PR separado, después de fusionar B.
- Sigue las guías oficiales de actualización 57→58, incluida la de Expo Router.
- Ejecuta `npx expo install --fix` y `npx expo-doctor`.
- Regenera los lockfiles indicando la versión de npm que usaste.
- Sin cambios funcionales.

### D. Smoke en el iPhone físico, sobre el SHA indicado en la tabla

| Nº | Paso |
|---|---|
| E1 | La app arranca en Expo Go |
| E2 | Crear el vehículo con un combustible del catálogo, editarlo, cerrar Expo Go del todo, reabrir: el vehículo sigue ahí |
| E3 | Inicio muestra el vehículo; autonomía y litros son opcionales y aceptan valores válidos |
| E4 | Aparece la explicación antes del permiso; se concede «Al usarse la app» |
| E5 | Búsqueda cercana con GPS real: aparece el loading y luego estaciones reales |
| E6 | Cada resultado muestra precio, distancia «en línea recta», estado de alcance según la autonomía y costes cuando proceden |
| E7 | Se puede ordenar por distancia, por precio y por coste efectivo |
| E8 | Al ir a Detalle y volver se conservan la lista y el orden, sin volver a pedir GPS |
| E9 | Búsqueda manual por provincia, municipio y combustible sin GPS; al cambiar de provincia se invalida el municipio |
| E10 | Los resultados manuales no muestran distancia, alcance ni costes; Detalle y volver funcionan |
| E11 | Con el backend detenido aparece un error de conexión seguro (ni «sin resultados», ni URL, ni traza) |
| E12 | Al reiniciar el backend, el reintento recupera el flujo |
| E13 | Con el permiso revocado y denegado aparece «Buscar por municipio», que abre la búsqueda manual sin pedir GPS |
| E14 | Con la Ubicación precisa desactivada, anotar el comportamiento. Si no hay aviso, es un hallazgo: no se corrige sin aprobación |
| E15 | Con la fuente del sistema grande, anotar problemas de legibilidad |

Adicional: comprueba si el log de acceso de uvicorn registra `lat`/`lon` de `/stations/nearby`. Pega una línea con los valores tapados.

### E. Revisión y cierre

1. **Revisión independiente con Codex** del PR de B (y del de C, si existe). Prompt de referencia para el propietario:
   > «Revisa el PR #N de KastaTM/fuelroute-es contra docs/phases/05-brief.md. No modifiques código. Devuelve los hallazgos por severidad (Bloqueante / Corregir antes de cierre / Limitación aceptable / Nota) con archivo:línea y evidencia. Fíjate en el alcance, las dependencias, los casos límite (nulos, coordenadas, costes, ranking, caché, errores), la privacidad y la coherencia con PROJECT_CONTEXT.md.»

   La revisión se guarda en `docs/phases/05-review.md`, o como comentario del PR si Codex tiene acceso a GitHub.
2. **Desviaciones del MVP.** Clasifícalas (limitación aceptable o requiere cambio) con una recomendación, sin implementarlas:
   - No existe la ordenación «Recomendado».
   - La reserva no es configurable en la UI.
   - Falta `near_limit`.
   - No hay varios vehículos para elegir el activo.
   - El radio no se guarda.
   - No se calcula ahorro.
3. **`docs/phases/05-report.md`.** Tabla criterio → evidencia → estado, con incidencias, riesgos, deuda técnica y los prerrequisitos para la fase 5 en iOS. Actualiza también `docs/status.md`.

## 5. Fuera de alcance

- Google Maps y el botón «Ir» (fase 5).
- Alojamiento, HTTPS público, EAS Build, Apple Developer Program y cualquier gasto.
- Nuevas funcionalidades e implementar las desviaciones de E2.
- Refactors fuera de alcance. Renumerar los ADR.
- Validación en Android físico.
- Dependabot: irá en un PR posterior.
- Actualizar el SDK fuera de la condición C.
- Hooks de Claude Code, servidores MCP y subagentes adicionales.

## 6. Archivos y áreas previsibles

Antes de tocar nada, confirma la estructura real.
- **A:** `AGENTS.md`, `scripts/`, `.claude/`, `docs/phases/`, `docs/status.md`, `docs/governance.md`, `PROJECT_CONTEXT.md` (solo metodología).
- **B:** `docs/decisions/`, `README.md`, `PROJECT_CONTEXT.md`, `docs/phase4-smoke.md`, `.github/workflows/ci.yml`.
- **C:** `mobile/package.json`, `mobile/package-lock.json`, `mobile/app.json` y lo que exijan las guías oficiales.
- **No se toca en A ni en B:** `backend/` y `mobile/src/`, salvo que un fallo de CI lo exija y el propietario lo apruebe.

## 7. Criterios de aceptación

| Nº | Criterio | Evidencia esperada |
|---|---|---|
| A1 | PR de A fusionado, con CI en success sobre su SHA final | Número del PR + enlace al run |
| A2 | Una sesión nueva de Claude Code carga `AGENTS.md` | Línea de arranque `AGENTS.md loaded…` o equivalente, pegada en el PR |
| A3 | `scripts/check.ps1` termina con código 0 en Windows | Salida real + `$LASTEXITCODE` |
| A4 | `/quality-gates` produce la tabla de estados con salida real | Salida pegada en el PR |
| A5 | Las reglas `deny` bloquean un intento de force push | Mensaje de denegación pegado |
| A6 | El diff de A no toca dependencias, `backend/` ni `mobile/src/` | Captura o texto de `git diff --stat main...` |
| B1 | PR de la fase 4 abierto contra `main`, con plantilla y actualizado con `main` | Número del PR + SHA |
| B2 | CI del SHA final: `backend`, `mobile` y `security` en success | Enlace al run |
| B3 | El log del job `mobile` muestra el export de Android y el de iOS | Enlace al paso |
| B4 | ADR 002 aceptado; README, `PROJECT_CONTEXT.md` y smoke reflejan iOS | Rutas en el diff |
| B5 | Sin `.env.local` ni IP personal versionados | `git ls-files` + `git grep` de patrones de IP privada (salvo `10.0.2.2` en la documentación del emulador) + job `security` |
| B6 | Queda registrada la compatibilidad de Expo Go | Versión de iOS, versión de Expo Go y resultado, en `05-report.md` |
| C1 | Si se aplica C: PR separado; `expo install --check` y `expo-doctor` sin errores; CI verde; sin cambios funcionales | Salidas + run + revisión de Codex |
| D1 | E1–E13 en PASS en el iPhone. Un FAIL bloquea el cierre salvo que el orquestador lo acepte | Tabla con fecha, modelo, iOS, Expo Go, SHA probado, observado |
| D2 | E14, E15 y la comprobación del log de uvicorn quedan registrados | Filas en la tabla y la línea del log tapada |
| E1 | Hay revisión de Codex; cada bloqueante está resuelto o escalado | `05-review.md` o comentario del PR |
| E2 | Desviaciones clasificadas y justificadas | Sección en `05-report.md` |
| E3 | `05-report.md` y `docs/status.md` actualizados en el PR | Rutas en el diff |

## 8. Validación

- `scripts/check.ps1`, que equivale a los comandos del README:
  - backend: `uv sync --locked`, ruff format/check, mypy, pytest;
  - móvil: `npm ci`, lint, format:check, typecheck, test, `expo install --check`, bundle.
- CI de GitHub sobre el SHA final de cada PR.
- Smoke manual en el iPhone físico (D).

Un estado desconocido nunca cuenta como aprobado.

## 9. Riesgos

- **Expo Go:** la App Store puede pasar a admitir solo SDK 58 en cualquier momento; además exige iniciar sesión.
- **Conectividad del iPhone con el PC:** perfil de red «Público» en Windows, firewall, aislamiento de clientes en la Wi‑Fi, permiso de «Red local» en iOS.
- **MITECO:** si no responde, se registra el error y no se convierte en PASS.
- **Ubicación aproximada de iOS:** puede distorsionar las distancias.
- **Privacidad:** coordenadas en los logs de uvicorn.
- **`expo export --platform ios` en Linux:** sin verificar todavía.
- **Conflictos en `PROJECT_CONTEXT.md`** entre A y B: se resuelven con merge y se revisan.

## 10. Agente, modelo y esfuerzo

| Trabajo | Agente y modelo | Esfuerzo | Por qué |
|---|---|---|---|
| A, B, D y E (documentación, CI, registro) | Claude Code con Claude Sonnet 5.5 | Medio (`/effort`) | Cambios acotados y mecánicos; un modelo eficiente basta |
| C (migración de SDK) | Claude Code con Claude Opus 5.5 | Alto | Cambios incompatibles, lockfiles, mayor riesgo |
| Revisión independiente de B y C | Codex, el modelo más sólido que haya en su selector | Alto | Diff grande con lógica crítica; aporta una segunda familia de modelos |

El propietario confirmará el identificador concreto de Codex.

Usa *plan mode* al empezar cada incremento.

## 11. Reglas fijas para el ejecutor

- Incrementos pequeños. Push y PR en borrador desde el primer commit, para que CI corra en cada push.
- No hagas merge, force push ni cambios de configuración remota. El merge lo hace el propietario.
- No hagas refactors fuera del alcance. No añadas ni actualices dependencias salvo en C.
- No versiones secretos, `.env.local`, IP de la LAN ni coordenadas personales.
- Copia la salida real de los comandos. Lo que no se ha ejecutado se marca como «No ejecutado».
- Ante una decisión de alcance o de arquitectura, para y pregunta al propietario.

## 12. Entrega al orquestador

El propietario solo tiene que decir «PR #N listo» o «fase 4 lista para revisión». El orquestador lee directamente en GitHub los PR, los runs de CI, `docs/phases/05-report.md`, `05-review.md` y `docs/status.md`. Hay que pegar en el chat del orquestador únicamente lo que no esté en GitHub.
