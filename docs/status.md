# Estado del proyecto

Registro de estado mantenido por el ejecutor y leído por el orquestador. Solo contiene hechos con su estado (Verificado / Fallido / No ejecutado / Pendiente / No aplicable). Fecha de corte: 2026-11-28.

## PROYECTO

FuelRoute ES: app móvil personal para localizar y comparar gasolineras en España con datos oficiales de MITECO. Repositorio: [KastaTM/fuelroute-es](https://github.com/KastaTM/fuelroute-es).

## FASE ACTIVA

Fase 4 — MVP móvil, cierre. Brief: [docs/phases/05-brief.md](phases/05-brief.md). Incremento en curso: B ([PR #7](https://github.com/KastaTM/fuelroute-es/pull/7), `phase4/mobile-mvp` → `main`).

## INCREMENTOS DEL BRIEF 05

| Incremento | PR | Estado |
|---|---|---|
| A0: parches de Expo SDK 57 (excepción aprobada por el propietario) | [#5](https://github.com/KastaTM/fuelroute-es/pull/5) → `main` (`837f0b5`) | Verificado: fusionado con CI en success |
| A: flujo de agentes v2 | [#4](https://github.com/KastaTM/fuelroute-es/pull/4) → `main` (`a800aaf`) | Verificado: fusionado; CI de `main` en success ([run 46156846435](https://github.com/KastaTM/fuelroute-es/actions/runs/46156846435)). A2 (carga de `AGENTS.md` en una sesión nueva) quedó como No ejecutado |
| C: Expo SDK 57 → 58 (adelantado a B con aprobación del propietario) | [#6](https://github.com/KastaTM/fuelroute-es/pull/6) → `phase4/mobile-mvp` (`97b5e75`) | Verificado: fusionado con CI en success. Lo revisó el ejecutor a petición del propietario; no hubo revisión de Codex |
| B: integración de la fase 4 y adaptación a iOS | [#7](https://github.com/KastaTM/fuelroute-es/pull/7) → `main` | Pendiente: PR en borrador |
| D: smoke en el iPhone | — | Pendiente: solo E1 registrado |
| E: revisión de Codex e informe | — | Pendiente |

## VALIDACIÓN MANUAL

| Hecho | Estado |
|---|---|
| Expo Go de la App Store abre SDK 57 | Fallido: «The installed version of Expo Go is for SDK 58.0.0» |
| E1 con SDK 58 en el iPhone (`05a7459`) | Verificado: la app abre |
| Smoke E2–E15 y log de uvicorn | No ejecutado |
| Versión de iOS y de Expo Go | Pendiente (las aporta el propietario) |

## DECISIONES RECIENTES

- 2026-11-28: iOS es la plataforma prioritaria ([ADR-002](decisions/002-ios-plataforma-prioritaria.md)).
- 2026-11-28: flujo de agentes v2 ([docs/governance.md](governance.md)).
- 2026-11-28: excepción A0 (parches de SDK 57) y adelanto de C (SDK 58) antes de B, aprobados por el propietario.
- 2026-11-28: el propietario delega en el ejecutor la revisión y el merge de los PR (CI/CD).

## BLOQUEOS Y RIESGOS

- No hay ningún gasto autorizado: ni Apple Developer Program, ni EAS de pago, ni alojamiento.
- Quedan avisos moderados de npm (`glob` y `minimatch`, a través de `@expo/*`) sin corrección compatible.
- Las reglas `deny` de `.claude/settings.json` bloquean `gh pr merge` en las ramas que contienen el archivo, así que el merge de los PR contra `main` lo tiene que hacer el propietario. Esa protección no se ha modificado.

## PRÓXIMA ACCIÓN

Terminar la CI del PR #7. Después: smoke en el iPhone (D), revisión de Codex del PR #7 e informe `05-report.md` (E).
