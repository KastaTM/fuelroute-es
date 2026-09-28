import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  parseNearbyPreparation,
  type NearbyPreparationErrors,
} from '../domain/nearbyPreparation';
import {
  acquireCurrentLocation,
  LOCATION_TIMEOUT_MS,
  expoLocationGateway,
  type Coordinates,
  type LocationGateway,
} from '../location/currentLocation';
import { ActionButton } from './ActionButton';
import { LabeledInput } from './LabeledInput';

type LocationState =
  | {
      status:
        | 'idle'
        | 'explanation'
        | 'requesting'
        | 'locating'
        | 'denied'
        | 'services-off'
        | 'timeout'
        | 'error';
    }
  | { status: 'success'; coordinates: Coordinates };

export function LocationPreparation({
  gateway = expoLocationGateway,
}: {
  gateway?: LocationGateway;
}) {
  const [rangeKm, setRangeKm] = useState('');
  const [liters, setLiters] = useState('');
  const [errors, setErrors] = useState<NearbyPreparationErrors>({});
  const [state, setState] = useState<LocationState>({ status: 'idle' });
  const mounted = useRef(true);
  const busy = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controllerRef.current?.abort();
    };
  }, []);

  const active = state.status === 'requesting' || state.status === 'locating';

  function explain() {
    if (busy.current) return;
    const parsed = parseNearbyPreparation(rangeKm, liters);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setState({ status: 'explanation' });
  }

  async function continueWithLocation() {
    if (busy.current || state.status !== 'explanation') return;
    busy.current = true;
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const outcome = await acquireCurrentLocation(
        gateway,
        (phase) => {
          if (mounted.current) setState({ status: phase });
        },
        LOCATION_TIMEOUT_MS,
        controller.signal,
      );
      if (mounted.current && outcome.status !== 'cancelled') setState(outcome);
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      busy.current = false;
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Preparar ubicación</Text>
      <Text>
        Estos datos son opcionales y se mantienen solo mientras usas Inicio.
      </Text>
      <LabeledInput
        label="Autonomía actual (km, opcional)"
        value={rangeKm}
        onChangeText={(value) => {
          setRangeKm(value);
          if (!busy.current) setState({ status: 'idle' });
          setErrors((current) => ({ ...current, rangeKm: undefined }));
        }}
        error={errors.rangeKm}
        keyboardType="decimal-pad"
      />
      <LabeledInput
        label="Litros a repostar (opcional)"
        value={liters}
        onChangeText={(value) => {
          setLiters(value);
          if (!busy.current) setState({ status: 'idle' });
          setErrors((current) => ({ ...current, litersToRefuel: undefined }));
        }}
        error={errors.litersToRefuel}
        keyboardType="decimal-pad"
      />
      {state.status === 'explanation' ? (
        <View>
          <Text>
            Usamos tu ubicación solo para buscar estaciones cercanas. No
            guardamos tu posición.
          </Text>
          <ActionButton
            label="Continuar con ubicación"
            onPress={() => void continueWithLocation()}
          />
        </View>
      ) : null}
      {state.status === 'requesting' ? (
        <Text accessibilityLiveRegion="polite">
          Solicitando permiso de ubicación…
        </Text>
      ) : null}
      {state.status === 'locating' ? (
        <Text accessibilityLiveRegion="polite">
          Obteniendo ubicación actual…
        </Text>
      ) : null}
      {state.status === 'success' ? (
        <Text accessibilityLiveRegion="polite">
          Ubicación actual disponible. La búsqueda de estaciones llegará
          próximamente.
        </Text>
      ) : null}
      {state.status === 'denied' ? (
        <Text accessibilityLiveRegion="polite">
          Permiso de ubicación denegado. Puedes seguir usando tu vehículo.
        </Text>
      ) : null}
      {state.status === 'services-off' ? (
        <Text accessibilityLiveRegion="polite">
          Los servicios de ubicación están desactivados o no disponibles.
          Actívalos e inténtalo de nuevo.
        </Text>
      ) : null}
      {state.status === 'timeout' ? (
        <Text accessibilityLiveRegion="polite">
          La ubicación ha tardado demasiado. Inténtalo de nuevo.
        </Text>
      ) : null}
      {state.status === 'error' ? (
        <Text accessibilityLiveRegion="polite">
          No se pudo obtener la ubicación. Inténtalo de nuevo.
        </Text>
      ) : null}
      {active ? (
        <ActionButton label="Ubicación en curso…" onPress={() => {}} disabled />
      ) : null}
      {state.status === 'idle' ? (
        <ActionButton label="Usar mi ubicación" onPress={explain} />
      ) : null}
      {['success', 'denied', 'services-off', 'timeout', 'error'].includes(
        state.status,
      ) ? (
        <ActionButton
          label="Reintentar ubicación"
          onPress={explain}
          disabled={active}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, gap: 8 },
  heading: { fontSize: 20, fontWeight: '600', color: '#172033' },
});
