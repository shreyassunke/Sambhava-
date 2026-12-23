import { StyleSheet, Text, View } from 'react-native';

import { Option } from './option';
import { useTheme } from './theme';

interface Props<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  /** Undefined when nothing is chosen yet. */
  value: T | undefined;
  onChange: (value: T) => void;
  /** Leave out the visible label where the page already shows it. */
  hideLabel?: boolean;
}

/** Pick one of a few options. Wraps onto more lines when they don't fit. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  hideLabel = false,
}: Props<T>) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      {!hideLabel && <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>}
      <View role="radiogroup" aria-label={label} style={styles.options}>
        {options.map((option) => (
          <Option
            key={option.value}
            role="radio"
            label={option.label}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
