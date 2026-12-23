import { useColorScheme } from 'react-native';

const light = {
  background: '#F5F7F6',
  surface: '#FFFFFF',
  border: '#D3DBD7',
  text: '#15211C',
  textMuted: '#52625A',
  accent: '#1B5E48',
  onAccent: '#FFFFFF',
  problem: '#9A2F1F',
};

const dark: typeof light = {
  background: '#101714',
  surface: '#18221E',
  border: '#33423B',
  text: '#EAF1ED',
  textMuted: '#A3B3AB',
  accent: '#8FD3B6',
  onAccent: '#0D2A1F',
  problem: '#FFB4A6',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
