export class ApiConfigurationError extends Error {
  readonly kind = 'configuration';

  constructor(message: string) {
    super(message);
    this.name = 'ApiConfigurationError';
  }
}

export class ApiTimeoutError extends Error {
  readonly kind = 'timeout';

  constructor() {
    super('API request timed out');
    this.name = 'ApiTimeoutError';
  }
}

export class ApiAbortedError extends Error {
  readonly kind = 'aborted';

  constructor() {
    super('API request was cancelled by the caller');
    this.name = 'ApiAbortedError';
  }
}

export class ApiNetworkError extends Error {
  readonly kind = 'network';

  constructor() {
    super('API request could not reach the backend');
    this.name = 'ApiNetworkError';
  }
}

export class ApiHttpError extends Error {
  readonly kind = 'http';

  constructor(readonly status: number) {
    super(`API returned HTTP ${status}`);
    this.name = 'ApiHttpError';
  }
}

export class ApiPayloadError extends Error {
  readonly kind = 'payload';

  constructor(message: string) {
    super(`Invalid API payload: ${message}`);
    this.name = 'ApiPayloadError';
  }
}
