import React, { useEffect, useRef } from 'react';
import { StyleSheet, useColorScheme, Animated } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as SplashScreen from 'expo-splash-screen';

const SRC = { black: require('../../assets/splash-black.mp4'), white: require('../../assets/splash-white.mp4') };

export default function Splash({ onDone }) {
  const dark = useColorScheme() === 'dark';
  const bg = dark ? '#000000' : '#FFFFFF';
  const fade = useRef(new Animated.Value(1)).current;
  const done = useRef(false);
  const shown = useRef(false);
  const player = useVideoPlayer(dark ? SRC.black : SRC.white, (p) => {
    p.muted = true;
    p.loop = false;
    p.play();
  });
  const finish = () => {
    if (done.current) return;
    done.current = true;
    SplashScreen.hideAsync().catch(() => {});
    Animated.timing(fade, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => onDone());
  };
  const start = () => {
    if (shown.current) return;
    shown.current = true;
    try { player.currentTime = 0; player.play(); } catch {}
    // baru sembunyikan layar bawaan Android setelah video siap, supaya tidak ada layar kosong
    setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 80);
  };
  useEffect(() => {
    const s1 = player.addListener('statusChange', (e) => {
      const st = e && e.status;
      if (st === 'readyToPlay') start();
      if (st === 'error') finish();
    });
    const s2 = player.addListener('playToEnd', finish);
    if (player.status === 'readyToPlay') start();
    const t1 = setTimeout(start, 900); // bila status tidak pernah datang
    const t2 = setTimeout(finish, 4500); // pengaman
    return () => { s1.remove(); s2.remove(); clearTimeout(t1); clearTimeout(t2); };
  }, [player]); // eslint-disable-line
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: bg, opacity: fade, zIndex: 9999 }]}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
    </Animated.View>
  );
}
