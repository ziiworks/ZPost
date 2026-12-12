import React, { useEffect, useRef } from 'react';
import { StyleSheet, useColorScheme, Animated } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

const SRC = { black: require('../../assets/splash-black.mp4'), white: require('../../assets/splash-white.mp4') };

export default function Splash({ onDone }) {
  const dark = useColorScheme() === 'dark';
  const fade = useRef(new Animated.Value(1)).current;
  const done = useRef(false);
  const player = useVideoPlayer(dark ? SRC.black : SRC.white, (p) => {
    p.muted = true;
    p.loop = false;
    p.play();
  });
  const finish = () => {
    if (done.current) return;
    done.current = true;
    Animated.timing(fade, { toValue: 0, duration: 280, useNativeDriver: true }).start(() => onDone());
  };
  useEffect(() => {
    const sub = player.addListener('playToEnd', finish);
    const tm = setTimeout(finish, 3200); // pengaman bila video gagal diputar
    return () => {
      sub.remove();
      clearTimeout(tm);
    };
  }, [player]); // eslint-disable-line
  return (
    <Animated.View pointerEvents="auto" style={[StyleSheet.absoluteFill, { backgroundColor: dark ? '#000' : '#fff', opacity: fade, zIndex: 9999 }]}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
    </Animated.View>
  );
}
