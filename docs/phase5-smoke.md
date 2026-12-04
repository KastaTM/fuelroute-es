# Fase 5 — smoke final en iPhone

Smoke del cierre de la fase 5 ([brief 06](phases/06-brief.md) §4.F), sobre el SHA final de `main`. Pasos E1–E13 de [phase4-smoke.md](phase4-smoke.md), actualizados a los cambios de la fase, y G1–G7 del brief. La preparación es la de la sección «Ejecución en iPhone» del [README](../README.md#ejecución-en-iphone-plataforma-prioritaria).

**No se registran** la IP de la LAN, coordenadas, direcciones ni nombres de la red Wi‑Fi.

## Cabecera

| Campo | Valor |
| --- | --- |
| Fecha | 2026-12-04 |
| Modelo de iPhone | iPhone 17 |
| Versión de iOS | 27.2.1 (sin cambios desde el 28/11, según el propietario) |
| Versión de Expo Go | 58.0.5 (sin cambios desde el 28/11, según el propietario) |
| SHA probado | `ba73447` (`main`, squash del PR #25; CI en success, [run 47390606280](https://github.com/KastaTM/fuelroute-es/actions/runs/47390606280)) |
| Backend | uvicorn en la IP de la LAN del PC (no se registra), con `--no-access-log`. Accesible desde el iPhone: comprobado con la búsqueda cercana (E5); `/health` desde Safari no se comprobó en esta sesión |
| App | Expo arrancado con `npm start -- --clear` y `EXPO_PUBLIC_API_URL` en `mobile/.env.local` (no versionado) |

## Pasos

| Nº | Paso | Resultado | Observado |
| --- | --- | --- | --- |
| E1 | La app arranca en Expo Go | PASS | |
| E2 | Crear o editar el vehículo con un combustible del catálogo, cerrar Expo Go del todo, reabrir: el vehículo sigue ahí | PASS | |
| E3 | Inicio muestra el vehículo; autonomía y litros son opcionales y aceptan valores válidos | PASS | |
| E4 | Aparece la explicación antes del permiso; se concede «Al usarse la app» | PASS | |
| E5 | Búsqueda cercana con GPS real: aparece la carga y luego estaciones reales | PASS | |
| E6 | Cada resultado muestra precio (3 decimales), distancia «en línea recta», alcance según la autonomía y costes cuando proceden (máximo 2 decimales) | PASS | |
| E7 | Ordenar por Recomendado (por defecto), Distancia, Precio y Coste efectivo sin volver a pedir el GPS | PASS | |
| E8 | Al ir a Detalle y volver se conservan la lista y el orden, sin volver a pedir el GPS | PASS | |
| E9 | Búsqueda manual por provincia, municipio y combustible sin GPS; al cambiar de provincia se invalida el municipio | PASS | |
| E10 | Los resultados manuales no muestran distancia, alcance ni costes; Detalle y volver funcionan | PASS | |
| E11 | Con el backend detenido aparece un error de conexión seguro (ni «sin resultados», ni URL, ni traza) | PASS | Búsqueda cercana: mensaje de conexión (H2 corregido). La búsqueda manual con el backend detenido no se comprobó |
| E12 | Al reiniciar el backend, el reintento recupera el flujo | PASS | La búsqueda cercana se recupera al reintentar |
| E13 | Con el permiso denegado aparece «Buscar por municipio», que abre la búsqueda manual sin pedir GPS | PASS | Permiso de Expo Go en «Nunca» y restaurado después |
| G1 | «Ir» desde un resultado cercano abre Google Maps con destino a la estación | PASS | |
| G2 | «Ir» desde un resultado manual y desde el detalle | PASS | |
| G3 | «Ir» sin la app de Google Maps abre la web | No ejecutado | No se desinstaló la app de Google Maps. La URL es la universal `https://www.google.com/maps/dir/...`, que iOS abre en Safari si no hay app (ADR-004) |
| G4 | «Recomendado» con litros y consumo, y sin litros: cambia el texto explicativo | PASS | |
| G5 | Con la ubicación precisa desactivada aparece el aviso | PASS | |
| G6 | Con el backend parado aparece el error de conexión en ≤ 6 s; tras arrancarlo, el reintento funciona | PASS | Error de conexión en ≤ 6 s (cronometrado a mano por el propietario) |
| G7 | Tras 11 min o más sin actividad, la búsqueda cercana responde en ≤ 3 s; el log muestra STALE y refresco en segundo plano | PASS | Primer intento tras más de 30 min sin actividad: ≤ 3 s, pero por el camino síncrono (`state=refreshed`, descarga 1567 ms y *parse* 672 ms), que no es el que pide G7; no cuenta. Repetido unos 16 min después del último refresco: ≤ 3 s (cronometrado a mano por el propietario) y el log muestra `cache key=stations state=stale age_s=983` y después `cache key=stations background refresh completed` |

## Resultado

E1–E13, G1, G2 y G4–G7 en PASS sobre `ba73447`. G3 «No ejecutado», justificado. Sin hallazgos nuevos.

El brief pide E1–E13 y G1–G7. E14 queda cubierto por G5. E15 (legibilidad con fuente grande) no se repitió: No ejecutado en este smoke.
