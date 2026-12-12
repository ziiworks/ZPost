import React from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../theme';

export default function Avatar({ uri, name, size = 40 }) {
  const t = useTheme();
  const box = { width: size, height: size, borderRadius: size / 2, backgroundColor: t.chip, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' };
  if (uri) return <Image source={{ uri }} style={box} contentFit="cover" cachePolicy="memory-disk" recyclingKey={uri} />;
  return (
    <View style={box}>
      <Text style={{ color: t.sub, fontWeight: '700', fontSize: size * 0.4 }}>{(name || '?').slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}
