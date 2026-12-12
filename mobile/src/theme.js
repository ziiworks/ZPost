import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Palet persis seperti versi web
export const palettes = {
  light: { name: 'light', bg: '#F2F2F4', card: '#FBFBFB', chip: '#EDEDEF', s3: '#E3E3E6', text: '#1A1A1C', sub: '#7C7C82', text3: '#A9A9AF', line: '#E1E1E4', accent: '#1A1A1C', onAccent: '#FBFBFB', danger: '#E5484D', like: '#FF3B5C' },
  dark: { name: 'dark', bg: '#141417', card: '#1E1E22', chip: '#28282D', s3: '#33333A', text: '#F0F0F2', sub: '#9A9AA0', text3: '#66666D', line: '#303036', accent: '#F0F0F2', onAccent: '#141417', danger: '#FF6369', like: '#FF4D6D' },
  black: { name: 'black', bg: '#000000', card: '#0E0E10', chip: '#19191C', s3: '#26262A', text: '#F4F4F6', sub: '#909096', text3: '#5C5C62', line: '#222226', accent: '#F4F4F6', onAccent: '#000000', danger: '#FF6369', like: '#FF4D6D' },
};

const Ctx = createContext({ pref: 'system', setPref: () => {}, theme: palettes.light });
const KEY = 'zpost_rn_theme';

export function ThemeProvider({ children }) {
  const scheme = useColorScheme();
  const [pref, setPrefState] = useState('system');
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => { if (v && (v === 'system' || palettes[v])) setPrefState(v); }).catch(() => {});
  }, []);
  const setPref = (v) => { setPrefState(v); AsyncStorage.setItem(KEY, v).catch(() => {}); };
  const theme = pref === 'system' ? (scheme === 'dark' ? palettes.black : palettes.light) : palettes[pref];
  const value = useMemo(() => ({ pref, setPref, theme }), [pref, theme]); // eslint-disable-line
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx).theme;
export const useThemePref = () => { const c = useContext(Ctx); return [c.pref, c.setPref]; };
