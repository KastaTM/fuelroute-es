import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getMunicipalities, getProvinces } from '../api/client';
import type { ListResponse, Municipality, Province } from '../api/dto';
import { ActionButton } from '../components/ActionButton';
import { ManualChoices } from '../components/ManualChoices';
import { useFuelCatalog } from '../hooks/useFuelCatalog';
import { useManualSearch } from '../state/ManualSearchContext';

type Catalog<T> =
  | { status: 'loading' | 'empty' | 'error' }
  | { status: 'ready'; items: T[]; isStale: boolean };
type Municipalities = { provinceId: string; catalog: Catalog<Municipality> };

function resolved<T>(response: ListResponse<T>): Catalog<T> {
  return response.items.length === 0
    ? { status: 'empty' }
    : {
        status: 'ready',
        items: response.items,
        isStale: response.freshness.is_stale,
      };
}

export default function ManualScreen() {
  const router = useRouter();
  const { beginSearch } = useManualSearch();
  const fuels = useFuelCatalog();
  const [provinces, setProvinces] = useState<Catalog<Province>>({
    status: 'loading',
  });
  const [provinceRetry, setProvinceRetry] = useState(0);
  const [provinceId, setProvinceId] = useState<string | null>(null);
  const [municipalities, setMunicipalities] = useState<Municipalities | null>(
    null,
  );
  const [municipalityId, setMunicipalityId] = useState<string | null>(null);
  const [municipalityRetry, setMunicipalityRetry] = useState(0);
  const [fuelId, setFuelId] = useState<string | null>(null);
  const municipalityGeneration = useRef(0);
  const submitting = useRef(false);
  useFocusEffect(
    useCallback(() => {
      submitting.current = false;
    }, []),
  );

  useEffect(() => {
    const controller = new AbortController();
    void getProvinces({ signal: controller.signal }).then(
      (response) => {
        if (!controller.signal.aborted) setProvinces(resolved(response));
      },
      () => {
        if (!controller.signal.aborted) setProvinces({ status: 'error' });
      },
    );
    return () => controller.abort();
  }, [provinceRetry]);

  useEffect(() => {
    if (!provinceId) return;
    const requestId = ++municipalityGeneration.current;
    const controller = new AbortController();
    void getMunicipalities(provinceId, { signal: controller.signal }).then(
      (response) => {
        if (
          requestId === municipalityGeneration.current &&
          !controller.signal.aborted
        ) {
          setMunicipalities({ provinceId, catalog: resolved(response) });
        }
      },
      () => {
        if (
          requestId === municipalityGeneration.current &&
          !controller.signal.aborted
        ) {
          setMunicipalities({ provinceId, catalog: { status: 'error' } });
        }
      },
    );
    return () => {
      municipalityGeneration.current += 1;
      controller.abort();
    };
  }, [provinceId, municipalityRetry]);

  function selectProvince(next: string) {
    if (
      provinces.status !== 'ready' ||
      !provinces.items.some((item) => item.id === next) ||
      next === provinceId
    )
      return;
    municipalityGeneration.current += 1;
    setProvinceId(next);
    setMunicipalityId(null);
    setMunicipalities({ provinceId: next, catalog: { status: 'loading' } });
    setMunicipalityRetry(0);
  }
  function retryProvinces() {
    setProvinces({ status: 'loading' });
    setProvinceRetry((value) => value + 1);
  }
  function retryMunicipalities() {
    if (!provinceId) return;
    municipalityGeneration.current += 1;
    setMunicipalities({ provinceId, catalog: { status: 'loading' } });
    setMunicipalityRetry((value) => value + 1);
  }

  const selectedProvince =
    provinces.status === 'ready'
      ? provinces.items.find((item) => item.id === provinceId)
      : undefined;
  const municipalityCatalog =
    municipalities?.provinceId === provinceId ? municipalities.catalog : null;
  const selectedMunicipality =
    municipalityCatalog?.status === 'ready'
      ? municipalityCatalog.items.find((item) => item.id === municipalityId)
      : undefined;
  const selectedFuel =
    fuels.state.status === 'ready'
      ? fuels.state.items.find((item) => item.id === fuelId)
      : undefined;
  const canSearch = Boolean(
    selectedProvince && selectedMunicipality && selectedFuel,
  );

  function submit() {
    if (
      submitting.current ||
      !canSearch ||
      !selectedMunicipality ||
      !selectedFuel
    )
      return;
    submitting.current = true;
    beginSearch({
      municipalityId: selectedMunicipality.id,
      municipalityName: selectedMunicipality.name,
      fuelId: selectedFuel.id,
      fuelName: selectedFuel.name,
    });
    router.push('/manual-results');
  }
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          Buscar por municipio
        </Text>
        <Text>Esta búsqueda no necesita ubicación.</Text>
        <ActionButton label="Volver a Inicio" onPress={() => router.back()} />

        <View style={styles.section}>
          <Text style={styles.heading}>Provincia</Text>
          {provinces.status === 'loading' ? (
            <Text accessibilityLiveRegion="polite">Cargando provincias…</Text>
          ) : null}
          {provinces.status === 'empty' || provinces.status === 'error' ? (
            <View>
              <Text accessibilityLiveRegion="polite">
                {provinces.status === 'empty'
                  ? 'No hay provincias disponibles.'
                  : 'No se pudo cargar el catálogo de provincias.'}
              </Text>
              <ActionButton
                label="Reintentar provincias"
                onPress={retryProvinces}
              />
            </View>
          ) : null}
          {provinces.status === 'ready' ? (
            <View>
              {provinces.isStale ? (
                <Text>Datos guardados de una actualización anterior.</Text>
              ) : null}
              <ManualChoices
                label="Provincia"
                items={provinces.items}
                selected={provinceId}
                onSelect={selectProvince}
              />
              <Text>
                Provincia seleccionada: {selectedProvince?.name ?? 'Ninguna'}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Municipio</Text>
          {!provinceId ? <Text>Selecciona primero una provincia.</Text> : null}
          {municipalityCatalog?.status === 'loading' ? (
            <Text accessibilityLiveRegion="polite">Cargando municipios…</Text>
          ) : null}
          {municipalityCatalog?.status === 'empty' ||
          municipalityCatalog?.status === 'error' ? (
            <View>
              <Text accessibilityLiveRegion="polite">
                {municipalityCatalog.status === 'empty'
                  ? 'No hay municipios disponibles en esta provincia.'
                  : 'No se pudo cargar el catálogo de municipios.'}
              </Text>
              <ActionButton
                label="Reintentar municipios"
                onPress={retryMunicipalities}
              />
            </View>
          ) : null}
          {municipalityCatalog?.status === 'ready' ? (
            <View>
              {municipalityCatalog.isStale ? (
                <Text>Datos guardados de una actualización anterior.</Text>
              ) : null}
              <ManualChoices
                label="Municipio"
                items={municipalityCatalog.items}
                selected={municipalityId}
                onSelect={(id) => {
                  if (municipalityCatalog.items.some((item) => item.id === id))
                    setMunicipalityId(id);
                }}
              />
              <Text>
                Municipio seleccionado:{' '}
                {selectedMunicipality?.name ?? 'Ninguno'}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>Combustible</Text>
          {fuels.state.status === 'loading' || fuels.state.status === 'idle' ? (
            <Text accessibilityLiveRegion="polite">Cargando combustibles…</Text>
          ) : null}
          {fuels.state.status === 'empty' || fuels.state.status === 'error' ? (
            <View>
              <Text accessibilityLiveRegion="polite">
                {fuels.state.status === 'empty'
                  ? 'No hay combustibles disponibles.'
                  : 'No se pudo cargar el catálogo de combustibles.'}
              </Text>
              <ActionButton
                label="Reintentar combustibles"
                onPress={() => void fuels.retry()}
              />
            </View>
          ) : null}
          {fuels.state.status === 'ready' ? (
            <View>
              {fuels.state.isStale ? (
                <Text>Datos guardados de una actualización anterior.</Text>
              ) : null}
              <ManualChoices
                label="Combustible"
                items={fuels.state.items}
                selected={fuelId}
                onSelect={setFuelId}
              />
              <Text>
                Combustible seleccionado: {selectedFuel?.name ?? 'Ninguno'}
              </Text>
            </View>
          ) : null}
        </View>
        <ActionButton
          label="Buscar estaciones"
          onPress={submit}
          disabled={!canSearch}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24, gap: 12 },
  title: { fontSize: 26, fontWeight: '700', color: '#172033' },
  section: { marginTop: 16, gap: 8 },
  heading: { fontSize: 20, fontWeight: '600', color: '#172033' },
});
