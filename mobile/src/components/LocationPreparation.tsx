import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  parseNearbyPreparation,
  type NearbyPreparation,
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

type LocationState = {
  status:
    | 'idle'
    | 'explanation'
    | 'requesting'
    | 'locating'
    | 'success'
    | 'denied'
    | 'services-off'
    | 'timeout'
    | 'error';
};

export function LocationPreparation({
  gateway = expoLocationGateway,
  enabled = true,
  onReady,
  onManualSearch,
}: {
  gateway?: LocationGateway;
  enabled?: boolean;
  onReady?: (
    coordinates: Coordinates,
    preparation: NearbyPreparation,
    approximate: boolean,
  ) => void;
  onManualSearch?: () => void;
}) {
  const [rangeKm, setRangeKm] = useState('');
  const [liters, setLiters] = useState('');
  const [errors, setErrors] = useState<NearbyPreparationErrors>({});
  const [state, setState] = useState<LocationState>({ status: 'idle' });
  const preparationRef = useRef<NearbyPreparation | null>(null);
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
    if (busy.current || !enabled) return;
    const parsed = parseNearbyPreparation(rangeKm, liters);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    preparationRef.current = parsed.value;
    setErrors({});
    setState({ status: 'explanation' });
  }

  async function continueWithLocation() {
    if (busy.current || !enabled || state.status !== 'explanation') return;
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
      if (!mounted.current || outcome.status === 'cancelled') return;
      if (outcome.status === 'success') {
        const preparation = preparationRef.current;
        if (preparation && onReady) {
          setState({ status: 'idle' });
          onReady(outcome.coordinates, preparation, outcome.approximate);
        } else {
          setState({ status: 'success' });
        }
      } else {
        setState({ status: outcome.status });
      }
    } catch {
      if (mounted.current) setState({ status: 'error' });
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        busy.current = false;
      }
    }
  }

  function openManualSearch() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    busy.current = false;
    preparationRef.current = null;
    setState({ status: 'idle' });
    onManualSearch?.();
  }

  function changeRange(value: string) {
    if (busy.current) return;
    setRangeKm(value);
    preparationRef.current = null;
    setState({ status: 'idle' });
    setErrors((current) => ({ ...current, rangeKm: undefined }));
  }

  function changeLiters(value: string) {
    if (busy.current) return;
    setLiters(value);
    preparationRef.current = null;
    setState({ status: 'idle' });
    setErrors((current) => ({ ...current, litersToRefuel: undefined }));
  }

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Buscar estaciones cercanas</Text>
      <Text>Autonomía y litros son opcionales y no se guardan.</Text>
      <LabeledInput
        label="Autonomía actual (km, opcional)"
        value={rangeKm}
        onChangeText={changeRange}
        error={errors.rangeKm}
        keyboardType="decimal-pad"
        editable={!active}
      />
      <LabeledInput
        label="Litros a repostar (opcional)"
        value={liters}
        onChangeText={changeLiters}
        error={errors.litersToRefuel}
        keyboardType="decimal-pad"
        editable={!active}
      />
      {!enabled ? (
        <Text accessibilityLiveRegion="polite">
          Revisa el combustible y el consumo de tu vehículo antes de buscar.
        </Text>
      ) : null}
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
          Ubicación actual disponible.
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
      {onManualSearch ? (
        <ActionButton label="Buscar por municipio" onPress={openManualSearch} />
      ) : null}
      {state.status === 'idle' ? (
        <ActionButton
          label="Buscar cerca de mí"
          onPress={explain}
          disabled={!enabled}
        />
      ) : null}
      {['success', 'denied', 'services-off', 'timeout', 'error'].includes(
        state.status,
      ) ? (
        <ActionButton
          label="Reintentar ubicación"
          onPress={explain}
          disabled={!enabled}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, gap: 8 },
  heading: { fontSize: 20, fontWeight: '600', color: '#172033' },
});
