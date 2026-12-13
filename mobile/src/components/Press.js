import React from 'react';
import { Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

const AP = Animated.createAnimatedComponent(Pressable);

/** Pressable dengan efek menekan ala iOS: mengecil sedikit lalu kembali halus. */
export default function Press({ style, onPressIn, onPressOut, scaleTo = 0.95, ...rest }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AP
      {...rest}
      style={[style, a]}
      onPressIn={(e) => { s.value = withSpring(scaleTo, { stiffness: 420, damping: 26 }); onPressIn && onPressIn(e); }}
      onPressOut={(e) => { s.value = withSpring(1, { stiffness: 320, damping: 30, overshootClamping: true }); onPressOut && onPressOut(e); }}
    />
  );
}
