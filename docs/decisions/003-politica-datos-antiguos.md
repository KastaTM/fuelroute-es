# ADR-003: Política de datos antiguos en la caché (stale-while-revalidate)

- Estado: aceptado
- Fecha: 2026-11-29
- Responsables: propietario de FuelRoute ES (aprobado con el plan del incremento B del [brief 06](../phases/06-brief.md))

## Contexto

El backend guarda en memoria las respuestas de MITECO (`backend/fuelroute/providers/cache.py`): frescas 10 min (`fresh_ttl`) y utilizables como dato antiguo hasta 30 min (`max_stale_age`). Hasta ahora, al caducar una entrada, la petición que la encontraba esperaba a que se descargara y procesara de nuevo el listado. El dato antiguo solo se servía si ese refresco fallaba con un error transitorio. Además, varias peticiones simultáneas sobre una entrada caducada o vacía descargaban cada una por su cuenta, incluido el warm-up del arranque.

Mediciones del 29/11/2026 contra MITECO (incremento B, punto 1):

| Medición | Estado | Descarga | Decodificación JSON | Parseo | Estaciones | Total |
|---|---|---|---|---|---|---|
| Warm-up en frío (uvicorn) | MISS | 2000 ms | 74 ms | 661 ms | 11 544 | — |
| Tras caducar (1) | REFRESHED | 2006 ms | 73 ms | 701 ms | 11 544 | 2805 ms |
| Tras caducar (2) | REFRESHED | 1827 ms | 71 ms | 671 ms | 11 544 | 2593 ms |

El listado ocupa unos 12,3 MB. El parseo (~0,7 s) no es el cuello de botella: el tiempo lo marca la descarga, que depende de MITECO. El 28/11, el mismo refresco tardó entre 24 y 33 s. Por eso no se propone ninguna optimización del parser.

## Decisión

Desde la fase 5, la caché aplica *stale-while-revalidate* con una sola carga en curso por entrada (*single-flight*):

1. **Fresca** (edad ≤ `fresh_ttl`): se sirve con estado `hit`.
2. **Caducada pero utilizable** (`fresh_ttl` < edad ≤ `max_stale_age`): se sirve al momento con estado `stale` y se lanza **un solo** refresco en segundo plano. Las peticiones que lleguen mientras ese refresco está en curso reciben también `stale` y no lanzan otro.
3. **Sin entrada o demasiado antigua** (edad > `max_stale_age`): la petición espera el refresco, con estado `miss` o `refreshed`. Las peticiones simultáneas esperan a la misma carga, así que el warm-up y la primera búsqueda no descargan dos veces. Si el refresco falla, se mantiene el error público vigente.
4. **Refresco fallido en segundo plano:** se conserva la entrada que había y se registra un aviso con el tipo de error.
   - Si el error es transitorio (red, timeout, HTTP 408, 429 o 5xx), las peticiones siguientes reciben `stale` hasta `max_stale_age` y cada una puede lanzar un nuevo refresco, siempre de uno en uno.
   - Si el error no es transitorio (HTTP 4xx, JSON, esquema o semántica), la siguiente petición hace el refresco síncrono. Así ese error no queda oculto: si se repite, llega al cliente como hasta ahora.
5. **El indicador de frescura sigue siendo veraz:** una respuesta `stale` lleva el `fetched_at` y la edad reales de la entrada que se sirve, y `is_stale = true`.

Los refrescos en segundo plano se ejecutan en un único hilo de trabajo que crea la aplicación al arrancar y que se cierra al pararla. El reloj y el ejecutor se inyectan para que los tests sean deterministas.

## Consecuencias

- Tras más de 10 min sin actividad, la primera búsqueda cercana responde al momento con datos de hasta 30 min, marcados como antiguos. La siguiente, una vez terminado el refresco, ya recibe datos frescos.
- Tras más de 30 min sin actividad, la primera búsqueda sigue esperando la descarga, de unos 3 s el 29/11 y de hasta 33 s el 28/11. El timeout de 30 s del cliente para la búsqueda cercana se mantiene.
- Un error no transitorio en segundo plano solo queda oculto para las peticiones que llegan mientras ese refresco está en curso, que reciben `stale`.
- Riesgos: condiciones de carrera y refrescos duplicados, cubiertos con tests de concurrencia. Al parar la app, un refresco en curso no se interrumpe: cada fase de cada petición a MITECO (conexión y cada lectura) está acotada a 15 s, pero la carga completa no tiene límite total (`get_stations` hace dos peticiones). Los refrescos que siguen en cola se cancelan y liberan a quien los esperaba.
- Validación: tests de `backend/tests/test_cache_provider.py` y paso G7 del smoke de la fase 5 (tras 11 min o más sin actividad, la búsqueda cercana responde en ≤ 3 s y el log muestra `stale` y el refresco).

## Revisión 2026-12 (fase 5b, incremento D)

[Brief 07](../phases/07-brief.md) §4.D. Ahora el backend corre en un equipo de casa y la app se usa de vez en cuando ([ADR-004](004-uso-fuera-de-casa.md)). Por eso se midió la cadencia real de publicación de MITECO antes de decidir si cambiar la ventana de datos antiguos.

**Medición** (07/12–09/12/2026, discontinua por decisión del propietario, [PR #31](https://github.com/KastaTM/fuelroute-es/pull/31)):
- **Sonda.** `scripts/probe-miteco.ps1`, con una consulta cada 15 min a una búsqueda fija y pública: Madrid (ID de MITECO `4354`) y Gasolina 95 E5.
- **Datos registrados.** Cada descarga anotó en el log INFO la `Fecha` de la respuesta y una huella de precios: `prices_sha`, un hash de (estación, producto, precio).

| Resultado | Valor |
|---|---|
| Horas cubiertas (sin contar huecos de más de 30 min) | 24,0 |
| Descargas de la sonda | 100 |
| Cambios de precios observados | 29, más 3 tras un hueco (hora desconocida) |
| Minutos entre cambios consecutivos sin huecos | mínimo 30, mediana 45, máximo 120 (26 intervalos) |

Observaciones:
- **`Fecha` no es la hora de publicación.** En las 104 descargas coincide al segundo con la hora de la consulta, aunque los precios no cambien. No sirve para medir la antigüedad de los datos ([docs/miteco-api.md](../miteco-api.md)).
- **MITECO publica en franjas fijas.** Todos los cambios de precios aparecen en la primera consulta tras las horas en punto (:07–:10) o tras las y media (:37–:40). Las consultas de :22–:25 y :52–:55 nunca detectan cambios. Algunas franjas no traen precios nuevos; de noche, por ejemplo, no hubo cambios de 21:10 a 23:10.
- **Límites de la medición:**
  - Es una muestra de un municipio y un combustible, no el listado nacional. Las 4 descargas nacionales del periodo son de búsquedas reales y no bastan para medir su cadencia.
  - La resolución es de 15 min.

**Decisión** (propietario, 09/12/2026): se **mantienen** `fresh_ttl` = 10 min y `max_stale_age` = 30 min. No cambia la configuración ni la caché.
- **`max_stale_age` = 30 min.** Coincide con el intervalo mínimo entre publicaciones. Un dato servido como antiguo va, como mucho, una publicación por detrás, y la respuesta lo indica (`is_stale`, `fetched_at` y edad reales).
- **`fresh_ttl` = 10 min.** Está por debajo de ese mínimo. Alargarlo dejaría pasar publicaciones sin ganancia apreciable para un uso personal.
- **Por qué no subir `max_stale_age` a 60 min.** Solo ahorraría unos 3 s de espera en la primera búsqueda tras más de 30 min sin uso. A cambio, se servirían con más frecuencia precios ya superados.
- **El indicador de frescura sigue siendo veraz.** No hay cambios.

**Propuesta para más adelante (fuera de esta fase):** caducar la entrada justo después de cada franja de publicación (:00 y :30, con margen) en lugar de a los 10 min. Exige tocar la lógica y la concurrencia de la caché, así que queda para la fase 6 si aporta valor.

## Alternativas consideradas

- **Refresco síncrono al caducar (situación anterior).** Es la opción más simple y nunca sirve datos antiguos si MITECO responde. Pero la primera búsqueda tras 10 min de inactividad depende por completo de la latencia de MITECO (24–33 s el 28/11, al borde del timeout del cliente). Descartada.
- **Refresco periódico en segundo plano** (por ejemplo, cada 9 min, aunque no haya peticiones). Las búsquedas casi nunca esperarían. A cambio, descarga 12 MB cada pocos minutos aunque nadie use la app, necesita un planificador con su ciclo de vida y sigue necesitando una política para cuando el refresco falla. Descartada para un backend personal en la LAN.
- **Optimizar el parser.** Las mediciones muestran unos 0,7 s de parseo, por debajo del umbral de 2 s del brief. No se propone.
