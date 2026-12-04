import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import * as Location from 'expo-location';
import { useState } from 'react';

import {
  getFuels,
  getMunicipalities,
  getNearbyStations,
  searchStationsByMunicipality,
  getProvinces,
} from '../src/api/client';
import Index from '../src/app/index';
import ResultsScreen from '../src/app/results';
import ManualScreen from '../src/app/manual';
import ManualResultsScreen from '../src/app/manual-results';
import ManualStationScreen from '../src/app/manual-station';
import StationScreen from '../src/app/station';
import { validateVehicleForm, type Vehicle } from '../src/domain/vehicle';
import { NearbySearchProvider } from '../src/state/NearbySearchContext';
import { ManualSearchProvider } from '../src/state/ManualSearchContext';
import { VehicleProvider } from '../src/state/VehicleContext';
import type { VehicleRepository } from '../src/storage/vehicleRepository';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  useFocusEffect: (callback: () => void) => {
    const React = jest.requireActual<typeof import('react')>('react');
    React.useEffect(callback, [callback]);
  },
}));
jest.mock('../src/api/client', () => ({
  getFuels: jest.fn(),
  getProvinces: jest.fn(),
  getMunicipalities: jest.fn(),
  getNearbyStations: jest.fn(),
  searchStationsByMunicipality: jest.fn(),
}));
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  hasServicesEnabledAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const nearby = getNearbyStations as jest.MockedFunction<
  typeof getNearbyStations
>;
const manualSearch = searchStationsByMunicipality as jest.MockedFunction<
  typeof searchStationsByMunicipality
>;
const result = validateVehicleForm({
  nickname: 'Coche',
  make: 'Seat',
  model: 'Ibiza',
  year: '2018',
  fuelId: '01',
  averageConsumptionL100km: '6.5',
  tankCapacityL: '45',
});
if (!result.ok) throw new Error('invalid test fixture');
const vehicle = result.vehicle;
const freshness = {
  fetched_at: '2026-09-28T00:00:00Z',
  age_seconds: 1,
  state: 'hit' as const,
  is_stale: false,
};

function repository(item: Vehicle | null): jest.Mocked<VehicleRepository> {
  return {
    load: jest.fn().mockResolvedValue(item),
    save: jest.fn(),
  };
}

async function showFlow(item: Vehicle | null = vehicle) {
  const repo = repository(item);
  function Flow() {
    const [route, setRoute] = useState<
      | 'home'
      | 'results'
      | 'station'
      | 'manual'
      | 'manual-results'
      | 'manual-station'
    >('home');
    mockPush.mockImplementation((path: string) => {
      if (path === '/results') setRoute('results');
      if (path === '/station') setRoute('station');
      if (path === '/manual') setRoute('manual');
      if (path === '/manual-results') setRoute('manual-results');
      if (path === '/manual-station') setRoute('manual-station');
    });
    mockBack.mockImplementation(() =>
      setRoute(
        route === 'station'
          ? 'results'
          : route === 'manual-station'
            ? 'manual-results'
            : route === 'manual-results'
              ? 'manual'
              : 'home',
      ),
    );
    return route === 'home' ? (
      <Index />
    ) : route === 'results' ? (
      <ResultsScreen />
    ) : route === 'station' ? (
      <StationScreen />
    ) : route === 'manual' ? (
      <ManualScreen />
    ) : route === 'manual-results' ? (
      <ManualResultsScreen />
    ) : (
      <ManualStationScreen />
    );
  }
  await render(
    <VehicleProvider repository={repo}>
      <NearbySearchProvider>
        <ManualSearchProvider>
          <Flow />
        </ManualSearchProvider>
      </NearbySearchProvider>
    </VehicleProvider>,
  );
  return repo;
}

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  nearby.mockReset();
  manualSearch.mockReset();
  nearby.mockResolvedValue({
    items: [],
    freshness,
    applied_sort: 'price' as const,
  });
  (getFuels as jest.Mock).mockReset();
  (getFuels as jest.Mock).mockResolvedValue({
    items: [{ id: '01', name: 'Gasolina 95', abbreviation: 'G95' }],
    freshness,
  });
  (getProvinces as jest.Mock).mockReset().mockResolvedValue({
    items: [{ id: '02', name: 'Albacete' }],
    freshness,
  });
  (getMunicipalities as jest.Mock).mockReset().mockResolvedValue({
    items: [{ id: '02001', name: 'Abengibre', province_id: '02' }],
    freshness,
  });
  (Location.hasServicesEnabledAsync as jest.Mock).mockReset();
  (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(true);
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockReset();
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
  });
  (Location.requestBackgroundPermissionsAsync as jest.Mock).mockReset();
  (Location.getCurrentPositionAsync as jest.Mock).mockReset();
  (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
    coords: { latitude: 40.42, longitude: -3.7 },
  });
});

test('without vehicle there is no search action, GPS request or nearby API call', async () => {
  await showFlow(null);
  expect(await screen.findByLabelText('Configurar vehículo')).toBeTruthy();
  expect(screen.queryByLabelText('Buscar cerca de mí')).toBeNull();
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(nearby).not.toHaveBeenCalled();
});

test.each([
  { ...vehicle, fuelId: '' },
  { ...vehicle, averageConsumptionL100km: 0 },
])('invalid vehicle prevents GPS and API', async (invalidVehicle) => {
  await showFlow(invalidVehicle);
  expect(await screen.findByText('Coche')).toBeTruthy();
  expect(
    screen.getByLabelText('Buscar cerca de mí').props.accessibilityState
      .disabled,
  ).toBe(true);
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(nearby).not.toHaveBeenCalled();
});

test('invalid optional inputs prevent GPS and API', async () => {
  await showFlow();
  await screen.findByText('Coche');
  await fireEvent.changeText(
    screen.getByLabelText('Autonomía actual (km, opcional)'),
    '0',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Litros a repostar (opcional)'),
    '-1',
  );
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  expect(
    screen.getByText('Introduce una autonomía mayor que cero.'),
  ).toBeTruthy();
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(nearby).not.toHaveBeenCalled();
});

test.each(['denied', 'position-error'])(
  '%s blocks navigation and API',
  async (kind) => {
    if (kind === 'denied') {
      (
        Location.requestForegroundPermissionsAsync as jest.Mock
      ).mockResolvedValue({ granted: false });
    } else {
      (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValue(
        new Error('native secret'),
      );
    }
    await showFlow();
    await screen.findByText('Coche');
    await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
    await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
    expect(
      await screen.findByText(
        kind === 'denied'
          ? 'Permiso de ubicación denegado. Puedes seguir usando tu vehículo.'
          : 'No se pudo obtener la ubicación. Inténtalo de nuevo.',
      ),
    ).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalledWith('/results');
    expect(nearby).not.toHaveBeenCalled();
    expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  },
);

test('granted location navigates to Results with optional query and no persistence', async () => {
  const repo = await showFlow();
  await screen.findByText('Coche');
  await fireEvent.changeText(
    screen.getByLabelText('Autonomía actual (km, opcional)'),
    '80,5',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Litros a repostar (opcional)'),
    '20',
  );
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
  expect(
    await screen.findByText(
      'No se han encontrado estaciones en el radio de búsqueda.',
    ),
  ).toBeTruthy();
  expect(mockPush).toHaveBeenCalledWith('/results');
  expect(nearby).toHaveBeenCalledWith(
    {
      lat: 40.42,
      lon: -3.7,
      fuel: '01',
      radius_km: 25,
      consumption_l_100km: 6.5,
      autonomy_km: 80.5,
      liters: 20,
      sort_by: 'recommended',
    },
    expect.objectContaining({ signal: expect.any(Object) }),
  );
  await fireEvent.press(screen.getByLabelText('Repetir búsqueda'));
  await waitFor(() => expect(nearby).toHaveBeenCalledTimes(2));
  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByLabelText('Volver a Inicio'));
  expect(await screen.findByLabelText('Buscar cerca de mí')).toBeTruthy();
  expect(repo.save).not.toHaveBeenCalled();
  expect(screen.queryByText('40.42')).toBeNull();
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  expect(screen.queryByText(/Tu ubicación es aproximada/)).toBeNull();
});

test('approximate iOS permission shows the warning without changing the query', async () => {
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
    ios: { scope: 'whenInUse', accuracy: 'reduced' },
  });
  (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
    coords: { latitude: 40.42, longitude: -3.7, accuracy: 4000 },
  });
  await showFlow();
  await screen.findByText('Coche');
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
  expect(
    await screen.findByText(
      'Tu ubicación es aproximada: las distancias pueden variar varios km.',
    ),
  ).toBeTruthy();
  expect(
    await screen.findByText(
      'No se han encontrado estaciones en el radio de búsqueda.',
    ),
  ).toBeTruthy();
  const [params] = nearby.mock.calls[0];
  expect(params).toEqual({
    lat: 40.42,
    lon: -3.7,
    fuel: '01',
    radius_km: 25,
    consumption_l_100km: 6.5,
    sort_by: 'recommended',
  });
});

test('double continuation while permission is pending produces one GPS flow and one request', async () => {
  let release!: (permission: { granted: boolean }) => void;
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  await showFlow();
  await screen.findByText('Coche');
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  const button = screen.getByLabelText('Continuar con ubicación');
  await fireEvent.press(button);
  await fireEvent.press(button);
  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  release({ granted: true });
  await waitFor(() => expect(nearby).toHaveBeenCalledTimes(1));
  expect(mockPush).toHaveBeenCalledTimes(1);
});

test('GPS to Results to Detail and back keeps sort without new GPS or nearby call', async () => {
  const station = {
    station: {
      id: '001',
      brand: 'Primera',
      address: 'Calle Uno',
      locality: null,
      municipality: 'Madrid',
      province: 'Madrid',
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
    reachability_status: 'unknown' as const,
    usable_autonomy_km: null,
    estimated_refuel_cost: null,
    estimated_travel_liters: null,
    estimated_travel_cost: null,
    estimated_effective_cost: null,
  };
  nearby.mockResolvedValue({
    items: [station],
    freshness,
    applied_sort: 'price' as const,
  });
  await showFlow();
  await screen.findByText('Coche');
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
  await screen.findByLabelText('Ver Primera');
  await fireEvent.press(screen.getByLabelText('Precio'));
  await waitFor(() => expect(nearby).toHaveBeenCalledTimes(2));
  await fireEvent.press(screen.getByLabelText('Ver Primera'));
  expect(screen.getByText('Detalle de estación')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Volver a Resultados'));
  expect(screen.getByLabelText('Ver Primera')).toBeTruthy();
  expect(
    screen.getByLabelText('Precio').props.accessibilityState.selected,
  ).toBe(true);
  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
  expect(nearby).toHaveBeenCalledTimes(2);
  expect(nearby.mock.calls[1][0]).toEqual({
    lat: 40.42,
    lon: -3.7,
    fuel: '01',
    radius_km: 25,
    consumption_l_100km: 6.5,
    sort_by: 'price',
  });
});

test('manual action from Home does not request GPS', async () => {
  await showFlow();
  await screen.findByText('Coche');
  await fireEvent.press(screen.getByLabelText('Buscar por municipio'));
  expect(mockPush).toHaveBeenCalledWith('/manual');
  expect(
    await screen.findByText('Esta búsqueda no necesita ubicación.'),
  ).toBeTruthy();
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  expect(nearby).not.toHaveBeenCalled();
});

test.each(['denied', 'services-off', 'error'])(
  '%s GPS failure offers manual search without another location request',
  async (kind) => {
    if (kind === 'denied') {
      (
        Location.requestForegroundPermissionsAsync as jest.Mock
      ).mockResolvedValue({ granted: false });
    } else if (kind === 'services-off') {
      (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(false);
    } else {
      (Location.getCurrentPositionAsync as jest.Mock).mockRejectedValue(
        new Error('private'),
      );
    }
    await showFlow();
    await screen.findByText('Coche');
    await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
    await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
    expect(await screen.findByLabelText('Buscar por municipio')).toBeTruthy();
    const before = (Location.requestForegroundPermissionsAsync as jest.Mock)
      .mock.calls.length;
    await fireEvent.press(screen.getByLabelText('Buscar por municipio'));
    expect(mockPush).toHaveBeenCalledWith('/manual');
    expect(
      await screen.findByText('Esta búsqueda no necesita ubicación.'),
    ).toBeTruthy();
    expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(
      before,
    );
    expect(nearby).not.toHaveBeenCalled();
  },
);

test('Home to Manual to Results to Detail and back uses no GPS or nearby query', async () => {
  manualSearch.mockResolvedValue({
    items: [
      {
        station: {
          id: '001',
          brand: 'Primera',
          address: 'Calle Uno',
          locality: null,
          municipality: 'Abengibre',
          province: 'Albacete',
          municipality_id: '02001',
          province_id: '02',
          postal_code: null,
          latitude: 39,
          longitude: -1,
          schedule: '24 horas',
        },
        price: {
          product: { id: '01', name: 'Gasolina 95', abbreviation: 'G95' },
          price_eur_l: '1.500',
        },
      },
    ],
    freshness,
  });
  await showFlow();
  await screen.findByText('Coche');
  await fireEvent.press(screen.getByLabelText('Buscar por municipio'));
  await fireEvent.press(await screen.findByLabelText('Provincia: Albacete'));
  await fireEvent.press(await screen.findByLabelText('Municipio: Abengibre'));
  await fireEvent.press(
    await screen.findByLabelText('Combustible: Gasolina 95'),
  );
  await fireEvent.press(screen.getByLabelText('Buscar estaciones'));
  expect(await screen.findByLabelText('Ver Primera')).toBeTruthy();
  expect(manualSearch).toHaveBeenCalledWith(
    { municipalityId: '02001', fuelId: '01' },
    expect.objectContaining({ signal: expect.any(Object) }),
  );
  await fireEvent.press(screen.getByLabelText('Ver Primera'));
  expect(screen.getByText('Coordenadas: 39.00000, -1.00000')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Volver a Resultados'));
  expect(screen.getByLabelText('Ver Primera')).toBeTruthy();
  expect(manualSearch).toHaveBeenCalledTimes(1);
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  expect(nearby).not.toHaveBeenCalled();
});
