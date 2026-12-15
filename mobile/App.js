import React, { useState, useEffect } from 'react';
import { View, useColorScheme } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider } from './src/theme';
import Splash from './src/components/Splash';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Animasi pembuka dimuat lebih dulu; sisa aplikasi (navigasi, layar, animasi) dimuat sesudahnya
// supaya layar hitam sebelum animasi sependek mungkin.
export default function App() {
  const dark = true;
  const [Main, setMain] = useState(null);
  const [splash, setSplash] = useState(true);
  // Sisa aplikasi baru dimuat setelah video splash mulai diputar, supaya pemuatan
  // (yang memblokir JS) tidak menunda munculnya animasi.
  const [go, setGo] = useState(false);
  useEffect(() => { const id = setTimeout(() => setGo(true), 2500); return () => clearTimeout(id); }, []); // pengaman
  useEffect(() => {
    if (!go) return;
    const M = require('./src/Main').default;
    setMain(() => M);
  }, [go]);
  return (
    <ThemeProvider>
      <View style={{ flex: 1, backgroundColor: dark ? '#000' : '#fff' }}>
        {Main ? <Main /> : null}
        {splash ? <Splash onDone={() => setSplash(false)} onStarted={() => setGo(true)} /> : null}
      </View>
    </ThemeProvider>
  );
}
