import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type {
  Freshness,
  NearbyStation,
  NearbyStationsResponse,
} from '../api/dto';
import type { NearbySearchQuery, NearbySort } from '../domain/nearbyQuery';

export interface NearbySearchSession {
  id: number;
  query: NearbySearchQuery;
  // Only shown to the user; never sent to the backend.
  approximateLocation: boolean;
}

interface NearbySearchContextValue {
  session: NearbySearchSession | null;
  sortBy: NearbySort;
  results: {
    sessionId: number;
    sortBy: NearbySort;
    response: NearbyStationsResponse;
  } | null;
  selectedResult: {
    sessionId: number;
    item: NearbyStation;
    freshness: Freshness;
  } | null;
  beginSearch(query: NearbySearchQuery, approximateLocation?: boolean): void;
  clearSearch(id: number): void;
  chooseSort(id: number, sortBy: NearbySort): void;
  storeResults(
    id: number,
    sortBy: NearbySort,
    response: NearbyStationsResponse,
  ): void;
  selectResult(id: number, item: NearbyStation, freshness: Freshness): void;
}

const NearbySearchContext = createContext<NearbySearchContextValue | null>(
  null,
);

export function NearbySearchProvider({ children }: { children: ReactNode }) {
  const [flow, setFlow] = useState<{
    session: NearbySearchSession | null;
    sortBy: NearbySort;
    results: NearbySearchContextValue['results'];
    selectedResult: NearbySearchContextValue['selectedResult'];
  }>({
    session: null,
    sortBy: 'recommended',
    results: null,
    selectedResult: null,
  });
  const nextId = useRef(0);
  const beginSearch = useCallback(
    (query: NearbySearchQuery, approximateLocation = false) => {
      nextId.current += 1;
      setFlow({
        session: {
          id: nextId.current,
          query: { ...query },
          approximateLocation,
        },
        sortBy: 'recommended',
        results: null,
        selectedResult: null,
      });
    },
    [],
  );
  const clearSearch = useCallback((id: number) => {
    setFlow((current) =>
      current.session?.id === id
        ? {
            session: null,
            sortBy: 'recommended',
            results: null,
            selectedResult: null,
          }
        : current,
    );
  }, []);
  const chooseSort = useCallback((id: number, sortBy: NearbySort) => {
    setFlow((current) =>
      current.session?.id === id
        ? { ...current, sortBy, selectedResult: null }
        : current,
    );
  }, []);
  const storeResults = useCallback(
    (id: number, sortBy: NearbySort, response: NearbyStationsResponse) => {
      setFlow((current) =>
        current.session?.id === id && current.sortBy === sortBy
          ? { ...current, results: { sessionId: id, sortBy, response } }
          : current,
      );
    },
    [],
  );
  const selectResult = useCallback(
    (id: number, item: NearbyStation, freshness: Freshness) => {
      setFlow((current) =>
        current.session?.id === id
          ? { ...current, selectedResult: { sessionId: id, item, freshness } }
          : current,
      );
    },
    [],
  );
  const value = useMemo(
    () => ({
      ...flow,
      beginSearch,
      clearSearch,
      chooseSort,
      storeResults,
      selectResult,
    }),
    [flow, beginSearch, clearSearch, chooseSort, storeResults, selectResult],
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
