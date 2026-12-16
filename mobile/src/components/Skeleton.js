import React, { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { useTheme } from '../theme';

/** Satu denyut untuk seluruh blok skeleton (satu animasi, bukan satu per blok). */
function usePulse() {
  const p = useSharedValue(0.55);
  useEffect(() => { p.set(withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.quad) }), -1, true)); }, []); // eslint-disable-line
  return useAnimatedStyle(() => ({ opacity: p.get() }));
}

function Block({ style }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.chip }, style]} />;
}
const Line = ({ w, h = 12, mt = 0 }) => <Block style={{ width: w, height: h, borderRadius: h / 2, marginTop: mt }} />;

export function SkeletonFeed({ count = 3 }) {
  const { width } = useWindowDimensions();
  const pulse = usePulse();
  return (
    <Animated.View style={pulse} pointerEvents="none">
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ marginTop: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 10 }}>
            <Block style={{ width: 38, height: 38, borderRadius: 19 }} />
            <View style={{ marginLeft: 10 }}><Line w={120} /><Line w={72} h={10} mt={7} /></View>
          </View>
          <Block style={{ width, height: Math.round(width * 1.15) }} />
          <View style={{ paddingHorizontal: 14, marginTop: 12 }}><Line w={width * 0.6} /><Line w={width * 0.4} mt={8} /></View>
        </View>
      ))}
    </Animated.View>
  );
}

export function SkeletonGrid() {
  const { width } = useWindowDimensions();
  const pulse = usePulse();
  const cell = Math.floor((width - 4) / 3);
  return (
    <Animated.View style={[{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 1 }, pulse]} pointerEvents="none">
      {Array.from({ length: 12 }).map((_, i) => <Block key={i} style={{ width: cell, height: Math.round(cell * 1.25), margin: 1 }} />)}
    </Animated.View>
  );
}

export function SkeletonList({ count = 8 }) {
  const { width } = useWindowDimensions();
  const pulse = usePulse();
  return (
    <Animated.View style={pulse} pointerEvents="none">
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 11 }}>
          <Block style={{ width: 52, height: 52, borderRadius: 26 }} />
          <View style={{ marginLeft: 14 }}><Line w={width * (0.32 + (i % 3) * 0.08)} h={13} /><Line w={width * (0.5 - (i % 2) * 0.1)} h={11} mt={9} /></View>
        </View>
      ))}
    </Animated.View>
  );
}
