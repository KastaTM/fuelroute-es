# Runbook — FuelRoute ES fuera de casa

Procedimientos para los fallos previsibles del uso personal de la fase 5b ([ADR-004](decisions/004-uso-fuera-de-casa.md)):
- **App:** Expo Go en el iPhone, cargada desde EAS Update.
- **Backend:** corre en el PC de casa y solo es accesible por Tailscale.
- **Detalle de instalación:** está en el [README](../README.md#servidor-en-casa-con-tailscale).

Todos los comandos se ejecutan en **PowerShell, desde la raíz del repositorio** (`C:\Projects\fuelroute-es`), salvo que se indique otra cosa. No pegues IP, nombres MagicDNS ni coordenadas en issues, PR ni chats. Tápalos antes.

## Diagnóstico rápido

Si la app falla, los siguientes comandos dicen dónde está el problema:

```powershell
# 1. ¿El PC tiene Tailscale con sesión? Debe salir una IP 100.x
& 'C:\Program Files\Tailscale\tailscale.exe' ip -4
# 2. ¿La tarea del backend está en marcha?
Get-ScheduledTask -TaskName 'FuelRoute ES backend' | Select-Object TaskName, State
# 3. ¿Hay algo escuchando en el puerto 8000?
Get-NetTCPConnection -LocalPort 8000 -State Listen
# 4. ¿Responde /health por Tailscale?
$ip = (& 'C:\Program Files\Tailscale\tailscale.exe' ip -4 | Select-Object -First 1).Trim()
Invoke-RestMethod "http://${ip}:8000/health"
```

| Mensaje en la app | Causa probable | Sección |
|---|---|---|
| «No se puede conectar» | PC apagado o suspendido, backend caído o Tailscale desconectado | 1, 2 y 3 |
| «El servicio tarda demasiado en responder» | MITECO lento (primera búsqueda tras más de 30 min sin uso) o red móvil mala | Reintentar; si se repite, ver los logs (6) |
| «El servicio no está disponible temporalmente» | El backend responde con error (MITECO caído o fallo interno) | 2 y 6 |
| La app no abre en Expo Go | SDK de Expo Go distinto o update roto | 5 |

## 1. El PC está apagado o suspendido

Con el PC apagado o suspendido, la app no funciona fuera de casa. Hoy el PC no queda encendido 24/7.

1. **Encender el PC e iniciar sesión en Windows.** La tarea arranca al iniciar sesión.
2. **Comprobar la tarea.** Esperar 1–2 min, hasta que Tailscale tenga IP, y hacer el diagnóstico rápido.
3. **Si debe quedar disponible varias horas:**
   - No dejar que se suspenda: `powercfg /change standby-timeout-ac 0`.
   - Para volver atrás: `powercfg /change standby-timeout-ac <minutos>` con el valor que tenías.
   - Tiene un coste eléctrico.
4. **Reinicios inesperados.** Tras un corte de luz o una actualización de Windows también hay que iniciar sesión. Ver el README, sección «Energía».

## 2. El backend está caído o hay que reiniciarlo

- **Reiniciar la tarea:**
  ```powershell
  Stop-ScheduledTask -TaskName 'FuelRoute ES backend'
  Start-ScheduledTask -TaskName 'FuelRoute ES backend'
  ```
  `Stop-ScheduledTask` no siempre cierra los procesos hijos. Si el puerto 8000 sigue ocupado, el script de desinstalación los detiene (sección 7). Otra opción es cerrarlos con el Administrador de tareas: los `python.exe` y `uv.exe` de `fuelroute.server`.
- **Arrancarlo a mano**, sin tarea y para depurar:
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/serve.ps1
  ```
  Si termina con `ERROR: No se encuentra Tailscale…` (código 3), ver la sección 3.
- **Arranque y reinicios.** El supervisor de la tarea espera a que Tailscale tenga IP y relanza el backend 10 s después de que se caiga. Si cae más de 5 veces en 10 min, espera 5 min. Los arranques y reinicios se registran en `supervisor.log` (sección 6).
- **Puerto ocupado por otro proceso:** `Get-NetTCPConnection -LocalPort 8000 -State Listen` muestra el `OwningProcess`.

## 3. Tailscale está desconectado (iPhone o PC)

- **iPhone.** Abrir la app de Tailscale y activar la conexión. Si pide volver a iniciar sesión, usar la misma cuenta que en el PC. Con Tailscale desactivado, la app muestra un error de conexión. Al reactivarlo, basta con reintentar.
- **PC.** Icono de Tailscale en la bandeja → *Connect* o *Log in*. Por terminal:
  ```powershell
  & 'C:\Program Files\Tailscale\tailscale.exe' status
  & 'C:\Program Files\Tailscale\tailscale.exe' up
  ```
  Iniciar sesión lo hace el propietario. Después, la tarea se recupera sola, porque reintenta cada 15 s.
- **Sesión caducada.** Tailscale puede expirar la clave del dispositivo; se ve en la consola de administración de Tailscale. Volver a iniciar sesión, o desactivar *Key expiry* para el PC si se acepta ese riesgo.
- **`/health` responde en el PC pero no desde el iPhone.** Revisar la regla de firewall del README, en la sección «Firewall». Se crea con aprobación y solo para la interfaz y el rango de Tailscale.

## 4. Publicar una nueva versión de la app

1. **Tener `main` actualizado y el árbol limpio.** `expo start` reescribe `mobile/tsconfig.json`; hay que deshacerlo:
   ```powershell
   git switch main; git pull --ff-only
   git restore mobile/tsconfig.json
   ```
2. **Publicar.** El script comprueba git y la sesión de EAS, pasa `check.ps1 -Only mobile` y publica en el canal `production`, solo iOS:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/publish-update.ps1
   ```
   Si la sesión de EAS caducó, el propietario la renueva: `cd mobile; npx.cmd eas-cli@latest login`.
3. **Cargar el update en el iPhone.** Cerrar Expo Go del todo y volver a abrir «fuelroute-es». Si no aparece el cambio, cerrar y abrir otra vez. «Versión AAAA.MM» en Inicio ayuda a confirmarlo.

## 5. Expo Go pasa a un SDK nuevo y la app deja de abrir

En iOS, Expo Go solo admite el último SDK ([ADR-002](decisions/002-ios-plataforma-prioritaria.md), riesgo R7). Síntoma: «Project is incompatible with this version of Expo Go» o la app no abre.

1. **Abrir un PR de actualización de SDK**, en su propia rama `chore/` y con aprobación del propietario:
   - `cd mobile; npx.cmd expo install expo@^<nuevo>`, seguido de `npx.cmd expo install --fix` y `npx.cmd expo-doctor`.
   - Revisar la guía de actualización de Expo para ese SDK y pasar `scripts/check.ps1`.
2. **Probar en el iPhone con Metro antes del merge.** Para que la app llegue al backend por Tailscale, arrancar Metro con la URL en el entorno del proceso:
   ```powershell
   $ts = 'C:\Program Files\Tailscale\tailscale.exe'
   $env:EXPO_PUBLIC_API_URL = "http://$((& $ts status --json | ConvertFrom-Json).Self.DNSName.TrimEnd('.')):8000"
   cd mobile; npx.cmd expo start
   ```
3. **Tras el merge, publicar de nuevo** (sección 4).

**Parches dentro del mismo SDK.** Si la CI falla en `npx expo install --check` con «expected version», Expo ha publicado parches del SDK. Ha pasado dos veces: los PR [#24](https://github.com/KastaTM/fuelroute-es/pull/24) y [#33](https://github.com/KastaTM/fuelroute-es/pull/33). Se resuelve igual: `npx.cmd expo install --fix` en un PR `chore/`, con aprobación, prueba en el iPhone y una nueva publicación.

## 6. Dónde están los logs

Carpeta `%LOCALAPPDATA%\FuelRouteES\logs`:
- **`server.log`**: backend y uvicorn. Rota a 1 MB con 3 copias, `server.log.1` a `.3`.
- **`supervisor.log`**: arranques y reinicios de la tarea.

```powershell
Get-Content "$env:LOCALAPPDATA\FuelRouteES\logs\server.log" -Tail 40
Get-Content "$env:LOCALAPPDATA\FuelRouteES\logs\supervisor.log" -Tail 20
```

- **Contenido.** No incluyen coordenadas, y cualquier IP aparece como `<ip>`. Cada descarga de MITECO registra tiempos, estado de la caché, `reported_at` (hora de la consulta, no de publicación) y `prices_sha` (huella de precios).
- **Leerlos desde tu terminal.** Una sesión de Claude Code puede ver una copia privada del archivo, por su sandbox, y no el log real de la tarea ([07-review.md](phases/07-review.md)).
- **Cadencia de MITECO:** `scripts/probe-miteco.ps1 -Report` (README, sección «Medir la cadencia de MITECO»).

## 7. Desinstalar la tarea de arranque

```powershell
powershell -ExecutionPolicy Bypass -File scripts/uninstall-server-task.ps1
```

- **Qué hace.** Detiene y borra la tarea «FuelRoute ES backend». También detiene los procesos del backend que queden (`powershell.exe`, `python.exe` y `uv.exe` de `fuelroute.server`), pidiendo confirmación.
- **Qué no hace.** No borra los logs, ni la regla de firewall si se creó (README, sección «Firewall»), ni la configuración de energía.
- **Volver a instalarla:** `scripts/install-server-task.ps1 -StartNow`.

## 8. Credenciales de GitHub (push rechazado con 403)

Si `git push` responde `Permission to KastaTM/fuelroute-es.git denied` (403):
- **Causa.** La credencial que usa git no tiene permiso de escritura. Desde el 09/12/2026, git usa el token de `gh` (`gh auth setup-git`).
- **Solución.** El propietario edita su token *fine-grained* en GitHub (Settings → Developer settings) y le da acceso a `KastaTM/fuelroute-es` con **Contents: Read and write**. Si crea un token nuevo, lo carga con `gh auth login`.
- **Comprobar la sesión:** `gh auth status`. No pegues el token en ningún sitio.
