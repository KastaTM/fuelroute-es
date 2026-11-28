import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '../components/ActionButton';
import { LabeledInput } from '../components/LabeledInput';
import {
  validateVehicleForm,
  vehicleToForm,
  type Vehicle,
  type VehicleForm,
  type VehicleFormErrors,
} from '../domain/vehicle';
import { useFuelCatalog } from '../hooks/useFuelCatalog';
import { useVehicle } from '../state/VehicleContext';

export default function VehicleScreen() {
  const { state, retry, save } = useVehicle();

  if (state.status === 'loading') {
    return (
      <SafeAreaView style={styles.container}>
        <Text accessibilityLiveRegion="polite">Cargando vehículo…</Text>
      </SafeAreaView>
    );
  }
  if (state.status === 'error') {
    return (
      <SafeAreaView style={styles.container}>
        <Text accessibilityLiveRegion="polite">
          {state.kind === 'invalid'
            ? 'Los datos del vehículo guardado no se pueden leer. No se han borrado.'
            : 'No se pudo leer el vehículo guardado.'}
        </Text>
        <ActionButton label="Reintentar" onPress={() => void retry()} />
      </SafeAreaView>
    );
  }
  return <VehicleEditor existing={state.vehicle} save={save} />;
}

function VehicleEditor({
  existing,
  save,
}: {
  existing: Vehicle | null;
  save: (vehicle: Vehicle) => Promise<void>;
}) {
  const router = useRouter();
  const catalog = useFuelCatalog();
  const [form, setForm] = useState<VehicleForm>(() => vehicleToForm(existing));
  const [errors, setErrors] = useState<VehicleFormErrors>({});
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  function change(field: keyof VehicleForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setSaveError(false);
  }

  async function submit() {
    if (savingRef.current || catalog.state.status !== 'ready') return;
    const result = validateVehicleForm(form, existing);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    if (
      !catalog.state.items.some((item) => item.id === result.vehicle.fuelId)
    ) {
      setErrors((previous) => ({
        ...previous,
        fuelId: 'Selecciona un combustible del catálogo disponible.',
      }));
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await save(result.vehicle);
      router.back();
    } catch {
      setSaveError(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const canSave = catalog.state.status === 'ready' && !saving;
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Mi vehículo</Text>
        <LabeledInput
          label="Alias"
          value={form.nickname}
          onChangeText={(value) => change('nickname', value)}
          error={errors.nickname}
        />
        <LabeledInput
          label="Marca (opcional)"
          value={form.make}
          onChangeText={(value) => change('make', value)}
        />
        <LabeledInput
          label="Modelo (opcional)"
          value={form.model}
          onChangeText={(value) => change('model', value)}
        />
        <LabeledInput
          label="Año (opcional)"
          value={form.year}
          onChangeText={(value) => change('year', value)}
          error={errors.year}
          keyboardType="numeric"
        />
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Combustible</Text>
          {catalog.state.status === 'loading' ||
          catalog.state.status === 'idle' ? (
            <Text accessibilityLiveRegion="polite">Cargando combustibles…</Text>
          ) : null}
          {catalog.state.status === 'error' ||
          catalog.state.status === 'empty' ? (
            <View>
              <Text accessibilityLiveRegion="polite">
                {catalog.state.status === 'empty'
                  ? 'No hay combustibles disponibles.'
                  : 'No se pudo cargar el catálogo de combustibles.'}
              </Text>
              <ActionButton
                label="Reintentar combustibles"
                onPress={() => void catalog.retry()}
              />
            </View>
          ) : null}
          {catalog.state.status === 'ready' ? (
            <View>
              {catalog.state.isStale ? (
                <Text>
                  El catálogo contiene datos antiguos; puedes seguir usándolo.
                </Text>
              ) : null}
              {catalog.state.items.map((fuel) => (
                <Pressable
                  key={fuel.id}
                  accessibilityLabel={fuel.name}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: form.fuelId === fuel.id }}
                  onPress={() => change('fuelId', fuel.id)}
                  style={[
                    styles.fuelOption,
                    form.fuelId === fuel.id && styles.fuelSelected,
                  ]}
                >
                  <Text style={styles.fuelText}>{fuel.name}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {errors.fuelId ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {errors.fuelId}
            </Text>
          ) : null}
        </View>
        <LabeledInput
          label="Consumo medio (L/100 km)"
          value={form.averageConsumptionL100km}
          onChangeText={(value) => change('averageConsumptionL100km', value)}
          error={errors.averageConsumptionL100km}
          keyboardType="decimal-pad"
        />
        <LabeledInput
          label="Capacidad de depósito (L, opcional)"
          value={form.tankCapacityL}
          onChangeText={(value) => change('tankCapacityL', value)}
          error={errors.tankCapacityL}
          keyboardType="decimal-pad"
        />
        {saveError ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            No se pudo guardar el vehículo. Inténtalo de nuevo.
          </Text>
        ) : null}
        <ActionButton
          label={saving ? 'Guardando…' : 'Guardar vehículo'}
          onPress={() => void submit()}
          disabled={!canSave}
        />
        <ActionButton
          label="Volver"
          onPress={() => router.back()}
          disabled={saving}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24 },
  title: {
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 20,
    color: '#172033',
  },
  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    color: '#172033',
  },
  fuelOption: {
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#64748b',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  fuelSelected: {
    borderWidth: 2,
    borderColor: '#075985',
    backgroundColor: '#e0f2fe',
  },
  fuelText: { fontSize: 16, color: '#172033' },
  error: { color: '#9f1239', fontSize: 14, marginTop: 4 },
});
