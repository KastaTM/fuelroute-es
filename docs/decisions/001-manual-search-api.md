# ADR-001: Búsqueda manual mediante operación filtrada del proveedor

- Estado: aceptado
- Fecha: 2026-09-29
- Responsables: equipo FuelRoute ES

## Contexto

La búsqueda manual debe funcionar sin GPS y conservar la frontera entre el cliente móvil, la API pública FuelRoute y MITECO. El proveedor ya ofrece `get_stations_for_municipality_product` y la caché cubre esa operación. El parser filtrado admite estaciones sin precio publicado.

## Decisión

Exponer `GET /stations/search` con `municipality_id` y `fuel` como IDs numéricos textuales. La API resuelve el combustible mediante `get_products()`, invoca la operación filtrada y devuelve únicamente estación, precio seleccionado y freshness normalizados. Las estaciones sin precio del combustible elegido no forman parte de los resultados. Una estación con precios de otro combustible en una respuesta filtrada se trata como inconsistencia de proveedor y responde con el error público 502. La política general de 502/503 y de caché stale se conserva.

## Consecuencias

El móvil puede buscar sin pedir ubicación y no muestra distancia, alcance ni costes de viaje. La nueva ruta no interpreta JSON MITECO ni consulta el dataset general. La consulta obtiene primero el catálogo de combustibles; la caché existente evita descargas repetidas dentro de su TTL. La validación se realiza con fakes offline; la comprobación en teléfono y contra el servicio real queda pendiente de la Fase 4.

## Alternativas consideradas

- Filtrar todas las estaciones en la API: duplicaría trabajo y traspasaría la frontera del proveedor.
- Fabricar un `FuelProduct` a partir del ID: perdería el nombre oficial y su validación.
- Reutilizar `/stations/nearby`: exigiría coordenadas inexistentes e introduciría métricas engañosas.
