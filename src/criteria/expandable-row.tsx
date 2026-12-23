import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/ui/theme';

interface Props {
  title: string;
  detail?: string;
  open: boolean;
  onToggle: () => void;
  /** The editor, shown while open. */
  children: ReactNode;
}

export function ExpandableRow({ title, detail, open, onToggle, children }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Pressable role="button" aria-expanded={open} onPress={onToggle} style={styles.header}>
        <View style={styles.text}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {detail !== undefined && (
            <Text style={[styles.detail, { color: theme.textMuted }]}>{detail}</Text>
          )}
        </View>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={theme.textMuted}
          aria-hidden
        />
      </Pressable>
      {open && <View style={styles.editor}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: 12 },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, lineHeight: 22 },
  detail: { fontSize: 14, lineHeight: 20 },
  editor: { gap: 16, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
});
