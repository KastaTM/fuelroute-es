import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import {
  buildGoogleMapsDirectionsUrl,
  type StationPosition,
} from '../navigation/googleMapsDirections';
import { ActionButton } from './ActionButton';

export const GO_UNAVAILABLE_MESSAGE =
  'Esta estación no tiene coordenadas válidas: no se puede abrir la ruta.';
export const GO_OPEN_FAILED_MESSAGE =
  'No se ha podido abrir Google Maps. Inténtalo de nuevo.';

/** «Ir»: opens Google Maps directions to the station (never the user's place). */
export function GoButton({
  station,
  name,
}: {
  station: StationPosition;
  name: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = buildGoogleMapsDirectionsUrl(station);

  async function open() {
    if (url === null) return;
    setFailed(false);
    try {
      await Linking.openURL(url);
    } catch {
      setFailed(true);
    }
  }

  return (
    <View>
      <ActionButton
        label="Ir"
        accessibilityLabel={`Ir a ${name} con Google Maps`}
        accessibilityHint={url === null ? GO_UNAVAILABLE_MESSAGE : undefined}
        disabled={url === null}
        onPress={() => void open()}
      />
      {url === null ? (
        <Text style={styles.note}>{GO_UNAVAILABLE_MESSAGE}</Text>
      ) : null}
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {GO_OPEN_FAILED_MESSAGE}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { color: '#334155', marginTop: 6 },
  error: { color: '#7c2d12', marginTop: 6 },
});
