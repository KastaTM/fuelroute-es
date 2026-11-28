export interface Vehicle {
  id: string;
  nickname: string;
  make: string | null;
  model: string | null;
  year: number | null;
  fuelId: string;
  averageConsumptionL100km: number;
  tankCapacityL: number | null;
  isActive: true;
}

export interface VehicleForm {
  nickname: string;
  make: string;
  model: string;
  year: string;
  fuelId: string;
  averageConsumptionL100km: string;
  tankCapacityL: string;
}

export type VehicleFormErrors = Partial<Record<keyof VehicleForm, string>>;

export const emptyVehicleForm: VehicleForm = {
  nickname: '',
  make: '',
  model: '',
  year: '',
  fuelId: '',
  averageConsumptionL100km: '',
  tankCapacityL: '',
};

export function vehicleToForm(vehicle: Vehicle | null): VehicleForm {
  if (!vehicle) return { ...emptyVehicleForm };
  return {
    nickname: vehicle.nickname,
    make: vehicle.make ?? '',
    model: vehicle.model ?? '',
    year: vehicle.year?.toString() ?? '',
    fuelId: vehicle.fuelId,
    averageConsumptionL100km: vehicle.averageConsumptionL100km.toString(),
    tankCapacityL: vehicle.tankCapacityL?.toString() ?? '',
  };
}

export function positiveDecimal(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function validateVehicleForm(
  form: VehicleForm,
  existing: Vehicle | null = null,
): { ok: true; vehicle: Vehicle } | { ok: false; errors: VehicleFormErrors } {
  const errors: VehicleFormErrors = {};
  const nickname = form.nickname.trim();
  const fuelId = form.fuelId.trim();
  if (!nickname) errors.nickname = 'Introduce un alias.';
  if (!fuelId) errors.fuelId = 'Selecciona un combustible.';

  const consumption = positiveDecimal(form.averageConsumptionL100km);
  if (consumption === null) {
    errors.averageConsumptionL100km = 'Introduce un consumo mayor que cero.';
  }

  let tankCapacityL: number | null = null;
  if (form.tankCapacityL.trim()) {
    tankCapacityL = positiveDecimal(form.tankCapacityL);
    if (tankCapacityL === null) {
      errors.tankCapacityL = 'Introduce una capacidad mayor que cero.';
    }
  }

  let year: number | null = null;
  if (form.year.trim()) {
    const raw = form.year.trim();
    year = /^\d+$/.test(raw) ? Number(raw) : null;
    if (year === null || !Number.isSafeInteger(year) || year <= 0) {
      errors.year = 'Introduce un año entero válido.';
    }
  }

  if (Object.keys(errors).length > 0 || consumption === null) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    vehicle: {
      id: existing?.id ?? 'local-vehicle',
      nickname,
      make: form.make.trim() || null,
      model: form.model.trim() || null,
      year,
      fuelId,
      averageConsumptionL100km: consumption,
      tankCapacityL,
      isActive: true,
    },
  };
}

function optionalText(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && !!value.trim());
}

export function validateStoredVehicle(value: unknown): Vehicle {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Vehicle must be an object');
  }
  const data = value as Record<string, unknown>;
  if (
    typeof data.id !== 'string' ||
    !data.id.trim() ||
    typeof data.nickname !== 'string' ||
    !data.nickname.trim() ||
    typeof data.fuelId !== 'string' ||
    !data.fuelId.trim() ||
    !optionalText(data.make) ||
    !optionalText(data.model) ||
    data.isActive !== true ||
    typeof data.averageConsumptionL100km !== 'number' ||
    !Number.isFinite(data.averageConsumptionL100km) ||
    data.averageConsumptionL100km <= 0 ||
    (data.tankCapacityL !== null &&
      (typeof data.tankCapacityL !== 'number' ||
        !Number.isFinite(data.tankCapacityL) ||
        data.tankCapacityL <= 0)) ||
    (data.year !== null &&
      (typeof data.year !== 'number' ||
        !Number.isSafeInteger(data.year) ||
        data.year <= 0))
  ) {
    throw new Error('Vehicle has incompatible fields');
  }
  return {
    id: data.id,
    nickname: data.nickname,
    make: data.make,
    model: data.model,
    year: data.year,
    fuelId: data.fuelId,
    averageConsumptionL100km: data.averageConsumptionL100km,
    tankCapacityL: data.tankCapacityL,
    isActive: true,
  } as Vehicle;
}
