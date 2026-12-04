# docs/phases

Evidencia de cada fase o incremento de FuelRoute ES, versionada junto al código. Forma parte del flujo de agentes v2 descrito en [docs/governance.md](../governance.md).

## Convención

| Archivo | Autor | Contenido |
|---|---|---|
| `NN-brief.md` | Orquestador (chat del Project en Claude) | Objetivo, alcance, criterios de aceptación con su evidencia esperada, riesgos y reglas. Es el contrato de trabajo del ejecutor. No se modifica sin aprobación del propietario. |
| `NN-report.md` | Ejecutor (Claude Code) | Tabla criterio → evidencia → estado, incidencias, riesgos, deuda técnica y prerrequisitos de la fase siguiente. |
| `NN-review.md` | Ejecutor, con el subagente `revisor` (sin Codex desde el 29/11/2026) | Hallazgos verificados por severidad (Bloqueante / Corregir antes de cierre / Limitación aceptable / Nota) con `archivo:línea` y evidencia. Los bloqueantes los decide el propietario. |

- `NN` es un número correlativo de brief con dos cifras (`05`, `06`…), no el número de fase del roadmap.
- Los estados usan el vocabulario de [AGENTS.md](../../AGENTS.md): Verificado / Fallido / No ejecutado / Pendiente / No aplicable.
- La evidencia enlaza a GitHub (PR, run de CI) siempre que exista. Lo que no está en GitHub se pega en el informe.
- El estado global vigente está en [docs/status.md](../status.md).

## Índice

| Nº | Fase | Brief | Informe | Revisión |
|---|---|---|---|---|
| 05 | 4 — MVP móvil, cierre (iOS) + flujo de agentes v2 | [05-brief.md](05-brief.md) | [05-report.md](05-report.md) | [05-review.md](05-review.md) |
| 06 | 5 — «Ir» con Google Maps, robustez de la búsqueda y cierre del flujo MVP en iPhone | [06-brief.md](06-brief.md) | [06-report.md](06-report.md) | [06-review.md](06-review.md) |
| 07 | 5b — Uso fuera de casa sin coste (Tailscale + EAS Update) | [07-brief.md](07-brief.md) | Pendiente | [07-review.md](07-review.md) |

Los briefs de las fases 0 a 3 no se versionaron: se gestionaron en el chat orquestador anterior. Su resultado está en los PR #1 a #3 y en `PROJECT_CONTEXT.md`.
