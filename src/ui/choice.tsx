import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from './theme';

interface Props<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one of a few options. Wraps onto more lines when they don't fit. */
export function Choice<T extends string>({ label, options, value, onChange }: Props<T>) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
      <View role="radiogroup" aria-label={label} style={styles.options}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={selected}
              onPress={() => onChange(option.value)}
              style={[
                styles.option,
                {
                  backgroundColor: selected ? theme.accent : 'transparent',
                  borderColor: selected ? theme.accent : theme.border,
                },
              ]}>
              <Text
                style={[
                  styles.optionLabel,
                  { color: selected ? theme.onAccent : theme.text },
                  selected && styles.selected,
                ]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 44,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 10,
  },
  optionLabel: { fontSize: 16 },
  selected: { fontWeight: '600' },
});
