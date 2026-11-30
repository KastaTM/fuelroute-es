import { getApiBaseUrl, parseApiBaseUrl } from '../config/api';
import {
  ApiAbortedError,
  ApiHttpError,
  ApiNetworkError,
  ApiPayloadError,
  ApiTimeoutError,
} from './errors';

export type QueryValue = string | number | null | undefined;

export interface RequestOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function requestJson<T>(
  path: string,
  parse: (value: unknown) => T,
  query: Record<string, QueryValue> = {},
  options: RequestOptions = {},
): Promise<T> {
  const baseUrl =
    options.baseUrl === undefined
      ? getApiBaseUrl()
      : parseApiBaseUrl(options.baseUrl);
  const url = new URL(`${baseUrl}/${path.replace(/^\/+/, '')}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }

  // Already cancelled by the caller (for example, between the /health probe
  // and the search): do not send the request.
  if (options.signal?.aborted) throw new ApiAbortedError();

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? 10000);

  try {
    let response: Response;
    try {
      response = await (options.fetchImpl ?? fetch)(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
    } catch {
      if (timedOut) throw new ApiTimeoutError();
      if (options.signal?.aborted) throw new ApiAbortedError();
      throw new ApiNetworkError();
    }

    if (!response.ok) {
      throw new ApiHttpError(response.status);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      if (timedOut) throw new ApiTimeoutError();
      if (options.signal?.aborted) throw new ApiAbortedError();
      throw new ApiPayloadError('response is not valid JSON');
    }
    return parse(payload);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}
