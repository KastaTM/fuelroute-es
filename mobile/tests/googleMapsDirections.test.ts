import {
  buildGoogleMapsDirectionsUrl,
  COORDINATE_DECIMALS,
} from '../src/navigation/googleMapsDirections';

const url = (latitude: unknown, longitude: unknown) =>
  buildGoogleMapsDirectionsUrl({ latitude, longitude });

function destinationOf(value: string | null): string | null {
  return value === null ? null : new URL(value).searchParams.get('destination');
}

describe('buildGoogleMapsDirectionsUrl', () => {
  test('builds the universal driving directions URL to the station', () => {
    expect(url(40.4168, -3.7038)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=40.416800,-3.703800&travelmode=driving',
    );
  });

  test('uses a fixed precision with a decimal point and rounds', () => {
    expect(COORDINATE_DECIMALS).toBe(6);
    expect(destinationOf(url(39, -1))).toBe('39.000000,-1.000000');
    expect(destinationOf(url(36.12345649, -5.98765451))).toBe(
      '36.123456,-5.987655',
    );
    expect(destinationOf(url(28.1, -15.4))).not.toMatch(/\d,\d{7}/);
  });

  test('keeps the signs of every quadrant', () => {
    expect(destinationOf(url(-33.5, 151.25))).toBe('-33.500000,151.250000');
    expect(destinationOf(url(43.3, 2.1))).toBe('43.300000,2.100000');
    expect(destinationOf(url(-0.5, -78.5))).toBe('-0.500000,-78.500000');
  });

  test('accepts the coordinate limits and rejects anything beyond', () => {
    expect(destinationOf(url(90, 180))).toBe('90.000000,180.000000');
    expect(destinationOf(url(-90, -180))).toBe('-90.000000,-180.000000');
    expect(url(90.000001, 0.5)).toBeNull();
    expect(url(-90.000001, 0.5)).toBeNull();
    expect(url(10, 180.000001)).toBeNull();
    expect(url(10, -180.000001)).toBeNull();
  });

  test('normalises negative zero after rounding', () => {
    expect(destinationOf(url(-0.0000001, 3))).toBe('0.000000,3.000000');
    expect(destinationOf(url(40, -0))).toBe('40.000000,0.000000');
  });

  test.each([
    ['null station', null],
    ['undefined station', undefined],
    ['missing latitude', { longitude: -3.7 }],
    ['null latitude', { latitude: null, longitude: -3.7 }],
    ['null longitude', { latitude: 40.4, longitude: null }],
    ['NaN', { latitude: Number.NaN, longitude: -3.7 }],
    ['Infinity', { latitude: 40.4, longitude: Number.POSITIVE_INFINITY }],
    ['-Infinity', { latitude: Number.NEGATIVE_INFINITY, longitude: -3.7 }],
    ['numeric text', { latitude: '40.4', longitude: '-3.7' }],
    ['exactly 0,0', { latitude: 0, longitude: 0 }],
  ])('returns null for %s', (_label, station) => {
    expect(
      buildGoogleMapsDirectionsUrl(
        station as Parameters<typeof buildGoogleMapsDirectionsUrl>[0],
      ),
    ).toBeNull();
  });

  test('never includes anything but the station destination', () => {
    const stationWithExtras = {
      latitude: 37.38,
      longitude: -5.98,
      userLatitude: 40.123456,
      userLongitude: -3.654321,
      origin: '40.123456,-3.654321',
    };
    const value = buildGoogleMapsDirectionsUrl(stationWithExtras);
    expect(value).not.toBeNull();
    const parsed = new URL(value as string);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://www.google.com/maps/dir/',
    );
    expect([...parsed.searchParams.keys()]).toEqual([
      'api',
      'destination',
      'travelmode',
    ]);
    expect(parsed.searchParams.get('destination')).toBe('37.380000,-5.980000');
    expect(value).not.toMatch(/40\.123|3\.654|origin/);
  });
});
