# ADR-002: iOS como plataforma prioritaria

- Estado: aceptado
- Fecha: 2026-11-28
- Responsables: propietario de FuelRoute ES

## Contexto

La Fase 4 se preparó con Android como primera plataforma para la validación física, con Android Emulator y un Android físico. El único dispositivo físico disponible es el iPhone del propietario y no hay ningún Mac, así que tampoco hay iOS Simulator ni Xcode. No hay ningún gasto autorizado: ni Apple Developer Program, ni EAS de pago, ni alojamiento. Expo Go permite ejecutar la app en el iPhone sin compilarla ni firmarla.

## Decisión

Desde el 28/11/2026, iOS es la plataforma prioritaria de FuelRoute ES.

- La validación física se hace en el iPhone del propietario con Expo Go, que se descarga de la App Store.
- Android sigue siendo compatible y la CI exporta los bundles de Android y de iOS, pero no se valida en un dispositivo físico. El smoke en Android Emulator pasa a ser opcional.
- El proyecto sigue la versión de Expo SDK que admite el Expo Go publicado en la App Store. Desde el 28/11/2026 es SDK 58 ([PR #6](https://github.com/KastaTM/fuelroute-es/pull/6)).

## Consecuencias

- **Desfase de SDK con Expo Go.** En iOS, Expo Go solo admite la última versión de SDK y no se puede instalar una anterior. Cuando Expo publique un SDK nuevo, el iPhone dejará de abrir el proyecto hasta que se actualice, como pasó con SDK 57 («The installed version of Expo Go is for SDK 58.0.0»). Cada actualización de SDK irá en su propio PR, con `expo install --fix` y `expo-doctor`.
- **Sin iOS Simulator.** Sin Mac no hay simulador ni Xcode. Las pruebas en iOS dependen del iPhone físico y de la conectividad en la LAN entre el PC y el teléfono: misma Wi‑Fi, perfil de red privado en Windows, firewall y permiso de «Red local» en iOS. Expo exige iniciar sesión con la misma cuenta en Expo Go y en Expo CLI.
- **Build instalable.** Instalar la app fuera de Expo Go (EAS Build, TestFlight o App Store) requiere Apple Developer Program, que es de pago. Desde el 29/11/2026 está descartado: uso personal, coste 0 € y sin App Store ([ADR-004](004-uso-fuera-de-casa.md)). La app se usa dentro de Expo Go y se actualiza con EAS Update.
- **ATS y HTTPS.** Expo Go accede al backend por HTTP, en la LAN y, desde la fase 5b, por la red privada de Tailscale ([ADR-004](004-uso-fuera-de-casa.md)). Una build propia de iOS aplicaría App Transport Security y exigiría HTTPS en el backend, pero no habrá build propia.
- **Fase 5 (Google Maps y botón «Ir»).** En iOS, Google Maps puede no estar instalado. Habrá que declarar los esquemas consultados (`LSApplicationQueriesSchemes`, por ejemplo `comgooglemaps`) en la configuración de la app y prever un fallback a la URL web de Google Maps o a Apple Maps.
- **Validación.** Esta decisión se revisa si cambia el dispositivo disponible, si se autoriza el Apple Developer Program o si Expo Go deja de ser viable para el MVP.

## Alternativas consideradas

- **Android.** Era el plan inicial. Se descarta como plataforma prioritaria porque el propietario no tiene un Android físico; el emulador sirve para comprobaciones, pero no para validar el uso real con GPS en la calle.
- **iOS.** Elegida: es el dispositivo real del propietario y se puede validar sin coste con Expo Go.
- **Ambas por igual.** Duplicaría el smoke y los criterios de cierre sin un dispositivo Android físico. Se mantiene la compatibilidad con Android en el código y en la CI, sin exigir su validación física.
