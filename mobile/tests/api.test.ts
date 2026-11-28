import {
  getFuels,
  getMunicipalities,
  getNearbyStations,
  getProvinces,
  NEARBY_TIMEOUT_MS,
  searchStationsByMunicipality,
} from '../src/api/client';
import {
  ApiHttpError,
  ApiNetworkError,
  ApiPayloadError,
  ApiTimeoutError,
} from '../src/api/errors';
import { requestJson } from '../src/api/http';
import { toUserMessage } from '../src/api/userMessage';

const freshness = {
  fetched_at: '2026-09-27T00:00:00Z',
  age_seconds: 12,
  state: 'hit',
  is_stale: false,
};
const fuel = { id: '01', name: 'Gasolina 95', abbreviation: 'G95' };
const province = { id: '02', name: 'Albacete' };
const municipality = { id: '02001', name: 'Abengibre', province_id: '02' };
const station = {
  id: '001',
  brand: 'Ejemplo',
  address: 'Calle Uno',
  locality: null,
  municipality: 'Abengibre',
  province: 'Albacete',
  municipality_id: '02001',
  province_id: '02',
  postal_code: null,
  latitude: 39.0,
  longitude: -1.0,
  schedule: null,
};
const nearby = {
  station,
  price: { product: fuel, price_eur_l: '1.500' },
  distance_km: 2.5,
  reachability_status: 'possibly_reachable',
  usable_autonomy_km: 32,
  estimated_refuel_cost: '60.000',
  estimated_travel_liters: '0.15',
  estimated_travel_cost: '0.225',
  estimated_effective_cost: '60.225',
};

function fakeFetch(
  payload: unknown,
  status = 200,
): jest.MockedFunction<typeof fetch> {
  return jest.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  })) as unknown as jest.MockedFunction<typeof fetch>;
}

const options = (fetchImpl: typeof fetch) => ({
  baseUrl: 'https://api.example.test/',
  fetchImpl,
});

describe('HTTP boundary', () => {
  test('returns parsed JSON for HTTP 200', async () => {
    const fetchImpl = fakeFetch({ ok: true });
    await expect(
      requestJson('/health', (value) => value, {}, options(fetchImpl)),
    ).resolves.toEqual({
      ok: true,
    });
  });

  test('distinguishes timeout from network failure', async () => {
    jest.useFakeTimers();
    try {
      const fetchImpl = jest.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new Error('aborted')),
            );
          }),
      ) as unknown as typeof fetch;
      const pending = requestJson(
        '/fuels',
        (value) => value,
        {},
        { ...options(fetchImpl), timeoutMs: 50 },
      );
      jest.advanceTimersByTime(50);
      await expect(pending).rejects.toBeInstanceOf(ApiTimeoutError);
    } finally {
      jest.useRealTimers();
    }
    const fetchImpl = jest.fn(async () => {
      throw new TypeError('network unavailable');
    }) as unknown as typeof fetch;
    await expect(
      requestJson('/fuels', (value) => value, {}, options(fetchImpl)),
    ).rejects.toBeInstanceOf(ApiNetworkError);
  });

  test.each([502, 503])(
    'classifies HTTP %i without leaking its body',
    async (status) => {
      const fetchImpl = fakeFetch(
        { detail: 'internal upstream secret' },
        status,
      );
      const error = await requestJson(
        '/fuels',
        (value) => value,
        {},
        options(fetchImpl),
      ).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ApiHttpError);
      expect((error as ApiHttpError).status).toBe(status);
      expect(toUserMessage(error)).toBe(
        'El servicio no está disponible temporalmente.',
      );
      expect(toUserMessage(error)).not.toContain('internal upstream secret');
      expect(toUserMessage(error)).not.toContain('api.example.test');
    },
  );

  test('rejects malformed JSON and incompatible shapes', async () => {
    const malformed = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('bad JSON');
      },
    })) as unknown as typeof fetch;
    await expect(getFuels(options(malformed))).rejects.toBeInstanceOf(
      ApiPayloadError,
    );
    await expect(
      getFuels(options(fakeFetch({ items: 'wrong', freshness }))),
    ).rejects.toBeInstanceOf(ApiPayloadError);
  });
});

describe('backend DTOs', () => {
  test('keeps fuel and province IDs as text with freshness', async () => {
    await expect(
      getFuels(options(fakeFetch({ items: [fuel], freshness }))),
    ).resolves.toEqual({
      items: [fuel],
      freshness,
    });
    await expect(
      getProvinces(options(fakeFetch({ items: [province], freshness }))),
    ).resolves.toEqual({
      items: [province],
      freshness,
    });
  });

  test('keeps municipality IDs and leading zeros', async () => {
    const fetchImpl = fakeFetch({ items: [municipality], freshness });
    const result = await getMunicipalities('02', options(fetchImpl));
    expect(result.items[0]).toEqual(municipality);
    expect(
      new URL(fetchImpl.mock.calls[0][0] as string).searchParams.get(
        'province_id',
      ),
    ).toBe('02');
  });

  test('parses nearby station, price, costs and known reachability', async () => {
    const result = await getNearbyStations(
      { lat: 39, lon: -1, fuel: '01', radius_km: 10 },
      options(fakeFetch({ items: [nearby], freshness })),
    );
    expect(result.items[0]).toEqual(nearby);
    expect(result.items[0].price.price_eur_l).toBe('1.500');
  });

  test('accepts empty results and stale freshness', async () => {
    const stale = { ...freshness, state: 'stale', is_stale: true };
    const result = await getNearbyStations(
      { lat: 39, lon: -1, fuel: '01', radius_km: 10 },
      options(fakeFetch({ items: [], freshness: stale })),
    );
    expect(result).toEqual({ items: [], freshness: stale });
  });

  test('accepts null optional costs and unknown reachability', async () => {
    const withoutCosts = {
      ...nearby,
      reachability_status: 'unknown',
      usable_autonomy_km: null,
      estimated_refuel_cost: null,
      estimated_travel_liters: null,
      estimated_travel_cost: null,
      estimated_effective_cost: null,
    };
    const result = await getNearbyStations(
      { lat: 39, lon: -1, fuel: '01', radius_km: 10 },
      options(fakeFetch({ items: [withoutCosts], freshness })),
    );
    expect(result.items[0]).toEqual(withoutCosts);
  });

  test('rejects an incompatible nearby item', async () => {
    await expect(
      getNearbyStations(
        { lat: 39, lon: -1, fuel: '01', radius_km: 10 },
        options(
          fakeFetch({ items: [{ ...nearby, station: { id: 1 } }], freshness }),
        ),
      ),
    ).rejects.toBeInstanceOf(ApiPayloadError);
  });
});

describe('nearby query', () => {
  test('waits up to 30 s by default because a cold backend cache is slow', async () => {
    expect(NEARBY_TIMEOUT_MS).toBe(30000);
    jest.useFakeTimers();
    try {
      let aborted = false;
      const fetchImpl = jest.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              aborted = true;
              reject(new Error('aborted'));
            });
          }),
      ) as unknown as typeof fetch;
      const pending = getNearbyStations(
        { lat: 39, lon: -1, fuel: '01', radius_km: 10 },
        options(fetchImpl),
      );
      jest.advanceTimersByTime(10000);
      expect(aborted).toBe(false);
      jest.advanceTimersByTime(20000);
      await expect(pending).rejects.toBeInstanceOf(ApiTimeoutError);
      expect(aborted).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  test('sends required fields and omits absent optionals', async () => {
    const fetchImpl = fakeFetch({ items: [], freshness });
    await getNearbyStations(
      { lat: 39, lon: -1, fuel: '01', radius_km: 10 },
      options(fetchImpl),
    );
    const url = new URL(fetchImpl.mock.calls[0][0] as string);
    expect(url.pathname).toBe('/stations/nearby');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      lat: '39',
      lon: '-1',
      fuel: '01',
      radius_km: '10',
    });
    expect(url.search).not.toMatch(/undefined|null/);
  });

  test('sends autonomy, reserve, liters, consumption, limit and sort', async () => {
    const fetchImpl = fakeFetch({ items: [], freshness });
    await getNearbyStations(
      {
        lat: 39,
        lon: -1,
        fuel: '01',
        radius_km: 10,
        limit: 20,
        autonomy_km: 40,
        safety_reserve_percent: 20,
        liters: 35,
        consumption_l_100km: 6.5,
        sort_by: 'effective_cost',
      },
      options(fetchImpl),
    );
    expect(
      Object.fromEntries(
        new URL(fetchImpl.mock.calls[0][0] as string).searchParams,
      ),
    ).toEqual({
      lat: '39',
      lon: '-1',
      fuel: '01',
      radius_km: '10',
      limit: '20',
      autonomy_km: '40',
      safety_reserve_percent: '20',
      liters: '35',
      consumption_l_100km: '6.5',
      sort_by: 'effective_cost',
    });
  });
});

test('HTTP boundary propagates caller abort and cleans its timeout', async () => {
  const caller = new AbortController();
  const fetchImpl = jest.fn(
    (_url: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new Error('aborted')),
        );
      }),
  ) as unknown as jest.MockedFunction<typeof fetch>;
  const pending = requestJson(
    '/stations/nearby',
    (value) => value,
    {},
    { ...options(fetchImpl), signal: caller.signal },
  );
  caller.abort();
  await expect(pending).rejects.toBeInstanceOf(ApiNetworkError);
  expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
});

describe('manual station API', () => {
  const manual = { station, price: { product: fuel, price_eur_l: '1.500' } };
  const params = { municipalityId: '02001', fuelId: '01' };

  test('sends only textual municipality and fuel IDs, preserving zeroes', async () => {
    const fetchImpl = fakeFetch({ items: [manual], freshness });
    await expect(
      searchStationsByMunicipality(params, options(fetchImpl)),
    ).resolves.toEqual({
      items: [manual],
      freshness,
    });
    const url = new URL(fetchImpl.mock.calls[0][0] as string);
    expect(url.pathname).toBe('/stations/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      municipality_id: '02001',
      fuel: '01',
    });
  });

  test('accepts empty and stale responses', async () => {
    const stale = { ...freshness, state: 'stale', is_stale: true };
    await expect(
      searchStationsByMunicipality(
        params,
        options(
          fakeFetch({
            items: [],
            freshness: stale,
          }),
        ),
      ),
    ).resolves.toEqual({ items: [], freshness: stale });
  });

  test.each([502, 503])(
    'preserves HTTP %i without exposing body',
    async (status) => {
      await expect(
        searchStationsByMunicipality(
          params,
          options(
            fakeFetch(
              {
                detail: 'private MITECO body',
              },
              status,
            ),
          ),
        ),
      ).rejects.toMatchObject({ status });
    },
  );

  test('separates timeout, network and invalid payload', async () => {
    jest.useFakeTimers();
    try {
      const pending = jest.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new Error('aborted')),
            );
          }),
      ) as unknown as typeof fetch;
      const request = searchStationsByMunicipality(params, {
        ...options(pending),
        timeoutMs: 50,
      });
      jest.advanceTimersByTime(50);
      await expect(request).rejects.toBeInstanceOf(ApiTimeoutError);
    } finally {
      jest.useRealTimers();
    }
    const network = jest.fn(async () => {
      throw new Error('private network');
    }) as unknown as typeof fetch;
    await expect(
      searchStationsByMunicipality(params, options(network)),
    ).rejects.toBeInstanceOf(ApiNetworkError);
    await expect(
      searchStationsByMunicipality(
        params,
        options(
          fakeFetch({
            items: [{ ...manual, station: { id: 1 } }],
            freshness,
          }),
        ),
      ),
    ).rejects.toBeInstanceOf(ApiPayloadError);
  });
});
