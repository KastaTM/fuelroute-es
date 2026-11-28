import { positiveDecimal } from './vehicle';

export interface NearbyPreparation {
  rangeKm: number | null;
  litersToRefuel: number | null;
}

export interface NearbyPreparationErrors {
  rangeKm?: string;
  litersToRefuel?: string;
}

export function parseNearbyPreparation(
  rangeKmRaw: string,
  litersRaw: string,
):
  | { ok: true; value: NearbyPreparation }
  | { ok: false; errors: NearbyPreparationErrors } {
  const errors: NearbyPreparationErrors = {};
  const rangeKm = rangeKmRaw.trim() ? positiveDecimal(rangeKmRaw) : null;
  const litersToRefuel = litersRaw.trim() ? positiveDecimal(litersRaw) : null;

  if (rangeKmRaw.trim() && rangeKm === null) {
    errors.rangeKm = 'Introduce una autonomía mayor que cero.';
  }
  if (litersRaw.trim() && litersToRefuel === null) {
    errors.litersToRefuel = 'Introduce litros mayores que cero.';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { rangeKm, litersToRefuel } };
}
