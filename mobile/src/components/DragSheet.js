import React, { useMemo, useRef, useCallback } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { SlideInDown, useSharedValue, useAnimatedStyle, withSpring, cancelAnimation } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { light } from '../haptics';

function project(v, d = 0.99) {
  'worklet';
  return ((v / 1000) * d) / (1 - d);
}
function rubber(o, dim, c = 0.55) {
  'worklet';
  return (o * dim * c) / (dim + c * Math.abs(o));
}

/** Sheet bawah yang bisa ditarik turun (semua di thread UI). `header` jadi area tarik; `children` tidak, jadi ScrollView aman. */
export default function DragSheet({ onClose, style, header, children }) {
  const { height: H } = useWindowDimensions();
  const ty = useSharedValue(0);
  const base = useSharedValue(0);
  const cb = useRef(onClose);
  cb.current = onClose;
  const fire = useCallback(() => {
    light();
    if (cb.current) cb.current();
  }, []);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-1000, 8])
        .failOffsetX([-24, 24])
        .onStart(() => {
          cancelAnimation(ty);
          base.set(ty.get());
        })
        .onUpdate((e) => {
          const n = base.get() + e.translationY;
          ty.set(n > 0 ? n : -rubber(-n, 300));
        })
        .onEnd((e) => {
          if (ty.get() + project(e.velocityY) > 110) {
            ty.set(withSpring(H, { duration: 300, dampingRatio: 1, velocity: e.velocityY, overshootClamping: true }, (finished) => {
              if (finished) scheduleOnRN(fire);
            }));
          } else {
            ty.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityY }));
          }
        }),
    [H, fire] // eslint-disable-line
  );
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: ty.get() }] }));
  return (
    <Animated.View entering={SlideInDown.duration(280)} style={[style, st]}>
      <GestureDetector gesture={pan}>
        <View collapsable={false}>{header}</View>
      </GestureDetector>
      {children}
    </Animated.View>
  );
}
