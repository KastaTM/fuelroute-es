import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { useState } from 'react';

import { getFuels } from '../src/api/client';
import type { Fuel, Freshness } from '../src/api/dto';
import Index from '../src/app/index';
import VehicleScreen from '../src/app/vehicle';
import { validateVehicleForm, type Vehicle } from '../src/domain/vehicle';
import { NearbySearchProvider } from '../src/state/NearbySearchContext';
import { VehicleProvider } from '../src/state/VehicleContext';
import {
  VehicleStorageError,
  type VehicleRepository,
} from '../src/storage/vehicleRepository';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));
jest.mock('../src/api/client', () => ({ getFuels: jest.fn() }));

const mockedGetFuels = getFuels as jest.MockedFunction<typeof getFuels>;
const fuel: Fuel = { id: '01', name: 'Gasolina 95', abbreviation: 'G95' };
const freshness: Freshness = {
  fetched_at: '2026-09-27T00:00:00Z',
  age_seconds: 5,
  state: 'hit',
  is_stale: false,
};
const fuelResponse = { items: [fuel], freshness };
const initial = validateVehicleForm({
  nickname: 'Mi coche',
  make: 'Seat',
  model: 'Ibiza',
  year: '2018',
  fuelId: '01',
  averageConsumptionL100km: '6.5',
  tankCapacityL: '45',
});
if (!initial.ok) throw new Error('fixture invalid');
const existing: Vehicle = { ...initial.vehicle, id: 'saved-id' };

function repository(
  vehicle: Vehicle | null = null,
): jest.Mocked<VehicleRepository> {
  let stored = vehicle;
  return {
    load: jest.fn(async () => stored),
    save: jest.fn(async (next) => {
      stored = next;
    }),
  };
}

async function showHome(repo = repository()) {
  await render(
    <VehicleProvider repository={repo}>
      <NearbySearchProvider>
        <Index />
      </NearbySearchProvider>
    </VehicleProvider>,
  );
  return repo;
}

async function showVehicle(repo = repository()) {
  await render(
    <VehicleProvider repository={repo}>
      <VehicleScreen />
    </VehicleProvider>,
  );
  return repo;
}

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  mockedGetFuels.mockReset();
  mockedGetFuels.mockResolvedValue(fuelResponse);
});

describe('Inicio', () => {
  test('announces storage loading before the first read resolves', async () => {
    let complete!: (vehicle: Vehicle | null) => void;
    const repo = repository();
    repo.load.mockImplementation(
      () =>
        new Promise<Vehicle | null>((resolve) => {
          complete = resolve;
        }),
    );
    await showHome(repo);
    expect(screen.getByText('Cargando vehículo…')).toBeTruthy();
    await act(async () => complete(null));
    expect(
      await screen.findByText('Aún no has configurado tu vehículo.'),
    ).toBeTruthy();
  });

  test('first run offers configuration and navigates to the vehicle route', async () => {
    await showHome();
    await fireEvent.press(await screen.findByLabelText('Configurar vehículo'));
    expect(mockPush).toHaveBeenCalledWith('/vehicle');
  });

  test('shows saved vehicle, readable fuel and an edit route', async () => {
    await showHome(repository(existing));
    expect(await screen.findByText('Mi coche')).toBeTruthy();
    expect(await screen.findByText('Combustible: Gasolina 95')).toBeTruthy();
    expect(screen.getByText('Consumo medio: 6,5 L/100 km')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Editar vehículo'));
    expect(mockPush).toHaveBeenCalledWith('/vehicle');
  });

  test('shows a safe storage error and can retry reading', async () => {
    const repo = repository();
    repo.load
      .mockRejectedValueOnce(new Error('internal key'))
      .mockResolvedValueOnce(null);
    await showHome(repo);
    expect(
      await screen.findByText('No se pudo leer el vehículo guardado.'),
    ).toBeTruthy();
    expect(screen.queryByText('internal key')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Reintentar'));
    expect(
      await screen.findByText('Aún no has configurado tu vehículo.'),
    ).toBeTruthy();
  });

  test('does not erase or expose an incompatible stored vehicle', async () => {
    const repo = repository();
    repo.load.mockRejectedValue(new VehicleStorageError('invalid'));
    await showHome(repo);
    expect(
      await screen.findByText(
        'Los datos del vehículo guardado no se pueden leer. No se han borrado.',
      ),
    ).toBeTruthy();
    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe('catálogo /fuels', () => {
  test('shows loading and disables save while catalog is pending', async () => {
    mockedGetFuels.mockImplementation(() => new Promise(() => {}));
    await showVehicle();
    expect(await screen.findByText('Cargando combustibles…')).toBeTruthy();
    expect(
      screen.getByLabelText('Guardar vehículo').props.accessibilityState
        .disabled,
    ).toBe(true);
  });

  test('loads the catalog and selects a textual fuel ID', async () => {
    await showVehicle();
    await fireEvent.press(await screen.findByLabelText('Gasolina 95'));
    expect(
      screen.getByLabelText('Gasolina 95').props.accessibilityState.selected,
    ).toBe(true);
  });

  test('empty catalog can be retried', async () => {
    mockedGetFuels
      .mockResolvedValueOnce({ items: [], freshness })
      .mockResolvedValueOnce(fuelResponse);
    await showVehicle();
    expect(
      await screen.findByText('No hay combustibles disponibles.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Reintentar combustibles'));
    expect(await screen.findByText('Gasolina 95')).toBeTruthy();
  });

  test('catalog failure has a safe retry', async () => {
    mockedGetFuels
      .mockRejectedValueOnce(new Error('internal URL'))
      .mockResolvedValueOnce(fuelResponse);
    await showVehicle();
    expect(
      await screen.findByText('No se pudo cargar el catálogo de combustibles.'),
    ).toBeTruthy();
    expect(screen.queryByText('internal URL')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Reintentar combustibles'));
    expect(await screen.findByText('Gasolina 95')).toBeTruthy();
  });

  test('stale catalog remains selectable and is marked as old data', async () => {
    mockedGetFuels.mockResolvedValue({
      items: [fuel],
      freshness: { ...freshness, state: 'stale', is_stale: true },
    });
    await showVehicle();
    expect(
      await screen.findByText(
        'El catálogo contiene datos antiguos; puedes seguir usándolo.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Gasolina 95'));
    expect(
      screen.getByLabelText('Gasolina 95').props.accessibilityState.selected,
    ).toBe(true);
  });
});

describe('Mi vehículo', () => {
  test('creates a minimal vehicle and returns to Inicio', async () => {
    const repo = await showVehicle();
    await screen.findByLabelText('Gasolina 95');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Mi coche');
    await fireEvent.press(screen.getByLabelText('Gasolina 95'));
    await fireEvent.changeText(
      screen.getByLabelText('Consumo medio (L/100 km)'),
      '6,5',
    );
    await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
    await waitFor(() => expect(repo.save).toHaveBeenCalledTimes(1));
    expect(repo.save.mock.calls[0][0]).toMatchObject({
      fuelId: '01',
      averageConsumptionL100km: 6.5,
      make: null,
      year: null,
      tankCapacityL: null,
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('saves all optional fields', async () => {
    const repo = await showVehicle();
    await screen.findByLabelText('Gasolina 95');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Mi coche');
    await fireEvent.changeText(
      screen.getByLabelText('Marca (opcional)'),
      'Seat',
    );
    await fireEvent.changeText(
      screen.getByLabelText('Modelo (opcional)'),
      'Ibiza',
    );
    await fireEvent.changeText(screen.getByLabelText('Año (opcional)'), '2018');
    await fireEvent.changeText(
      screen.getByLabelText('Capacidad de depósito (L, opcional)'),
      '45',
    );
    await fireEvent.press(screen.getByLabelText('Gasolina 95'));
    await fireEvent.changeText(
      screen.getByLabelText('Consumo medio (L/100 km)'),
      '6.5',
    );
    await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
    await waitFor(() =>
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          make: 'Seat',
          model: 'Ibiza',
          year: 2018,
          tankCapacityL: 45,
        }),
      ),
    );
  });

  test('shows validation errors and does not persist invalid input', async () => {
    const repo = await showVehicle();
    await screen.findByLabelText('Gasolina 95');
    await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
    expect(await screen.findByText('Introduce un alias.')).toBeTruthy();
    expect(screen.getByText('Selecciona un combustible.')).toBeTruthy();
    expect(
      screen.getByText('Introduce un consumo mayor que cero.'),
    ).toBeTruthy();
    expect(repo.save).not.toHaveBeenCalled();
  });

  test('prefills edit values, keeps ID and optionals, and saves changes', async () => {
    const repo = await showVehicle(repository(existing));
    await screen.findByLabelText('Gasolina 95');
    expect(screen.getByLabelText('Alias').props.value).toBe('Mi coche');
    expect(screen.getByLabelText('Marca (opcional)').props.value).toBe('Seat');
    expect(screen.getByLabelText('Año (opcional)').props.value).toBe('2018');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Coche editado');
    await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
    await waitFor(() =>
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'saved-id',
          nickname: 'Coche editado',
          fuelId: '01',
          make: 'Seat',
          model: 'Ibiza',
          year: 2018,
          tankCapacityL: 45,
        }),
      ),
    );
    expect(mockBack).toHaveBeenCalled();
  });

  test('write failure is safe and can be retried', async () => {
    const repo = repository(existing);
    repo.save
      .mockRejectedValueOnce(new Error('internal storage key'))
      .mockResolvedValueOnce();
    await showVehicle(repo);
    await screen.findByLabelText('Gasolina 95');
    await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
    expect(
      await screen.findByText(
        'No se pudo guardar el vehículo. Inténtalo de nuevo.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('internal storage key')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
    await waitFor(() => expect(repo.save).toHaveBeenCalledTimes(2));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('prevents a second submit while save is pending', async () => {
    let complete!: () => void;
    const repo = repository(existing);
    repo.save.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          complete = resolve;
        }),
    );
    await showVehicle(repo);
    await screen.findByLabelText('Gasolina 95');
    await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
    expect(
      screen.getByLabelText('Guardando…').props.accessibilityState.disabled,
    ).toBe(true);
    await fireEvent.press(screen.getByLabelText('Guardando…'));
    expect(repo.save).toHaveBeenCalledTimes(1);
    await act(async () => complete());
  });
});

test('Inicio → Mi vehículo → guardar → Inicio shows the updated vehicle', async () => {
  const repo = repository();
  function Flow() {
    const [route, setRoute] = useState<'home' | 'vehicle'>('home');
    mockPush.mockImplementation(() => setRoute('vehicle'));
    mockBack.mockImplementation(() => setRoute('home'));
    return route === 'home' ? <Index /> : <VehicleScreen />;
  }
  await render(
    <VehicleProvider repository={repo}>
      <NearbySearchProvider>
        <Flow />
      </NearbySearchProvider>
    </VehicleProvider>,
  );
  await fireEvent.press(await screen.findByLabelText('Configurar vehículo'));
  await screen.findByLabelText('Gasolina 95');
  await fireEvent.changeText(screen.getByLabelText('Alias'), 'Nuevo coche');
  await fireEvent.press(screen.getByLabelText('Gasolina 95'));
  await fireEvent.changeText(
    screen.getByLabelText('Consumo medio (L/100 km)'),
    '5.8',
  );
  await fireEvent.press(screen.getByLabelText('Guardar vehículo'));
  expect(await screen.findByText('Nuevo coche')).toBeTruthy();
  expect(await screen.findByText('Combustible: Gasolina 95')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Editar vehículo'));
  expect(screen.getByLabelText('Alias').props.value).toBe('Nuevo coche');
});
