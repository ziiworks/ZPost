import React from 'react';
import { Pressable, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

export default function LikeButton({ liked, count, onPress }) {
  const t = useTheme();
  const s = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      hitSlop={10}
      onPress={() => {
        s.value = withSequence(withTiming(1.4, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 240 }));
        onPress();
      }}
      style={{ flexDirection: 'row', alignItems: 'center' }}
    >
      <Animated.View style={st}>
        <Ionicons name={liked ? 'heart' : 'heart-outline'} size={26} color={liked ? t.danger : t.text} />
      </Animated.View>
      <Text style={{ color: t.text, marginLeft: 6, fontWeight: '600' }}>{count}</Text>
    </Pressable>
  );
}
