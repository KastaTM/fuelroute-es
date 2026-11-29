# Estado del proyecto

Registro de estado mantenido por el ejecutor y leído por el orquestador. Solo contiene hechos con su estado (Verificado / Fallido / No ejecutado / Pendiente / No aplicable). Fecha de corte: 2026-11-28.

## PROYECTO

FuelRoute ES: app móvil personal para localizar y comparar gasolineras en España con datos oficiales de MITECO. Repositorio: [KastaTM/fuelroute-es](https://github.com/KastaTM/fuelroute-es).

## FASE ACTIVA

Fase 4 — MVP móvil, cierre. Brief: [docs/phases/05-brief.md](phases/05-brief.md). Incrementos A0, A, B, C, D y E completados; R1 de la revisión, corregido en el PR #13. Informe: [docs/phases/05-report.md](phases/05-report.md).

## INCREMENTOS DEL BRIEF 05

| Incremento | PR | Estado |
|---|---|---|
| A0: parches de Expo SDK 57 (excepción aprobada por el propietario) | [#5](https://github.com/KastaTM/fuelroute-es/pull/5) → `main` (`837f0b5`) | Verificado: fusionado con CI en success |
| A: flujo de agentes v2 | [#4](https://github.com/KastaTM/fuelroute-es/pull/4) → `main` (`a800aaf`) | Verificado: fusionado; CI de `main` en success ([run 46156846435](https://github.com/KastaTM/fuelroute-es/actions/runs/46156846435)). A2 (carga de `AGENTS.md` en una sesión nueva) quedó como No ejecutado |
| C: Expo SDK 57 → 58 (adelantado a B con aprobación del propietario) | [#6](https://github.com/KastaTM/fuelroute-es/pull/6) → `phase4/mobile-mvp` (`97b5e75`) | Verificado: fusionado con CI en success. Lo revisó el ejecutor a petición del propietario; no hubo revisión de Codex |
| B: integración de la fase 4 y adaptación a iOS | [#7](https://github.com/KastaTM/fuelroute-es/pull/7) → `main` (`ec1fe03`) | Verificado: fusionado por el propietario con CI en success ([run 46163034924](https://github.com/KastaTM/fuelroute-es/actions/runs/46163034924)); CI de `main` en success ([run 46163711255](https://github.com/KastaTM/fuelroute-es/actions/runs/46163711255)) |
| D: smoke en el iPhone | [#8](https://github.com/KastaTM/fuelroute-es/pull/8) | Verificado: E1–E13 en PASS sobre `ec1fe03`; E14 y el log registrados como hallazgos; E15 en PASS |
| E: revisión e informe | [#9](https://github.com/KastaTM/fuelroute-es/pull/9), [05-review.md](phases/05-review.md) | Verificado: informe hecho; revisión del PR #7 hecha por el subagente `revisor` (sin Codex desde el 29/11/2026), sin bloqueantes; R1 corregido en el [PR #13](https://github.com/KastaTM/fuelroute-es/pull/13) |
| Cierre: evidencias pendientes (A2, re-smoke sobre `feae623`, decisiones del orquestador) | [#14](https://github.com/KastaTM/fuelroute-es/pull/14) (`phase4/close-evidence`) | Re-smoke y decisiones registrados; A2 pendiente |

## VALIDACIÓN MANUAL

| Hecho | Estado |
|---|---|
| Expo Go de la App Store abre SDK 57 | Fallido: «The installed version of Expo Go is for SDK 58.0.0» |
| Smoke en iPhone 17 (iOS 27.2.1) sobre `ec1fe03` | Verificado: E1–E13 en PASS, E15 en PASS, E14 y el log registrados ([docs/phase4-smoke.md](phase4-smoke.md)) |
| Versión de la app Expo Go | Verificado: 58.0.5 (admite SDK 58.0.0) |
| Re-smoke parcial sobre `feae623` (2026-11-29) | Verificado: warm-up ~2,6 s (S1); S3 (E5–E7), S4 (~3 s tras 17 min sin actividad, 0 reintentos), S5 (E11–E12) y S6 (E13) en PASS; S2 no reproducible; S7 no ejecutado (test `homeManualAccess`) |

## DECISIONES RECIENTES

- 2026-11-28: iOS es la plataforma prioritaria ([ADR-002](decisions/002-ios-plataforma-prioritaria.md)).
- 2026-11-28: flujo de agentes v2 ([docs/governance.md](governance.md)).
- 2026-11-28: excepción A0 (parches de SDK 57) y adelanto de C (SDK 58) antes de B, aprobados por el propietario.
- 2026-11-28: el propietario delega en el ejecutor la revisión y el merge de los PR (CI/CD).
- 2026-11-29: no se usa Codex; la revisión independiente la hace el subagente `revisor` del ejecutor.
- 2026-11-29: decisiones del orquestador sobre las desviaciones del MVP y los hallazgos ([05-report.md](phases/05-report.md) §5 y §9): «Recomendado», H2 y H3 → fase 5; reserva configurable, radio guardado, `near_limit` y multivehículo → limitación aceptada, fase 6; ahorro → excluido; R2, R3, R5 y R6 → limitaciones aceptadas; margen residual de H1 → prioridad 5.0 de la fase 5.

## BLOQUEOS Y RIESGOS

- Hallazgos del smoke: H1 y H4 corregidos en el [PR #11](https://github.com/KastaTM/fuelroute-es/pull/11). **Prioridad 5.0 de la fase 5:** el refresco de la caché es síncrono al caducar, así que tras 10 min de inactividad la primera búsqueda cercana depende de la latencia de MITECO: entre 24 y 33 s el 28/11, ~3 s el 29/11 (re-smoke S4). H2 y H3 pasan a la fase 5.

- No hay ningún gasto autorizado: ni Apple Developer Program, ni EAS de pago, ni alojamiento.
- Quedan avisos moderados de npm (`glob` y `minimatch`, a través de `@expo/*`) sin corrección compatible.
- Las reglas `deny` de `.claude/settings.json` bloquean `gh pr merge` en las ramas que contienen el archivo, así que el merge de los PR contra `main` lo tiene que hacer el propietario. Esa protección no se ha modificado.

## PRÓXIMA ACCIÓN

Registrar A2 (pendiente de la línea de arranque de una sesión nueva) en el [PR #14](https://github.com/KastaTM/fuelroute-es/pull/14). Después, cierre formal de la fase 4 por el orquestador.
