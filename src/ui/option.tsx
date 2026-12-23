import { Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from './theme';

interface Props {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** "radio" for one of several, "checkbox" for a choice that can be switched off again. */
  role: 'radio' | 'checkbox';
  accessibleLabel?: string;
}

export function Option({ label, selected, onPress, role, accessibleLabel }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      role={role}
      aria-checked={selected}
      aria-label={accessibleLabel}
      onPress={onPress}
      style={[
        styles.option,
        {
          backgroundColor: selected ? theme.accent : 'transparent',
          borderColor: selected ? theme.accent : theme.border,
        },
      ]}>
      <Text
        style={[
          styles.label,
          { color: selected ? theme.onAccent : theme.text },
          selected && styles.selected,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    minHeight: 48,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 10,
  },
  label: { fontSize: 16 },
  selected: { fontWeight: '600' },
});
