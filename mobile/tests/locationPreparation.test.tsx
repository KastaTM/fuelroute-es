import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';

import { LocationPreparation } from '../src/components/LocationPreparation';
import type {
  Coordinates,
  LocationGateway,
  LocationPermission,
} from '../src/location/currentLocation';

const coordinates: Coordinates = { latitude: 40.42, longitude: -3.7 };

function gateway(): jest.Mocked<LocationGateway> {
  return {
    hasServicesEnabled: jest.fn().mockResolvedValue(true),
    requestForegroundPermission: jest
      .fn()
      .mockResolvedValue({ granted: true, approximate: false }),
    getCurrentPosition: jest.fn().mockResolvedValue(coordinates),
  };
}

async function explain() {
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  expect(
    screen.getByText(
      /Usamos tu ubicación solo para buscar estaciones cercanas/,
    ),
  ).toBeTruthy();
}

test('mount and explanation do not request permission; continuation does', async () => {
  const fake = gateway();
  await render(<LocationPreparation gateway={fake} />);
  expect(fake.requestForegroundPermission).not.toHaveBeenCalled();
  await explain();
  expect(fake.requestForegroundPermission).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
  expect(await screen.findByText(/Ubicación actual disponible/)).toBeTruthy();
  expect(fake.requestForegroundPermission).toHaveBeenCalledTimes(1);
  expect(fake.getCurrentPosition).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('40.42')).toBeNull();
});

test('invalid optional inputs block permission, valid comma decimals proceed', async () => {
  const fake = gateway();
  await render(<LocationPreparation gateway={fake} />);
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
  expect(screen.getByText('Introduce litros mayores que cero.')).toBeTruthy();
  expect(fake.requestForegroundPermission).not.toHaveBeenCalled();
  await fireEvent.changeText(
    screen.getByLabelText('Autonomía actual (km, opcional)'),
    '12,5',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Litros a repostar (opcional)'),
    '5.5',
  );
  await explain();
});

test('granted flow exposes loading, prevents double tap and then succeeds', async () => {
  const fake = gateway();
  let resolvePermission!: (value: LocationPermission) => void;
  let resolvePosition!: (value: Coordinates) => void;
  fake.requestForegroundPermission.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePermission = resolve;
      }),
  );
  fake.getCurrentPosition.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePosition = resolve;
      }),
  );
  await render(<LocationPreparation gateway={fake} />);
  await explain();
  const continueButton = screen.getByLabelText('Continuar con ubicación');
  await fireEvent.press(continueButton);
  expect(screen.getByText('Solicitando permiso de ubicación…')).toBeTruthy();
  expect(
    screen.getByLabelText('Ubicación en curso…').props.accessibilityState
      .disabled,
  ).toBe(true);
  await fireEvent.press(continueButton);
  expect(fake.requestForegroundPermission).toHaveBeenCalledTimes(1);
  await act(async () =>
    resolvePermission({ granted: true, approximate: false }),
  );
  expect(screen.getByText('Obteniendo ubicación actual…')).toBeTruthy();
  await act(async () => resolvePosition(coordinates));
  expect(screen.getByText(/Ubicación actual disponible/)).toBeTruthy();
});

test.each([
  [
    'denied',
    'Permiso de ubicación denegado. Puedes seguir usando tu vehículo.',
  ],
  [
    'services-off',
    'Los servicios de ubicación están desactivados o no disponibles. Actívalos e inténtalo de nuevo.',
  ],
  ['error', 'No se pudo obtener la ubicación. Inténtalo de nuevo.'],
])(
  '%s shows a safe message and retry returns to explanation',
  async (kind, message) => {
    const fake = gateway();
    if (kind === 'denied')
      fake.requestForegroundPermission.mockResolvedValue({
        granted: false,
        approximate: false,
      });
    if (kind === 'services-off')
      fake.hasServicesEnabled.mockResolvedValue(false);
    if (kind === 'error')
      fake.getCurrentPosition.mockRejectedValue(
        new Error('secret native message'),
      );
    await render(<LocationPreparation gateway={fake} />);
    await explain();
    await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByText('secret native message')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Reintentar ubicación'));
    expect(screen.getByLabelText('Continuar con ubicación')).toBeTruthy();
    expect(fake.requestForegroundPermission).toHaveBeenCalledTimes(
      kind === 'services-off' ? 0 : 1,
    );
  },
);

test('timeout has a distinct message and ignores late position', async () => {
  jest.useFakeTimers();
  const fake = gateway();
  const onManualSearch = jest.fn();
  let resolvePosition!: (value: Coordinates) => void;
  fake.getCurrentPosition.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePosition = resolve;
      }),
  );
  try {
    await render(
      <LocationPreparation gateway={fake} onManualSearch={onManualSearch} />,
    );
    await explain();
    await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
    await waitFor(() =>
      expect(fake.getCurrentPosition).toHaveBeenCalledTimes(1),
    );
    await act(async () => jest.advanceTimersByTime(15000));
    expect(
      screen.getByText(
        'La ubicación ha tardado demasiado. Inténtalo de nuevo.',
      ),
    ).toBeTruthy();
    const permissionCalls = fake.requestForegroundPermission.mock.calls.length;
    await fireEvent.press(screen.getByLabelText('Buscar por municipio'));
    expect(onManualSearch).toHaveBeenCalledTimes(1);
    expect(fake.requestForegroundPermission).toHaveBeenCalledTimes(
      permissionCalls,
    );
    await act(async () => resolvePosition(coordinates));
    expect(screen.queryByText(/Ubicación actual disponible/)).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

test('unmount during native request does not update UI or persist coordinates', async () => {
  const fake = gateway();
  let resolvePosition!: (value: Coordinates) => void;
  fake.getCurrentPosition.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePosition = resolve;
      }),
  );
  const view = await render(<LocationPreparation gateway={fake} />);
  await explain();
  await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
  await waitFor(() => expect(fake.getCurrentPosition).toHaveBeenCalledTimes(1));
  await view.unmount();
  await act(async () => resolvePosition(coordinates));
  expect(screen.queryByText(/Ubicación actual disponible/)).toBeNull();
});

test('editing inputs after explanation requires validation again', async () => {
  const fake = gateway();
  await render(<LocationPreparation gateway={fake} />);
  await explain();
  await fireEvent.changeText(
    screen.getByLabelText('Litros a repostar (opcional)'),
    '0',
  );
  expect(screen.queryByLabelText('Continuar con ubicación')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Buscar cerca de mí'));
  expect(screen.getByText('Introduce litros mayores que cero.')).toBeTruthy();
  expect(fake.requestForegroundPermission).not.toHaveBeenCalled();
});

test.each(['permission', 'position'])(
  'manual search cancels pending %s and ignores late GPS completion',
  async (pending) => {
    const fake = gateway();
    const onManualSearch = jest.fn();
    const onReady = jest.fn();
    let resolvePermission!: (value: LocationPermission) => void;
    let resolvePosition!: (value: Coordinates) => void;
    if (pending === 'permission') {
      fake.requestForegroundPermission.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvePermission = resolve;
          }),
      );
    } else {
      fake.getCurrentPosition.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvePosition = resolve;
          }),
      );
    }
    await render(
      <LocationPreparation
        gateway={fake}
        onManualSearch={onManualSearch}
        onReady={onReady}
      />,
    );
    await explain();
    await fireEvent.press(screen.getByLabelText('Continuar con ubicación'));
    if (pending === 'position') {
      await waitFor(() =>
        expect(fake.getCurrentPosition).toHaveBeenCalledTimes(1),
      );
    }
    await fireEvent.press(screen.getByLabelText('Buscar por municipio'));
    expect(onManualSearch).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Buscar cerca de mí')).toBeTruthy();
    await act(async () => {
      if (pending === 'permission')
        resolvePermission({ granted: true, approximate: false });
      else resolvePosition(coordinates);
    });
    expect(onReady).not.toHaveBeenCalled();
    expect(screen.queryByText(/Ubicación actual disponible/)).toBeNull();
    if (pending === 'permission') {
      expect(fake.getCurrentPosition).not.toHaveBeenCalled();
    }
  },
);
