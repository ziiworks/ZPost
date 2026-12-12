import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Animated, Image } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as SplashScreen from 'expo-splash-screen';

const FIRST = require('../../assets/splash-first.png'); // frame pertama video; sama dengan gambar splash bawaan Android
const VIDEO = require('../../assets/splash.mp4');

/**
 * Urutan tanpa layar kosong:
 * splash Android (gambar frame pertama) -> gambar yang sama di bawah video -> video diputar -> memudar ke app.
 * Splash Android baru dilepas setelah gambar frame pertama sudah tampil di layar.
 */
export default function Splash({ onDone }) {
  const fade = useRef(new Animated.Value(1)).current;
  const done = useRef(false);
  const hidden = useRef(false);
  const [videoOn, setVideoOn] = useState(false);
  const player = useVideoPlayer(VIDEO, (p) => {
    p.muted = true;
    p.loop = false;
    p.play();
  });

  const hideNative = () => {
    if (hidden.current) return;
    hidden.current = true;
    SplashScreen.hideAsync().catch(() => {});
  };
  const finish = () => {
    if (done.current) return;
    done.current = true;
    hideNative();
    Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => onDone());
  };

  useEffect(() => {
    const sub = player.addListener('playToEnd', finish);
    const st = player.addListener('statusChange', (e) => { if (e && e.status === 'error') finish(); });
    const t1 = setTimeout(hideNative, 700); // pengaman bila gambar lambat dimuat
    const t2 = setTimeout(finish, 4500);
    return () => { sub.remove(); st.remove(); clearTimeout(t1); clearTimeout(t2); };
  }, [player]); // eslint-disable-line

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: fade, zIndex: 9999 }]}>
      <Image source={FIRST} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={() => setTimeout(hideNative, 60)} fadeDuration={0} />
      <VideoView
        player={player}
        style={[StyleSheet.absoluteFill, { opacity: videoOn ? 1 : 0 }]}
        contentFit="contain"
        nativeControls={false}
        onFirstFrameRender={() => setVideoOn(true)}
      />
    </Animated.View>
  );
}
