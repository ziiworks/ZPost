import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import Icon from './Icon';
import { useTheme } from '../theme';

/** Tab berupa ikon saja, dengan garis penanda yang meluncur halus. items: [[key, iconName], ...] */
export default function IconTabs({ items, value, onChange, style }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, items.findIndex((i) => i[0] === value));
  const seg = w / items.length;
  const x = useSharedValue(0);
  React.useEffect(() => { x.value = withTiming(idx * seg, { duration: 240, easing: Easing.bezier(0.25, 0.8, 0.25, 1) }); }, [idx, seg]); // eslint-disable-line
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={[{ height: 46 }, style]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', flex: 1 }}>
        {items.map(([k, ic]) => (
          <Pressable key={k} onPress={() => onChange(k)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={ic} size={24} color={k === value ? t.text : t.text3} sw={k === value ? 2.1 : 1.8} />
          </Pressable>
        ))}
      </View>
      <View style={{ height: 1, backgroundColor: t.line }} />
      {w ? <Animated.View style={[{ position: 'absolute', bottom: 0, left: 0, width: seg, height: 2.5, alignItems: 'center' }, ind]}><View style={{ width: 34, height: 2.5, borderRadius: 2, backgroundColor: t.text }} /></Animated.View> : null}
    </View>
  );
}
