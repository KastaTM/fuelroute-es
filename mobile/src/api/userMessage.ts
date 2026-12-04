import {
  ApiAbortedError,
  ApiConfigurationError,
  ApiHttpError,
  ApiNetworkError,
  ApiPayloadError,
  ApiTimeoutError,
} from './errors';

export function toUserMessage(error: unknown): string {
  if (error instanceof ApiConfigurationError) {
    return 'La conexión con el servicio no está configurada.';
  }
  if (error instanceof ApiAbortedError) {
    return 'La búsqueda se ha cancelado.';
  }
  if (error instanceof ApiTimeoutError) {
    return 'El servicio tarda demasiado en responder. Inténtalo de nuevo.';
  }
  if (error instanceof ApiNetworkError) {
    return 'No se puede conectar con el servicio. Comprueba tu conexión.';
  }
  if (error instanceof ApiHttpError) {
    return error.status >= 500
      ? 'El servicio no está disponible temporalmente.'
      : 'No se pudo completar la solicitud.';
  }
  if (error instanceof ApiPayloadError) {
    return 'Los datos recibidos no se pueden mostrar ahora.';
  }
  return 'Ha ocurrido un error inesperado.';
}
