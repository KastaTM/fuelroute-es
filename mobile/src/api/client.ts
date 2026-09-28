import {
  type Fuel,
  type ListResponse,
  type Municipality,
  type NearbyStation,
  type Province,
  parseFuels,
  parseMunicipalities,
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

export function getNearbyStations(
  params: NearbyParams,
  options?: RequestOptions,
): Promise<ListResponse<NearbyStation>> {
  return requestJson(
    '/stations/nearby',
    parseNearbyStations,
    { ...params },
    options,
  );
}
