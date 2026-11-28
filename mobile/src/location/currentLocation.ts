import * as Location from 'expo-location';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface LocationGateway {
  hasServicesEnabled(): Promise<boolean>;
  requestForegroundPermission(): Promise<boolean>;
  getCurrentPosition(): Promise<Coordinates>;
}

export const expoLocationGateway: LocationGateway = {
  hasServicesEnabled: () => Location.hasServicesEnabledAsync(),
  async requestForegroundPermission() {
    const permission = await Location.requestForegroundPermissionsAsync();
    return permission.granted;
  },
  async getCurrentPosition() {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  },
};

export type LocationPhase = 'requesting' | 'locating';
export type LocationOutcome =
  | { status: 'success'; coordinates: Coordinates }
  | { status: 'denied' }
  | { status: 'services-off' }
  | { status: 'timeout' }
  | { status: 'error' }
  | { status: 'cancelled' };

// A fresh fix can take seconds indoors. Only the one-shot position call is timed.
export const LOCATION_TIMEOUT_MS = 15000;

type PositionResult =
  | { kind: 'position'; coordinates: Coordinates }
  | { kind: 'timeout' }
  | { kind: 'cancelled' };

async function getPositionWithTimeout(
  gateway: LocationGateway,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<PositionResult> {
  if (signal?.aborted) return { kind: 'cancelled' };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    const position = gateway
      .getCurrentPosition()
      .then((coordinates): PositionResult => ({
        kind: 'position',
        coordinates,
      }));
    const timeout = new Promise<PositionResult>((resolve) => {
      timer = setTimeout(() => resolve({ kind: 'timeout' }), timeoutMs);
    });
    const cancelled = new Promise<PositionResult>((resolve) => {
      onAbort = () => resolve({ kind: 'cancelled' });
      signal?.addEventListener('abort', onAbort, { once: true });
    });
    return await Promise.race([position, timeout, cancelled]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (onAbort) signal?.removeEventListener('abort', onAbort);
  }
}

export async function acquireCurrentLocation(
  gateway: LocationGateway,
  onPhase: (phase: LocationPhase) => void,
  timeoutMs = LOCATION_TIMEOUT_MS,
  signal?: AbortSignal,
): Promise<LocationOutcome> {
  try {
    if (signal?.aborted) return { status: 'cancelled' };
    onPhase('requesting');
    const enabled = await gateway.hasServicesEnabled();
    if (signal?.aborted) return { status: 'cancelled' };
    if (!enabled) return { status: 'services-off' };
    const permitted = await gateway.requestForegroundPermission();
    if (signal?.aborted) return { status: 'cancelled' };
    if (!permitted) return { status: 'denied' };
    onPhase('locating');
    const result = await getPositionWithTimeout(gateway, timeoutMs, signal);
    if (result.kind === 'cancelled') return { status: 'cancelled' };
    if (result.kind === 'timeout') return { status: 'timeout' };
    const { coordinates } = result;
    if (
      !Number.isFinite(coordinates.latitude) ||
      !Number.isFinite(coordinates.longitude) ||
      Math.abs(coordinates.latitude) > 90 ||
      Math.abs(coordinates.longitude) > 180
    ) {
      return { status: 'error' };
    }
    return { status: 'success', coordinates };
  } catch {
    return signal?.aborted ? { status: 'cancelled' } : { status: 'error' };
  }
}
