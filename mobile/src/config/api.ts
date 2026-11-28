import { ApiConfigurationError } from '../api/errors';

export function parseApiBaseUrl(raw: string | undefined): string {
  if (!raw?.trim()) {
    throw new ApiConfigurationError('EXPO_PUBLIC_API_URL is required');
  }

  try {
    const url = new URL(raw.trim());
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error('unsupported URL');
    }
    return url.toString().replace(/\/+$/, '');
  } catch {
    throw new ApiConfigurationError(
      'EXPO_PUBLIC_API_URL must be an absolute HTTP(S) URL without credentials, query, or fragment',
    );
  }
}

export function getApiBaseUrl(): string {
  return parseApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
}
