import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import * as Location from 'expo-location';

import { getFuels, getNearbyStations } from '../src/api/client';
import Index from '../src/app/index';
import { validateVehicleForm, type Vehicle } from '../src/domain/vehicle';
import { NearbySearchProvider } from '../src/state/NearbySearchContext';
import { VehicleProvider } from '../src/state/VehicleContext';
import type { VehicleRepository } from '../src/storage/vehicleRepository';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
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

test('Inicio requests no permission on load and persists no location or optional inputs', async () => {
  const vehicleResult = validateVehicleForm({
    nickname: 'Coche',
    make: '',
    model: '',
    year: '',
    fuelId: '01',
    averageConsumptionL100km: '6',
    tankCapacityL: '50',
  });
  if (!vehicleResult.ok) throw new Error('invalid test vehicle');
  let finishLoad!: (vehicle: Vehicle) => void;
  const repo: jest.Mocked<VehicleRepository> = {
    load: jest.fn(
      () =>
        new Promise((resolve) => {
          finishLoad = resolve;
        }),
    ),
    save: jest.fn(),
  };
  (getFuels as jest.Mock).mockResolvedValue({
    items: [{ id: '01', name: 'Gasolina 95', abbreviation: 'G95' }],
    freshness: {
      fetched_at: '2026-09-28T00:00:00Z',
      age_seconds: 0,
      state: 'hit',
      is_stale: false,
    },
  });
  (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(true);
  (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
  });
  (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
    coords: { latitude: 40.42, longitude: -3.7, accuracy: 10 },
  });

  await render(
    <VehicleProvider repository={repo}>
      <NearbySearchProvider>
        <Index />
      </NearbySearchProvider>
    </VehicleProvider>,
  );
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  await act(async () => finishLoad(vehicleResult.vehicle));
  expect(await screen.findByText('Coche')).toBeTruthy();
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(
    screen.getByLabelText('Litros a repostar (opcional)').props.value,
  ).toBe('');
  await fireEvent.changeText(
    screen.getByLabelText('Autonomía actual (km, opcional)'),
    '80',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Litros a repostar (opcional)'),
    '20',
  );
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/results'));

  expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  expect(getNearbyStations).not.toHaveBeenCalled();
  expect(mockPush).toHaveBeenCalledWith('/results');
  expect(repo.save).not.toHaveBeenCalled();
  expect(screen.queryByText('40.42')).toBeNull();
});
