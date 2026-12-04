import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getNearbyStations } from '../api/client';
import type {
  AppliedSort,
  NearbyStation,
  NearbyStationsResponse,
} from '../api/dto';
import { toNearbyUserMessage } from '../api/nearbyUserMessage';
import { ActionButton } from '../components/ActionButton';
import { GoButton } from '../components/GoButton';
import { NearbyMetrics } from '../components/NearbyMetrics';
import type { NearbySort } from '../domain/nearbyQuery';
import { formatPricePerLiter, formatQuantity } from '../format/numbers';
import { useNearbySearch } from '../state/NearbySearchContext';

type ResultsState =
  | { status: 'idle' }
  | { status: 'loading'; key: string }
  | {
      status: 'success' | 'empty';
      key: string;
      response: NearbyStationsResponse;
    }
  | { status: 'error'; key: string; message: string };

const sortChoices: { value: NearbySort; label: string }[] = [
  { value: 'recommended', label: 'Recomendado' },
  { value: 'distance', label: 'Distancia' },
  { value: 'price', label: 'Precio' },
  { value: 'effective_cost', label: 'Coste efectivo' },
];

const APPROXIMATE_LOCATION_WARNING =
  'Tu ubicación es aproximada: las distancias pueden variar varios km.';

const RECOMMENDED_EXPLANATION: Record<AppliedSort, string> = {
  effective_cost:
    'Menor coste estimado total, incluido el desplazamiento en línea recta.',
  price:
    'Más barata por litro: indica los litros a repostar para tener en cuenta el desplazamiento.',
  distance: 'Más cercana en línea recta.',
};

function StationCard({
  item,
  onView,
}: {
  item: NearbyStation;
  onView: () => void;
}) {
  const station = item.station;
  return (
    <View style={styles.card}>
      <Text style={styles.brand}>{station.brand ?? 'Estación'}</Text>
      <Text>Precio: {formatPricePerLiter(item.price.price_eur_l)} €/L</Text>
      <Text>{formatQuantity(item.distance_km)} km en línea recta</Text>
      {station.address ? <Text>Dirección: {station.address}</Text> : null}
      {station.schedule ? <Text>Horario: {station.schedule}</Text> : null}
      <NearbyMetrics item={item} />
      <ActionButton
        label="Ver"
        accessibilityLabel={`Ver ${station.brand ?? 'Estación'}`}
        onPress={onView}
      />
      <GoButton station={station} name={station.brand ?? 'Estación'} />
    </View>
  );
}

export default function ResultsScreen() {
  const router = useRouter();
  const {
    session,
    clearSearch,
    sortBy,
    chooseSort: saveSort,
    results,
    storeResults,
    selectResult,
  } = useNearbySearch();
  const [initialResults] = useState(results);
  const [state, setState] = useState<ResultsState>({ status: 'idle' });
  const [reload, setReload] = useState(0);
  const generation = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  const retrying = useRef(false);
  const requestKey = session ? `${session.id}:${sortBy}:${reload}` : null;
  const cached =
    reload === 0 &&
    session &&
    initialResults?.sessionId === session.id &&
    initialResults.sortBy === sortBy
      ? initialResults.response
      : null;
  const visibleState: ResultsState =
    requestKey === null
      ? { status: 'idle' }
      : cached
        ? {
            status: cached.items.length === 0 ? 'empty' : 'success',
            key: requestKey,
            response: cached,
          }
        : 'key' in state && state.key === requestKey
          ? state
          : { status: 'loading', key: requestKey };

  useEffect(() => {
    if (!session || requestKey === null || cached) return;
    const requestId = ++generation.current;
    const controller = new AbortController();
    activeRequest.current = controller;
    retrying.current = false;
    void getNearbyStations(
      { ...session.query, sort_by: sortBy },
      { signal: controller.signal },
    ).then(
      (response) => {
        if (requestId !== generation.current) return;
        setState({
          status: response.items.length === 0 ? 'empty' : 'success',
          key: requestKey,
          response,
        });
        storeResults(session.id, sortBy, response);
      },
      (error: unknown) => {
        if (requestId !== generation.current) return;
        setState({
          status: 'error',
          key: requestKey,
          message: toNearbyUserMessage(error),
        });
      },
    );
    return () => {
      generation.current += 1;
      controller.abort();
      if (activeRequest.current === controller) activeRequest.current = null;
    };
  }, [session, sortBy, requestKey, cached, storeResults]);

  function chooseSort(next: NearbySort) {
    if (next === sortBy || !session) return;
    generation.current += 1;
    activeRequest.current?.abort();
    saveSort(session.id, next);
  }

  function retry() {
    if (!session || visibleState.status === 'loading' || retrying.current)
      return;
    retrying.current = true;
    generation.current += 1;
    activeRequest.current?.abort();
    setReload((value) => value + 1);
  }

  function openDetail(item: NearbyStation) {
    if (!session || !response) return;
    selectResult(session.id, item, response.freshness);
    router.push('/station');
  }

  function goBack() {
    if (session) {
      clearSearch(session.id);
      router.back();
    } else {
      router.replace('/');
    }
  }

  const response =
    visibleState.status === 'success' || visibleState.status === 'empty'
      ? visibleState.response
      : null;
  const stale =
    response?.freshness.is_stale || response?.freshness.state === 'stale';

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        contentContainerStyle={styles.content}
        data={
          visibleState.status === 'success' ? visibleState.response.items : []
        }
        keyExtractor={(item) => item.station.id}
        renderItem={({ item }) => (
          <StationCard item={item} onView={() => openDetail(item)} />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View>
            <Text accessibilityRole="header" style={styles.title}>
              Resultados cercanos
            </Text>
            <ActionButton label="Volver a Inicio" onPress={goBack} />
            {session?.approximateLocation ? (
              <Text accessibilityRole="alert" style={styles.approximate}>
                {APPROXIMATE_LOCATION_WARNING}
              </Text>
            ) : null}
            {session ? (
              <View style={styles.sortSection}>
                <Text style={styles.sectionTitle}>Ordenar por</Text>
                <View style={styles.sortOptions}>
                  {sortChoices
                    .filter(
                      (choice) =>
                        choice.value !== 'effective_cost' ||
                        session.query.liters !== undefined,
                    )
                    .map((choice) => (
                      <Pressable
                        key={choice.value}
                        accessibilityLabel={choice.label}
                        accessibilityRole="radio"
                        accessibilityState={{
                          selected: sortBy === choice.value,
                        }}
                        onPress={() => chooseSort(choice.value)}
                        style={[
                          styles.sortOption,
                          sortBy === choice.value && styles.selectedSort,
                        ]}
                      >
                        <Text>{choice.label}</Text>
                      </Pressable>
                    ))}
                </View>
                {sortBy === 'recommended' &&
                (visibleState.status === 'success' ||
                  visibleState.status === 'empty') ? (
                  <Text style={styles.note}>
                    {
                      RECOMMENDED_EXPLANATION[
                        visibleState.response.applied_sort
                      ]
                    }
                  </Text>
                ) : null}
                <Text style={styles.note}>
                  Radio de búsqueda: {formatQuantity(session.query.radius_km)}{' '}
                  km en línea recta.
                </Text>
                <Text style={styles.note}>
                  Las distancias son aproximadas y en línea recta, no por
                  carretera.
                </Text>
                <Text style={styles.note}>
                  Los costes de desplazamiento y efectivo son estimaciones
                  basadas en la distancia en línea recta y el precio de cada
                  estación como referencia.
                </Text>
              </View>
            ) : null}
            {visibleState.status === 'idle' ? (
              <Text accessibilityLiveRegion="polite">
                No hay una búsqueda activa. Vuelve a Inicio para comenzar.
              </Text>
            ) : null}
            {visibleState.status === 'loading' ? (
              <Text accessibilityLiveRegion="polite">
                Buscando estaciones cercanas…
              </Text>
            ) : null}
            {stale ? (
              <Text accessibilityLiveRegion="polite" style={styles.stale}>
                Datos guardados de una actualización anterior.
              </Text>
            ) : null}
            {visibleState.status === 'empty' ? (
              <View>
                <Text accessibilityLiveRegion="polite">
                  No se han encontrado estaciones en el radio de búsqueda.
                </Text>
                <ActionButton label="Repetir búsqueda" onPress={retry} />
              </View>
            ) : null}
            {visibleState.status === 'error' ? (
              <View>
                <Text accessibilityLiveRegion="polite" style={styles.error}>
                  {visibleState.message}
                </Text>
                <ActionButton label="Reintentar búsqueda" onPress={retry} />
              </View>
            ) : null}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24 },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#172033',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#172033',
    marginBottom: 8,
  },
  sortSection: { marginVertical: 20 },
  sortOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sortOption: {
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
    borderColor: '#64748b',
    paddingHorizontal: 14,
  },
  selectedSort: { borderWidth: 2, backgroundColor: '#e0f2fe' },
  note: { marginTop: 14, color: '#334155' },
  approximate: { color: '#7c2d12', marginTop: 16 },
  stale: { color: '#7c2d12', marginBottom: 12 },
  error: { color: '#9f1239', marginBottom: 12 },
  card: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 16,
    gap: 4,
  },
  brand: { fontSize: 18, fontWeight: '600', color: '#172033' },
  separator: { height: 12 },
});
