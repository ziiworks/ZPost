import { useColorScheme } from 'react-native';

export const palettes = {
  light: { name: 'light', bg: '#F2F2F4', card: '#FFFFFF', text: '#111114', sub: '#8A8A93', line: '#E4E4E8', accent: '#111114', onAccent: '#FFFFFF', chip: '#E9E9ED', danger: '#E5484D' },
  black: { name: 'black', bg: '#000000', card: '#0E0E10', text: '#F5F5F7', sub: '#8E8E96', line: '#1E1E22', accent: '#F5F5F7', onAccent: '#000000', chip: '#1A1A1D', danger: '#FF6369' },
};

export function useTheme() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? palettes.black : palettes.light;
}
