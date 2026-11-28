import {
  acquireCurrentLocation,
  type Coordinates,
  type LocationGateway,
} from '../src/location/currentLocation';

const coordinates: Coordinates = { latitude: 40.42, longitude: -3.7 };

function gateway(): jest.Mocked<LocationGateway> {
  return {
    hasServicesEnabled: jest.fn().mockResolvedValue(true),
    requestForegroundPermission: jest.fn().mockResolvedValue(true),
    getCurrentPosition: jest.fn().mockResolvedValue(coordinates),
  };
}

test('enabled, granted and current position yield only coordinates', async () => {
  const fake = gateway();
  const phases: string[] = [];
  expect(
    await acquireCurrentLocation(fake, (phase) => phases.push(phase)),
  ).toEqual({
    status: 'success',
    coordinates,
  });
  expect(phases).toEqual(['requesting', 'locating']);
  expect(fake.hasServicesEnabled).toHaveBeenCalledTimes(1);
  expect(fake.requestForegroundPermission).toHaveBeenCalledTimes(1);
  expect(fake.getCurrentPosition).toHaveBeenCalledTimes(1);
});

test('disabled services stop before permission', async () => {
  const fake = gateway();
  fake.hasServicesEnabled.mockResolvedValue(false);
  expect(await acquireCurrentLocation(fake, () => {})).toEqual({
    status: 'services-off',
  });
  expect(fake.requestForegroundPermission).not.toHaveBeenCalled();
  expect(fake.getCurrentPosition).not.toHaveBeenCalled();
});

test('denied foreground permission stops before positioning', async () => {
  const fake = gateway();
  fake.requestForegroundPermission.mockResolvedValue(false);
  expect(await acquireCurrentLocation(fake, () => {})).toEqual({
    status: 'denied',
  });
  expect(fake.getCurrentPosition).not.toHaveBeenCalled();
});

test('permission error is sanitized', async () => {
  const fake = gateway();
  fake.requestForegroundPermission.mockRejectedValue(
    new Error('native permission details'),
  );
  expect(await acquireCurrentLocation(fake, () => {})).toEqual({
    status: 'error',
  });
  expect(fake.getCurrentPosition).not.toHaveBeenCalled();
});

test('position error and invalid coordinates are sanitized', async () => {
  const fake = gateway();
  fake.getCurrentPosition
    .mockRejectedValueOnce(new Error('native position details'))
    .mockResolvedValueOnce({ latitude: Infinity, longitude: 0 });
  expect(await acquireCurrentLocation(fake, () => {})).toEqual({
    status: 'error',
  });
  expect(await acquireCurrentLocation(fake, () => {})).toEqual({
    status: 'error',
  });
});

test('timeout is distinct, late native resolution is ignored, and timer is cleared', async () => {
  jest.useFakeTimers();
  const clear = jest.spyOn(globalThis, 'clearTimeout');
  let resolvePosition!: (value: Coordinates) => void;
  const fake = gateway();
  fake.getCurrentPosition.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePosition = resolve;
      }),
  );
  try {
    const result = acquireCurrentLocation(fake, () => {}, 100);
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(100);
    const outcome = await result;
    expect(outcome).toEqual({ status: 'timeout' });
    resolvePosition(coordinates);
    await Promise.resolve();
    expect(outcome).toEqual({ status: 'timeout' });
    expect(clear).toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    clear.mockRestore();
    jest.useRealTimers();
  }
});

test('successful position clears timeout timer', async () => {
  jest.useFakeTimers();
  try {
    expect(await acquireCurrentLocation(gateway(), () => {}, 100)).toEqual({
      status: 'success',
      coordinates,
    });
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});

test('abort during a pending native fix clears timer and ignores its late result', async () => {
  jest.useFakeTimers();
  const controller = new AbortController();
  let resolvePosition!: (value: Coordinates) => void;
  const fake = gateway();
  fake.getCurrentPosition.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolvePosition = resolve;
      }),
  );
  try {
    const result = acquireCurrentLocation(
      fake,
      () => {},
      100,
      controller.signal,
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(jest.getTimerCount()).toBe(1);
    controller.abort();
    expect(await result).toEqual({ status: 'cancelled' });
    expect(jest.getTimerCount()).toBe(0);
    resolvePosition(coordinates);
    await Promise.resolve();
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});
