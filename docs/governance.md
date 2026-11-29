# Gobierno del repositorio

`main` es la rama de integración. Crear ramas cortas `phaseN/<tema>` para el trabajo de una fase (por ejemplo, `phase4/mobile-mvp`) o `chore/<tema>` para mantenimiento, proceso o dependencias (por ejemplo, `chore/agent-workflow`). Abrir un PR en borrador con la plantilla desde el primer commit, ejecutar los checks (`scripts/check.ps1` en local y CI en GitHub) y solicitar revisión. Resolver los comentarios y actualizar el PR con `main` mediante merge (sin rebase ni force push) antes del squash merge, que hace el propietario. No hacer cambios directos en `main`.

## Flujo de agentes v2 (desde el 28/11/2026)

| Rol | Quién | Responsabilidad |
|---|---|---|
| Propietario | Mantenedor único | Aprueba planes y decisiones de alcance o arquitectura, ejecuta las pruebas en el iPhone, decide sobre los hallazgos de la revisión y hace el merge de los PR que la regla `deny` impide fusionar al ejecutor. |
| Orquestador | Chat del Project FuelRoute-ES en Claude | Mantiene la visión, decide la fase activa, redacta el brief (`docs/phases/NN-brief.md`) y cierra fases leyendo la evidencia en GitHub. |
| Ejecutor | Claude Code en el PC del propietario | Lee [AGENTS.md](../AGENTS.md) y el brief, presenta un plan antes de cada incremento, implementa, abre PR en borrador, valida y escribe `NN-report.md` y `docs/status.md`. |
| Revisor independiente | Subagente `revisor` de Claude Code, versionado en [`.claude/agents/revisor.md`](../.claude/agents/revisor.md) (desde el 29/11/2026; antes, Codex) | Revisa el PR contra el brief sin el contexto de la sesión y sin modificar código. El ejecutor verifica cada hallazgo antes de escribirlo en `NN-review.md`. |

Ya no hay chats de fase. La evidencia vive en GitHub: PR, runs de CI y [docs/phases/](phases/README.md). El propietario solo pega en el chat del orquestador lo que no está en GitHub. Las reglas para los agentes están en [AGENTS.md](../AGENTS.md); los permisos de Claude Code en [.claude/settings.json](../.claude/settings.json) deniegan force push, push a `main`, `gh pr merge` y la lectura de `.env*`. Esas reglas cubren las formas habituales de los comandos, no todas: el límite real es la protección de `main` en GitHub.

Los checks obligatorios son `backend`, `mobile` y `security` del workflow `CI`. `backend` valida instalación con lock, formato, lint, tipos y tests; `mobile` valida instalación con lock, lint, formato, tipos, tests, compatibilidad Expo y los bundles de Android e iOS; `security` detecta patrones de credenciales y archivos `.env` versionados, y bloquea hallazgos npm de severidad alta o crítica en dependencias de producción. La revisión de secretos es heurística y no sustituye una auditoría dedicada.

Desde la fase 5, el workflow `CI` también corre cada lunes sobre `main` (`schedule`) y se puede lanzar a mano (`workflow_dispatch`), para detectar la deriva de `expo install --check` y `npm audit` antes de que bloquee un PR. [Dependabot](../.github/dependabot.yml) propone cada semana las actualizaciones minor y patch de `mobile/` (npm), `backend/` (uv) y las GitHub Actions, agrupadas por ecosistema. Ignora las *major* y los paquetes que fija el SDK de Expo, que se actualizan a mano con `npx expo install --fix`. Sus PR siguen la regla de merge del brief vigente.

La [protección clásica de `main`](https://api.github.com/repos/KastaTM/fuelroute-es/branches/main/protection) exige PR, comentarios resueltos, rama actualizada (`strict: true`) y los checks `backend`, `mobile` y `security`. Se aplica también a administradores; force push y borrado están deshabilitados. Requiere 0 aprobaciones y no exige aprobación del último push, porque hay un único mantenedor que no puede aprobar su propio PR. Documentar la revisión propia en el PR. El [run CI 36171654419](https://github.com/KastaTM/fuelroute-es/actions/runs/36171654419) del SHA aprobado de Fase 0 terminó en `success` con los tres jobs en `success`.

La primera integración local del bootstrap crea la rama `main` y un commit inicial. A partir de la disponibilidad de un remoto, aplicar el flujo de PR anterior.

## Riesgos de dependencias observados

El 25/09/2026, `npm audit --audit-level=high --omit=dev --package-lock-only` terminó con código 0 y mostró 10 avisos moderados asociados a `uuid <11.1.1` a través de `xcode`/`@expo/config-plugins`. `npm audit fix --force` propuso bajar Expo a 46, incompatible con el SDK 57 elegido; revisar la cadena al actualizar Expo. Pytest pasó con un aviso de obsolescencia de `starlette.testclient`/`httpx`; revisar cuando FastAPI/Starlette publiquen la transición estable.