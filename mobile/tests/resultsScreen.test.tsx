import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useEffect } from 'react';

import { getNearbyStations } from '../src/api/client';
import type { Freshness, NearbyStation } from '../src/api/dto';
import {
  ApiConfigurationError,
  ApiHttpError,
  ApiNetworkError,
  ApiPayloadError,
  ApiTimeoutError,
} from '../src/api/errors';
import ResultsScreen from '../src/app/results';
import type { NearbySearchQuery } from '../src/domain/nearbyQuery';
import {
  NearbySearchProvider,
  useNearbySearch,
} from '../src/state/NearbySearchContext';

const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace }),
}));
jest.mock('../src/api/client', () => ({ getNearbyStations: jest.fn() }));

const fetchNearby = getNearbyStations as jest.MockedFunction<
  typeof getNearbyStations
>;
const query: NearbySearchQuery = {
  lat: 40.42,
  lon: -3.7,
  fuel: '01',
  radius_km: 25,
  consumption_l_100km: 6.5,
};
const freshness: Freshness = {
  fetched_at: '2026-09-28T00:00:00Z',
  age_seconds: 2,
  state: 'hit',
  is_stale: false,
};
const station: NearbyStation = {
  station: {
    id: '001',
    brand: 'Primera',
    address: 'Calle Uno',
    locality: null,
    municipality: null,
    province: null,
    municipality_id: null,
    province_id: null,
    postal_code: null,
    latitude: 40.43,
    longitude: -3.71,
    schedule: '24 horas',
  },
  price: {
    product: { id: '01', name: 'Gasolina 95', abbreviation: 'G95' },
    price_eur_l: '1.500',
  },
  distance_km: 2.5,
  reachability_status: 'possibly_reachable',
  usable_autonomy_km: 64,
  estimated_refuel_cost: '30.000',
  estimated_travel_liters: '0.1625',
  estimated_travel_cost: '0.24375',
  estimated_effective_cost: '30.24375',
};
const response = {
  items: [station],
  freshness,
  applied_sort: 'price' as const,
};

function Seed({
  value,
  approximate,
}: {
  value: NearbySearchQuery;
  approximate: boolean;
}) {
  const { beginSearch } = useNearbySearch();
  useEffect(() => {
    beginSearch(value, approximate);
  }, [beginSearch, value, approximate]);
  return <ResultsScreen />;
}

async function showResults(
  value: NearbySearchQuery = query,
  approximate = false,
) {
  return render(
    <NearbySearchProvider>
      <Seed value={value} approximate={approximate} />
    </NearbySearchProvider>,
  );
}

beforeEach(() => {
  fetchNearby.mockReset();
  mockBack.mockReset();
  mockReplace.mockReset();
});

test('loading is announced and default backend sort is recommended', async () => {
  fetchNearby.mockImplementation(() => new Promise(() => {}));
  const view = await showResults();
  expect(await screen.findByText('Buscando estaciones cercanas…')).toBeTruthy();
  expect(fetchNearby).toHaveBeenCalledWith(
    { ...query, sort_by: 'recommended' },
    expect.objectContaining({ signal: expect.any(Object) }),
  );
  expect(
    screen.getByLabelText('Recomendado').props.accessibilityState.selected,
  ).toBe(true);
  expect(screen.queryByLabelText('Coste efectivo')).toBeNull();
  await view.unmount();
});

test('success renders backend metrics literally, reachability and straight-line wording', async () => {
  fetchNearby.mockResolvedValue(response);
  await showResults({ ...query, liters: 20, autonomy_km: 80 });
  expect(await screen.findByText('Primera')).toBeTruthy();
  expect(screen.getByText('Precio: 1,500 €/L')).toBeTruthy();
  expect(screen.getByText('2,5 km en línea recta')).toBeTruthy();
  expect(screen.getByText('Dirección: Calle Uno')).toBeTruthy();
  expect(screen.getByText('Horario: 24 horas')).toBeTruthy();
  expect(screen.getByText('Posiblemente alcanzable')).toBeTruthy();
  expect(
    screen.getByText('Confirma la ruta real antes de desplazarte.'),
  ).toBeTruthy();
  expect(screen.getByText('Autonomía utilizable estimada: 64 km')).toBeTruthy();
  expect(screen.getByText('Coste estimado de repostaje: 30,00 €')).toBeTruthy();
  expect(
    screen.getByText('Combustible estimado de desplazamiento: 0,16 L'),
  ).toBeTruthy();
  expect(
    screen.getByText('Coste aproximado de desplazamiento: 0,24 €'),
  ).toBeTruthy();
  expect(screen.getByText('Coste efectivo estimado: 30,24 €')).toBeTruthy();
  expect(
    screen.getByText(/Las distancias son aproximadas y en línea recta/),
  ).toBeTruthy();
  expect(screen.queryByText('40.43')).toBeNull();
  expect(screen.queryByText('-3.71')).toBeNull();
});

test('unknown, not reachable, missing brand and nullable fields remain visible without invented values', async () => {
  const unknown: NearbyStation = {
    ...station,
    station: {
      ...station.station,
      id: '002',
      brand: null,
      address: null,
      schedule: null,
    },
    reachability_status: 'unknown',
    usable_autonomy_km: null,
    estimated_refuel_cost: null,
    estimated_travel_liters: null,
    estimated_travel_cost: null,
    estimated_effective_cost: null,
  };
  const unreachable: NearbyStation = {
    ...unknown,
    station: { ...unknown.station, id: '003', brand: 'Lejana' },
    reachability_status: 'not_reachable',
  };
  fetchNearby.mockResolvedValue({
    items: [unknown, unreachable],
    freshness,
    applied_sort: 'price' as const,
  });
  await showResults();
  expect(await screen.findByText('Estación')).toBeTruthy();
  expect(screen.getByText('Alcance no evaluado')).toBeTruthy();
  expect(screen.getByText('Lejana')).toBeTruthy();
  expect(
    screen.getByText('Fuera del margen de autonomía estimado'),
  ).toBeTruthy();
  expect(screen.queryByText(/Dirección:/)).toBeNull();
  expect(screen.queryByText(/Horario:/)).toBeNull();
  expect(screen.queryByText(/Coste estimado de repostaje/)).toBeNull();
  expect(screen.queryByText(/Coste aproximado de desplazamiento/)).toBeNull();
  expect(screen.queryByText(/Coste efectivo estimado/)).toBeNull();
});

test('stale success stays usable and empty 200 is a distinct retryable state', async () => {
  const stale = { ...freshness, state: 'stale' as const, is_stale: true };
  fetchNearby
    .mockResolvedValueOnce({
      items: [station],
      freshness: stale,
      applied_sort: 'price' as const,
    })
    .mockResolvedValueOnce({
      items: [],
      freshness,
      applied_sort: 'price' as const,
    })
    .mockResolvedValueOnce(response);
  await showResults();
  expect(await screen.findByText('Primera')).toBeTruthy();
  expect(
    screen.getByText('Datos guardados de una actualización anterior.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Precio'));
  expect(
    await screen.findByText(
      'No se han encontrado estaciones en el radio de búsqueda.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText('Primera')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Repetir búsqueda'));
  expect(await screen.findByText('Primera')).toBeTruthy();
  expect(fetchNearby).toHaveBeenCalledTimes(3);
  await fireEvent.press(screen.getByLabelText('Volver a Inicio'));
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('price and effective cost sort request backend again with unchanged origin and preserve server order', async () => {
  const second = {
    ...station,
    station: { ...station.station, id: '002', brand: 'Segunda' },
  };
  fetchNearby
    .mockResolvedValueOnce({
      items: [station, second],
      freshness,
      applied_sort: 'price' as const,
    })
    .mockResolvedValueOnce({
      items: [second, station],
      freshness,
      applied_sort: 'price' as const,
    })
    .mockResolvedValueOnce({
      items: [station, second],
      freshness,
      applied_sort: 'price' as const,
    });
  await showResults({ ...query, liters: 20, autonomy_km: 80 });
  expect(await screen.findByText('Primera')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Precio'));
  await waitFor(() => expect(fetchNearby).toHaveBeenCalledTimes(2));
  expect(
    screen.getByLabelText('Precio').props.accessibilityState.selected,
  ).toBe(true);
  expect(
    screen.getAllByText(/Primera|Segunda/).map((node) => node.props.children),
  ).toEqual(['Segunda', 'Primera']);
  await fireEvent.press(screen.getByLabelText('Coste efectivo'));
  await waitFor(() => expect(fetchNearby).toHaveBeenCalledTimes(3));
  const calls = fetchNearby.mock.calls.map(([params]) => params);
  expect(calls).toEqual([
    { ...query, liters: 20, autonomy_km: 80, sort_by: 'recommended' },
    { ...query, liters: 20, autonomy_km: 80, sort_by: 'price' },
    { ...query, liters: 20, autonomy_km: 80, sort_by: 'effective_cost' },
  ]);
});

test('rapid sort change ignores old response and aborts prior HTTP request', async () => {
  let resolveOld!: (value: typeof response) => void;
  fetchNearby
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    )
    .mockResolvedValueOnce({
      items: [
        {
          ...station,
          station: { ...station.station, id: '002', brand: 'Nueva' },
        },
      ],
      freshness,
      applied_sort: 'price',
    });
  await showResults();
  await waitFor(() => expect(fetchNearby).toHaveBeenCalledTimes(1));
  const signal = fetchNearby.mock.calls[0][1]?.signal;
  await fireEvent.press(screen.getByLabelText('Precio'));
  expect(await screen.findByText('Nueva')).toBeTruthy();
  expect(signal?.aborted).toBe(true);
  await act(async () => resolveOld(response));
  expect(screen.queryByText('Primera')).toBeNull();
});

test.each([
  [
    new ApiTimeoutError(),
    'El servicio tarda demasiado en responder. Inténtalo de nuevo.',
  ],
  [
    new ApiNetworkError(),
    'No se puede conectar con el servicio. Comprueba tu conexión.',
  ],
  [
    new ApiHttpError(503),
    'Los datos de precios no están disponibles temporalmente. Inténtalo de nuevo.',
  ],
  [
    new ApiHttpError(502),
    'No hemos podido procesar los datos de precios. Inténtalo más tarde.',
  ],
  [
    new ApiHttpError(422),
    'La solicitud de estaciones no es válida. Revisa la configuración e inténtalo de nuevo.',
  ],
  [
    new ApiPayloadError('secret payload'),
    'Los datos recibidos no se pueden mostrar ahora.',
  ],
  [
    new ApiConfigurationError('secret URL'),
    'La conexión con el servicio no está configurada.',
  ],
])('error %p is safe and retry uses the same query', async (error, message) => {
  fetchNearby.mockRejectedValueOnce(error).mockResolvedValueOnce(response);
  await showResults();
  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.queryByText(/secret|https?:\/\//)).toBeNull();
  expect(
    screen.queryByText(
      'No se han encontrado estaciones en el radio de búsqueda.',
    ),
  ).toBeNull();
  await fireEvent.press(screen.getByLabelText('Reintentar búsqueda'));
  expect(await screen.findByText('Primera')).toBeTruthy();
  expect(fetchNearby.mock.calls.map(([params]) => params)).toEqual([
    { ...query, sort_by: 'recommended' },
    { ...query, sort_by: 'recommended' },
  ]);
});

test('late response after unmount cannot update results', async () => {
  let resolveRequest!: (value: typeof response) => void;
  fetchNearby.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
  );
  const view = await showResults();
  await waitFor(() => expect(fetchNearby).toHaveBeenCalledTimes(1));
  await view.unmount();
  await act(async () => resolveRequest(response));
  expect(screen.queryByText('Primera')).toBeNull();
});

test('direct results entry without an active search is idle and returns to Inicio', async () => {
  await render(
    <NearbySearchProvider>
      <ResultsScreen />
    </NearbySearchProvider>,
  );
  expect(
    screen.getByText(
      'No hay una búsqueda activa. Vuelve a Inicio para comenzar.',
    ),
  ).toBeTruthy();
  expect(fetchNearby).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Volver a Inicio'));
  expect(mockReplace).toHaveBeenCalledWith('/');
});

test('stale state is announced even if the boolean flag is false', async () => {
  fetchNearby.mockResolvedValue({
    items: [station],
    freshness: { ...freshness, state: 'stale', is_stale: false },
    applied_sort: 'price',
  });
  await showResults();
  expect(await screen.findByText('Primera')).toBeTruthy();
  expect(
    screen.getByText('Datos guardados de una actualización anterior.'),
  ).toBeTruthy();
});

test('Recomendado is the first sort option', async () => {
  fetchNearby.mockImplementation(() => new Promise(() => {}));
  await showResults({ ...query, liters: 20 });
  expect(
    screen.getAllByRole('radio').map((node) => node.props.accessibilityLabel),
  ).toEqual(['Recomendado', 'Distancia', 'Precio', 'Coste efectivo']);
});

test.each([
  [
    'effective_cost' as const,
    { ...query, liters: 20 },
    'Menor coste estimado total, incluido el desplazamiento en línea recta.',
  ],
  [
    'price' as const,
    query,
    'Más barata por litro: indica los litros a repostar para tener en cuenta el desplazamiento.',
  ],
])(
  'Recomendado explains the criterion the backend applied (%s)',
  async (appliedSort, value, explanation) => {
    fetchNearby.mockResolvedValue({ ...response, applied_sort: appliedSort });
    await showResults(value);
    expect(await screen.findByText(explanation)).toBeTruthy();
  },
);

test('other sorts show no Recomendado explanation', async () => {
  fetchNearby.mockResolvedValue(response);
  await showResults();
  await screen.findByText('Primera');
  await fireEvent.press(screen.getByLabelText('Distancia'));
  await waitFor(() => expect(fetchNearby).toHaveBeenCalledTimes(2));
  await screen.findByText('Primera');
  expect(screen.queryByText(/Más barata por litro/)).toBeNull();
  expect(screen.queryByText(/Menor coste estimado total/)).toBeNull();
});

test('approximate location shows a non-blocking warning', async () => {
  fetchNearby.mockResolvedValue(response);
  await showResults(query, true);
  expect(
    screen.getByText(
      'Tu ubicación es aproximada: las distancias pueden variar varios km.',
    ),
  ).toBeTruthy();
  expect(await screen.findByText('Primera')).toBeTruthy();
  expect(fetchNearby).toHaveBeenCalledWith(
    { ...query, sort_by: 'recommended' },
    expect.objectContaining({ signal: expect.any(Object) }),
  );
});

test('precise location shows no approximate warning', async () => {
  fetchNearby.mockResolvedValue(response);
  await showResults();
  expect(await screen.findByText('Primera')).toBeTruthy();
  expect(screen.queryByText(/Tu ubicación es aproximada/)).toBeNull();
});
