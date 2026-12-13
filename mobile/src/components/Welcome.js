import React, { useEffect } from 'react';
import { StyleSheet, Dimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay, withSpring, Easing } from 'react-native-reanimated';

const H = Dimensions.get('screen').height;

// Layar hitam "Welcome" yang naik ke atas membuka aplikasi
export default function Welcome({ onDone }) {
  const up = useSharedValue(0);
  const txt = useSharedValue(0);
  const cover = useSharedValue(0);
  useEffect(() => {
    cover.value = withTiming(1, { duration: 140 });
    txt.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) });
    up.value = withDelay(520, withTiming(1, { duration: 520, easing: Easing.bezier(0.5, 0, 0.2, 1) }));
    const id = setTimeout(onDone, 1100);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line
  const wrap = useAnimatedStyle(() => ({ opacity: cover.value, transform: [{ translateY: -H * up.value }], borderBottomLeftRadius: 36 * up.value, borderBottomRightRadius: 36 * up.value }));
  const text = useAnimatedStyle(() => ({ opacity: txt.value * (1 - up.value * 1.4), transform: [{ scale: 0.88 + txt.value * 0.12 + up.value * 0.1 }, { translateY: (1 - txt.value) * 16 }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.wrap, wrap]} pointerEvents="auto">
      <Animated.Text style={[styles.t, text]}>Welcome</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', zIndex: 99, elevation: 99 },
  t: { color: '#fff', fontSize: 38, fontWeight: '800', letterSpacing: -1 },
});
