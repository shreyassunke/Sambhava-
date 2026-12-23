import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/ui/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: string; icon: IconName; activeIcon: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'today-outline', activeIcon: 'today' },
  { name: 'year', title: 'Year', icon: 'grid-outline', activeIcon: 'grid' },
  { name: 'journal', title: 'Journal', icon: 'book-outline', activeIcon: 'book' },
  { name: 'settings', title: 'Settings', icon: 'options-outline', activeIcon: 'options' },
];

export default function TabLayout() {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        sceneStyle: { backgroundColor: theme.background },
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        // The default height clips the labels on web.
        tabBarStyle: {
          height: 60 + bottom,
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
        },
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16 },
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textMuted,
      }}>
      {TABS.map(({ name, title, icon, activeIcon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ size, focused }) => (
              <Ionicons
                name={focused ? activeIcon : icon}
                size={size}
                color={focused ? theme.accent : theme.textMuted}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
