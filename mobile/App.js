import React, { useState, useEffect } from 'react';
import { View, useColorScheme } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider } from './src/theme';
import Splash from './src/components/Splash';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Animasi pembuka dimuat lebih dulu; sisa aplikasi (navigasi, layar, animasi) dimuat sesudahnya
// supaya layar hitam sebelum animasi sependek mungkin.
export default function App() {
  const dark = useColorScheme() === 'dark';
  const [Main, setMain] = useState(null);
  const [splash, setSplash] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => {
      const M = require('./src/Main').default;
      setMain(() => M);
    }, 30);
    return () => clearTimeout(id);
  }, []);
  return (
    <ThemeProvider>
      <View style={{ flex: 1, backgroundColor: dark ? '#000' : '#fff' }}>
        {Main ? <Main /> : null}
        {splash ? <Splash onDone={() => setSplash(false)} /> : null}
      </View>
    </ThemeProvider>
  );
}
