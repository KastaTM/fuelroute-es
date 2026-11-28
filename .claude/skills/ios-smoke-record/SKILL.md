---
name: ios-smoke-record
description: Guía paso a paso el registro del smoke manual de FuelRoute ES en el iPhone físico con Expo Go (pasos E1–E15 y log de uvicorn del brief 05) y lo escribe en docs/phase4-smoke.md sin IP ni coordenadas. Úsalo cuando el propietario vaya a hacer o registrar el smoke en iPhone.
disable-model-invocation: true
---

# Registro del smoke en iPhone

Tú no ejecutas el smoke: lo hace el propietario en su iPhone. Tu trabajo es guiarle, preguntarle y registrar lo que observa. **Nunca inventes ni completes un resultado.**

## 1. Cabecera

Pide al propietario y anota:
- Fecha (AAAA-MM-DD) y modelo de iPhone.
- Versión de iOS y versión de Expo Go.
- SHA probado: obtenlo tú con `git rev-parse --short HEAD` y confirma con el propietario que es el que tiene cargado.
- Backend: confirma solo que escucha en la LAN y que `/health` responde desde Safari. **No anotes la IP.**

## 2. Pasos

Pregunta los pasos de uno en uno, o en grupos pequeños. Para cada paso pide el resultado (PASS / FAIL / No ejecutado) y lo observado en una frase.

| Nº | Paso |
|---|---|
| E1 | La app arranca en Expo Go |
| E2 | Crear el vehículo con un combustible del catálogo, editarlo, cerrar Expo Go del todo, reabrir: el vehículo sigue ahí |
| E3 | Inicio muestra el vehículo; autonomía y litros son opcionales y aceptan valores válidos |
| E4 | Aparece la explicación antes del permiso; se concede «Al usarse la app» |
| E5 | Búsqueda cercana con GPS real: aparece el loading y luego estaciones reales |
| E6 | Cada resultado muestra precio, distancia «en línea recta», estado de alcance según la autonomía y costes cuando proceden |
| E7 | Se puede ordenar por distancia, por precio y por coste efectivo |
| E8 | Al ir a Detalle y volver se conservan la lista y el orden, sin volver a pedir GPS |
| E9 | Búsqueda manual por provincia, municipio y combustible sin GPS; al cambiar de provincia se invalida el municipio |
| E10 | Los resultados manuales no muestran distancia, alcance ni costes; Detalle y volver funcionan |
| E11 | Con el backend detenido aparece un error de conexión seguro (ni «sin resultados», ni URL, ni traza) |
| E12 | Al reiniciar el backend, el reintento recupera el flujo |
| E13 | Con el permiso revocado y denegado aparece «Buscar por municipio», que abre la búsqueda manual sin pedir GPS |
| E14 | Con la Ubicación precisa desactivada, anotar el comportamiento. Si no hay aviso, es un hallazgo: no se corrige sin aprobación |
| E15 | Con la fuente del sistema grande, anotar problemas de legibilidad |

Adicional: pregunta si el log de acceso de uvicorn registra `lat`/`lon` en `/stations/nearby` y pide una línea de ejemplo. Antes de escribirla, sustituye los valores de `lat`, `lon` y cualquier IP por `***`.

## 3. Escritura

- Escribe o actualiza la sección iPhone de `docs/phase4-smoke.md` con la cabecera y una tabla `Nº | Paso | Resultado | Observado`.
- Si el propietario no responde un paso, márcalo **No ejecutado**. Un FAIL se registra tal cual, sin suavizarlo, y se lista también como hallazgo.
- Antes de guardar, revisa el texto: ni IP (por ejemplo, `192.168.*`, `10.*`, `172.16–31.*`), ni coordenadas, ni nombres de red Wi‑Fi, ni direcciones. La excepción es `10.0.2.2`, que solo puede aparecer en la documentación del emulador Android.
- Enseña el diff al propietario y no hagas commit hasta que lo apruebe.
