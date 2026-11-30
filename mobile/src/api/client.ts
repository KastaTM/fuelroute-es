import {
  type Fuel,
  type ListResponse,
  type ManualStation,
  type Municipality,
  type NearbyStationsResponse,
  type Province,
  parseFuels,
  parseMunicipalities,
  parseManualStations,
  parseNearbyStations,
  parseProvinces,
} from './dto';
import { ApiNetworkError, ApiTimeoutError } from './errors';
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
  sort_by?: 'recommended' | 'distance' | 'price' | 'effective_cost';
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

// Short probe before a search (H2/R16). A stopped backend behind the Windows
// firewall never answers (packets are dropped, no reset), so without it the
// app waited for the full search timeout and showed the "too slow" message.
export const HEALTH_TIMEOUT_MS = 3000;

export async function ensureBackendReachable(
  options?: RequestOptions,
): Promise<void> {
  try {
    await requestJson(
      '/health',
      () => undefined,
      {},
      {
        ...options,
        timeoutMs: HEALTH_TIMEOUT_MS,
      },
    );
  } catch (error) {
    // No answer to /health in time means the backend cannot be reached.
    if (error instanceof ApiTimeoutError) throw new ApiNetworkError();
    throw error;
  }
}

export async function getNearbyStations(
  params: NearbyParams,
  options?: RequestOptions,
): Promise<NearbyStationsResponse> {
  await ensureBackendReachable(options);
  return requestJson(
    '/stations/nearby',
    parseNearbyStations,
    { ...params },
    { timeoutMs: NEARBY_TIMEOUT_MS, ...options },
  );
}

export async function searchStationsByMunicipality(
  params: { municipalityId: string; fuelId: string },
  options?: RequestOptions,
): Promise<ListResponse<ManualStation>> {
  await ensureBackendReachable(options);
  return requestJson(
    '/stations/search',
    parseManualStations,
    { municipality_id: params.municipalityId, fuel: params.fuelId },
    options,
  );
}
