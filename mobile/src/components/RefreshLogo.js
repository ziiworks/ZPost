import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, withSpring, Easing } from 'react-native-reanimated';

const SIZE = 46;
/** Logo ZPost yang muncul di atas daftar saat refresh (tarik ke bawah), menggantikan spinner bawaan. */
export default function RefreshLogo({ refreshing, top = 0 }) {
  const show = useSharedValue(0);
  const sway = useSharedValue(0);
  useEffect(() => {
    if (refreshing) {
      show.set(withSpring(1, { duration: 360, dampingRatio: 1, overshootClamping: true }));
      sway.set(withRepeat(withSequence(
        withTiming(1, { duration: 520, easing: Easing.inOut(Easing.quad) }),
        withTiming(-1, { duration: 1040, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 520, easing: Easing.inOut(Easing.quad) }),
      ), -1, false));
    } else {
      show.set(withTiming(0, { duration: 220, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
      sway.set(withTiming(0, { duration: 220 }));
    }
  }, [refreshing]); // eslint-disable-line
  const st = useAnimatedStyle(() => {
    const s = show.get(); const w = sway.get();
    return { opacity: s, transform: [{ translateY: (s - 1) * 24 }, { scale: 0.7 + 0.3 * s + 0.06 * Math.abs(w) }, { rotate: (w * 10) + 'deg' }] };
  });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: top + 6, left: 0, right: 0, alignItems: 'center', zIndex: 5 }}>
      <Animated.View style={[{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: 'hidden', backgroundColor: '#000' }, st]}>
        <Image source={require('../../assets/icon.png')} style={{ width: SIZE, height: SIZE }} contentFit="cover" />
      </Animated.View>
    </View>
  );
}
