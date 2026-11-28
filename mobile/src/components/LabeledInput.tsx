import { StyleSheet, Text, TextInput, View } from 'react-native';

export function LabeledInput({
  label,
  value,
  onChangeText,
  error,
  keyboardType = 'default',
  testID,
  editable = true,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  testID?: string;
  editable?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        keyboardType={keyboardType}
        editable={editable}
        onChangeText={onChangeText}
        style={styles.input}
        testID={testID}
        value={value}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 16 },
  label: { fontSize: 16, fontWeight: '600', marginBottom: 6, color: '#172033' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#64748b',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: '#172033',
  },
  error: { color: '#9f1239', fontSize: 14, marginTop: 4 },
});
