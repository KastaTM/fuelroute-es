import {
  APPROXIMATE_ACCURACY_METERS,
  acquireCurrentLocation,
  isApproximateLocation,
  type Coordinates,
  type LocationGateway,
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

test('enabled, granted and current position yield only coordinates', async () => {
  const fake = gateway();
  const phases: string[] = [];
  expect(
    await acquireCurrentLocation(fake, (phase) => phases.push(phase)),
  ).toEqual({
    status: 'success',
    coordinates,
    approximate: false,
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
  fake.requestForegroundPermission.mockResolvedValue({
    granted: false,
    approximate: false,
  });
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
      approximate: false,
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

describe('approximate location', () => {
  test('threshold is 1 km', () => {
    expect(APPROXIMATE_ACCURACY_METERS).toBe(1000);
  });

  test.each([
    [false, 1001, true],
    [false, 5000, true],
    [false, 1000, false],
    [false, 65, false],
    [false, null, false],
    [false, undefined, false],
    [false, Number.NaN, false],
    [false, Number.POSITIVE_INFINITY, false],
    [true, 10, true],
    [true, null, true],
  ])(
    'permission approximate=%p and accuracy %p -> %p',
    (approximate, accuracyMeters, expected) => {
      expect(isApproximateLocation({ approximate }, accuracyMeters)).toBe(
        expected,
      );
    },
  );

  test('reduced permission marks the outcome approximate', async () => {
    const fake = gateway();
    fake.requestForegroundPermission.mockResolvedValue({
      granted: true,
      approximate: true,
    });
    await expect(acquireCurrentLocation(fake, () => {})).resolves.toEqual({
      status: 'success',
      coordinates,
      approximate: true,
    });
  });

  test('a fix worse than 1 km is approximate and accuracy is not passed on', async () => {
    const fake = gateway();
    fake.getCurrentPosition.mockResolvedValue({
      ...coordinates,
      accuracyMeters: 3000,
    });
    await expect(acquireCurrentLocation(fake, () => {})).resolves.toEqual({
      status: 'success',
      coordinates,
      approximate: true,
    });
  });

  test('a precise fix is not approximate', async () => {
    const fake = gateway();
    fake.getCurrentPosition.mockResolvedValue({
      ...coordinates,
      accuracyMeters: 30,
    });
    await expect(acquireCurrentLocation(fake, () => {})).resolves.toEqual({
      status: 'success',
      coordinates,
      approximate: false,
    });
  });
});
