# Estado del proyecto

Registro de estado mantenido por el ejecutor y leído por el orquestador. Solo contiene hechos con su estado (Verificado / Fallido / No ejecutado / Pendiente / No aplicable). Fecha de corte: 2026-12-04.

## PROYECTO

FuelRoute ES: app móvil personal para localizar y comparar gasolineras en España con datos oficiales de MITECO. Repositorio: [KastaTM/fuelroute-es](https://github.com/KastaTM/fuelroute-es).

## FASE ACTIVA

Fase 5b — Uso fuera de casa sin coste (Tailscale + EAS Update). Brief: [docs/phases/07-brief.md](phases/07-brief.md), abierta por el orquestador el 04/12/2026.

## INCREMENTOS DEL BRIEF 07

| Incremento | Rama | PR | Estado |
|---|---|---|---|
| A: decisiones (ADR-004) y Dependabot #17 y #20 | `chore/phase5b-decisions` | [#27](https://github.com/KastaTM/fuelroute-es/pull/27) → `main` (`cdcbe99`) | Verificado: A1, PR fusionado con CI en success ([run 47430425919](https://github.com/KastaTM/fuelroute-es/actions/runs/47430425919)). A2, Dependabot fusionados con autorización del propietario en cada PR: [#17](https://github.com/KastaTM/fuelroute-es/pull/17) → `c050221` (CI de `main` [run 47430870328](https://github.com/KastaTM/fuelroute-es/actions/runs/47430870328)) y [#20](https://github.com/KastaTM/fuelroute-es/pull/20) → `a9eb02a` (CI de `main` [run 47431123718](https://github.com/KastaTM/fuelroute-es/actions/runs/47431123718)), ambos en success |
| B: backend como servicio del equipo de casa | `phase5b/home-server` | [#28](https://github.com/KastaTM/fuelroute-es/pull/28) → `main` (`2b96ea2`, CI [run 47719408840](https://github.com/KastaTM/fuelroute-es/actions/runs/47719408840) en success) | Verificado. Servidor: este PC Windows, que no queda encendido 24/7; solo Tailscale, sin LAN (propietario, 04/12). Revisión del `revisor` sin bloqueantes ([07-review.md](phases/07-review.md)). B1–B3 Verificados el 07/12 (evidencia en el PR): escucha solo en Tailscale; la tarea se instala, relanza el backend en 12 s tras matarlo y se desinstala; `/health` responde desde Safari con datos móviles y Tailscale. La tarea queda instalada |
| C: la app sin Metro (EAS Update) | `phase5b/eas-update` | [#29](https://github.com/KastaTM/fuelroute-es/pull/29) → `main` (`d12c265`, CI [run 47723168500](https://github.com/KastaTM/fuelroute-es/actions/runs/47723168500) en success) | Verificado. Expo Go en iOS carga el update de EAS desde su pantalla de inicio, sin Metro. C1: `publish-update.ps1` desde `main` `d12c265` → grupo `2cdfe19b-12bb-4b90-b416-8ec4b67bc544`, sin host ni IP en la salida. C2: flujo completo en el iPhone con datos móviles, Wi‑Fi desactivado y Tailscale (propietario, 07/12). Aprobados por el propietario: `expo-updates` (lo exige `eas update:configure`) y `projectId` y `owner` de EAS en `app.json` |
| D: ventana de datos antiguos según la cadencia de MITECO | `phase5b/stale-window` | [#31](https://github.com/KastaTM/fuelroute-es/pull/31) → `main` (`d8dae9a`) | Verificado. D1: medición discontinua (decisión del propietario, 07/12) del 07/12 al 09/12, con 24,0 h cubiertas y 100 descargas de la sonda. Resultado: 29 cambios de precios, con intervalos de 30 a 120 min (mediana 45). MITECO publica en franjas en torno a :00 y :30, y `Fecha` es la hora de la consulta. D2: el propietario decide el 09/12 mantener `fresh_ttl` en 10 min y `max_stale_age` en 30 min, sin cambios en la caché ([ADR-003, revisión 2026-12](decisions/003-politica-datos-antiguos.md)). La CI del PR #31 falló por parches nuevos de Expo SDK 58; se resolvió con el [PR #33](https://github.com/KastaTM/fuelroute-es/pull/33) → `ae3ad4c` (aprobado por el propietario, con prueba en el iPhone) |
| E: smoke fuera de casa, runbook e informe | `phase5b/close` | [#34](https://github.com/KastaTM/fuelroute-es/pull/34) | En curso. `docs/runbook.md` y la etiqueta «Versión 2026.12» en Inicio para X6 (cambio aprobado por el propietario el 09/12); después, smoke X1–X7 e informe |

## FASE 5 (PENDIENTE DE CIERRE POR EL ORQUESTADOR)

Brief [06](phases/06-brief.md), informe [06-report.md](phases/06-report.md) y revisión [06-review.md](phases/06-review.md). El [PR #26](https://github.com/KastaTM/fuelroute-es/pull/26) (incremento F) está fusionado en `main` (`a621fd9`, CI en success, run 47414701090). El brief 07 la da por aprobada; falta que el orquestador la registre como cerrada.

### Incrementos del brief 06

| Incremento | Rama | PR | Estado |
|---|---|---|---|
| A: revisor del proyecto, Dependabot y CI programada | `chore/phase5-tooling` | [#15](https://github.com/KastaTM/fuelroute-es/pull/15) → `main` (`9d19f33`); corrección de uv en [#18](https://github.com/KastaTM/fuelroute-es/pull/18) (`e9d5f1b`) | A1, A2 y A4 verificados ([run `workflow_dispatch` 46311071333](https://github.com/KastaTM/fuelroute-es/actions/runs/46311071333)). A3 verificado: npm, github-actions y uv (run programado del 30/11 en success; abrió el PR #20) |
| B: caché *stale-while-revalidate* y errores rápidos (H1 residual, H2, R16) | `phase5/cache-latency` | [#19](https://github.com/KastaTM/fuelroute-es/pull/19) → `main` (`d989d0b`) | Verificado: fusionado con CI en success; revisión del `revisor` sin bloqueantes ([06-review.md](phases/06-review.md)); R16 diagnosticado en el iPhone |
| C: botón «Ir» (Google Maps) | `phase5/go-button` | [#21](https://github.com/KastaTM/fuelroute-es/pull/21) → `main` (`489d964`) | Verificado: fusionado con CI en success; revisión del `revisor` sin bloqueantes ([06-review.md](phases/06-review.md)); comprobación en el iPhone (abre la app de Google Maps con destino en la estación) |
| Formato de números (petición del propietario, 30/11) | `phase5/number-format` | [#22](https://github.com/KastaTM/fuelroute-es/pull/22) → `main` (`24b8e7b`) | Verificado: fusionado con CI en success; revisión del `revisor` sin bloqueantes; comprobación en el iPhone |
| D: orden «Recomendado» | `phase5/recommended-sort` | [#23](https://github.com/KastaTM/fuelroute-es/pull/23) → `main` (`a9e12ce`) | Verificado: fusionado con CI en success; revisión del `revisor` sin bloqueantes; comprobación en el iPhone |
| E: aviso de ubicación aproximada (H3) | `phase5/approximate-location` | [#25](https://github.com/KastaTM/fuelroute-es/pull/25) → `main` (`ba73447`) | Verificado: fusionado con CI en success; revisión del `revisor` sin bloqueantes; comprobación en el iPhone |
| F: smoke final e informe | `phase5/close` | [#26](https://github.com/KastaTM/fuelroute-es/pull/26) → `main` (`a621fd9`) | Verificado: fusionado con CI en success; smoke sobre `ba73447` ([phase5-smoke.md](phase5-smoke.md)); informe en [06-report.md](phases/06-report.md) |

## FASE 4 (CERRADA)

Brief [05](phases/05-brief.md), informe [05-report.md](phases/05-report.md) y revisión [05-review.md](phases/05-review.md). Cerrada por el orquestador; efectiva con el merge del [PR #14](https://github.com/KastaTM/fuelroute-es/pull/14) (`6b1c515`, CI de `main` en success, [run 46307891901](https://github.com/KastaTM/fuelroute-es/actions/runs/46307891901)). Verificado.

## VALIDACIÓN MANUAL

| Hecho | Estado |
|---|---|
| Expo Go de la App Store abre SDK 57 | Fallido: «The installed version of Expo Go is for SDK 58.0.0» |
| Smoke en iPhone 17 (iOS 27.2.1) sobre `ec1fe03` | Verificado: E1–E13 en PASS, E15 en PASS, E14 y el log registrados ([docs/phase4-smoke.md](phase4-smoke.md)) |
| Versión de la app Expo Go | Verificado: 58.0.5 (admite SDK 58.0.0) |
| Re-smoke parcial sobre `feae623` (2026-11-29) | Verificado: warm-up ~2,6 s (S1); S3 (E5–E7), S4 (~3 s tras 17 min sin actividad, 0 reintentos), S5 (E11–E12) y S6 (E13) en PASS; S2 no reproducible; S7 no ejecutado (test `homeManualAccess`) |
| Smoke final de la fase 5 sobre `ba73447` (2026-12-04) | Verificado: E1–E13, G1, G2 y G4–G7 en PASS; G3 No ejecutado ([docs/phase5-smoke.md](phase5-smoke.md)) |

## DECISIONES RECIENTES

- 2026-12-09: tras medir 24 h la cadencia de MITECO (publica en torno a :00 y :30; intervalos de 30 a 120 min), el propietario decide mantener `fresh_ttl` en 10 min y `max_stale_age` en 30 min ([ADR-003, revisión 2026-12](decisions/003-politica-datos-antiguos.md)).

- 2026-12-04: el servidor de la fase 5b es este PC Windows (quizá una Raspberry Pi en el futuro, fuera de este brief); no queda encendido 24/7 y el backend escucha solo en Tailscale. El arranque automático es al iniciar sesión en Windows.

- 2026-11-29 (documentada el 04/12 en la fase 5b): uso exclusivamente personal y coste 0 €, sin App Store; la app se carga en Expo Go desde EAS Update y el backend corre en un equipo de casa accesible por Tailscale ([ADR-004](decisions/004-uso-fuera-de-casa.md)).

- 2026-11-28: iOS es la plataforma prioritaria ([ADR-002](decisions/002-ios-plataforma-prioritaria.md)).
- 2026-11-28: flujo de agentes v2 ([docs/governance.md](governance.md)).
- 2026-11-28: excepción A0 (parches de SDK 57) y adelanto de C (SDK 58) antes de B, aprobados por el propietario.
- 2026-11-28: el propietario delega en el ejecutor la revisión y el merge de los PR (CI/CD).
- 2026-11-29: no se usa Codex; la revisión independiente la hace el subagente `revisor` del ejecutor.
- 2026-11-29: brief 06 (fase 5): regla de merge (los PR de código, solo tras el `revisor` y, si tocan la app o el backend, una comprobación en el iPhone), «Recomendado» como orden por defecto y «Ir» con la URL universal de Google Maps.
- 2026-12-04: parches de Expo SDK 58 y corrección de `cross-spawn` en el [PR #24](https://github.com/KastaTM/fuelroute-es/pull/24) (`d458c53`), aprobados por el propietario, porque la CI empezó a fallar por cambios externos.
- 2026-11-30: el propietario pide que los números se muestren con coma decimal y como máximo 2 decimales; el precio por litro conserva 3 (como en los surtidores) y los importes en euros llevan siempre 2. Va en un PR aparte.
- 2026-11-29: decisiones del orquestador sobre las desviaciones del MVP y los hallazgos ([05-report.md](phases/05-report.md) §5 y §9): «Recomendado», H2 y H3 → fase 5; reserva configurable, radio guardado, `near_limit` y multivehículo → limitación aceptada, fase 6; ahorro → excluido; R2, R3, R5 y R6 → limitaciones aceptadas; margen residual de H1 → prioridad 5.0 de la fase 5.

## BLOQUEOS Y RIESGOS

- Hallazgos del smoke: H1 y H4 corregidos en el [PR #11](https://github.com/KastaTM/fuelroute-es/pull/11). **Prioridad 5.0 de la fase 5:** el refresco de la caché es síncrono al caducar, así que tras 10 min de inactividad la primera búsqueda cercana depende de la latencia de MITECO: entre 24 y 33 s el 28/11, ~3 s el 29/11 (re-smoke S4). H2 y H3 pasan a la fase 5.

- No hay ningún gasto autorizado: ni Apple Developer Program, ni EAS de pago, ni alojamiento, ni dominio ([ADR-004](decisions/004-uso-fuera-de-casa.md)).
- Fase 5b: EAS Update con Expo Go en iOS sin verificar (si no carga, la fase queda bloqueada); disponibilidad del equipo de casa (R19); atadura al SDK de Expo Go (R7).
- Quedan avisos moderados de npm (`glob` y `minimatch`, a través de `@expo/*`) sin corrección compatible.
- Las reglas `deny` de `.claude/settings.json` bloquean `gh pr merge` en las ramas que contienen el archivo, así que el merge de los PR contra `main` lo tiene que hacer el propietario. Esa protección no se ha modificado.

## PRÓXIMA ACCIÓN

Incremento E: revisión y merge del PR de E, updates de EAS «antes» y «después» (X6), smoke X1–X7 fuera de la LAN e informe 07.
