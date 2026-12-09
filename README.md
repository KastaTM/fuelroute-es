# FuelRoute ES

Base técnica iniciada en la Fase 0. La visión y las decisiones de producto están en [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md). El bootstrap entregó una API de salud, una pantalla Expo mínima y una consulta controlada a MITECO; las Fases 0–3 están cerradas y la Fase 4 — MVP móvil está activa, pendiente de revisión y cierre.

## Requisitos

- Python 3.13.15, gestionado con [uv](https://docs.astral.sh/uv/) 0.12.10.
- Node 24 LTS (probado con 24.19.0) y npm (probado con 8.19.2).
- En PowerShell con scripts bloqueados, usar `npm.cmd` y `npx.cmd`.

La referencia móvil para esta fase es Node **24.19.0**, igual que CI. Comprobar `node --version`, `npm.cmd --version` y `where.exe npm` antes de regenerar el lockfile. En el entorno auditado, `C:\Program Files\nodejs\npm.cmd` delega en npm 8.19.2 del prefijo de usuario; el npm incluido junto a Node es 11.17.0. No se han actualizado estas instalaciones.

Usar `npm ci` para instalar. El lockfile actual es versión 2, generado con npm 8.19.2; npm posterior puede leerlo, pero regenerarlo con otra versión puede cambiar su formato o resolución. Mantener npm 8.19.2 al editar este lockfile durante la Fase 0; cualquier migración del gestor debe ser explícita y revisar su diff. CI usa el npm incluido con Node 24.19.0; la ejecución real del workflow sobre el SHA de Fase 0 está documentada más abajo. La versión efectiva de npm en ese run no se registró por separado. [Formato del lockfile en npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json/).

La selección de Expo SDK 58, React Native 0.88.1 y React 19.3.0 sigue la [tabla oficial de compatibilidad](https://docs.expo.dev/versions/v58.0.0/). Node 24 supera el mínimo 22.13. El archivo `backend/.python-version`, `backend/uv.lock` y `mobile/package-lock.json` fijan el entorno de ejecución y las dependencias resueltas. Actualizar SDK y lockfiles en un PR separado, con `expo install --check`, `expo-doctor`, tests y bundles. iOS es la plataforma prioritaria ([ADR-002](docs/decisions/002-ios-plataforma-prioritaria.md)): en iOS, Expo Go solo admite el último SDK, así que el proyecto sigue la versión que admite el Expo Go de la App Store.

## Backend

```powershell
cd backend
uv sync --locked
uv run --locked ruff format --check .
uv run --locked ruff check .
uv run --locked mypy
uv run --locked python -m pytest -q
uv run --locked uvicorn app:app --host 127.0.0.1 --port 8000 --no-access-log
# En otra terminal: Invoke-RestMethod http://127.0.0.1:8000/health
```

`GET /health` devuelve `{"status":"ok"}`. Al arrancar, el backend precalienta en segundo plano la caché de estaciones (el 29/11/2026 la descarga de MITECO tardó unos 2 s y el procesado 0,7 s; el 28/11, hasta 33 s), así que la primera búsqueda cercana no espera esa descarga; `/health` responde desde el primer momento. La caché sigue el [ADR-003](docs/decisions/003-politica-datos-antiguos.md): datos frescos durante 10 min; entre 10 y 30 min se sirven al momento como `stale` mientras se refrescan en segundo plano (un solo refresco a la vez); a partir de 30 min la petición espera al refresco. Con el comando documentado, la consola muestra líneas INFO `[fuelroute...]` con el estado de la caché (`hit`, `miss`, `refreshed`, `stale`), los tiempos de MITECO (`download_ms`, `decode_ms`, `parse_ms`, bytes y número de estaciones) y el fin del warm-up; no incluyen coordenadas, IP ni parámetros de consulta. También están disponibles `GET /fuels`, `GET /provinces` y `GET /municipalities` (opcionalmente `?province_id=02`). Los catálogos responden con `items` normalizados y `freshness` (`fetched_at` UTC, `age_seconds`, `state`, `is_stale`). Una entrada stale utilizable responde 200 y se marca como tal. El primer acceso a un catálogo consulta MITECO; `/health` no lo hace. La API local puede arrancar sin `.env`; la URL del backend se configura en el móvil.

`GET /stations/nearby` conserva `lat`, `lon`, `fuel`, `radius_km` y `limit` opcional (1..100). `fuel` es el ID textual de `/fuels`, incluidos ceros iniciales; el radio Haversine es inclusivo. Acepta también `autonomy_km`, `safety_reserve_percent` (20 % por defecto), `consumption_l_100km`, `liters` y `sort_by` (`distance` por defecto, `price`, `effective_cost` o `recommended`). El límite se aplica tras ordenar todos los candidatos del radio; `effective_cost` requiere consumo y litros. `recommended` ordena por coste efectivo si hay consumo y litros y, si no, por precio; los empates se deciden por distancia y después por ID de estación. La respuesta incluye `applied_sort` (`distance`, `price` o `effective_cost`) con el criterio aplicado. La app usa «Recomendado» como orden por defecto y explica bajo las opciones qué criterio se ha aplicado.

`GET /stations/search?municipality_id=02001&fuel=01` permite buscar sin ubicación. Ambos parámetros son IDs oficiales numéricos conservados como texto, incluidos ceros iniciales. La respuesta contiene `items` normalizados (estación y precio del combustible elegido) y `freshness`; no incluye distancia, alcance ni costes de viaje. Se omiten estaciones sin precio publicado para ese combustible. La ruta resuelve el producto desde el catálogo y usa exclusivamente la operación filtrada del proveedor existente; sus errores mantienen la política pública 502/503. La [decisión de arquitectura](docs/decisions/001-manual-search-api.md) registra esta frontera. El móvil consulta solo el backend FuelRoute mediante su cliente HTTP, sin llamar directamente a MITECO.

El MVP móvil usa provisionalmente un radio fijo de 25 km en línea recta para la búsqueda cercana. Está definido como `DEFAULT_NEARBY_RADIUS_KM` en `mobile/src/domain/nearbyQuery.ts`; no es distancia por carretera ni una preferencia persistida.

La distancia es origen → estación en línea recta, no carretera, ida y vuelta ni desvío real. `possibly_reachable` solo indica alcance provisional: confirma la ruta; `not_reachable` indica fuera del margen incluso en línea recta. El coste de desplazamiento aproxima el combustible consumido valorándolo al precio de reposición de la estación candidata, no al precio histórico del depósito. Sin autonomía, litros o consumo, los campos que dependen de ellos son `null`; el coste efectivo solo existe con litros y consumo. No se calcula ahorro.

## Móvil

```powershell
cd mobile
npm.cmd ci
npm.cmd run lint
npm.cmd run format:check
npm.cmd run typecheck
npm.cmd run test
npx.cmd expo install --check
npm.cmd run bundle
npx.cmd expo export --platform ios
npm.cmd start
```

`bundle` exporta un bundle Android con Metro sin emulador, y `expo export --platform ios` exporta el de iOS; los dos corren en CI. Ninguno sustituye la prueba en el iPhone. `dist/` es generado y se ignora. Al arrancar, `expo start` puede reescribir `mobile/tsconfig.json` (añade `include` para las rutas tipadas): no versionar ese cambio por accidente.

### Conexión móvil al backend

Expo Router arranca desde `expo-router/entry` y muestra la ruta `mobile/src/app/index.tsx`. La instalación de Router incorpora `expo-router`, `react-native-safe-area-context`, `react-native-screens`, `expo-linking` y `expo-constants`; `expo-status-bar` ya existía. También se fija `react-dom` en la versión compatible del SDK para que `npm ci` resuelva su dependencia opcional sin conflicto con React. El cliente HTTP toma la base de `EXPO_PUBLIC_API_URL`, una URL HTTP(S) absoluta sin barra final significativa. La variable es pública en el bundle: no incluir secretos. Copiar `mobile/.env.example` a `mobile/.env.local` y ajustar la URL local; `.env.local` se ignora en Git. Reiniciar Expo tras cambiarla. Si falta o es inválida, el cliente produce un error de configuración al intentar consultar la API.

En el emulador Android, `localhost` apunta al emulador; `10.0.2.2` es el alias del host **solo para el emulador Android**. En un dispositivo físico usar una dirección alcanzable del ordenador en la LAN y mantenerla solo en la configuración local ignorada. Para esa prueba posterior, FastAPI deberá escuchar en una interfaz alcanzable, no solo `127.0.0.1`. No abrir el backend públicamente. El túnel de Expo no expone FastAPI automáticamente.

### Ejecución en iPhone (plataforma prioritaria)

Metro/Expo sirve el código de la app y FastAPI sirve la API HTTP en otro proceso y puerto. No hace falta Mac ni Xcode: la app corre dentro de Expo Go.

1. **Cuentas.** Instalar Expo Go desde la App Store e iniciar sesión. En el PC, iniciar sesión en Expo CLI con la **misma cuenta**: `npx.cmd expo login`, y comprobarlo con `npx.cmd expo whoami`. Si no coinciden, Expo Go muestra «You're signed in to Expo Go as … but not signed in to Expo CLI» y no abre el proyecto.
2. **Red.** El iPhone y el PC tienen que estar en la **misma Wi‑Fi**. En Windows, esa red debe tener el perfil **Privado**. Algunas redes de invitados aíslan a los clientes y no sirven.
3. **Permiso de «Red local».** La primera vez, iOS pide permiso de red local para Expo Go: concederlo. Si se denegó, activarlo en Ajustes → Privacidad y seguridad → Red local → Expo Go.
4. **Backend en la LAN, solo en redes privadas.** Desde `backend/`, arrancar FastAPI en la IP del PC en la LAN:

   ```powershell
   uv run --locked uvicorn app:app --host '<LAN_IP_DEL_ORDENADOR>' --port 8000 --no-access-log
   ```

   Sustituir el placeholder por la IP local del PC. No usar `0.0.0.0` en redes públicas, no abrir el servicio a Internet ni configurar port forwarding. Si el firewall de Windows pide una regla, limitarla al perfil Privado.

   `--no-access-log` evita que uvicorn escriba en consola cada petición, que en `/stations/nearby` incluye `lat`, `lon` y la IP del teléfono (§35 de `PROJECT_CONTEXT.md`: minimizar datos personales). Para depurar sin ese flag, no pegar esas líneas sin tapar coordenadas e IP.
5. **Comprobar `/health` desde Safari** en el iPhone: `http://<LAN_IP_DEL_ORDENADOR>:8000/health` debe devolver `{"status":"ok"}`. Si no carga, el problema es de red o de firewall, no de la app.
6. **Configurar la app.** En `mobile/.env.local` (ignorado en Git; copiarlo desde `.env.example`), poner `EXPO_PUBLIC_API_URL=http://<LAN_IP_DEL_ORDENADOR>:8000`. No versionar esa IP.
7. **Arrancar Expo.** Desde `mobile/`, ejecutar `npm.cmd start`. Abrir el proyecto en Expo Go desde «Development servers», o escanear el QR con la cámara. Reiniciar Expo después de cambiar `.env.local`.

Si Expo Go muestra «Project is incompatible with this version of Expo Go», el SDK del proyecto no coincide con el de Expo Go: hace falta un PR de actualización de SDK ([ADR-002](docs/decisions/002-ios-plataforma-prioritaria.md)). El registro del smoke en el iPhone está en [docs/phase4-smoke.md](docs/phase4-smoke.md).

### Ejecución en Android (opcional)

Android sigue siendo compatible, pero no se valida en un dispositivo físico. Desde `backend/`, el entrypoint real es `app:app`:

```powershell
uv sync --locked
uv run --locked uvicorn app:app --host 127.0.0.1 --port 8000 --no-access-log
```

En otra terminal, `Invoke-RestMethod http://127.0.0.1:8000/health` debe devolver `status: ok`. El backend ligado al loopback del ordenador es suficiente para **Android Emulator**: dentro del emulador, `127.0.0.1` es el propio emulador y `10.0.2.2` es el alias especial del loopback del host. Desde `mobile/`, crear la configuración local ignorada y arrancar Expo:

```powershell
Copy-Item .env.example .env.local
# .env.local: EXPO_PUBLIC_API_URL=http://10.0.2.2:8000
npm.cmd ci
npm.cmd run android
```

Se necesita Android Emulator instalado y configurado; `npm.cmd run android` inicia Expo y solicita abrir la app en el emulador. La URL `10.0.2.2` **no sirve para un teléfono físico**. En un Android físico, ordenador y teléfono deben comunicarse por la misma red local o una configuración equivalente. Configurar solo en `mobile/.env.local`:

```text
EXPO_PUBLIC_API_URL=http://<LAN_IP_DEL_ORDENADOR>:8000
```

Arrancar FastAPI escuchando en la interfaz LAN correspondiente, por ejemplo desde `backend/` con `uv run --locked uvicorn app:app --host '<LAN_IP_DEL_ORDENADOR>' --port 8000 --no-access-log`, sustituyendo el placeholder por la dirección local del ordenador. No versionar esa IP ni abrir el servicio a Internet; no configurar port forwarding del router. Si el firewall exige una regla, limitarla a la red o perfil privado. Verificar desde el navegador del teléfono `http://<LAN_IP_DEL_ORDENADOR>:8000/health`. Antes de cada búsqueda, la app comprueba `/health` con un timeout de 3 s: si el backend no responde (por ejemplo, porque está parado y el firewall de Windows descarta los paquetes sin contestar), muestra «No se puede conectar con el servicio» en lugar de esperar al timeout de la búsqueda. Limitación conocida: con una Wi‑Fi muy lenta en la que `/health` tarde más de 3 s, también se muestra ese mensaje; y cada búsqueda suma una petición corta a `/health`. Después, desde `mobile/`, ejecutar `npm.cmd start` y abrir el QR con Expo Go. Si se usa un túnel para alcanzar **Metro**, FastAPI sigue necesitando su propia URL alcanzable desde el teléfono: el túnel de Expo no lo expone.

`EXPO_PUBLIC_API_URL` se incorpora al JavaScript de la app y no admite secretos. `.env.example` es un ejemplo versionado, no la configuración personal. El [checklist de smoke de Fase 4](docs/phase4-smoke.md) separa las comprobaciones técnicas de la evidencia visual/manual.

La búsqueda manual móvil se abre desde Inicio o después de un fallo de ubicación, permite elegir provincia, municipio y combustible desde los catálogos del backend y funciona sin GPS. Sin ubicación del usuario no se calcula ni muestra distancia. La selección y los resultados viven solo en memoria durante el flujo Manual → Resultados → Detalle.

El botón «Ir» de las tarjetas de resultados (cercanos y manuales) y de los detalles abre Google Maps con la ruta en coche hasta la estación (`https://www.google.com/maps/dir/?api=1&destination=<lat>,<lon>&travelmode=driving`). Solo se envían las coordenadas de la estación, nunca la ubicación del usuario. En iOS abre la app de Google Maps si está instalada y, si no, la web; no requiere configuración en `app.json`. Si la estación no tiene coordenadas válidas, el botón aparece deshabilitado con una explicación.

Si la ubicación es aproximada, los resultados cercanos muestran «Tu ubicación es aproximada: las distancias pueden variar varios km» sin bloquear la búsqueda. Se considera aproximada si el permiso solo da ubicación aproximada (iOS 14+ con «Ubicación precisa» desactivada, `ios.accuracy = 'reduced'`; Android `coarse`) o si el radio de incertidumbre de la posición (`coords.accuracy`) supera 1000 m. Esa marca solo se muestra en la app: no se envía al backend ni se guarda.

### Vehículo local (incremento 4.2)

Inicio carga un único vehículo activo desde AsyncStorage. Si no existe, ofrece «Configurar vehículo»; «Mi vehículo» permite crearlo o editarlo. Se guarda bajo la clave versionada `fuelroute.vehicle.v1` como JSON con versión 1. La lectura y la escritura validan el vehículo; un registro incompatible no se borra automáticamente. AsyncStorage no cifra los datos, por lo que aquí solo se guardan los campos del vehículo y nunca credenciales, ubicación o búsquedas.

El combustible se elige del catálogo `GET /fuels` usando el cliente HTTP existente. El ID se conserva como texto, incluidos ceros iniciales. El catálogo stale sigue siendo seleccionable y se señala como antiguo. Los errores de lectura, escritura y catálogo ofrecen mensajes aptos para usuario y reintento cuando corresponde.

## Servidor en casa con Tailscale

Para usar la app fuera de casa, el backend corre en este PC Windows y solo se alcanza por la red privada de [Tailscale](https://tailscale.com/) (plan Personal, gratuito). No se expone a Internet ni escucha en la LAN ([ADR-004](docs/decisions/004-uso-fuera-de-casa.md)). Funciona mientras el PC esté encendido, sin suspender y con la sesión de Windows iniciada. Si algo falla, consulta el [runbook](docs/runbook.md).

### 1. Instalar Tailscale (lo hace el propietario)

1. **En el PC.** Instala Tailscale para Windows desde <https://tailscale.com/download>. Inicia sesión con tu cuenta. Al instalarse arranca como servicio con Windows.
2. **En el iPhone.** Instala Tailscale desde la App Store e inicia sesión con la **misma cuenta**. Activa la VPN.
3. **Comprobación.** `tailscale ip -4` debe devolver una dirección `100.x.y.z`. `tailscale status` muestra el nombre MagicDNS del PC. No versiones ni pegues esa IP ni ese nombre.

### 2. Arrancar el backend a mano

```powershell
powershell -ExecutionPolicy Bypass -File scripts/serve.ps1
```

`serve.ps1` ejecuta `uv run --locked python -m fuelroute.server` desde `backend/`, en el puerto 8000 (`-Port` para cambiarlo).

- **Dirección.** El lanzador obtiene la IP de Tailscale en tiempo de ejecución con `tailscale ip -4`. Solo admite el rango `100.64.0.0/10` y escucha únicamente en esa dirección, así que `http://127.0.0.1:8000` y la IP de la LAN no responden.
- **Logs.** Mantiene `--no-access-log` (sin `lat`, `lon` ni IP del teléfono) y el logging INFO de la fase 5. Tapa cualquier IP en los logs.
- **Sin Tailscale.** Si falta Tailscale, está parado o sin sesión iniciada, termina con código 3 y un mensaje como `ERROR: No se encuentra Tailscale. Instálalo e inicia sesión…`.

### 3. Arranque automático al iniciar sesión

> Estos scripts **cambian la configuración del sistema**: los ejecuta el propietario o se ejecutan con su aprobación expresa.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/install-server-task.ps1 -StartNow
```

- **Qué registra.** Una tarea programada «FuelRoute ES backend» del usuario actual. Se ejecuta **al iniciar sesión en Windows**, sin elevación y sin guardar ninguna contraseña. Lanza `serve.ps1 -Supervise` en una ventana oculta.
- **Supervisor.** Espera a que Tailscale tenga IP (reintenta cada 15 s) y relanza el backend 10 s después de que termine. Si se relanza más de 5 veces en 10 min, espera 5 min.
- **Ajustes de la tarea.** Sin límite de tiempo, funciona con batería, admite una sola instancia y hace 3 reinicios cada minuto si falla el propio supervisor.
- **Confirmación.** El script pide confirmación antes de registrar la tarea.
- **Acceso denegado.** Si Windows responde «Acceso denegado», ejecútalo en una PowerShell abierta como administrador.

Tras un reinicio hay que iniciar sesión en Windows para que arranque la tarea: se usa el disparador «al iniciar sesión» porque el de «al iniciar el sistema» exige ejecutarla como SYSTEM o guardar la contraseña, y `uv` vive en el perfil del usuario.

Para deshacerlo, este script detiene y borra la tarea y para los procesos del backend que queden:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/uninstall-server-task.ps1
```

Comprobar el estado: `Get-ScheduledTask -TaskName 'FuelRoute ES backend'`. Arrancar o parar a mano: `Start-ScheduledTask` / `Stop-ScheduledTask` con el mismo `-TaskName`.

### 4. Logs

Los logs están en `%LOCALAPPDATA%\FuelRouteES\logs`, fuera del repositorio:

- `server.log`: backend y uvicorn, rotado a 1 MB con 3 copias, unos 4 MB como máximo.
- `supervisor.log`: arranques y reinicios. Pasa a `.1` al superar 1 MB.

No contienen coordenadas. Cualquier IP queda tapada como `<ip>`, también en los errores con traza y en los avisos de otras librerías. Para borrarlos, elimina la carpeta. Para ver el final:

```powershell
Get-Content "$env:LOCALAPPDATA\FuelRouteES\logs\server.log" -Tail 30
```

### 5. Firewall (solo si hace falta y con aprobación)

Si `/health` no responde desde el iPhone con Tailscale activo, añade una regla de entrada limitada a la interfaz y al rango de Tailscale. Hay que ejecutarla en una PowerShell de administrador:

```powershell
New-NetFirewallRule -DisplayName 'FuelRoute ES backend (Tailscale)' -Direction Inbound -Protocol TCP -LocalPort 8000 -InterfaceAlias 'Tailscale' -RemoteAddress 100.64.0.0/10 -Action Allow
```

Para deshacerla: `Remove-NetFirewallRule -DisplayName 'FuelRoute ES backend (Tailscale)'`. El perfil de red de la LAN no hay que cambiarlo, porque el backend no escucha en ella.

### 6. Energía (solo documentado)

- **Suspendido o apagado.** Con el PC suspendido o apagado, la app no funciona fuera de casa. Hoy el PC no queda encendido de forma continua.
- **Encendido continuo.** Para dejarlo siempre encendido: `powercfg /change standby-timeout-ac 0` desactiva la suspensión con corriente. Para volver atrás, `powercfg /change standby-timeout-ac <minutos>` con el valor que tenías, que puedes ver en Configuración → Sistema → Inicio/apagado. Tenerlo encendido 24/7 tiene un coste eléctrico.
- **Cortes de luz.** Para que el PC vuelva a arrancar tras un corte, algunas BIOS tienen la opción *Restore on AC power loss*. Aun así, hace falta iniciar sesión en Windows.
- **Actualizaciones de Windows.** Pueden reiniciar el PC. La tarea vuelve a arrancar al iniciar sesión.

### Medir la cadencia de MITECO (fase 5b, incremento D)

Cada descarga de estaciones deja en `server.log` la marca temporal que devuelve MITECO y una huella de los precios: `miteco fetch … reported_at=<Fecha ISO> prices_sha=<12 hex>`.
- La huella es un hash de (estación, producto, precio): solo cambia cuando cambian los precios.
- Sin coordenadas, direcciones ni IDs.

Para tener datos aunque no uses la app, deja una sonda en una terminal mientras el PC está encendido:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/probe-miteco.ps1
```

La sonda consulta cada 15 min el backend con una búsqueda fija y pública: Madrid (`4354`, el ID de MITECO, no el código del INE) y Gasolina 95 E5. Se para con Ctrl+C.

- **Cuándo deja línea en el log.** Solo cuando la caché de esa búsqueda tiene más de 10 min, por eso se consulta cada 15. Con la caché fresca, la consulta es un `hit` y no deja línea `miteco fetch`.
- **Qué mide.** Los precios de un municipio, no el listado nacional que usa la búsqueda cercana. Las búsquedas reales de la app añaden también líneas del listado nacional (`operation=stations`).

Para ver el resumen:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/probe-miteco.ps1 -Report
```

Muestra las descargas, los cambios de precios y de fecha, y las horas cubiertas (sin contar los huecos de más de 30 min). También da el intervalo entre cambios, calculado solo entre cambios consecutivos sin huecos de por medio. Un cambio detectado justo después de un hueco se cuenta aparte, porque no se sabe cuándo ocurrió. Se puede ejecutar con el backend en marcha. Hay que ejecutarlo desde tu terminal: lee el log real de la tarea.

### 7. Prueba desde el iPhone

Con **datos móviles**, el Wi‑Fi desactivado y Tailscale activo, abre en Safari `http://<nombre-MagicDNS>:8000/health`. Debe devolver `{"status":"ok"}`. Si no responde, comprueba lo siguiente:

- Que el PC está encendido y con la sesión iniciada.
- Que `tailscale status` muestra los dos dispositivos.
- El final de `server.log`.
- La regla de firewall del punto 5.

## Publicar la app con EAS Update

Fuera de casa, la app se abre en Expo Go desde [EAS Update](https://docs.expo.dev/eas-update/introduction/) (plan Free: 1000 usuarios activos al mes y 100 GiB de tráfico), sin Metro ([ADR-004](docs/decisions/004-uso-fuera-de-casa.md)). El proyecto de EAS es `@kastatm/fuelroute-es`: `mobile/app.json` guarda su `projectId`, el `owner`, `runtimeVersion` (política `appVersion`, hoy `0.0.0`) y `updates.url`. `eas update:configure` exige `expo-updates`, así que está instalado aunque la app solo corra en Expo Go.

### Requisitos

- **Sesión en EAS**, que inicia el propietario. Desde `mobile/`, ejecuta `npx.cmd eas-cli@latest login` y compruébalo con `npx.cmd eas-cli@latest whoami`. Expo Go en el iPhone tiene que usar la misma cuenta: desde mayo de 2026, Expo Go solo carga updates de proyectos de tu cuenta.
- **Tailscale activo** en el PC, con MagicDNS. El backend tiene que estar en marcha (sección anterior) para que la app funcione.

### Publicar

Desde la raíz del repositorio, en `main` actualizado y con el árbol limpio:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/publish-update.ps1
```

El script hace lo siguiente:

1. **Git.** Comprueba que el árbol está limpio y que estás en `main`, igual a `origin/main`. `expo start` reescribe `mobile/tsconfig.json`: antes de publicar, `git restore mobile/tsconfig.json`.
2. **EAS.** Comprueba la sesión con `eas whoami`.
3. **Checks.** Ejecuta `scripts/check.ps1 -Only mobile`.
4. **URL de la API.** Calcula `EXPO_PUBLIC_API_URL = http://<nombre MagicDNS del PC>:8000` a partir de `tailscale status --json`. Con `-ApiUrl` puedes indicar otra.
5. **Publicación.** Publica en el canal `production`, solo para iOS, con el mensaje `main <sha>: <asunto del commit>`, y muestra el ID del grupo del update.

Sobre la URL de la API:
- Solo se define para ese proceso: no se escribe en ningún archivo y tiene prioridad sobre `mobile/.env.local` (comprobado con un `expo export` local).
- No definas `EXPO_PUBLIC_API_URL` en el entorno `production` de EAS. Hoy ese entorno no tiene variables (`eas update` lo indica al publicar) y no se ha comprobado cuál ganaría frente a la del proceso.
- **Queda dentro del bundle publicado.** Es aceptable porque solo se alcanza dentro de la tailnet.
- No se versiona. En la consola sale tapada como `<api-host>`.

Solo se publica para iOS: el destino es Expo Go en el iPhone ([ADR-002](docs/decisions/002-ios-plataforma-prioritaria.md)), y sin `--platform` el export también intentaría web y fallaría porque falta `react-native-web`.

No se publica desde CI, porque haría falta un `EXPO_TOKEN` en GitHub.

### Abrir el update en el iPhone

Hace falta Expo Go con la sesión de la cuenta del proyecto. Abre Expo Go y elige **fuelroute-es** en su pantalla de inicio: se carga el último update del canal, sin Metro. Comprobado el 07/12/2026.

Al reabrir la app, Expo Go descarga el update más reciente.

Si Expo Go pasa a un SDK nuevo, la app deja de abrir hasta actualizar el proyecto y publicar otra vez ([ADR-002](docs/decisions/002-ios-plataforma-prioritaria.md)).

## Spike MITECO

Desde `backend/`, ejecutar voluntariamente:

```powershell
uv run --locked python scripts/miteco_spike.py
```

La consulta usa un timeout de 15 segundos, lee la provincia 51 (Ceuta) y sobrescribe el fixture pequeño solo si obtiene estaciones válidas. La API externa no forma parte de los tests normales ni del CI. El contrato observado, procedencia y dudas constan en [docs/miteco-api.md](docs/miteco-api.md).

## Colaboración y CI

Usar ramas cortas, PR hacia `main`, revisión propia documentada y squash merge. La plantilla de PR pide alcance, riesgos, pruebas y evidencia. El repositorio público [KastaTM/fuelroute-es](https://github.com/KastaTM/fuelroute-es) tiene `main` protegida: PR, checks `backend`, `mobile` y `security`, rama actualizada, comentarios resueltos y aplicación a administradores. Se requieren 0 aprobaciones porque hay un único mantenedor; no hay `CODEOWNERS` sin revisores reales. La [ejecución CI del SHA aprobado de Fase 0](https://github.com/KastaTM/fuelroute-es/actions/runs/36171654419) terminó con los tres jobs en `success`.

Los ADR se crean desde [docs/decisions/000-template.md](docs/decisions/000-template.md). Este bootstrap no despliega servicios ni añade credenciales.
