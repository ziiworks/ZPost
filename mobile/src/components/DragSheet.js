import React, { useMemo } from 'react';
import { View, useWindowDimensions, Vibration } from 'react-native';
import Animated, { SlideInDown, useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

// Spring tanpa pantulan; kecepatan jari diteruskan saat dilepas.
const SP = { stiffness: 320, damping: 38, mass: 1, overshootClamping: true };
const project = (v, d = 0.99) => (v / 1000) * d / (1 - d);
const rubber = (o, dim, c = 0.55) => (o * dim * c) / (dim + c * Math.abs(o));

/** Sheet bawah yang bisa ditarik turun. `header` ikut menjadi area tarik; `children` tidak (aman untuk ScrollView). */
export default function DragSheet({ onClose, style, header, children }) {
  const { height: H } = useWindowDimensions();
  const ty = useSharedValue(0);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetY([-1000, 8])
        .failOffsetX([-24, 24])
        .onUpdate((e) => { ty.value = e.translationY > 0 ? e.translationY : -rubber(-e.translationY, 300); })
        .onEnd((e) => {
          if (e.translationY + project(e.velocityY) > 110) {
            Vibration.vibrate(6);
            ty.value = withSpring(H, { ...SP, velocity: e.velocityY });
            setTimeout(onClose, 180);
          } else ty.value = withSpring(0, { ...SP, velocity: e.velocityY });
        }),
    [onClose] // eslint-disable-line
  );
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: ty.value }] }));
  return (
    <Animated.View entering={SlideInDown.duration(280)} style={[style, st]}>
      <GestureDetector gesture={pan}>
        <View collapsable={false}>{header}</View>
      </GestureDetector>
      {children}
    </Animated.View>
  );
}
