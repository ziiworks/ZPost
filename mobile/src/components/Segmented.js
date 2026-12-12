import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useTheme } from '../theme';

/** Tab pil seperti web: indikator bergeser dengan pegas. items: [[key,label],...] */
export default function Segmented({ items, value, onChange, style }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, items.findIndex((x) => x[0] === value));
  const seg = (w - 6) / items.length;
  const x = useSharedValue(0);
  React.useEffect(() => {
    x.value = withSpring(idx * seg, { stiffness: 260, damping: 24, mass: 0.8 });
  }, [idx, seg]); // eslint-disable-line
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={[styles.wrap, { backgroundColor: t.chip }, style]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? <Animated.View style={[styles.ind, { width: seg, backgroundColor: t.card }, ind]} /> : null}
      {items.map(([k, label]) => (
        <Pressable key={k} style={styles.item} onPress={() => onChange(k)}>
          <Text style={{ color: value === k ? t.text : t.sub, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: 12, padding: 3, height: 40 },
  ind: { position: 'absolute', left: 3, top: 3, bottom: 3, borderRadius: 9, elevation: 1 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
