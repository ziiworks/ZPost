import React, { useEffect } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, withDelay, Easing } from 'react-native-reanimated';
import BadgeIcon from './BadgeIcon';

/** Badge dengan kilau yang melintas pelan (efek silau), diulang setiap beberapa detik. */
export default function ShineBadge({ k, size = 24 }) {
  const x = useSharedValue(-size);
  useEffect(() => {
    x.set(-size);
    x.set(withRepeat(withSequence(
      withTiming(size * 1.2, { duration: 750, easing: Easing.bezier(0.4, 0, 0.2, 1) }),
      withDelay(2600, withTiming(-size, { duration: 0 })),
    ), -1));
  }, [size]); // eslint-disable-line
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { rotate: '20deg' }] }));
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <BadgeIcon k={k} size={size} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -size * 0.2, bottom: -size * 0.2, width: size * 0.42 }, st]}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}
