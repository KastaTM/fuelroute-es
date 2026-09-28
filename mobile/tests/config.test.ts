import { ApiConfigurationError } from '../src/api/errors';
import { getApiBaseUrl, parseApiBaseUrl } from '../src/config/api';

describe('EXPO_PUBLIC_API_URL', () => {
  const previous = process.env.EXPO_PUBLIC_API_URL;

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = previous;
    }
  });

  test('accepts an absolute HTTP URL and removes trailing slashes', () => {
    expect(parseApiBaseUrl('https://api.example.test/')).toBe(
      'https://api.example.test',
    );
    expect(parseApiBaseUrl('https://api.example.test/v1///')).toBe(
      'https://api.example.test/v1',
    );
  });

  test('reads the statically named Expo variable', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example.test/';
    expect(getApiBaseUrl()).toBe('https://api.example.test');
  });

  test('rejects a missing variable', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(getApiBaseUrl).toThrow(ApiConfigurationError);
  });

  test.each([
    'not a URL',
    'ftp://api.example.test',
    'https://user:pass@api.example.test',
    'https://api.example.test/?key=x',
  ])('rejects invalid API URL %s', (value) => {
    expect(() => parseApiBaseUrl(value)).toThrow(ApiConfigurationError);
  });
});
