import React, { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar, useWindowDimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Press from './Press';
import * as haptic from '../haptics';

const EASE = Easing.bezier(0.23, 1, 0.32, 1);

/** Layar pertama untuk yang baru memasang aplikasi: video karya berputar + tombol Get Started. */
export default function GetStarted({ onStart }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(require('../../assets/intro.mp4'), (p) => { p.loop = true; p.muted = true; p.play(); });
  const op = useSharedValue(0);
  const show = () => op.set(withTiming(1, { duration: 450, easing: EASE }));
  useEffect(() => { const id = setTimeout(show, 1500); return () => clearTimeout(id); }, []); // eslint-disable-line
  const vs = useAnimatedStyle(() => ({ opacity: op.get() }));
  const vh = Math.round(H * 0.78);
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: W, height: vh }, vs]} pointerEvents="none">
        <VideoView player={player} style={{ width: W, height: vh }} contentFit="cover" nativeControls={false} onFirstFrameRender={show} />
      </Animated.View>
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.85)', '#000']} locations={[0, 0.55, 1]} style={{ position: 'absolute', left: 0, right: 0, top: H * 0.42, bottom: 0 }} pointerEvents="none" />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <Animated.Text entering={FadeInDown.delay(250).duration(450).easing(EASE)} style={styles.title}>Share your art.{'\n'}Keep your story.</Animated.Text>
        <Animated.Text entering={FadeInDown.delay(380).duration(450).easing(EASE)} style={styles.sub}>A home for artworks and diary. Post, follow, and chat with fellow creators.</Animated.Text>
        <Animated.View entering={FadeInDown.delay(520).duration(450).easing(EASE)}>
          <Press onPress={() => { haptic.light(); onStart(); }} scaleTo={0.97} style={styles.btn}>
            <Text style={styles.btnT}>Get Started</Text>
          </Press>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
  title: { color: '#fff', fontFamily: 'serif', fontStyle: 'italic', fontWeight: '700', fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
  sub: { color: 'rgba(255,255,255,0.7)', fontSize: 15, lineHeight: 22, marginTop: 12, marginBottom: 26 },
  btn: { height: 56, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  btnT: { color: '#000', fontSize: 16.5, fontWeight: '700' },
});
