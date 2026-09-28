import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import * as Location from 'expo-location';
import { useState } from 'react';

import { getFuels, getNearbyStations } from '../src/api/client';
import Index from '../src/app/index';
import ResultsScreen from '../src/app/results';
import { validateVehicleForm, type Vehicle } from '../src/domain/vehicle';
import { NearbySearchProvider } from '../src/state/NearbySearchContext';
import { VehicleProvider } from '../src/state/VehicleContext';
import type { VehicleRepository } from '../src/storage/vehicleRepository';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
}));
jest.mock('../src/api/client', () => ({
  getFuels: jest.fn(),
  getNearbyStations: jest.fn(),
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
    const [route, setRoute] = useState<'home' | 'results'>('home');
    mockPush.mockImplementation((path: string) => {
      if (path === '/results') setRoute('results');
    });
    mockBack.mockImplementation(() => setRoute('home'));
    return route === 'home' ? <Index /> : <ResultsScreen />;
  }
  await render(
    <VehicleProvider repository={repo}>
      <NearbySearchProvider>
        <Flow />
      </NearbySearchProvider>
    </VehicleProvider>,
  );
  return repo;
}

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  nearby.mockReset();
  nearby.mockResolvedValue({ items: [], freshness });
  (getFuels as jest.Mock).mockReset();
  (getFuels as jest.Mock).mockResolvedValue({
    items: [{ id: '01', name: 'Gasolina 95', abbreviation: 'G95' }],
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
      sort_by: 'distance',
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
