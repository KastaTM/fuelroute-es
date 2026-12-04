import { Text, View } from 'react-native';

import type { NearbyStation } from '../api/dto';
import { formatEuros, formatQuantity } from '../format/numbers';

export function NearbyMetrics({ item }: { item: NearbyStation }) {
  return (
    <View>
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
        <Text>
          Autonomía utilizable estimada:{' '}
          {formatQuantity(item.usable_autonomy_km)} km
        </Text>
      ) : null}
      {item.estimated_refuel_cost !== null ? (
        <Text>
          Coste estimado de repostaje: {formatEuros(item.estimated_refuel_cost)}{' '}
          €
        </Text>
      ) : null}
      {item.estimated_travel_liters !== null ? (
        <Text>
          Combustible estimado de desplazamiento:{' '}
          {formatQuantity(item.estimated_travel_liters)} L
        </Text>
      ) : null}
      {item.estimated_travel_cost !== null ? (
        <Text>
          Coste aproximado de desplazamiento:{' '}
          {formatEuros(item.estimated_travel_cost)} €
        </Text>
      ) : null}
      {item.estimated_effective_cost !== null ? (
        <Text>
          Coste efectivo estimado: {formatEuros(item.estimated_effective_cost)}{' '}
          €
        </Text>
      ) : null}
    </View>
  );
}
