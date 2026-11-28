import { ApiHttpError } from './errors';
import { toUserMessage } from './userMessage';

export function toNearbyUserMessage(error: unknown): string {
  if (error instanceof ApiHttpError) {
    if (error.status === 503) {
      return 'Los datos de precios no están disponibles temporalmente. Inténtalo de nuevo.';
    }
    if (error.status === 502) {
      return 'No hemos podido procesar los datos de precios. Inténtalo más tarde.';
    }
    if (error.status >= 400 && error.status < 500) {
      return 'La solicitud de estaciones no es válida. Revisa la configuración e inténtalo de nuevo.';
    }
  }
  return toUserMessage(error);
}
