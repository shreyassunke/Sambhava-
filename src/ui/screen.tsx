import type { ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { useTheme } from './theme';

interface ScreenProps {
  children: ReactNode;
  /** Stays in view below the scrolling part. */
  footer?: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
}

/** Standard page: scrolls, and keeps a readable width on wide windows. */
export function Screen({ children, footer, scrollRef }: ScreenProps) {
  const theme = useTheme();
  const page = (
    <ScrollView
      ref={scrollRef}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.screen}>
      {children}
    </ScrollView>
  );
  if (footer === undefined) return page;
  return (
    <View style={styles.withFooter}>
      {page}
      <View
        style={{ backgroundColor: theme.surface, borderTopColor: theme.border, borderTopWidth: 1 }}>
        <View style={styles.footer}>{footer}</View>
      </View>
    </View>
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
  withFooter: { flex: 1 },
  footer: {
    width: '100%',
    maxWidth: 560,
    minHeight: 56,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 4,
  },
  heading: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
});
