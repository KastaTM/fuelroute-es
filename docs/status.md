# Estado del proyecto

Registro de estado mantenido por el ejecutor y leído por el orquestador. Solo contiene hechos con su estado (Verificado / Fallido / No ejecutado / Pendiente / No aplicable). Fecha de corte: 2026-11-28.

## PROYECTO

FuelRoute ES: app móvil personal para localizar y comparar gasolineras en España con datos oficiales de MITECO. Repositorio: [KastaTM/fuelroute-es](https://github.com/KastaTM/fuelroute-es).

## FASE ACTIVA

Fase 4 — MVP móvil, cierre. Brief: [docs/phases/05-brief.md](phases/05-brief.md). Incremento en curso: A (`chore/agent-workflow`).

## ESTADO DE `main`

| Hecho | Estado |
|---|---|
| `main` = `5194634` (squash del PR #3) | Verificado (API de GitHub) |
| CI de `main`, run [36316953381](https://github.com/KastaTM/fuelroute-es/actions/runs/36316953381), en success | Verificado |
| `main` protegida: checks `backend`, `mobile` y `security`; rama actualizada obligatoria; 0 aprobaciones | Verificado |

## RAMAS Y PR

| Hecho | Estado |
|---|---|
| `phase4/mobile-mvp` con HEAD `1a98cc7`, 7 commits (incrementos 4.1–4.7), unas 9.300 líneas | Verificado en local |
| `phase4/mobile-mvp` en el remoto | Pendiente: el propietario hace el push |
| PR y CI de la fase 4 | No ejecutado |
| PR del incremento A (`chore/agent-workflow`) | Pendiente |

## VALIDACIÓN MANUAL

| Hecho | Estado |
|---|---|
| Smoke manual de la fase 4 (`docs/phase4-smoke.md`) | No ejecutado |
| Expo Go de la App Store abre el proyecto SDK 57 | Pendiente (lo comprueba el propietario) |

## DECISIONES RECIENTES

- 2026-11-28: iOS es la plataforma prioritaria. Su ADR se crea en el incremento B.
- 2026-11-28: flujo de agentes v2. El orquestador es el chat del Project en Claude, Claude Code es el ejecutor y Codex el revisor independiente. La evidencia vive en GitHub. Está descrito en [docs/governance.md](governance.md).

## BLOQUEOS Y RIESGOS

- Expo Go puede pasar a admitir solo SDK 58 (que salió el 15/10/2026). Si no abre SDK 57, se aplica el incremento C.
- No hay ningún gasto autorizado: ni Apple Developer Program, ni EAS de pago, ni alojamiento.

## PRÓXIMA ACCIÓN

Revisar y fusionar el PR del incremento A (lo fusiona el propietario). Después: push de `phase4/mobile-mvp` e incremento B.
