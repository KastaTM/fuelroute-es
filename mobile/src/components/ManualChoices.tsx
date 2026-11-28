import { Pressable, StyleSheet, Text, View } from 'react-native';

export function ManualChoices<T extends { id: string; name: string }>({
  label,
  items,
  selected,
  onSelect,
}: {
  label: string;
  items: T[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      {items.map((item) => (
        <Pressable
          key={item.id}
          accessibilityLabel={`${label}: ${item.name}`}
          accessibilityRole="radio"
          accessibilityState={{ selected: selected === item.id }}
          onPress={() => onSelect(item.id)}
          style={[styles.option, selected === item.id && styles.selected]}
        >
          <Text>{item.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  option: {
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#64748b',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  selected: {
    borderWidth: 2,
    borderColor: '#075985',
    backgroundColor: '#e0f2fe',
  },
});
