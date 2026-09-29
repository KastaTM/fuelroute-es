# Fase 4 — checklist manual de smoke Android

**Estado:** preparado, sin pasos marcados como PASS. Ejecutar y registrar observaciones en Android Emulator; repetir el flujo crítico en un Android físico antes de proponer el cierre de Fase 4. Los tests offline, un bundle Metro y `adb devices` no sustituyen evidencia visual/manual.

## Preparación común

- Desde `backend/`: `uv sync --locked` y `uv run --locked uvicorn app:app --host 127.0.0.1 --port 8000` para el emulador. Confirmar `http://127.0.0.1:8000/health` desde el ordenador. Los catálogos y estaciones requieren que el backend alcance MITECO en la prueba real.
- Desde `mobile/`: `npm.cmd ci`, copiar `.env.example` a `.env.local` y comprobar `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000` para Android Emulator. Reiniciar Expo tras cambiar la variable.
- Tener Android Emulator instalado y un AVD disponible. Comprobar `adb version` y `adb devices`; arrancar el emulador si no aparece. Dar al emulador una ubicación simulada válida en España mediante sus controles.
- Desde `mobile/`: `npm.cmd run android`, o `npm.cmd start` y pulsar `A` con el emulador abierto. Expo/Metro y FastAPI son procesos distintos. `10.0.2.2` es el alias del loopback del ordenador únicamente dentro de Android Emulator; `127.0.0.1` dentro del emulador apunta al propio emulador.
- Para un Android físico, configurar `mobile/.env.local` con `EXPO_PUBLIC_API_URL=http://<LAN_IP_DEL_ORDENADOR>:8000`. Iniciar el backend en la interfaz LAN correspondiente y confirmar `/health` desde el navegador del teléfono. Ordenador y teléfono deben comunicarse por la misma red local o equivalente. Arrancar Expo con `npm.cmd start` y abrir el QR en Expo Go. Un túnel de Metro no expone FastAPI. No versionar la IP, abrir el backend a Internet ni hacer port forwarding.

## A. Smoke visual en Android Emulator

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

## B. Error remoto y recuperación

1. Con app y backend funcionando, detener **temporalmente** FastAPI en su propia terminal.
2. Ejecutar o reintentar una operación remota desde la app. Confirmar mensaje seguro de conexión/backend inaccesible, sin URL interna, excepción ni datos MITECO. Un error de conexión no debe mostrarse como «sin estaciones».
3. Reiniciar FastAPI con el mismo comando y la misma URL local.
4. Reintentar la operación. Confirmar que el flujo se recupera; anotar si MITECO no responde. No alterar DNS ni reglas de red para simular el error.

## C. Permiso foreground rechazado

1. En la UI de ajustes de Android del emulador o del teléfono, revocar/restablecer el permiso de ubicación de la app si ya se concedió.
2. Desde Inicio, iniciar «Buscar cerca de mí», continuar y rechazar el permiso foreground.
3. Confirmar el mensaje de permiso denegado y la acción «Buscar por municipio».
4. Pulsar la acción manual; confirmar que se abre la pantalla de provincia sin nueva petición GPS. Si se activó una petición GPS antes, confirmar que su respuesta tardía no abre resultados nearby.

## D. Android físico y evidencia

Repetir los pasos críticos 1–4, 6–12, 15–16, 17–23 y B/C en Android físico usando una URL LAN local alcanzable. Comprobar GPS real, rechazo real y ambos flujos con datos reales. Registrar solo «URL LAN local utilizada»; no guardar la IP exacta ni datos personales sensibles en Git.

| Entorno | Fecha | Dispositivo/AVD | Paso | Esperado | Observado | PASS/FAIL | Incidencia o notas |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Android Emulator / físico | AAAA-MM-DD | Modelo o AVD, versión Android | Nº | Resultado del paso | Pendiente de ejecución | Pendiente | Sin datos sensibles |

Quedan pendientes de evidencia manual la conectividad móvil → backend, el smoke visual en emulador, el flujo crítico en teléfono físico, GPS real, rechazo con fallback y búsquedas nearby/manual reales. Registrar capturas o notas observables cuando se ejecuten; no marcar PASS por tests con mocks, por iniciar Expo o por ver un dispositivo en ADB.
