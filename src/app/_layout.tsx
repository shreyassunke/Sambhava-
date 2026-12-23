import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { requestPersistence } from '@/storage';
import { useTheme } from '@/ui/theme';

/** Opening /data or another inner page directly still gives a way back to the tabs. */
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function RootLayout() {
  const theme = useTheme();
  useEffect(() => {
    void requestPersistence();
  }, []);
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: theme.background },
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerShadowVisible: false,
        }}>
        <Stack.Screen name="(tabs)" options={{ title: 'Sambhava', headerShown: false }} />
      </Stack>
    </>
  );
}
