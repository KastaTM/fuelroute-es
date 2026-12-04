# ADR-004: Uso fuera de casa sin coste (Tailscale + EAS Update)

- Estado: aceptado
- Fecha: 2026-11-29
- Responsables: propietario de FuelRoute ES (decisión del 29/11/2026, documentada en la fase 5b, [brief 07](../phases/07-brief.md))

## Contexto

Al cerrar la fase 5, el flujo MVP funciona en el iPhone del propietario, pero solo dentro de la LAN de casa:

- El backend (FastAPI) escucha en el PC y solo es accesible desde la red local.
- Expo Go carga la app desde Metro, que también corre en el PC.

Con datos móviles, fuera de casa, la app no abre y el backend no es alcanzable. `PROJECT_CONTEXT.md` (§43) dejaba pendiente dónde se alojaría el backend durante el uso real, y [ADR-002](002-ios-plataforma-prioritaria.md) dejaba sin decidir el gasto del Apple Developer Program. No hay ningún gasto autorizado.

## Decisión

Desde el 29/11/2026:

1. **Uso exclusivamente personal y coste operativo 0 €.** Sin servicios de pago: ni Apple Developer Program, ni EAS de pago, ni alojamiento de pago, ni dominio propio.
2. **Sin publicación en la App Store** ni en otras tiendas. La app se usa dentro de Expo Go.
3. **App: Expo Go + EAS Update (plan Free).** El bundle de la app se publica en EAS Update y Expo Go lo carga sin Metro.
4. **Backend: un equipo de casa + Tailscale (plan Personal, gratuito).** El backend corre en un equipo del propietario y se alcanza desde el iPhone a través de la red privada de Tailscale (tailnet). No se expone a Internet.

La implementación va en los incrementos B (servicio del backend) y C (EAS Update) del brief 07.

## Consecuencias

- **Disponibilidad.** La app solo encuentra el backend mientras el equipo de casa esté encendido, despierto y con Tailscale conectado. La suspensión, los cortes de luz y los reinicios por actualizaciones de Windows lo dejan sin servicio (riesgo R19 del brief 07). El incremento B añade el arranque automático y el runbook de la fase cubre la recuperación.
- **VPN en el iPhone.** El iPhone necesita la VPN de Tailscale activa, con la misma cuenta que el equipo. Si está desactivada, la app muestra el error de conexión.
- **Atadura al SDK de Expo Go (R7).** Sin build propia, la app depende de la versión de SDK que admita el Expo Go de la App Store. Cuando Expo publique un SDK nuevo, la app dejará de abrir hasta que se actualice el proyecto y se publique un nuevo update. Es una limitación estructural de esta decisión, no un riesgo puntual.
- **Sin exposición pública.** El backend no es accesible desde Internet, así que desaparecen la superficie de ataque pública y la necesidad de rate limiting (R6). Sigue sin haber autenticación: cualquier dispositivo de la tailnet puede llamar a la API.
- **URL dentro del bundle.** `EXPO_PUBLIC_API_URL` apunta al nombre MagicDNS o a la IP de Tailscale del servidor y queda dentro del bundle publicado en EAS Update. Es aceptable porque solo es alcanzable dentro de la tailnet. No se versiona en Git.
- **HTTP dentro de la tailnet.** Expo Go accede al backend por HTTP, como en la LAN. Tailscale cifra el tráfico entre dispositivos. No hace falta certificado ni dominio público.
- **Consumo eléctrico.** Dejar el equipo encendido de forma continua tiene un coste eléctrico que decide el propietario. No es un gasto de servicios.
- **Sin publicación en tiendas.** Queda fuera de alcance la distribución pública (App Store, TestFlight, EAS Build), aunque el documento maestro la presentaba como posible.
- **Revisión.** Esta decisión se revisa si se autoriza algún gasto, si Expo Go deja de admitir EAS Update en iOS o si el uso deja de ser exclusivamente personal.

## Alternativas consideradas

Los motivos se derivan de las restricciones decididas (uso personal, 0 €, sin dominio propio y sin exponer el backend), no de una comparación detallada de precios o límites de cada proveedor.

- **Alojamiento gestionado (Fly.io, Render).** Exige alojar el backend en un servicio de terceros con una URL pública. Los planes gratuitos suelen implicar límites, suspensión por inactividad o un medio de pago registrado, y el backend quedaría expuesto a Internet, lo que reabre el rate limiting y la autenticación. Descartada.
- **Servidor virtual (Hetzner u otro VPS).** Tiene un coste mensual y requiere administrar y proteger un servidor público. Incumple el coste 0 €. Descartada.
- **Cloudflare Tunnel.** Publica el backend en Internet a través de un dominio, normalmente propio. Incumple «sin dominio propio» y «sin exposición pública». Descartada.
- **App sin backend.** La app descargaría y procesaría el listado de MITECO (unos 12 MB) en el iPhone. Obliga a trasladar al móvil el parser, la caché y el ranking, que ya están probados en el backend, y a repetir esa descarga en cada dispositivo y con datos móviles. Contradice la arquitectura del proyecto (§10 y §16 de `PROJECT_CONTEXT.md`). Descartada.
- **Equipo de casa + Tailscale (elegida).** Gratuita, sin exposición pública y sin cambios en la arquitectura ni en la API. A cambio, depende de que el equipo esté encendido y de que la VPN esté activa en el iPhone.
- **Build propia de iOS (EAS Build, TestFlight o App Store).** Requiere el Apple Developer Program, que es de pago. Descartada; la app sigue en Expo Go y se actualiza con EAS Update.
