# Fase 4 — checklist manual de smoke

**Plataforma obligatoria: iPhone físico con Expo Go** ([ADR-002](decisions/002-ios-plataforma-prioritaria.md)). La sección Android es opcional. Los tests offline, los bundles de Metro y arrancar Expo no sustituyen la evidencia visual en el dispositivo. Un estado desconocido no cuenta como PASS. Para registrar el smoke paso a paso, usar el skill `/ios-smoke-record`.

## iPhone (obligatorio)

### Preparación

Seguir la sección «Ejecución en iPhone» del [README](../README.md#ejecución-en-iphone-plataforma-prioritaria):
- misma cuenta en Expo Go y en Expo CLI;
- misma Wi‑Fi con perfil Privado en Windows;
- permiso de «Red local»;
- backend en la IP de la LAN, solo en redes privadas;
- `/health` comprobado desde Safari;
- `EXPO_PUBLIC_API_URL` configurada en `mobile/.env.local`.

Los catálogos y las estaciones necesitan que el backend alcance MITECO. Si MITECO no responde, se anota el error observado y el paso no cuenta como PASS.

**No registrar** la IP de la LAN, coordenadas, direcciones ni nombres de la red Wi‑Fi. Para la distancia basta con «en línea recta, N km».

### Cabecera

| Campo | Valor |
| --- | --- |
| Fecha | 2026-11-28 |
| Modelo de iPhone | iPhone 17 |
| Versión de iOS | 27.2.1 |
| Versión de Expo Go | 58.0.5 (admite SDK 58.0.0) |
| SHA probado | `ec1fe03` (`main`, squash del PR #7) |
| Backend | uvicorn en la IP de la LAN del PC (no se registra); `/health` OK desde Safari. Expo arrancado con `EXPO_PUBLIC_API_URL` como variable de entorno de la sesión, sin `.env.local` |

### Pasos

| Nº | Paso | Resultado | Observado |
| --- | --- | --- | --- |
| E1 | La app arranca en Expo Go | PASS | En `ec1fe03` la app abre desde «Development servers» y Metro hace `iOS Bundled … (1350 modules)` sin errores. Antes, el 2026-11-28: SDK 57 (`1a98cc7`) FAIL, «Project is incompatible with this version of Expo Go… for SDK 58.0.0»; SDK 58 (`05a7459`) PASS. Hace falta la misma cuenta en Expo Go y en Expo CLI |
| E2 | Crear el vehículo con un combustible del catálogo, editarlo, cerrar Expo Go del todo, reabrir: el vehículo sigue ahí | PASS | El vehículo editado persiste después de cerrar Expo Go del todo |
| E3 | Inicio muestra el vehículo; autonomía y litros son opcionales y aceptan valores válidos | PASS | Acepta los campos vacíos y valores válidos |
| E4 | Aparece la explicación antes del permiso; se concede «Al usarse la app» | PASS | Explicación antes del diálogo de iOS; concedido «Al usarse la app» |
| E5 | Búsqueda cercana con GPS real: aparece el loading y luego estaciones reales | PASS con hallazgo | Aparecen el loading y estaciones reales. **Hallazgo H1:** con el backend en marcha, la búsqueda cercana da a veces «El servicio tarda demasiado en responder» y hacen falta un par de reintentos. Causa probable: la primera consulta a MITECO, con la caché vacía, supera el timeout del cliente. No corregido |
| E6 | Cada resultado muestra precio, distancia «en línea recta», estado de alcance según la autonomía y costes cuando proceden | PASS | |
| E7 | Se puede ordenar por distancia, por precio y por coste efectivo | PASS | Cada cambio de orden hace una petición nueva al backend con la misma posición, sin volver a pedir el GPS |
| E8 | Al ir a Detalle y volver se conservan la lista y el orden, sin volver a pedir GPS | PASS | |
| E9 | Búsqueda manual por provincia, municipio y combustible sin GPS; al cambiar de provincia se invalida el municipio | PASS | |
| E10 | Los resultados manuales no muestran distancia, alcance ni costes; Detalle y volver funcionan | PASS | |
| E11 | Con el backend detenido aparece un error de conexión seguro (ni «sin resultados», ni URL, ni traza) | PASS con hallazgo | Búsqueda cercana: «El servicio tarda demasiado en responder. Inténtalo de nuevo.». Búsqueda manual: no se puede cargar el catálogo. Ninguno muestra URL, traza ni «sin resultados». **Hallazgo H2:** con el servidor caído, la búsqueda cercana muestra el mensaje de timeout y no el de conexión, lo que puede confundir. No corregido |
| E12 | Al reiniciar el backend, el reintento recupera el flujo | PASS con observación | Búsqueda manual: se recupera sin reintentos extra. Búsqueda cercana: hacen falta 2 reintentos (ver H1). En el log solo aparece una petición `/stations/nearby` completada; los intentos anteriores agotaron el timeout del cliente |
| E13 | Con el permiso revocado y denegado aparece «Buscar por municipio», que abre la búsqueda manual sin pedir GPS | PASS | |
| E14 | Con la Ubicación precisa desactivada, anotar el comportamiento. Si no hay aviso, es un hallazgo: no se corrige sin aprobación | Registrado: hallazgo | **Hallazgo H3:** la app no avisa de que la ubicación es aproximada. Las distancias salen «medianamente razonables», según el propietario. No corregido |
| E15 | Con la fuente del sistema grande, anotar problemas de legibilidad | PASS | No se ven problemas de legibilidad en Inicio, resultados ni detalle |
| Log | ¿El log de acceso de uvicorn registra `lat`/`lon` en `/stations/nearby`? Pegar una línea con los valores e IP tapados (`***`) | Registrado: hallazgo | **Hallazgo H4 (privacidad):** sí. El log de acceso registra `lat` y `lon` con la precisión completa del dispositivo, junto con la IP del cliente en la LAN. Línea tapada: `INFO:     ***:***** - "GET /stations/nearby?lat=***&lon=***&fuel=1&radius_km=25&consumption_l_100km=6&autonomy_km=400&liters=30&sort_by=distance HTTP/1.1" 200 OK`. No corregido |

E1–E13 en PASS son condición de cierre (criterio D1 del brief 05). E14, E15 y el log se registran aunque no sean PASS (criterio D2).

**Resultado del 2026-11-28 sobre `ec1fe03`:** E1–E13 en PASS (E5, E11 y E12 con hallazgos u observaciones). E14 y el log, registrados como hallazgos. E15 en PASS. Los hallazgos H1–H4 quedan pendientes de clasificación y aprobación en `docs/phases/05-report.md`.

## Re-smoke parcial sobre `feae623` (2026-11-29)

Pedido por el orquestador para cerrar el brief 05: comprueba H1 en uso real (warm-up y caducidad de la caché) y repite los pasos de error y de permiso. Usa la skill `ios-smoke-record`.

| Campo | Valor |
| --- | --- |
| Fecha | 2026-11-29, de 13:11 a 13:37 aprox. |
| Dispositivo | iPhone 17, iOS 27.2.1, Expo Go 58.0.5 (admite SDK 58.0.0) |
| SHA probado | `feae623` (`main`, squash del PR #13). La rama `phase4/close-evidence` solo cambia documentación |
| Backend | En la IP de la LAN del PC (no se registra), sin log de acceso. Para poder ver la hora de «cache warm-up completed» se arrancó con un wrapper equivalente al comando documentado más el logging a nivel INFO: `uv run --locked python -c "import logging, uvicorn; logging.basicConfig(level=logging.INFO, format='%(asctime)s %(name)s %(message)s'); uvicorn.run('app:app', host='<LAN_IP>', port=8000, access_log=False)"` |
| App | Expo con `EXPO_PUBLIC_API_URL` como variable de entorno de la sesión |

| Nº | Paso | Resultado | Observado |
| --- | --- | --- | --- |
| S1 | Tiempo hasta «cache warm-up completed» | Verificado | Productos a las 13:11:01,37; estaciones a las 13:11:01,97; `cache warm-up completed` a las **13:11:03,97**: **~2,6 s** desde el arranque. En el segundo arranque (E12) fueron ~2,4 s. **Nota:** con el comando documentado (`uvicorn … --no-access-log`) esta línea **no aparece**, porque se escribe con el logger `app` a nivel INFO y uvicorn no lo configura. Solo se ven los avisos de nivel WARNING o superior, como el de fallo del warm-up |
| S2 | Búsqueda cercana nada más arrancar, antes de que termine el warm-up | No reproducible | La búsqueda, lanzada a la señal de arranque, dio resultados en **~2 s**. En el log solo hay una descarga de `EstacionesTerrestres`, así que se sirvió con el warm-up ya terminado. Con un warm-up de ~2,6 s no se puede lanzar a mano una búsqueda que llegue antes |
| S3 | Con el warm-up terminado: E5, E6 y E7 | PASS | E5: carga casi instantánea y estaciones reales. E6 y E7: PASS |
| S4 | Búsqueda cercana tras 11–12 min de inactividad | PASS | Sin actividad de 13:16:38 a 13:28:14; caché con ~17 min (caducada a los 10). Búsqueda: **~3 s, con resultados y 0 reintentos**. El log confirma el refresco **síncrono**: la búsqueda provocó una nueva descarga de `EstacionesTerrestres` a las 13:29:27. El 28/11, el mismo refresco tardaba entre 24 y 33 s: el tiempo depende de la latencia de MITECO en cada momento |
| S5 | E11 y E12: backend parado → mensaje → arrancar → reintento | PASS | E11: la búsqueda cercana muestra «No se puede conectar con el servicio. Comprueba tu conexión.» al cabo de **~30 s**, con «Reintentar búsqueda». La manual muestra «No se pudo cargar el catálogo de provincias» y «… de combustibles» al cabo de **~15 s**. Sin URL, sin traza y sin «sin resultados». Hoy aparece el mensaje de **conexión**, no el de timeout (H2 no reproducido), pero tarda hasta 30 s. E12: todo se recupera **al primer reintento** |
| S6 | E13: permiso denegado → búsqueda manual | PASS | Aparece «Buscar por municipio» y abre la búsqueda manual sin pedir el GPS |
| S7 | «Buscar por municipio» sin vehículo guardado | No ejecutado | No se puede probar sin tocar código ni borrar los datos de Expo Go: la app no tiene opción para borrar el vehículo. La evidencia es el test `mobile/tests/homeManualAccess.test.tsx` (PR #13) |

## Anexo: Android (opcional)

Se conserva el procedimiento original. Ya no es condición de cierre.

### Preparación común


- Desde `backend/`: `uv sync --locked` y `uv run --locked uvicorn app:app --host 127.0.0.1 --port 8000 --no-access-log` para el emulador. Confirmar `http://127.0.0.1:8000/health` desde el ordenador. Los catálogos y estaciones requieren que el backend alcance MITECO en la prueba real.
- Desde `mobile/`: `npm.cmd ci`, copiar `.env.example` a `.env.local` y comprobar `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000` para Android Emulator. Reiniciar Expo tras cambiar la variable.
- Tener Android Emulator instalado y un AVD disponible. Comprobar `adb version` y `adb devices`; arrancar el emulador si no aparece. Dar al emulador una ubicación simulada válida en España mediante sus controles.
- Desde `mobile/`: `npm.cmd run android`, o `npm.cmd start` y pulsar `A` con el emulador abierto. Expo/Metro y FastAPI son procesos distintos. `10.0.2.2` es el alias del loopback del ordenador únicamente dentro de Android Emulator; `127.0.0.1` dentro del emulador apunta al propio emulador.
- Para un Android físico, configurar `mobile/.env.local` con `EXPO_PUBLIC_API_URL=http://<LAN_IP_DEL_ORDENADOR>:8000`. Iniciar el backend en la interfaz LAN correspondiente y confirmar `/health` desde el navegador del teléfono. Ordenador y teléfono deben comunicarse por la misma red local o equivalente. Arrancar Expo con `npm.cmd start` y abrir el QR en Expo Go. Un túnel de Metro no expone FastAPI. No versionar la IP, abrir el backend a Internet ni hacer port forwarding.

### A. Smoke visual en Android Emulator

Registrar cada paso en la plantilla final. Usar una sesión con backend y MITECO accesibles; si el proveedor falla, anotar el error observado y repetir cuando esté disponible, sin convertirlo en PASS de resultados reales.

| Paso | Acción y resultado esperado |
| --- | --- |
| 1 | Abrir la app; Inicio aparece sin error nativo. |
| 2 | En primera ejecución aparece «Configurar vehículo», o se carga el vehículo previamente guardado sin solicitar GPS. |
| 3 | Crear o cargar un vehículo con combustible del catálogo y consumo válido; volver a Inicio. |
| 4 | Inicio muestra alias, combustible y consumo del vehículo. Editar el vehículo y confirmar el cambio en Inicio. |
| 5 | Dejar autonomía y litros vacíos y comprobar que son opcionales. Repetir después con valores válidos y comprobar que el formulario los acepta. |
| 6 | Pulsar «Buscar cerca de mí» y leer la explicación previa al permiso. |
| 7 | Continuar y conceder solo permiso foreground cuando Android lo solicite. |
| 8 | Confirmar que el emulador tiene ubicación disponible y válida. |
| 9 | Observar el estado de solicitud/obtención de ubicación y después el loading de resultados. |
| 10 | Confirmar resultados de estaciones reales del backend; si la respuesta legítima es vacía, registrar «sin estaciones» y elegir una ubicación con candidatos para completar los pasos siguientes. |
| 11 | En una tarjeta, verificar precio del combustible elegido y distancia expresada en línea recta. |
| 12 | Verificar el estado de alcance provisional, fuera de margen o desconocido según la autonomía indicada; no tratarlo como garantía de ruta. |
| 13 | Si los datos llegan stale, confirmar el aviso textual. No exigir que el proveedor produzca stale. |
| 14 | Cambiar el orden por distancia y precio; si hay litros y consumo, comprobar también coste efectivo. |
| 15 | Pulsar «Ver» y comprobar el detalle de la estación, sus datos y las métricas disponibles. |
| 16 | Volver a resultados; comprobar que se conservan lista y orden sin otra solicitud GPS. |
| 17 | Volver a Inicio y abrir «Buscar por municipio» sin pedir GPS. |
| 18 | Seleccionar una provincia del catálogo. |
| 19 | Seleccionar un municipio de esa provincia; cambiar de provincia y comprobar que el municipio previo se invalida. |
| 20 | Seleccionar un combustible del catálogo, independiente del vehículo, y buscar. |
| 21 | Confirmar resultados manuales reales con precio y horario; no aparece distancia, alcance ni coste de desplazamiento. Si están vacíos, registrar el caso y elegir otro municipio para completar el detalle. |
| 22 | Pulsar «Ver» y comprobar los datos de detalle manual y, si aplica, el aviso stale. |
| 23 | Volver a resultados manuales; comprobar que se conserva la lista sin nuevo GPS ni búsqueda automática. |

### B. Error remoto y recuperación

1. Con app y backend funcionando, detener **temporalmente** FastAPI en su propia terminal.
2. Ejecutar o reintentar una operación remota desde la app. Confirmar mensaje seguro de conexión/backend inaccesible, sin URL interna, excepción ni datos MITECO. Un error de conexión no debe mostrarse como «sin estaciones».
3. Reiniciar FastAPI con el mismo comando y la misma URL local.
4. Reintentar la operación. Confirmar que el flujo se recupera; anotar si MITECO no responde. No alterar DNS ni reglas de red para simular el error.

### C. Permiso foreground rechazado

1. En la UI de ajustes de Android del emulador o del teléfono, revocar/restablecer el permiso de ubicación de la app si ya se concedió.
2. Desde Inicio, iniciar «Buscar cerca de mí», continuar y rechazar el permiso foreground.
3. Confirmar el mensaje de permiso denegado y la acción «Buscar por municipio».
4. Pulsar la acción manual; confirmar que se abre la pantalla de provincia sin nueva petición GPS. Si se activó una petición GPS antes, confirmar que su respuesta tardía no abre resultados nearby.

### D. Android físico y evidencia

Repetir los pasos críticos 1–4, 6–12, 15–16, 17–23 y B/C en Android físico usando una URL LAN local alcanzable. Comprobar GPS real, rechazo real y ambos flujos con datos reales. Registrar solo «URL LAN local utilizada»; no guardar la IP exacta ni datos personales sensibles en Git.

| Entorno | Fecha | Dispositivo/AVD | Paso | Esperado | Observado | PASS/FAIL | Incidencia o notas |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Android Emulator / físico | AAAA-MM-DD | Modelo o AVD, versión Android | Nº | Resultado del paso | Pendiente de ejecución | Pendiente | Sin datos sensibles |

Quedan pendientes de evidencia manual la conectividad móvil → backend, el smoke visual en emulador, el flujo crítico en teléfono físico, GPS real, rechazo con fallback y búsquedas nearby/manual reales. Registrar capturas o notas observables cuando se ejecuten; no marcar PASS por tests con mocks, por iniciar Expo o por ver un dispositivo en ADB.
