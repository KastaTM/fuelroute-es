import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useEffect, useState } from 'react';

import { getNearbyStations } from '../src/api/client';
import type { Freshness, NearbyStation } from '../src/api/dto';
import ResultsScreen from '../src/app/results';
import StationScreen from '../src/app/station';
import type { NearbySearchQuery } from '../src/domain/nearbyQuery';
import {
  NearbySearchProvider,
  useNearbySearch,
} from '../src/state/NearbySearchContext';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
}));
jest.mock('../src/api/client', () => ({ getNearbyStations: jest.fn() }));

const nearby = getNearbyStations as jest.MockedFunction<
  typeof getNearbyStations
>;
const query: NearbySearchQuery = {
  lat: 40.42,
  lon: -3.7,
  fuel: '01',
  radius_km: 25,
  consumption_l_100km: 6.5,
  liters: 20,
};
const freshness: Freshness = {
  fetched_at: '2026-09-28T00:00:00Z',
  age_seconds: 2,
  state: 'hit',
  is_stale: false,
};
const first: NearbyStation = {
  station: {
    id: '001',
    brand: 'Primera',
    address: 'Calle Uno',
    locality: null,
    municipality: 'Madrid',
    province: 'Madrid',
    municipality_id: null,
    province_id: null,
    postal_code: '28001',
    latitude: 40.43123456,
    longitude: -3.71234567,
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
const second: NearbyStation = {
  ...first,
  station: {
    ...first.station,
    id: '002',
    brand: null,
    address: null,
    municipality: null,
    province: null,
    postal_code: null,
    schedule: null,
  },
  reachability_status: 'unknown',
  usable_autonomy_km: null,
  estimated_refuel_cost: null,
  estimated_travel_liters: null,
  estimated_travel_cost: null,
  estimated_effective_cost: null,
};

function Flow({ start = 'results' }: { start?: 'results' | 'station' }) {
  const [route, setRoute] = useState<'results' | 'station' | 'home'>(start);
  const { session, beginSearch, selectedResult, results, sortBy } =
    useNearbySearch();
  useEffect(() => {
    if (start === 'results') beginSearch(query);
  }, [beginSearch, start]);
  mockPush.mockImplementation((path: string) => {
    if (path === '/station') setRoute('station');
  });
  mockBack.mockImplementation(() =>
    setRoute(route === 'station' ? 'results' : 'home'),
  );
  mockReplace.mockImplementation((path: string) =>
    setRoute(path === '/results' ? 'results' : 'home'),
  );
  return (
    <>
      {route === 'results' ? (
        <ResultsScreen />
      ) : route === 'station' ? (
        <StationScreen />
      ) : null}
      <TextProbe
        value={`session:${session?.id ?? 'none'};lat:${session?.query.lat ?? 'none'};sort:${sortBy};results:${results?.response.items.length ?? 'none'};selected:${selectedResult?.item.station.id ?? 'none'}`}
      />
      <ResetButton onPress={() => beginSearch({ ...query, lat: 41 })} />
    </>
  );
}

import { Linking, Pressable, Text } from 'react-native';
function TextProbe({ value }: { value: string }) {
  return <Text testID="flow-state">{value}</Text>;
}
function ResetButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityLabel="Nueva búsqueda de prueba" onPress={onPress}>
      <Text>Nueva búsqueda</Text>
    </Pressable>
  );
}
async function show(start: 'results' | 'station' = 'results') {
  return await render(
    <NearbySearchProvider>
      <Flow start={start} />
    </NearbySearchProvider>,
  );
}

beforeEach(() => {
  nearby.mockReset();
  mockPush.mockReset();
  mockBack.mockReset();
  mockReplace.mockReset();
});

test('Ver selects each station and detail displays backend fields and stale freshness', async () => {
  nearby.mockResolvedValue({
    items: [first, { ...second, reachability_status: 'not_reachable' }],
    freshness: { ...freshness, state: 'stale', is_stale: true },
    applied_sort: 'price',
  });
  await show();
  expect(await screen.findByLabelText('Ver Primera')).toBeTruthy();
  expect(screen.getByLabelText('Ver Estación')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Ver Primera'));
  expect(mockPush).toHaveBeenCalledWith('/station');
  expect(screen.getByText('Primera')).toBeTruthy();
  expect(screen.getByText('Dirección: Calle Uno')).toBeTruthy();
  expect(screen.getByText('Municipio: Madrid')).toBeTruthy();
  expect(screen.getByText('Provincia: Madrid')).toBeTruthy();
  expect(screen.getByText('Código postal: 28001')).toBeTruthy();
  expect(screen.getByText('Coordenadas: 40.43123, -3.71235')).toBeTruthy();
  expect(screen.getByText('Combustible: Gasolina 95 (G95)')).toBeTruthy();
  expect(screen.getByText('Precio: 1,500 €/L')).toBeTruthy();
  expect(screen.getByText('Horario: 24 horas')).toBeTruthy();
  expect(screen.getByText('Distancia: 2,5 km en línea recta')).toBeTruthy();
  expect(screen.getByText(/no representa una ruta por carretera/)).toBeTruthy();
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
  expect(screen.getByText(/no es un coste de ruta real/)).toBeTruthy();
  expect(
    screen.getByText('Datos guardados de una actualización anterior.'),
  ).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Volver a Resultados'));
  await fireEvent.press(screen.getByLabelText('Ver Estación'));
  expect(screen.getByText('Estación')).toBeTruthy();
  expect(screen.getByText('Horario: Horario no disponible')).toBeTruthy();
  expect(
    screen.getByText('Fuera del margen de autonomía estimado'),
  ).toBeTruthy();
  expect(screen.queryByText(/Coste estimado de repostaje/)).toBeNull();
  expect(screen.queryByText(/Coste efectivo estimado/)).toBeNull();
  expect(screen.queryByText(/Dirección:/)).toBeNull();
  expect(screen.queryByText(/Código postal:/)).toBeNull();
  expect(screen.getByTestId('flow-state').props.children).toContain(
    'selected:002',
  );
  expect(nearby).toHaveBeenCalledTimes(1);
});

test('fresh unknown detail shows neutral fallback, no invented metrics or realtime label', async () => {
  nearby.mockResolvedValue({
    items: [second],
    freshness,
    applied_sort: 'price' as const,
  });
  await show();
  await fireEvent.press(await screen.findByLabelText('Ver Estación'));
  expect(screen.getByText('Alcance no evaluado')).toBeTruthy();
  expect(screen.getByText('Horario: Horario no disponible')).toBeTruthy();
  expect(screen.queryByText(/Autonomía utilizable estimada/)).toBeNull();
  expect(screen.queryByText(/Coste estimado de repostaje/)).toBeNull();
  expect(
    screen.queryByText(/Combustible estimado de desplazamiento/),
  ).toBeNull();
  expect(screen.queryByText(/Coste aproximado de desplazamiento/)).toBeNull();
  expect(screen.queryByText(/Coste efectivo estimado/)).toBeNull();
  expect(screen.queryByText(/tiempo real/i)).toBeNull();
  expect(
    screen.queryByText('Datos guardados de una actualización anterior.'),
  ).toBeNull();
});

test('roundtrip keeps query, backend results and selected sort without another nearby request', async () => {
  nearby
    .mockResolvedValueOnce({
      items: [first, second],
      freshness,
      applied_sort: 'price' as const,
    })
    .mockResolvedValueOnce({
      items: [second, first],
      freshness,
      applied_sort: 'price' as const,
    });
  await show();
  await screen.findByLabelText('Ver Primera');
  await fireEvent.press(screen.getByLabelText('Precio'));
  await waitFor(() =>
    expect(
      screen.getByLabelText('Precio').props.accessibilityState.selected,
    ).toBe(true),
  );
  await waitFor(() =>
    expect(
      screen
        .getAllByText(/Primera|Estación/)
        .map((node) => node.props.children),
    ).toEqual(['Estación', 'Primera']),
  );
  await fireEvent.press(screen.getByLabelText('Ver Estación'));
  expect(screen.getByTestId('flow-state').props.children).toContain(
    'lat:40.42;sort:price;results:2;selected:002',
  );
  await fireEvent.press(screen.getByLabelText('Volver a Resultados'));
  expect(
    screen.getByLabelText('Precio').props.accessibilityState.selected,
  ).toBe(true);
  expect(screen.getByLabelText('Ver Primera')).toBeTruthy();
  expect(screen.getByLabelText('Ver Estación')).toBeTruthy();
  expect(nearby).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByLabelText('Volver a Inicio'));
  expect(screen.getByTestId('flow-state').props.children).toBe(
    'session:none;lat:none;sort:recommended;results:none;selected:none',
  );
  await fireEvent.press(screen.getByLabelText('Nueva búsqueda de prueba'));
  expect(screen.getByTestId('flow-state').props.children).toContain(
    'lat:41;sort:recommended;results:none;selected:none',
  );
});

test('direct detail entry and replaced search recover without fetch', async () => {
  await show('station');
  expect(screen.getByText('No hay una estación seleccionada.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Volver a Inicio'));
  expect(mockReplace).toHaveBeenCalledWith('/');
  expect(nearby).not.toHaveBeenCalled();
  nearby.mockResolvedValue({
    items: [first],
    freshness,
    applied_sort: 'price' as const,
  });
  await show();
  await fireEvent.press(await screen.findByLabelText('Ver Primera'));
  await fireEvent.press(screen.getByLabelText('Nueva búsqueda de prueba'));
  expect(screen.getByText('No hay una estación seleccionada.')).toBeTruthy();
  expect(screen.getByTestId('flow-state').props.children).toContain(
    'lat:41;sort:recommended;results:none;selected:none',
  );
  await fireEvent.press(screen.getByLabelText('Volver a Resultados'));
  expect(mockReplace).toHaveBeenCalledWith('/results');
});

test('«Ir» in nearby results and detail opens Google Maps to the station, never the user', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    nearby.mockResolvedValue({
      items: [first],
      freshness,
      applied_sort: 'price' as const,
    });
    await show();
    const toStation =
      'https://www.google.com/maps/dir/?api=1&destination=40.431235,-3.712346&travelmode=driving';
    await fireEvent.press(
      await screen.findByLabelText('Ir a Primera con Google Maps'),
    );
    expect(openURL).toHaveBeenLastCalledWith(toStation);
    await fireEvent.press(screen.getByLabelText('Ver Primera'));
    await fireEvent.press(
      screen.getByLabelText('Ir a Primera con Google Maps'),
    );
    expect(openURL).toHaveBeenLastCalledWith(toStation);
    expect(openURL).toHaveBeenCalledTimes(2);
    // The search origin (query lat 40.42, lon -3.7) never reaches Google Maps.
    for (const [url] of openURL.mock.calls) {
      expect(url).not.toMatch(/40\.42|-3\.70|origin/);
    }
  } finally {
    openURL.mockRestore();
  }
});
