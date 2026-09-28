import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getNearbyStations } from '../api/client';
import type { ListResponse, NearbyStation } from '../api/dto';
import { toNearbyUserMessage } from '../api/nearbyUserMessage';
import { ActionButton } from '../components/ActionButton';
import type { NearbySort } from '../domain/nearbyQuery';
import { useNearbySearch } from '../state/NearbySearchContext';

type ResultsState =
  | { status: 'idle' }
  | { status: 'loading'; key: string }
  | {
      status: 'success' | 'empty';
      key: string;
      response: ListResponse<NearbyStation>;
    }
  | { status: 'error'; key: string; message: string };

const sortChoices: { value: NearbySort; label: string }[] = [
  { value: 'distance', label: 'Distancia' },
  { value: 'price', label: 'Precio' },
  { value: 'effective_cost', label: 'Coste efectivo' },
];

function StationCard({ item }: { item: NearbyStation }) {
  const station = item.station;
  return (
    <View style={styles.card}>
      <Text style={styles.brand}>{station.brand ?? 'Estación'}</Text>
      <Text>Precio: {item.price.price_eur_l} €/L</Text>
      <Text>{item.distance_km} km en línea recta</Text>
      {station.address ? <Text>Dirección: {station.address}</Text> : null}
      {station.schedule ? <Text>Horario: {station.schedule}</Text> : null}
      {item.reachability_status === 'unknown' ? (
        <Text>Alcance no evaluado</Text>
      ) : null}
      {item.reachability_status === 'possibly_reachable' ? (
        <View>
          <Text>Posiblemente alcanzable</Text>
          <Text>Confirma la ruta real antes de desplazarte.</Text>
        </View>
      ) : null}
      {item.reachability_status === 'not_reachable' ? (
        <Text>Fuera del margen de autonomía estimado</Text>
      ) : null}
      {item.usable_autonomy_km !== null ? (
        <Text>Autonomía utilizable estimada: {item.usable_autonomy_km} km</Text>
      ) : null}
      {item.estimated_refuel_cost !== null ? (
        <Text>Coste estimado de repostaje: {item.estimated_refuel_cost} €</Text>
      ) : null}
      {item.estimated_travel_liters !== null ? (
        <Text>
          Combustible estimado de desplazamiento: {item.estimated_travel_liters}{' '}
          L
        </Text>
      ) : null}
      {item.estimated_travel_cost !== null ? (
        <Text>
          Coste aproximado de desplazamiento: {item.estimated_travel_cost} €
        </Text>
      ) : null}
      {item.estimated_effective_cost !== null ? (
        <Text>Coste efectivo estimado: {item.estimated_effective_cost} €</Text>
      ) : null}
    </View>
  );
}

export default function ResultsScreen() {
  const router = useRouter();
  const { session, clearSearch } = useNearbySearch();
  const [sortBy, setSortBy] = useState<NearbySort>('distance');
  const [state, setState] = useState<ResultsState>({ status: 'idle' });
  const [reload, setReload] = useState(0);
  const generation = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  const retrying = useRef(false);
  const requestKey = session ? `${session.id}:${sortBy}:${reload}` : null;
  const visibleState: ResultsState =
    requestKey === null
      ? { status: 'idle' }
      : 'key' in state && state.key === requestKey
        ? state
        : { status: 'loading', key: requestKey };

  useEffect(() => {
    if (!session || requestKey === null) return;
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
  }, [session, sortBy, requestKey]);

  useEffect(
    () => () => {
      if (session) clearSearch(session.id);
    },
    [session, clearSearch],
  );

  function chooseSort(next: NearbySort) {
    if (next === sortBy || !session) return;
    generation.current += 1;
    activeRequest.current?.abort();
    setSortBy(next);
  }

  function retry() {
    if (!session || visibleState.status === 'loading' || retrying.current)
      return;
    retrying.current = true;
    generation.current += 1;
    activeRequest.current?.abort();
    setReload((value) => value + 1);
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
        renderItem={({ item }) => <StationCard item={item} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View>
            <Text accessibilityRole="header" style={styles.title}>
              Resultados cercanos
            </Text>
            <ActionButton label="Volver a Inicio" onPress={goBack} />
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
                <Text style={styles.note}>
                  Radio de búsqueda: {session.query.radius_km} km en línea
                  recta.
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
