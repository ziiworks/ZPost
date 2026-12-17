import React from 'react';
import { Pressable, Text } from 'react-native';
import { light } from '../haptics';
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming, withSpring } from 'react-native-reanimated';
import Icon from './Icon';
import { useTheme } from '../theme';

export default function LikeButton({ liked, count, onPress, hideCount }) {
  const t = useTheme();
  const s = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const c = liked ? t.like : t.sub;
  return (
    <Pressable
      hitSlop={8}
      onPress={() => {
        s.value = withSequence(withTiming(0.6, { duration: 60 }), withSpring(1, { damping: 16, stiffness: 260 }));
        if (!liked) light();
        onPress();
      }}
      style={{ flexDirection: 'row', alignItems: 'center', height: 38, paddingHorizontal: 10 }}
    >
      <Animated.View style={st}><Icon name="heart" size={21} color={c} fill={liked ? c : 'none'} /></Animated.View>
      {hideCount ? null : <Text style={{ color: c, marginLeft: 6, fontWeight: '700', fontSize: 13 }}>{count}</Text>}
    </Pressable>
  );
}
