import {
  type Fuel,
  type ListResponse,
  type ManualStation,
  type Municipality,
  type NearbyStation,
  type Province,
  parseFuels,
  parseMunicipalities,
  parseManualStations,
  parseNearbyStations,
  parseProvinces,
} from './dto';
import { requestJson, type RequestOptions } from './http';

export interface NearbyParams {
  lat: number;
  lon: number;
  fuel: string;
  radius_km: number;
  limit?: number;
  autonomy_km?: number;
  safety_reserve_percent?: number;
  consumption_l_100km?: number;
  liters?: number;
  sort_by?: 'distance' | 'price' | 'effective_cost';
}

export function getFuels(
  options?: RequestOptions,
): Promise<ListResponse<Fuel>> {
  return requestJson('/fuels', parseFuels, {}, options);
}

export function getProvinces(
  options?: RequestOptions,
): Promise<ListResponse<Province>> {
  return requestJson('/provinces', parseProvinces, {}, options);
}

export function getMunicipalities(
  provinceId: string,
  options?: RequestOptions,
): Promise<ListResponse<Municipality>> {
  return requestJson(
    '/municipalities',
    parseMunicipalities,
    { province_id: provinceId },
    options,
  );
}

// A cold backend cache downloads every MITECO station (~25 s), longer than the
// default 10 s timeout. A caller-provided timeoutMs still takes precedence.
export const NEARBY_TIMEOUT_MS = 30000;

export function getNearbyStations(
  params: NearbyParams,
  options?: RequestOptions,
): Promise<ListResponse<NearbyStation>> {
  return requestJson(
    '/stations/nearby',
    parseNearbyStations,
    { ...params },
    { timeoutMs: NEARBY_TIMEOUT_MS, ...options },
  );
}

export function searchStationsByMunicipality(
  params: { municipalityId: string; fuelId: string },
  options?: RequestOptions,
): Promise<ListResponse<ManualStation>> {
  return requestJson(
    '/stations/search',
    parseManualStations,
    { municipality_id: params.municipalityId, fuel: params.fuelId },
    options,
  );
}
