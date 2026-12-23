import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from './theme';

interface Props extends Pick<
  TextInputProps,
  'autoFocus' | 'inputMode' | 'maxLength' | 'placeholder'
> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Leave out the visible label where the page already shows it. */
  hideLabel?: boolean;
}

export function TextField({ label, value, onChange, hideLabel = false, ...input }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      {!hideLabel && <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>}
      <TextInput
        {...input}
        aria-label={label}
        value={value}
        onChangeText={onChange}
        placeholderTextColor={theme.textMuted}
        style={[
          styles.input,
          { color: theme.text, backgroundColor: theme.background, borderColor: theme.border },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  // Below 16, iPhone browsers zoom the page when the field is tapped.
  input: {
    width: '100%',
    minHeight: 48,
    fontSize: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
});
