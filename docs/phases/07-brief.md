# Brief 07 — Fase 5b | Uso fuera de casa sin coste (Tailscale + EAS Update)

> **Para Claude Code.** El orquestador dejó este archivo en `docs/phases/07-brief.md`, sin commitear.
> - Inclúyelo tal cual en el primer PR (incremento A).
> - Cada incremento empieza en *plan mode* y no avanza sin la aprobación del propietario.
> - Antes de empezar, lee `AGENTS.md`, `PROJECT_CONTEXT.md`, el README, `docs/decisions/` (sobre todo ADR-002 y ADR-003), `docs/phases/06-report.md` y `docs/phase5-smoke.md`.

## 1. Identificación

| Campo | Valor |
|---|---|
| Fase | 5b — Uso fuera de casa |
| Brief | 07 |
| Estado | En ejecución (la abrió el orquestador el 04/12/2026) |
| Ejecutor | Claude Code, en el PC Windows del propietario |
| Revisor | Subagente `revisor` |
| Ramas | `chore/phase5b-decisions` (A), `phase5b/home-server` (B), `phase5b/eas-update` (C), `phase5b/stale-window` (D), `phase5b/close` (E) |

## 2. Contexto comprobado (04/12/2026)

| Hecho | Estado |
|---|---|
| Fase 5 aprobada y cerrada. `main` = `a621fd9`, CI run 47414701090 en success | Verificado |
| Flujo MVP completo en el iPhone dentro de la LAN (smoke de la fase 5 sobre `ba73447`) | Verificado |
| El backend solo es accesible en la LAN. Expo Go carga la app desde Metro, en el PC | Verificado |
| PR de Dependabot #17 (npm) y #20 (uv) abiertos | Verificado |
| ADR-002 todavía dice «Apple Developer Program… gasto no decidido» | Verificado: está desactualizado |
| Caché SWR (ADR-003): `fresh_ttl` 10 min, `max_stale_age` 30 min. Pasados 30 min sin actividad, la primera búsqueda vuelve al camino síncrono (~3 s) | Verificado (G7) |
| Equipo que hará de servidor | **Pendiente: hay que preguntarlo al propietario antes de B.** Por defecto, este PC Windows |

**Decisión del propietario (29/11/2026, todavía no documentada en el repo):**
- **Uso exclusivamente personal y coste operativo 0 €.**
- Sin servicios de pago: ni Apple Developer Program, ni alojamiento de pago, ni dominio propio.
- **Sin publicación en la App Store.**
- Solución elegida:
  - **App:** Expo Go + **EAS Update** (plan Free).
  - **Backend:** un equipo de casa + **Tailscale** (plan Personal, gratuito).
  - Red privada: el backend no se expone a Internet.
- Investigación del orquestador: alternativas descartadas (Fly.io, Render, Hetzner, Cloudflare Tunnel, app sin backend) y sus motivos. Resumir en el ADR-004.

No hay ningún gasto autorizado.

## 3. Objetivo

Usar FuelRoute ES desde el iPhone **con datos móviles, fuera de casa, con Metro apagado**:
- la app se carga en Expo Go desde EAS Update;
- el backend corre en el equipo de casa y se alcanza por Tailscale;
- el backend arranca solo tras un reinicio;
- existe un runbook para los fallos previsibles.

Con esto se completan los criterios de éxito del MVP de `PROJECT_CONTEXT.md` (§37 del maestro: uso «desde un móvil real»).

## 4. Alcance por incrementos (en este orden; un PR por incremento)

### A. `chore/phase5b-decisions`: documentación de decisiones y Dependabot

1. **`docs/decisions/004-uso-fuera-de-casa.md`** (estado aceptado, 2026-11-29). Contenido:
   - La decisión de uso personal / 0 € / sin App Store.
   - La solución elegida: Tailscale + EAS Update.
   - Las alternativas descartadas y sus motivos.
   - Las consecuencias:
     - La disponibilidad depende de que el equipo de casa esté encendido.
     - El iPhone necesita la VPN de Tailscale activa.
     - La app queda atada estructuralmente al SDK que admita Expo Go (R7).
     - Desaparecen R6 (rate limiting) y la exposición pública.
2. **ADR-002:** sustituir «gasto no decidido» por una referencia al ADR-004.
3. **`PROJECT_CONTEXT.md`:** añadir las decisiones de la fase 5b y marcar la publicación en tiendas como **fuera de alcance**.
   - Dejar constancia del cambio respecto al maestro, que la presentaba como posible.
   - No tocar el resto de decisiones de producto.
4. **Dependabot #17 y #20:** revisar el diff y la CI de cada uno y proponer al propietario fusionarlo o cerrarlo, con su justificación.
   - Solo se fusiona con CI verde y autorización expresa del propietario en ese PR.
   - Si hace falta *rebase* o recrearlo, usar el comando `@dependabot rebase` o `@dependabot recreate` en un comentario. No hacer force push.
5. Incluir `docs/phases/07-brief.md` y actualizar `docs/status.md` (fase 5b activa).

### B. `phase5b/home-server`: el backend como servicio del equipo de casa

**Primero, pregunta al propietario qué equipo hará de servidor y si podrá quedarse encendido.** Si no es este PC Windows, adapta el incremento (por ejemplo, systemd en Linux) y para a validarlo con el propietario.

1. **`scripts/serve.ps1`** (o el equivalente):
   - Arranca uvicorn con `--no-access-log` y el logging INFO de la fase 5, en el puerto documentado.
   - **Escucha solo en la IP de Tailscale del equipo**, obtenida en tiempo de ejecución con `tailscale ip -4`.
   - Opcional: también en la IP de la LAN si el propietario lo pide para usarlo en casa sin VPN.
   - **No versionar ninguna IP ni ningún nombre MagicDNS.**
   - Si Tailscale no está disponible, falla con un mensaje claro.
2. **Arranque automático** (por ejemplo, una tarea del Programador de tareas de Windows al iniciar sesión o al arrancar el sistema, con reintentos si el proceso termina).
   - Proporcionar `scripts/install-server-task.ps1` y `scripts/uninstall-server-task.ps1`.
   - **Estos scripts cambian la configuración del sistema: el propietario los ejecuta o aprueba cada ejecución.** Explicar qué hacen y cómo deshacerlos.
   - Indicar dónde quedan los logs (archivo con rotación o tamaño acotado), sin coordenadas ni IP.
3. **Energía y red** (documentar; **ejecutar solo con aprobación**):
   - Cómo evitar la suspensión del equipo y sus consecuencias (consumo eléctrico).
   - Arranque tras un corte de luz, si la BIOS lo permite (solo documentado).
   - Regla de firewall limitada a la interfaz o al perfil de Tailscale.
   - El perfil de red de la LAN pasa a Privado si hace falta.
4. **Tailscale:** guía en el README para instalarlo en el equipo y en el iPhone con la misma cuenta. Iniciar sesión es tarea del propietario.
   - Prueba: `/health` desde Safari en el iPhone, **con datos móviles, Wi‑Fi desactivado y Tailscale activo**.
5. Tests de lo que se pueda probar sin red (por ejemplo, el parseo de argumentos o de la salida de `tailscale ip -4` si se hace en Python). Lo que sea solo configuración se valida con evidencia manual.

### C. `phase5b/eas-update`: la app sin Metro

1. **Configurar EAS Update** siguiendo la documentación oficial de Expo para **SDK 58 y Expo Go** (`mobile/AGENTS.md`: consultar la documentación versionada).
   - Usar `npx eas-cli@latest` sin añadirlo como dependencia, salvo que la documentación exija otra cosa.
   - Si hace falta `expo-updates` u otra dependencia, justificarla en el plan y obtener la aprobación del propietario.
   - **El login en EAS lo hace el propietario.** No pedir ni guardar tokens.
2. **`EXPO_PUBLIC_API_URL` del update** apuntando al nombre MagicDNS o a la IP de Tailscale del servidor, `http://<nombre>:<puerto>`:
   - Se define al publicar, desde `.env.local` o con una variable de entorno de EAS. **No se versiona.**
   - Documentar que el valor queda dentro del bundle publicado. Es aceptable porque solo es alcanzable dentro de la tailnet.
3. **`scripts/publish-update.ps1`:**
   - Comprueba que el árbol está limpio y en `main`.
   - Ejecuta `scripts/check.ps1 -Only mobile`.
   - Publica en un canal o rama documentado, con el SHA en el mensaje.
   - La publicación desde CI queda fuera de alcance: requeriría `EXPO_TOKEN` en GitHub.
4. **Prueba:** con Metro apagado, abrir el update en Expo Go en el iPhone (con datos móviles y Tailscale) y completar el flujo. Si Expo Go no carga el update en iOS, **parar e informar con el mensaje exacto**.

### D. `phase5b/stale-window`: ventana de datos antiguos según la cadencia real de MITECO

1. Con el servidor ya funcionando (B), registrar **en cada refresco** la marca temporal oficial de publicación del listado (la información temporal de origen que ya conserva el parser) junto a la hora de descarga, durante **24 h o más**. Va en el log INFO, sin datos personales.
2. A partir de esos datos, **proponer** al propietario un `max_stale_age` (y si procede `fresh_ttl`) adecuados al uso personal (abrir la app de vez en cuando), con su justificación. Por ejemplo: no tiene sentido descargar 12 MB si MITECO no ha publicado nada nuevo.
3. Tras la aprobación:
   - Modificar el ADR-003 (añadir una sección «Revisión 2026-12») y la configuración.
   - Ajustar los tests.
   - El indicador de frescura debe seguir siendo veraz.
   - Si los datos no justifican un cambio, cerrar D documentando la medición y sin tocar código.

### E. `phase5b/close`: smoke fuera de casa, runbook e informe

1. **`docs/runbook.md`.** Pasos y comandos para:
   - Equipo apagado o suspendido.
   - Backend caído o reinicio manual.
   - Tailscale desconectado en el iPhone o en el equipo.
   - Publicar una nueva versión de la app.
   - Cuando Expo Go pase a un SDK nuevo y la app deje de abrir.
   - Dónde mirar los logs.
   - Cómo desinstalar la tarea de arranque.
2. **Smoke en el iPhone, fuera de la LAN** (datos móviles, Wi‑Fi desactivado, Metro apagado), sobre el SHA final de `main` y el update publicado desde él. Registrar con `ios-smoke-record` en `docs/phase5b-smoke.md`:
   - **X1:** la app abre desde EAS Update sin Metro.
   - **X2:** E2–E10 (vehículo, búsqueda cercana con GPS real, orden, detalle y búsqueda manual).
   - **X3:** «Ir» abre Google Maps.
   - **X4:** con Tailscale desactivado en el iPhone, aparece un error de conexión claro en ≤ 6 s. Al reactivarlo, el reintento funciona.
   - **X5:** reiniciar el equipo servidor sin iniciar nada a mano (salvo el inicio de sesión de Windows, si la tarea lo exige). La búsqueda funciona después.
   - **X6:** publicar un update con un cambio visible y trivial aprobado por el propietario (por ejemplo, el texto de la versión en Inicio). Al reabrir la app aparece el cambio.
   - **X7:** latencia de una búsqueda cercana por datos móviles (en caliente y tras más de 30 min sin uso, o tras el nuevo `max_stale_age`).
3. `docs/phases/07-report.md` (criterio → evidencia → estado), `07-review.md` y `docs/status.md`.

## 5. Fuera de alcance

- Cualquier gasto.
- Dominio propio, Cloudflare Tunnel o cualquier exposición pública del backend.
- Apple Developer Program, EAS Build y App Store.
- Publicar desde CI con secretos.
- Autenticación.
- Cambios de API o de funcionalidad de la app, salvo el cambio trivial de X6.
- Dashboard (fase 6).
- Reserva configurable, radio, `near_limit` y multivehículo (fase 6).
- Android.
- Hardware nuevo.
- Renumerar ADR.

## 6. Archivos y áreas previsibles

Confirmar la estructura real antes de tocar nada.

| Incremento | Archivos |
|---|---|
| A | `docs/decisions/{002,004}-*.md`, `PROJECT_CONTEXT.md`, `docs/status.md`, PR #17 y #20 |
| B | `scripts/serve.ps1`, `scripts/{install,uninstall}-server-task.ps1`, README, `.gitignore` (logs), posibles tests de backend |
| C | `mobile/app.json` o `app.config.*`, `mobile/eas.json`, `mobile/package.json` (solo si se aprueba), `scripts/publish-update.ps1`, README |
| D | `backend/fuelroute/providers/{cache.py,miteco/provider.py}`, `backend/app.py`, tests, ADR-003 |
| E | `docs/runbook.md`, `docs/phase5b-smoke.md`, `docs/phases/07-*.md`, `docs/status.md` |

## 7. Criterios de aceptación

| Nº | Criterio | Evidencia esperada |
|---|---|---|
| A1 | ADR-004 aceptado. ADR-002 y `PROJECT_CONTEXT.md` reflejan «uso personal, 0 €, sin App Store» | Diff + PR fusionado con CI en success |
| A2 | #17 y #20 fusionados o cerrados, cada uno con justificación y CI | Enlaces a los PR |
| B1 | `serve.ps1` escucha solo en la interfaz de Tailscale (y en la LAN si se aprobó) y no versiona IP ni nombres | Salida de `netstat -ano` o `Get-NetTCPConnection` con las IP tapadas + diff |
| B2 | La tarea de arranque se instala y desinstala con los scripts, y reinicia el proceso si termina | Salida real de los scripts + prueba de matar el proceso y ver que vuelve |
| B3 | `/health` responde desde Safari en el iPhone con datos móviles y Tailscale activo | Paso registrado en el smoke |
| C1 | Update publicado con `publish-update.ps1` desde un SHA de `main`, sin URL versionada | Salida del script con el ID del update + diff |
| C2 | La app abre desde EAS Update con Metro apagado | X1 |
| D1 | Cadencia de publicación de MITECO medida durante 24 h o más | Tabla en el PR o en el ADR-003 |
| D2 | `max_stale_age` decidido con justificación: cambiado y probado, o mantenido y documentado | ADR-003 (revisión) + tests/CI |
| E1 | Runbook con todos los casos de §4.E.1 | Diff |
| E2 | X1–X7 en PASS, fuera de la LAN, sobre el SHA final de `main` | `docs/phase5b-smoke.md` con fecha, iPhone, iOS, Expo Go, SHA e ID del update |
| E3 | `07-report.md`, `07-review.md` y `docs/status.md` actualizados; revisión del `revisor` sin bloqueantes en los PR de código | Diff |

## 8. Validación

- `scripts/check.ps1`.
- CI en el SHA final de cada PR.
- Revisión del `revisor` antes del merge en B, C y D.
- Prueba puntual en el iPhone antes del merge cuando el PR afecte al uso real.
- Smoke fuera de la LAN en E.

## 9. Riesgos

- **Expo Go con EAS Update en iOS:** todavía sin verificar. Si no carga, la fase queda bloqueada hasta que el orquestador decida.
- **R7:** cuando Expo Go cambie de SDK, la app deja de abrir hasta que se actualice el proyecto.
- **Disponibilidad del equipo de casa** (R19): suspensión, cortes de luz, actualizaciones de Windows que reinician el equipo.
- **Consumo eléctrico** si el equipo queda encendido 24/7. Es una decisión del propietario.
- **Tailscale:** VPN desactivada en el iPhone, sesión caducada en el equipo.
- **Privacidad:** nombre MagicDNS dentro del bundle publicado y logs del servidor. Sin coordenadas ni IP en logs ni en Git.
- **Scripts que cambian la configuración del sistema:** deben ser reversibles y explicados.
- **D** cambia el comportamiento de la caché: hay que mantener los tests de concurrencia.

## 10. Agente, modelo y esfuerzo

| Trabajo | Modelo | Esfuerzo | Por qué |
|---|---|---|---|
| A, B, C y E | Claude Sonnet 5.5 | Medio | Configuración, scripts y documentación acotados |
| D | Claude Sonnet 5.5; Opus 5.5 solo si el cambio toca la lógica de concurrencia de `cache.py` | Medio o alto | Si solo cambian parámetros y la medición, basta Sonnet |
| `revisor` | `sonnet`; `opus` si D toca la concurrencia | — | Proporcional al riesgo |

En la fase 5 el ejecutor siguió con Opus por inercia. Aquí, **cambia a Sonnet 5.5 con `/model` al empezar**, salvo en el caso indicado de D.

## 11. Reglas fijas para el ejecutor

- Un PR por incremento, en borrador desde el primer commit.
- Merge solo por el propietario, con la regla de la fase 5: el código pasa por revisión y prueba en el iPhone; los `chore/` necesitan autorización expresa.
- No hagas force push ni cambies la configuración remota.
- **Nada de cambios en la configuración del sistema** (tareas programadas, energía, firewall, perfiles de red) sin aprobación explícita en cada caso.
- No hagas refactors fuera de alcance ni añadas dependencias sin aprobación.
- No versiones secretos, `.env*`, IP, nombres MagicDNS, tokens ni coordenadas. Tápalos al pegar logs.
- Copia la salida real de los comandos. Lo que no se ejecute se marca «No ejecutado».
- **Si el propietario aprueba en tu chat un cambio de alcance o una excepción, regístralo en el informe** para que el orquestador lo vea.
- Ante una decisión de alcance o de arquitectura, para y pregunta.

## 12. Entrega al orquestador

El propietario avisa con «PR #N listo» (en especial en C, si EAS Update no funcionara en Expo Go) o con «fase 5b lista para cierre». El orquestador lee la evidencia en GitHub.
