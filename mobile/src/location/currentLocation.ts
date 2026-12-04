import * as Location from 'expo-location';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface LocationPermission {
  granted: boolean;
  // iOS 14+ «Ubicación precisa» off, or Android coarse-only permission.
  approximate: boolean;
}

export interface Position extends Coordinates {
  // Radius of uncertainty in meters; null or absent when unknown.
  accuracyMeters?: number | null;
}

export interface LocationGateway {
  hasServicesEnabled(): Promise<boolean>;
  requestForegroundPermission(): Promise<LocationPermission>;
  getCurrentPosition(): Promise<Position>;
}

// Above 1 km of uncertainty the distances and the order of the nearby results
// (25 km default radius, shown with 2 decimals) can change noticeably. iOS
// approximate location is blurred by several km; a normal fix is ~100 m.
export const APPROXIMATE_ACCURACY_METERS = 1000;

export function isApproximateLocation(
  permission: Pick<LocationPermission, 'approximate'>,
  accuracyMeters: number | null | undefined,
): boolean {
  if (permission.approximate) return true;
  return (
    typeof accuracyMeters === 'number' &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters > APPROXIMATE_ACCURACY_METERS
  );
}

export const expoLocationGateway: LocationGateway = {
  hasServicesEnabled: () => Location.hasServicesEnabledAsync(),
  async requestForegroundPermission() {
    const permission = await Location.requestForegroundPermissionsAsync();
    return {
      granted: permission.granted,
      approximate:
        permission.ios?.accuracy === 'reduced' ||
        permission.android?.accuracy === 'coarse',
    };
  },
  async getCurrentPosition() {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracyMeters: position.coords.accuracy,
    };
  },
};

export type LocationPhase = 'requesting' | 'locating';
export type LocationOutcome =
  | { status: 'success'; coordinates: Coordinates; approximate: boolean }
  | { status: 'denied' }
  | { status: 'services-off' }
  | { status: 'timeout' }
  | { status: 'error' }
  | { status: 'cancelled' };

// A fresh fix can take seconds indoors. Only the one-shot position call is timed.
export const LOCATION_TIMEOUT_MS = 15000;

type PositionResult =
  | { kind: 'position'; position: Position }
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
      .then((position): PositionResult => ({
        kind: 'position',
        position,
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
    const permission = await gateway.requestForegroundPermission();
    if (signal?.aborted) return { status: 'cancelled' };
    if (!permission.granted) return { status: 'denied' };
    onPhase('locating');
    const result = await getPositionWithTimeout(gateway, timeoutMs, signal);
    if (result.kind === 'cancelled') return { status: 'cancelled' };
    if (result.kind === 'timeout') return { status: 'timeout' };
    const { latitude, longitude, accuracyMeters } = result.position;
    const coordinates = { latitude, longitude };
    if (
      !Number.isFinite(coordinates.latitude) ||
      !Number.isFinite(coordinates.longitude) ||
      Math.abs(coordinates.latitude) > 90 ||
      Math.abs(coordinates.longitude) > 180
    ) {
      return { status: 'error' };
    }
    return {
      status: 'success',
      coordinates,
      approximate: isApproximateLocation(permission, accuracyMeters),
    };
  } catch {
    return signal?.aborted ? { status: 'cancelled' } : { status: 'error' };
  }
}
