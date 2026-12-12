import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Animated, Image } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as SplashScreen from 'expo-splash-screen';

const END = require('../../assets/splash-end.png'); // frame terakhir video (logo utuh)
const VIDEO = require('../../assets/splash.mp4');

/**
 * Urutan: layar Android hitam polos (sama dengan frame 0 video) -> video MP4 diputar ->
 * gambar PNG logo utuh (sama dengan frame terakhir video) ditahan sebentar -> memudar ke app.
 * Catatan: layar awal Android tidak bisa memutar video, hanya gambar; karena frame 0 video hitam polos,
 * layar hitam itu menyatu dengan awal video.
 */
export default function Splash({ onDone }) {
  const fade = useRef(new Animated.Value(1)).current;
  const done = useRef(false);
  const hidden = useRef(false);
  const [ended, setEnded] = useState(false);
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
  const onEnd = () => {
    if (done.current) return;
    setEnded(true); // PNG logo utuh menggantikan frame terakhir video
    setTimeout(finish, 350);
  };

  useEffect(() => {
    const a = player.addListener('playToEnd', onEnd);
    const b = player.addListener('statusChange', (e) => {
      if (!e) return;
      if (e.status === 'readyToPlay') { try { player.play(); } catch {} hideNative(); }
      if (e.status === 'error') finish();
    });
    const t1 = setTimeout(hideNative, 900);
    const t2 = setTimeout(finish, 4500);
    return () => { a.remove(); b.remove(); clearTimeout(t1); clearTimeout(t2); };
  }, [player]); // eslint-disable-line

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: fade, zIndex: 9999 }]}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} onFirstFrameRender={hideNative} />
      {ended ? <Image source={END} style={StyleSheet.absoluteFill} resizeMode="contain" fadeDuration={0} /> : null}
    </Animated.View>
  );
}
