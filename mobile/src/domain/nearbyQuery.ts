import type { NearbyParams } from '../api/client';
import type { Vehicle } from './vehicle';
import type { NearbyPreparation } from './nearbyPreparation';
import type { Coordinates } from '../location/currentLocation';

// Provisional MVP radius: the UI does not offer a radius filter yet.
export const DEFAULT_NEARBY_RADIUS_KM = 25;

export type NearbySort = NonNullable<NearbyParams['sort_by']>;

export interface NearbySearchQuery {
  lat: number;
  lon: number;
  fuel: string;
  radius_km: number;
  consumption_l_100km: number;
  autonomy_km?: number;
  liters?: number;
}

export function canSearchVehicle(vehicle: Vehicle | null): vehicle is Vehicle {
  return (
    vehicle !== null &&
    typeof vehicle.fuelId === 'string' &&
    !!vehicle.fuelId.trim() &&
    Number.isFinite(vehicle.averageConsumptionL100km) &&
    vehicle.averageConsumptionL100km > 0
  );
}

export function buildNearbyQuery(
  vehicle: Vehicle | null,
  coordinates: Coordinates,
  preparation: NearbyPreparation,
): NearbySearchQuery | null {
  if (
    !canSearchVehicle(vehicle) ||
    !Number.isFinite(coordinates.latitude) ||
    Math.abs(coordinates.latitude) > 90 ||
    !Number.isFinite(coordinates.longitude) ||
    Math.abs(coordinates.longitude) > 180 ||
    (preparation.rangeKm !== null &&
      (!Number.isFinite(preparation.rangeKm) || preparation.rangeKm <= 0)) ||
    (preparation.litersToRefuel !== null &&
      (!Number.isFinite(preparation.litersToRefuel) ||
        preparation.litersToRefuel <= 0))
  ) {
    return null;
  }
  return {
    lat: coordinates.latitude,
    lon: coordinates.longitude,
    fuel: vehicle.fuelId,
    radius_km: DEFAULT_NEARBY_RADIUS_KM,
    consumption_l_100km: vehicle.averageConsumptionL100km,
    ...(preparation.rangeKm === null
      ? {}
      : { autonomy_km: preparation.rangeKm }),
    ...(preparation.litersToRefuel === null
      ? {}
      : { liters: preparation.litersToRefuel }),
  };
}
