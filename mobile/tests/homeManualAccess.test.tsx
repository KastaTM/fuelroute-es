import { fireEvent, render, screen } from '@testing-library/react-native';

import Index from '../src/app/index';
import { NearbySearchProvider } from '../src/state/NearbySearchContext';
import { VehicleProvider } from '../src/state/VehicleContext';
import {
  VehicleStorageError,
  type VehicleRepository,
} from '../src/storage/vehicleRepository';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

async function renderHome(load: VehicleRepository['load']) {
  const repository: VehicleRepository = { load, save: async () => {} };
  await render(
    <VehicleProvider repository={repository}>
      <NearbySearchProvider>
        <Index />
      </NearbySearchProvider>
    </VehicleProvider>,
  );
}

beforeEach(() => mockPush.mockClear());

test('manual search is reachable without a saved vehicle', async () => {
  await renderHome(async () => null);
  expect(
    await screen.findByText('Aún no has configurado tu vehículo.'),
  ).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Buscar por municipio'));
  expect(mockPush).toHaveBeenCalledWith('/manual');
});

test.each([
  ['read', 'No se pudo leer el vehículo guardado.'],
  [
    'invalid',
    'Los datos del vehículo guardado no se pueden leer. No se han borrado.',
  ],
] as const)(
  'manual search is reachable when the saved vehicle fails (%s)',
  async (kind, message) => {
    await renderHome(async () => {
      throw new VehicleStorageError(kind);
    });
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByLabelText('Reintentar')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Buscar por municipio'));
    expect(mockPush).toHaveBeenCalledWith('/manual');
  },
);
