import {
  validateStoredVehicle,
  validateVehicleForm,
  vehicleToForm,
  type VehicleForm,
} from '../src/domain/vehicle';

const minimum: VehicleForm = {
  nickname: 'Mi coche',
  make: '',
  model: '',
  year: '',
  fuelId: '01',
  averageConsumptionL100km: '6,5',
  tankCapacityL: '',
};

test('builds the one active local vehicle and keeps a leading-zero fuel ID', () => {
  const result = validateVehicleForm(minimum);
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.vehicle).toEqual({
    id: 'local-vehicle',
    nickname: 'Mi coche',
    make: null,
    model: null,
    year: null,
    fuelId: '01',
    averageConsumptionL100km: 6.5,
    tankCapacityL: null,
    isActive: true,
  });
  expect(vehicleToForm(result.vehicle)).toEqual({
    ...minimum,
    averageConsumptionL100km: '6.5',
  });
});

test('keeps all optional fields and the existing ID when editing', () => {
  const created = validateVehicleForm({
    ...minimum,
    make: 'Seat',
    model: 'Ibiza',
    year: '2018',
    tankCapacityL: '45.5',
  });
  if (!created.ok) throw new Error('fixture invalid');
  const result = validateVehicleForm(
    { ...vehicleToForm(created.vehicle), nickname: 'Nuevo alias' },
    { ...created.vehicle, id: 'existing-id' },
  );
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.vehicle).toMatchObject({
    id: 'existing-id',
    nickname: 'Nuevo alias',
    make: 'Seat',
    model: 'Ibiza',
    year: 2018,
    fuelId: '01',
    tankCapacityL: 45.5,
  });
});

test.each([
  ['nickname', { nickname: '  ' }],
  ['fuelId', { fuelId: '  ' }],
  ['averageConsumptionL100km', { averageConsumptionL100km: '0' }],
  ['averageConsumptionL100km', { averageConsumptionL100km: '-2' }],
  ['averageConsumptionL100km', { averageConsumptionL100km: 'NaN' }],
  ['averageConsumptionL100km', { averageConsumptionL100km: 'Infinity' }],
  ['averageConsumptionL100km', { averageConsumptionL100km: '1e309' }],
  ['tankCapacityL', { tankCapacityL: '0' }],
  ['tankCapacityL', { tankCapacityL: '-1' }],
  ['tankCapacityL', { tankCapacityL: 'Infinity' }],
  ['year', { year: '2020.5' }],
  ['year', { year: 'abc' }],
  ['year', { year: '0' }],
])('rejects invalid %s input %j', (field, change) => {
  const result = validateVehicleForm({ ...minimum, ...change });
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.errors[field as keyof VehicleForm]).toBeTruthy();
});

test('rejects incompatible persisted values instead of trusting JSON', () => {
  const result = validateVehicleForm(minimum);
  if (!result.ok) throw new Error('fixture invalid');
  expect(() =>
    validateStoredVehicle({ ...result.vehicle, fuelId: 1 }),
  ).toThrow();
  expect(() =>
    validateStoredVehicle({
      ...result.vehicle,
      averageConsumptionL100km: null,
    }),
  ).toThrow();
  expect(validateStoredVehicle(result.vehicle)).toEqual(result.vehicle);
});
