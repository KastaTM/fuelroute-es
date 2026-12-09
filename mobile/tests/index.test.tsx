import { render, screen } from '@testing-library/react-native';

import Index from '../src/app/index';
import { NearbySearchProvider } from '../src/state/NearbySearchContext';
import { VehicleProvider } from '../src/state/VehicleContext';
import type { VehicleRepository } from '../src/storage/vehicleRepository';

test('renders the root route under Expo Router with first-run action', async () => {
  const repository: VehicleRepository = {
    load: async () => null,
    save: async () => {},
  };
  await render(
    <VehicleProvider repository={repository}>
      <NearbySearchProvider>
        <Index />
      </NearbySearchProvider>
    </VehicleProvider>,
  );
  expect(screen.getByText('FuelRoute ES')).toBeTruthy();
  expect(screen.getByText('Versión 2026.12')).toBeTruthy();
  expect(
    await screen.findByText('Aún no has configurado tu vehículo.'),
  ).toBeTruthy();
  expect(screen.getByLabelText('Configurar vehículo')).toBeTruthy();
});
