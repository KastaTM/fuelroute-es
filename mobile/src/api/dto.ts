import { ApiPayloadError } from './errors';

export interface Freshness {
  fetched_at: string;
  age_seconds: number;
  state: 'miss' | 'hit' | 'refreshed' | 'stale';
  is_stale: boolean;
}

export interface ListResponse<T> {
  items: T[];
  freshness: Freshness;
}

export const APPLIED_SORTS = ['distance', 'price', 'effective_cost'] as const;
export type AppliedSort = (typeof APPLIED_SORTS)[number];

export interface NearbyStationsResponse extends ListResponse<NearbyStation> {
  applied_sort: AppliedSort;
}

export interface Fuel {
  id: string;
  name: string;
  abbreviation: string | null;
}

export interface Province {
  id: string;
  name: string;
}

export interface Municipality {
  id: string;
  name: string;
  province_id: string | null;
}

export interface Station {
  id: string;
  brand: string | null;
  address: string | null;
  locality: string | null;
  municipality: string | null;
  province: string | null;
  municipality_id: string | null;
  province_id: string | null;
  postal_code: string | null;
  latitude: number;
  longitude: number;
  schedule: string | null;
}

export interface ManualStation {
  station: Station;
  price: {
    product: Fuel;
    price_eur_l: string;
  };
}

export interface NearbyStation {
  station: Station;
  price: {
    product: Fuel;
    price_eur_l: string;
  };
  distance_km: number;
  reachability_status: 'unknown' | 'possibly_reachable' | 'not_reachable';
  usable_autonomy_km: number | null;
  estimated_refuel_cost: string | null;
  estimated_travel_liters: string | null;
  estimated_travel_cost: string | null;
  estimated_effective_cost: string | null;
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiPayloadError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ApiPayloadError(`${label} must be text`);
  }
  return value;
}

function nullableText(value: unknown, label: string): string | null {
  return value === null ? null : text(value, label);
}

function numeric(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ApiPayloadError(`${label} must be a finite number`);
  }
  return value;
}

function nullableNumeric(value: unknown, label: string): number | null {
  return value === null ? null : numeric(value, label);
}

function decimal(value: unknown, label: string): string {
  if (typeof value !== 'string' || !/^\d+(\.\d+)?$/.test(value)) {
    throw new ApiPayloadError(`${label} must be a decimal string`);
  }
  return value;
}

function nullableDecimal(value: unknown, label: string): string | null {
  return value === null ? null : decimal(value, label);
}

function freshness(value: unknown): Freshness {
  const data = record(value, 'freshness');
  const state = data.state;
  if (!['miss', 'hit', 'refreshed', 'stale'].includes(state as string)) {
    throw new ApiPayloadError('freshness.state is unknown');
  }
  if (typeof data.is_stale !== 'boolean') {
    throw new ApiPayloadError('freshness.is_stale must be boolean');
  }
  const fetchedAt = text(data.fetched_at, 'freshness.fetched_at');
  if (Number.isNaN(Date.parse(fetchedAt))) {
    throw new ApiPayloadError('freshness.fetched_at must be a date');
  }
  return {
    fetched_at: fetchedAt,
    age_seconds: numeric(data.age_seconds, 'freshness.age_seconds'),
    state: state as Freshness['state'],
    is_stale: data.is_stale,
  };
}

function list<T>(
  value: unknown,
  parseItem: (value: unknown) => T,
): ListResponse<T> {
  const data = record(value, 'response');
  if (!Array.isArray(data.items)) {
    throw new ApiPayloadError('items must be an array');
  }
  return {
    items: data.items.map(parseItem),
    freshness: freshness(data.freshness),
  };
}

function fuel(value: unknown): Fuel {
  const data = record(value, 'fuel');
  return {
    id: text(data.id, 'fuel.id'),
    name: text(data.name, 'fuel.name'),
    abbreviation: nullableText(data.abbreviation, 'fuel.abbreviation'),
  };
}

function province(value: unknown): Province {
  const data = record(value, 'province');
  return {
    id: text(data.id, 'province.id'),
    name: text(data.name, 'province.name'),
  };
}

function municipality(value: unknown): Municipality {
  const data = record(value, 'municipality');
  return {
    id: text(data.id, 'municipality.id'),
    name: text(data.name, 'municipality.name'),
    province_id: nullableText(data.province_id, 'municipality.province_id'),
  };
}

function station(value: unknown): Station {
  const data = record(value, 'station');
  return {
    id: text(data.id, 'station.id'),
    brand: nullableText(data.brand, 'station.brand'),
    address: nullableText(data.address, 'station.address'),
    locality: nullableText(data.locality, 'station.locality'),
    municipality: nullableText(data.municipality, 'station.municipality'),
    province: nullableText(data.province, 'station.province'),
    municipality_id: nullableText(
      data.municipality_id,
      'station.municipality_id',
    ),
    province_id: nullableText(data.province_id, 'station.province_id'),
    postal_code: nullableText(data.postal_code, 'station.postal_code'),
    latitude: numeric(data.latitude, 'station.latitude'),
    longitude: numeric(data.longitude, 'station.longitude'),
    schedule: nullableText(data.schedule, 'station.schedule'),
  };
}

function nearbyStation(value: unknown): NearbyStation {
  const data = record(value, 'nearby station');
  const selectedPrice = record(data.price, 'price');
  const reachability = data.reachability_status;
  if (
    !['unknown', 'possibly_reachable', 'not_reachable'].includes(
      reachability as string,
    )
  ) {
    throw new ApiPayloadError('reachability_status is unknown');
  }
  return {
    station: station(data.station),
    price: {
      product: fuel(selectedPrice.product),
      price_eur_l: decimal(selectedPrice.price_eur_l, 'price.price_eur_l'),
    },
    distance_km: numeric(data.distance_km, 'distance_km'),
    reachability_status: reachability as NearbyStation['reachability_status'],
    usable_autonomy_km: nullableNumeric(
      data.usable_autonomy_km,
      'usable_autonomy_km',
    ),
    estimated_refuel_cost: nullableDecimal(
      data.estimated_refuel_cost,
      'estimated_refuel_cost',
    ),
    estimated_travel_liters: nullableDecimal(
      data.estimated_travel_liters,
      'estimated_travel_liters',
    ),
    estimated_travel_cost: nullableDecimal(
      data.estimated_travel_cost,
      'estimated_travel_cost',
    ),
    estimated_effective_cost: nullableDecimal(
      data.estimated_effective_cost,
      'estimated_effective_cost',
    ),
  };
}

export const parseFuels = (value: unknown): ListResponse<Fuel> =>
  list(value, fuel);
export const parseProvinces = (value: unknown): ListResponse<Province> =>
  list(value, province);
export const parseMunicipalities = (
  value: unknown,
): ListResponse<Municipality> => list(value, municipality);
function manualStation(value: unknown): ManualStation {
  const data = record(value, 'manual station');
  const selectedPrice = record(data.price, 'price');
  return {
    station: station(data.station),
    price: {
      product: fuel(selectedPrice.product),
      price_eur_l: decimal(selectedPrice.price_eur_l, 'price.price_eur_l'),
    },
  };
}

export const parseManualStations = (
  value: unknown,
): ListResponse<ManualStation> => list(value, manualStation);
export function parseNearbyStations(value: unknown): NearbyStationsResponse {
  const response = list(value, nearbyStation);
  const applied = (value as Record<string, unknown>).applied_sort;
  if (!APPLIED_SORTS.some((sort) => sort === applied)) {
    throw new ApiPayloadError('applied_sort is unknown');
  }
  return { ...response, applied_sort: applied as AppliedSort };
}
