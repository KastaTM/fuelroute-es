import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { searchStationsByMunicipality } from '../api/client';
import type { ListResponse, ManualStation } from '../api/dto';
import { toNearbyUserMessage } from '../api/nearbyUserMessage';
import { ActionButton } from '../components/ActionButton';
import { GoButton } from '../components/GoButton';
import { formatPricePerLiter } from '../format/numbers';
import { useManualSearch } from '../state/ManualSearchContext';

type ResultsState =
  | { status: 'idle' }
  | { status: 'loading'; key: string }
  | {
      status: 'success' | 'empty';
      key: string;
      response: ListResponse<ManualStation>;
    }
  | { status: 'error'; key: string; message: string };

export default function ManualResultsScreen() {
  const router = useRouter();
  const { session, results, storeResults, selectResult, clearSearch } =
    useManualSearch();
  const [initialResults] = useState(results);
  const [state, setState] = useState<ResultsState>({ status: 'idle' });
  const [reload, setReload] = useState(0);
  const generation = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  const retrying = useRef(false);
  const requestKey = session ? `${session.id}:${reload}` : null;
  const cached =
    reload === 0 && session && initialResults?.sessionId === session.id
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
    void searchStationsByMunicipality(
      { municipalityId: session.municipalityId, fuelId: session.fuelId },
      { signal: controller.signal },
    ).then(
      (response) => {
        if (requestId !== generation.current) return;
        setState({
          status: response.items.length === 0 ? 'empty' : 'success',
          key: requestKey,
          response,
        });
        storeResults(session.id, response);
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
  }, [session, requestKey, cached, storeResults]);

  function retry() {
    if (!session || visibleState.status === 'loading' || retrying.current)
      return;
    retrying.current = true;
    generation.current += 1;
    activeRequest.current?.abort();
    setReload((value) => value + 1);
  }

  function viewStation(item: ManualStation) {
    if (!session || !response) return;
    selectResult(session.id, item, response.freshness);
    router.push('/manual-station');
  }

  function goBack() {
    if (session) {
      clearSearch(session.id);
      router.back();
    } else {
      router.replace('/manual');
    }
  }

  const response =
    visibleState.status === 'success' || visibleState.status === 'empty'
      ? visibleState.response
      : null;

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        contentContainerStyle={styles.content}
        data={
          visibleState.status === 'success' ? visibleState.response.items : []
        }
        keyExtractor={(item) => item.station.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.brand}>{item.station.brand ?? 'Estación'}</Text>
            {item.station.address ? (
              <Text>Dirección: {item.station.address}</Text>
            ) : null}
            {item.station.municipality ? (
              <Text>Municipio: {item.station.municipality}</Text>
            ) : null}
            <Text>
              Precio: {formatPricePerLiter(item.price.price_eur_l)} €/L
            </Text>
            <Text>
              Horario: {item.station.schedule ?? 'Horario no disponible'}
            </Text>
            <ActionButton
              label="Ver"
              accessibilityLabel={`Ver ${item.station.brand ?? 'Estación'}`}
              onPress={() => viewStation(item)}
            />
            <GoButton
              station={item.station}
              name={item.station.brand ?? 'Estación'}
            />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View>
            <Text accessibilityRole="header" style={styles.title}>
              Resultados por municipio
            </Text>
            <ActionButton label="Volver a búsqueda" onPress={goBack} />
            {session ? (
              <Text>
                {session.municipalityName} · {session.fuelName}
              </Text>
            ) : null}
            {visibleState.status === 'idle' ? (
              <Text accessibilityLiveRegion="polite">
                No hay una búsqueda manual activa.
              </Text>
            ) : null}
            {visibleState.status === 'loading' ? (
              <Text accessibilityLiveRegion="polite">
                Buscando estaciones por municipio…
              </Text>
            ) : null}
            {response?.freshness.is_stale ? (
              <Text accessibilityLiveRegion="polite" style={styles.stale}>
                Datos guardados de una actualización anterior.
              </Text>
            ) : null}
            {visibleState.status === 'empty' ? (
              <View>
                <Text accessibilityLiveRegion="polite">
                  No se han encontrado estaciones para este municipio y
                  combustible.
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
  card: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 16,
    gap: 4,
  },
  brand: { fontSize: 18, fontWeight: '600', color: '#172033' },
  separator: { height: 12 },
  stale: { color: '#7c2d12', marginVertical: 12 },
  error: { color: '#9f1239', marginVertical: 12 },
});
