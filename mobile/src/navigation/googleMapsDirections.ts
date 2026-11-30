// «Ir» (decision M-004, brief 06 §4.C): Google Maps universal directions URL.
// It opens the Google Maps app when installed and the web otherwise; no
// LSApplicationQueriesSchemes entry is needed for an https URL.

export const GOOGLE_MAPS_DIRECTIONS_BASE = 'https://www.google.com/maps/dir/';
export const COORDINATE_DECIMALS = 6;

// Only the station's position is accepted: the user's location can never
// reach the URL because this function has no way to receive it.
export interface StationPosition {
  latitude: unknown;
  longitude: unknown;
}

function formatCoordinate(value: number): string {
  const text = value.toFixed(COORDINATE_DECIMALS);
  // -0 and tiny negatives round to "-0.000000"; send a plain zero instead.
  return Number(text) === 0 ? (0).toFixed(COORDINATE_DECIMALS) : text;
}

function isCoordinate(value: unknown, limit: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= -limit &&
    value <= limit
  );
}

/**
 * Build the driving directions URL to a station, or `null` when its
 * coordinates are missing or invalid (including exactly 0,0, which is never
 * a real station in Spain and signals broken data).
 */
export function buildGoogleMapsDirectionsUrl(
  station: StationPosition | null | undefined,
): string | null {
  if (!station) return null;
  const { latitude, longitude } = station;
  if (!isCoordinate(latitude, 90) || !isCoordinate(longitude, 180)) {
    return null;
  }
  if (latitude === 0 && longitude === 0) return null;
  const destination = `${formatCoordinate(latitude)},${formatCoordinate(longitude)}`;
  return `${GOOGLE_MAPS_DIRECTIONS_BASE}?api=1&destination=${destination}&travelmode=driving`;
}
