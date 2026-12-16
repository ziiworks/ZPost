import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, useAnimatedScrollHandler, withSpring, withTiming, withRepeat, withSequence, withDelay, cancelAnimation, Easing } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

// Animasi logo diambil dari video splash (48 bingkai, kisi 7x7).
const SPRITE = require('../../assets/pull-sprite.png');
const FRAMES = 48, COLS = 7, LOGO = 56;

/**
 * Daftar dengan "tarik untuk menyegarkan" ala Threads: logo ZPost muncul dan tergambar mengikuti tarikan jari,
 * lalu terus beranimasi selama memuat. Semua gerak berjalan di UI thread (tanpa setState per frame).
 */
export default function PullList({ refreshing, onRefresh, ...props }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const HOLD = insets.top + 70, THRESH = insets.top + 84, MAX = insets.top + 150;
  const pull = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const busy = useSharedValue(false);
  const canPull = useSharedValue(false);
  const loop = useSharedValue(0);

  useEffect(() => {
    busy.set(!!refreshing);
    if (refreshing) {
      pull.set(withSpring(HOLD, { duration: 300, dampingRatio: 1, overshootClamping: true }));
      loop.set(0);
      loop.set(withRepeat(withSequence(
        withTiming(1, { duration: 1100, easing: Easing.linear }),
        withDelay(350, withTiming(0, { duration: 0 })),
      ), -1, false));
    } else {
      cancelAnimation(loop);
      pull.set(withTiming(0, { duration: 260, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
    }
  }, [refreshing]); // eslint-disable-line

  const onScroll = useAnimatedScrollHandler((e) => { scrollY.set(e.contentOffset.y); });

  const native = Gesture.Native();
  const pan = Gesture.Pan()
    .simultaneousWithExternalGesture(native)
    .activeOffsetY(10)
    .failOffsetY(-10)
    .failOffsetX([-30, 30])
    .onStart(() => { canPull.set(scrollY.get() <= 1 && !busy.get()); })
    .onUpdate((e) => {
      if (!canPull.get()) return;
      pull.set(Math.min(MAX, Math.max(0, (e.translationY - 10) * 0.55)));
    })
    .onEnd(() => {
      if (!canPull.get()) return;
      if (pull.get() >= THRESH) {
        busy.set(true);
        pull.set(withSpring(HOLD, { duration: 300, dampingRatio: 1, overshootClamping: true }));
        scheduleOnRN(onRefresh);
      } else {
        pull.set(withSpring(0, { duration: 300, dampingRatio: 1, overshootClamping: true }));
      }
    })
    .onFinalize(() => {
      if (canPull.get() && !busy.get() && pull.get() > 0) pull.set(withSpring(0, { duration: 300, dampingRatio: 1, overshootClamping: true }));
    });

  const listStyle = useAnimatedStyle(() => ({ transform: [{ translateY: pull.get() }] }));
  const logoWrap = useAnimatedStyle(() => {
    const p = pull.get();
    return { opacity: Math.min(1, p / (insets.top + 30)), transform: [{ scale: 0.75 + 0.25 * Math.min(1, p / THRESH) }] };
  });
  const sheet = useAnimatedStyle(() => {
    const prog = busy.get() ? loop.get() : Math.min(1, pull.get() / THRESH);
    const f = Math.min(FRAMES - 1, Math.round(prog * (FRAMES - 1)));
    return { transform: [{ translateX: -(f % COLS) * LOGO }, { translateY: -Math.floor(f / COLS) * LOGO }] };
  });

  return (
    <Animated.View style={[{ flex: 1 }, listStyle]}>
      <GestureDetector gesture={Gesture.Simultaneous(pan, native)}>
        <Animated.FlatList {...props} onScroll={onScroll} scrollEventThrottle={16} overScrollMode="never" />
      </GestureDetector>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -(LOGO + 8), left: 0, right: 0, alignItems: 'center' }, logoWrap]}>
        <View style={{ width: LOGO, height: LOGO, overflow: 'hidden' }}>
          <Animated.View style={[{ width: LOGO * COLS, height: LOGO * COLS }, sheet]}>
            <Image source={SPRITE} style={{ width: LOGO * COLS, height: LOGO * COLS }} contentFit="fill" tintColor={t.text} />
          </Animated.View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
