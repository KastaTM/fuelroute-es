import { validateVehicleForm, type VehicleForm } from '../src/domain/vehicle';
import {
  createVehicleRepository,
  VehicleStorageError,
  VEHICLE_STORAGE_KEY,
  type KeyValueStorage,
} from '../src/storage/vehicleRepository';

const form: VehicleForm = {
  nickname: 'Mi coche',
  make: 'Seat',
  model: 'Ibiza',
  year: '2018',
  fuelId: '01',
  averageConsumptionL100km: '6.5',
  tankCapacityL: '45',
};
const parsed = validateVehicleForm(form);
if (!parsed.ok) throw new Error('fixture invalid');
const vehicle = parsed.vehicle;

function memoryStorage(initial: string | null = null) {
  let value = initial;
  const storage: KeyValueStorage = {
    getItem: jest.fn(async () => value),
    setItem: jest.fn(async (_key, next) => {
      value = next;
    }),
  };
  return {
    storage,
    get value() {
      return value;
    },
  };
}

test('missing record loads as null', async () => {
  const memory = memoryStorage();
  await expect(
    createVehicleRepository(memory.storage).load(),
  ).resolves.toBeNull();
  expect(memory.storage.getItem).toHaveBeenCalledWith(VEHICLE_STORAGE_KEY);
});

test('save writes explicit versioned JSON and load keeps text IDs and optionals', async () => {
  const memory = memoryStorage();
  const repository = createVehicleRepository(memory.storage);
  await repository.save(vehicle);
  expect(JSON.parse(memory.value!)).toEqual({ version: 1, vehicle });
  expect(memory.storage.setItem).toHaveBeenCalledWith(
    VEHICLE_STORAGE_KEY,
    memory.value,
  );
  await expect(repository.load()).resolves.toEqual(vehicle);
});

test('edit overwrites the same key and preserves ID', async () => {
  const memory = memoryStorage();
  const repository = createVehicleRepository(memory.storage);
  await repository.save(vehicle);
  await repository.save({ ...vehicle, nickname: 'Editado' });
  expect(memory.storage.setItem).toHaveBeenCalledTimes(2);
  await expect(repository.load()).resolves.toMatchObject({
    id: vehicle.id,
    nickname: 'Editado',
    fuelId: '01',
    make: 'Seat',
    model: 'Ibiza',
    year: 2018,
    tankCapacityL: 45,
  });
});

test.each([
  'broken json',
  JSON.stringify({ version: 2, vehicle }),
  JSON.stringify({ version: 1, vehicle: { id: 1 } }),
])(
  'rejects corrupt or incompatible payload without deleting it',
  async (raw) => {
    const memory = memoryStorage(raw);
    await expect(
      createVehicleRepository(memory.storage).load(),
    ).rejects.toMatchObject({
      kind: 'invalid',
    });
    expect(memory.value).toBe(raw);
    expect(memory.storage.setItem).not.toHaveBeenCalled();
  },
);

test('classifies read failure', async () => {
  const storage: KeyValueStorage = {
    getItem: jest.fn(async () => {
      throw new Error('private storage detail');
    }),
    setItem: jest.fn(),
  };
  await expect(createVehicleRepository(storage).load()).rejects.toMatchObject({
    kind: 'read',
  });
});

test('classifies write failure and does not claim success', async () => {
  const storage: KeyValueStorage = {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => {
      throw new Error('disk full');
    }),
  };
  await expect(
    createVehicleRepository(storage).save(vehicle),
  ).rejects.toMatchObject({
    kind: 'write',
  });
});

test('rejects invalid write before touching storage', async () => {
  const memory = memoryStorage();
  await expect(
    createVehicleRepository(memory.storage).save({
      ...vehicle,
      averageConsumptionL100km: 0,
    }),
  ).rejects.toBeInstanceOf(VehicleStorageError);
  expect(memory.storage.setItem).not.toHaveBeenCalled();
});
