import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../theme';

export default function Placeholder({ title, note }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
      <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{title}</Text>
      <Text style={{ color: t.sub, marginTop: 8, textAlign: 'center' }}>{note || 'Coming in the next version.'}</Text>
    </View>
  );
}
