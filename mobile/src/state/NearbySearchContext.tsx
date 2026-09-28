import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { NearbySearchQuery } from '../domain/nearbyQuery';

export interface NearbySearchSession {
  id: number;
  query: NearbySearchQuery;
}

interface NearbySearchContextValue {
  session: NearbySearchSession | null;
  beginSearch(query: NearbySearchQuery): void;
  clearSearch(id: number): void;
}

const NearbySearchContext = createContext<NearbySearchContextValue | null>(
  null,
);

export function NearbySearchProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<NearbySearchSession | null>(null);
  const nextId = useRef(0);
  const beginSearch = useCallback((query: NearbySearchQuery) => {
    nextId.current += 1;
    setSession({ id: nextId.current, query: { ...query } });
  }, []);
  const clearSearch = useCallback((id: number) => {
    setSession((current) => (current?.id === id ? null : current));
  }, []);
  const value = useMemo(
    () => ({ session, beginSearch, clearSearch }),
    [session, beginSearch, clearSearch],
  );
  return (
    <NearbySearchContext.Provider value={value}>
      {children}
    </NearbySearchContext.Provider>
  );
}

export function useNearbySearch(): NearbySearchContextValue {
  const context = useContext(NearbySearchContext);
  if (!context) throw new Error('NearbySearchProvider is missing');
  return context;
}
