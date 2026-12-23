import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useTheme } from './theme';

/** Standard page: scrolls, and keeps a readable width on wide windows. */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.screen}>
      {children}
    </ScrollView>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text role="heading" style={[styles.heading, { color: theme.text }]}>
      {children}
    </Text>
  );
}

export function Body({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  const theme = useTheme();
  return (
    <Text style={[styles.body, { color: muted ? theme.textMuted : theme.text }]}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  screen: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 24, gap: 16 },
  heading: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
});
