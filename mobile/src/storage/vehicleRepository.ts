import { validateStoredVehicle, type Vehicle } from '../domain/vehicle';

export const VEHICLE_STORAGE_KEY = 'fuelroute.vehicle.v1';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
}

export class VehicleStorageError extends Error {
  constructor(readonly kind: 'read' | 'invalid' | 'write') {
    super('Vehicle storage ' + kind);
    this.name = 'VehicleStorageError';
  }
}

export interface VehicleRepository {
  load(): Promise<Vehicle | null>;
  save(vehicle: Vehicle): Promise<void>;
}

export function createVehicleRepository(
  storage: KeyValueStorage,
): VehicleRepository {
  return {
    async load() {
      let raw: string | null;
      try {
        raw = await storage.getItem(VEHICLE_STORAGE_KEY);
      } catch {
        throw new VehicleStorageError('read');
      }
      if (raw === null) return null;
      try {
        const payload: unknown = JSON.parse(raw);
        if (
          typeof payload !== 'object' ||
          payload === null ||
          Array.isArray(payload) ||
          (payload as Record<string, unknown>).version !== 1
        ) {
          throw new Error('Unsupported vehicle payload');
        }
        return validateStoredVehicle(
          (payload as Record<string, unknown>).vehicle,
        );
      } catch {
        throw new VehicleStorageError('invalid');
      }
    },
    async save(vehicle) {
      let serialized: string;
      try {
        serialized = JSON.stringify({
          version: 1,
          vehicle: validateStoredVehicle(vehicle),
        });
      } catch {
        throw new VehicleStorageError('invalid');
      }
      try {
        await storage.setItem(VEHICLE_STORAGE_KEY, serialized);
      } catch {
        throw new VehicleStorageError('write');
      }
    },
  };
}
