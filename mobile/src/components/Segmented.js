import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useTheme } from '../theme';

/** Tab berbentuk pil dengan indikator yang bergeser halus. items: [[key,label],...] */
export default function Segmented({ items, value, onChange, style }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, items.findIndex((x) => x[0] === value));
  const seg = (w - 8) / items.length;
  const x = useSharedValue(0);
  React.useEffect(() => {
    x.value = withSpring(idx * seg, { damping: 22, stiffness: 260, mass: 0.8 });
  }, [idx, seg]); // eslint-disable-line
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={[styles.wrap, { backgroundColor: t.chip }, style]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? <Animated.View style={[styles.ind, { width: seg, backgroundColor: t.card }, ind]} /> : null}
      {items.map(([k, label]) => (
        <Pressable key={k} style={styles.item} onPress={() => onChange(k)}>
          <Text style={{ color: value === k ? t.text : t.sub, fontWeight: '700', fontSize: 14.5 }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: 16, padding: 4, height: 46 },
  ind: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: 12 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
