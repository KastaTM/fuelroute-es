import { getNearbyStations } from '../src/api/client';
import {
  buildNearbyQuery,
  DEFAULT_NEARBY_RADIUS_KM,
} from '../src/domain/nearbyQuery';
import type { Vehicle } from '../src/domain/vehicle';

const vehicle: Vehicle = {
  id: 'local-vehicle',
  nickname: 'Coche',
  make: 'Seat',
  model: 'Ibiza',
  year: 2018,
  fuelId: '01',
  averageConsumptionL100km: 6.5,
  tankCapacityL: 45,
  isActive: true,
};
const coordinates = { latitude: 40.42, longitude: -3.7 };
const freshness = {
  fetched_at: '2026-09-28T00:00:00Z',
  age_seconds: 2,
  state: 'hit',
  is_stale: false,
};

function fetchEmpty(): jest.MockedFunction<typeof fetch> {
  return jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ items: [], freshness, applied_sort: 'price' }),
  })) as unknown as jest.MockedFunction<typeof fetch>;
}

test('builds exact required nearby query without unrelated vehicle fields', async () => {
  const query = buildNearbyQuery(vehicle, coordinates, {
    rangeKm: null,
    litersToRefuel: null,
  });
  expect(query).toEqual({
    lat: 40.42,
    lon: -3.7,
    fuel: '01',
    radius_km: DEFAULT_NEARBY_RADIUS_KM,
    consumption_l_100km: 6.5,
  });
  expect(DEFAULT_NEARBY_RADIUS_KM).toBe(25);
  const fetchImpl = fetchEmpty();
  await getNearbyStations(
    { ...query!, sort_by: 'distance' },
    { baseUrl: 'https://api.example.test', fetchImpl },
  );
  // The first call is the /health probe; the search is the last one.
  const url = new URL(
    fetchImpl.mock.calls[fetchImpl.mock.calls.length - 1][0] as string,
  );
  expect(url.pathname).toBe('/stations/nearby');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    lat: '40.42',
    lon: '-3.7',
    fuel: '01',
    radius_km: '25',
    consumption_l_100km: '6.5',
    sort_by: 'distance',
  });
  expect(url.search).not.toMatch(/undefined|null/);
});

test('adds autonomy and liters only when supplied', () => {
  expect(
    buildNearbyQuery(vehicle, coordinates, {
      rangeKm: 80.5,
      litersToRefuel: 20,
    }),
  ).toEqual({
    lat: 40.42,
    lon: -3.7,
    fuel: '01',
    radius_km: 25,
    consumption_l_100km: 6.5,
    autonomy_km: 80.5,
    liters: 20,
  });
});

test.each([
  [null, coordinates],
  [{ ...vehicle, fuelId: '' }, coordinates],
  [{ ...vehicle, fuelId: undefined } as unknown as Vehicle, coordinates],
  [{ ...vehicle, averageConsumptionL100km: 0 }, coordinates],
  [{ ...vehicle, averageConsumptionL100km: Infinity }, coordinates],
  [vehicle, { latitude: 91, longitude: -3.7 }],
])(
  'rejects invalid vehicle or coordinates before search',
  (inputVehicle, inputCoordinates) => {
    expect(
      buildNearbyQuery(inputVehicle, inputCoordinates, {
        rangeKm: null,
        litersToRefuel: null,
      }),
    ).toBeNull();
  },
);

test('rejects invalid optional values even if caller bypasses form validation', () => {
  expect(
    buildNearbyQuery(vehicle, coordinates, {
      rangeKm: -1,
      litersToRefuel: null,
    }),
  ).toBeNull();
  expect(
    buildNearbyQuery(vehicle, coordinates, {
      rangeKm: null,
      litersToRefuel: Infinity,
    }),
  ).toBeNull();
});
