import { useCallback, useEffect, useState } from 'react';

import { getFuels } from '../api/client';
import type { Fuel, ListResponse } from '../api/dto';

export type FuelCatalogState =
  | { status: 'idle' | 'loading' | 'error' | 'empty' }
  | { status: 'ready'; items: Fuel[]; isStale: boolean };

function resolvedState(response: ListResponse<Fuel>): FuelCatalogState {
  return response.items.length === 0
    ? { status: 'empty' }
    : {
        status: 'ready',
        items: response.items,
        isStale: response.freshness.is_stale,
      };
}

export function useFuelCatalog(enabled = true) {
  const [state, setState] = useState<FuelCatalogState>({
    status: enabled ? 'loading' : 'idle',
  });

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void getFuels().then(
      (response) => {
        if (active) setState(resolvedState(response));
      },
      () => {
        if (active) setState({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [enabled]);

  const retry = useCallback(async () => {
    if (!enabled) return;
    setState({ status: 'loading' });
    try {
      setState(resolvedState(await getFuels()));
    } catch {
      setState({ status: 'error' });
    }
  }, [enabled]);

  return { state, retry };
}
