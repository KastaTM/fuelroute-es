import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '../components/ActionButton';
import { LocationPreparation } from '../components/LocationPreparation';
import { buildNearbyQuery, canSearchVehicle } from '../domain/nearbyQuery';
import { formatQuantity } from '../format/numbers';
import { useFuelCatalog } from '../hooks/useFuelCatalog';
import { useNearbySearch } from '../state/NearbySearchContext';
import { useVehicle } from '../state/VehicleContext';

// Visible marker of the published JS (phase 5b, X6). Not tied to app.json
// "version", which drives the EAS runtime version.
const APP_VERSION_LABEL = 'Versión 2026.12';

export default function Index() {
  const router = useRouter();
  const { state, retry } = useVehicle();
  const { beginSearch } = useNearbySearch();
  const fuels = useFuelCatalog(
    state.status === 'ready' && state.vehicle !== null,
  );

  // Manual search needs neither GPS nor the vehicle (ADR-001), so it stays
  // reachable when no vehicle is saved or the saved one cannot be read.
  const manualSearchButton = (
    <ActionButton
      label="Buscar por municipio"
      onPress={() => router.push('/manual')}
    />
  );

  let content: React.ReactNode;
  if (state.status === 'loading') {
    content = <Text accessibilityLiveRegion="polite">Cargando vehículo…</Text>;
  } else if (state.status === 'error') {
    content = (
      <View>
        <Text accessibilityLiveRegion="polite">
          {state.kind === 'invalid'
            ? 'Los datos del vehículo guardado no se pueden leer. No se han borrado.'
            : 'No se pudo leer el vehículo guardado.'}
        </Text>
        <ActionButton label="Reintentar" onPress={() => void retry()} />
        {manualSearchButton}
      </View>
    );
  } else if (state.vehicle === null) {
    content = (
      <View>
        <Text>Aún no has configurado tu vehículo.</Text>
        <ActionButton
          label="Configurar vehículo"
          onPress={() => router.push('/vehicle')}
        />
        {manualSearchButton}
      </View>
    );
  } else {
    const vehicle = state.vehicle;
    const fuelName =
      fuels.state.status === 'ready'
        ? fuels.state.items.find((item) => item.id === vehicle.fuelId)?.name
        : undefined;
    content = (
      <View>
        <Text style={styles.nickname}>{vehicle.nickname}</Text>
        <Text>Combustible: {fuelName ?? 'ID ' + vehicle.fuelId}</Text>
        <Text>
          Consumo medio: {formatQuantity(vehicle.averageConsumptionL100km)}{' '}
          L/100 km
        </Text>
        {fuels.state.status === 'loading' ? (
          <Text accessibilityLiveRegion="polite">
            Cargando nombre del combustible…
          </Text>
        ) : null}
        {fuels.state.status === 'error' || fuels.state.status === 'empty' ? (
          <View>
            <Text accessibilityLiveRegion="polite">
              No se pudo obtener el catálogo de combustibles.
            </Text>
            <ActionButton
              label="Reintentar combustibles"
              onPress={() => void fuels.retry()}
            />
          </View>
        ) : null}
        {fuels.state.status === 'ready' && fuels.state.isStale ? (
          <Text>El catálogo de combustibles contiene datos antiguos.</Text>
        ) : null}
        <LocationPreparation
          onManualSearch={() => router.push('/manual')}
          enabled={canSearchVehicle(vehicle)}
          onReady={(coordinates, preparation, approximate) => {
            const query = buildNearbyQuery(vehicle, coordinates, preparation);
            if (!query) return;
            beginSearch(query, approximate);
            router.push('/results');
          }}
        />
        <ActionButton
          label="Editar vehículo"
          onPress={() => router.push('/vehicle')}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>FuelRoute ES</Text>
        <Text style={styles.version}>{APP_VERSION_LABEL}</Text>
        {content}
      </ScrollView>
      <StatusBar style="auto" />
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
  },
  version: {
    fontSize: 13,
    marginTop: 2,
    marginBottom: 24,
    color: '#5b6475',
  },
  nickname: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
    color: '#172033',
  },
});
