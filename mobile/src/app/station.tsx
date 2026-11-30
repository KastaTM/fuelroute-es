import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '../components/ActionButton';
import { GoButton } from '../components/GoButton';
import { NearbyMetrics } from '../components/NearbyMetrics';
import { formatPricePerLiter, formatQuantity } from '../format/numbers';
import { useNearbySearch } from '../state/NearbySearchContext';

export default function StationScreen() {
  const router = useRouter();
  const { session, selectedResult } = useNearbySearch();
  const selection =
    session && selectedResult?.sessionId === session.id ? selectedResult : null;

  if (!selection) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>
            Detalle de estación
          </Text>
          <Text>No hay una estación seleccionada.</Text>
          <ActionButton
            label={session ? 'Volver a Resultados' : 'Volver a Inicio'}
            onPress={() => router.replace(session ? '/results' : '/')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const { item, freshness } = selection;
  const station = item.station;
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Detalle de estación
        </Text>
        <ActionButton
          label="Volver a Resultados"
          onPress={() => router.back()}
        />
        {freshness.is_stale ? (
          <Text accessibilityLiveRegion="polite" style={styles.stale}>
            Datos guardados de una actualización anterior.
          </Text>
        ) : null}
        <Text style={styles.brand}>{station.brand ?? 'Estación'}</Text>
        <GoButton station={station} name={station.brand ?? 'Estación'} />
        {station.address ? <Text>Dirección: {station.address}</Text> : null}
        {station.municipality ? (
          <Text>Municipio: {station.municipality}</Text>
        ) : null}
        {station.province ? <Text>Provincia: {station.province}</Text> : null}
        {station.postal_code ? (
          <Text>Código postal: {station.postal_code}</Text>
        ) : null}
        <Text>
          Coordenadas: {station.latitude.toFixed(5)},{' '}
          {station.longitude.toFixed(5)}
        </Text>
        <Text>
          Combustible: {item.price.product.name}
          {item.price.product.abbreviation
            ? ` (${item.price.product.abbreviation})`
            : ''}
        </Text>
        <Text>Precio: {formatPricePerLiter(item.price.price_eur_l)} €/L</Text>
        <Text>Horario: {station.schedule ?? 'Horario no disponible'}</Text>
        <Text>
          Distancia: {formatQuantity(item.distance_km)} km en línea recta
        </Text>
        <Text style={styles.note}>
          Distancia aproximada en línea recta; no representa una ruta por
          carretera.
        </Text>
        <NearbyMetrics item={item} />
        {item.estimated_travel_cost !== null ||
        item.estimated_effective_cost !== null ||
        item.estimated_travel_liters !== null ? (
          <Text style={styles.note}>
            Estimación basada en distancia en línea recta; no es un coste de
            ruta real.
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24, gap: 8 },
  title: { fontSize: 26, fontWeight: '700', color: '#172033' },
  brand: { fontSize: 20, fontWeight: '600', color: '#172033', marginTop: 16 },
  note: { color: '#334155', marginTop: 12 },
  stale: { color: '#7c2d12', marginTop: 16 },
});
