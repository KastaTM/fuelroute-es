import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import type { Vehicle } from '../domain/vehicle';
import type { VehicleRepository } from '../storage/vehicleRepository';
import { VehicleStorageError } from '../storage/vehicleRepository';

type VehicleState =
  | { status: 'loading' }
  | { status: 'ready'; vehicle: Vehicle | null }
  | { status: 'error'; kind: 'read' | 'invalid' };

interface VehicleContextValue {
  state: VehicleState;
  retry(): Promise<void>;
  save(vehicle: Vehicle): Promise<void>;
}

async function loadState(repository: VehicleRepository): Promise<VehicleState> {
  try {
    return { status: 'ready', vehicle: await repository.load() };
  } catch (error) {
    return {
      status: 'error',
      kind:
        error instanceof VehicleStorageError && error.kind === 'invalid'
          ? 'invalid'
          : 'read',
    };
  }
}

const VehicleContext = createContext<VehicleContextValue | null>(null);

export function VehicleProvider({
  children,
  repository,
}: {
  children: ReactNode;
  repository: VehicleRepository;
}) {
  const [state, setState] = useState<VehicleState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    void loadState(repository).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [repository]);

  const retry = useCallback(async () => {
    setState({ status: 'loading' });
    setState(await loadState(repository));
  }, [repository]);

  const save = useCallback(
    async (vehicle: Vehicle) => {
      await repository.save(vehicle);
      setState({ status: 'ready', vehicle });
    },
    [repository],
  );

  const value = useMemo(() => ({ state, retry, save }), [state, retry, save]);
  return (
    <VehicleContext.Provider value={value}>{children}</VehicleContext.Provider>
  );
}

export function useVehicle(): VehicleContextValue {
  const context = useContext(VehicleContext);
  if (!context) throw new Error('VehicleProvider is missing');
  return context;
}
