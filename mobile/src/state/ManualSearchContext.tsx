import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { Freshness, ListResponse, ManualStation } from '../api/dto';

export interface ManualSearchSession {
  id: number;
  municipalityId: string;
  municipalityName: string;
  fuelId: string;
  fuelName: string;
}

interface ManualSearchContextValue {
  session: ManualSearchSession | null;
  results: { sessionId: number; response: ListResponse<ManualStation> } | null;
  selectedResult: {
    sessionId: number;
    item: ManualStation;
    freshness: Freshness;
  } | null;
  beginSearch(query: Omit<ManualSearchSession, 'id'>): void;
  clearSearch(id: number): void;
  storeResults(id: number, response: ListResponse<ManualStation>): void;
  selectResult(id: number, item: ManualStation, freshness: Freshness): void;
}

const ManualSearchContext = createContext<ManualSearchContextValue | null>(
  null,
);

export function ManualSearchProvider({ children }: { children: ReactNode }) {
  const [flow, setFlow] = useState<{
    session: ManualSearchSession | null;
    results: ManualSearchContextValue['results'];
    selectedResult: ManualSearchContextValue['selectedResult'];
  }>({ session: null, results: null, selectedResult: null });
  const nextId = useRef(0);
  const beginSearch = useCallback((query: Omit<ManualSearchSession, 'id'>) => {
    nextId.current += 1;
    setFlow({
      session: { id: nextId.current, ...query },
      results: null,
      selectedResult: null,
    });
  }, []);
  const clearSearch = useCallback((id: number) => {
    setFlow((current) =>
      current.session?.id === id
        ? { session: null, results: null, selectedResult: null }
        : current,
    );
  }, []);
  const storeResults = useCallback(
    (id: number, response: ListResponse<ManualStation>) => {
      setFlow((current) =>
        current.session?.id === id
          ? { ...current, results: { sessionId: id, response } }
          : current,
      );
    },
    [],
  );
  const selectResult = useCallback(
    (id: number, item: ManualStation, freshness: Freshness) => {
      setFlow((current) =>
        current.session?.id === id
          ? { ...current, selectedResult: { sessionId: id, item, freshness } }
          : current,
      );
    },
    [],
  );
  const value = useMemo(
    () => ({ ...flow, beginSearch, clearSearch, storeResults, selectResult }),
    [flow, beginSearch, clearSearch, storeResults, selectResult],
  );
  return (
    <ManualSearchContext.Provider value={value}>
      {children}
    </ManualSearchContext.Provider>
  );
}

export function useManualSearch(): ManualSearchContextValue {
  const context = useContext(ManualSearchContext);
  if (!context) throw new Error('ManualSearchProvider is missing');
  return context;
}
