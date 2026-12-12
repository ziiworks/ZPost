import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

const ICONS = {
  Home: ['home', 'home-outline'],
  Explore: ['compass', 'compass-outline'],
  Messages: ['chatbubble', 'chatbubble-outline'],
  Profile: ['person', 'person-outline'],
};

export default function TabBar({ state, navigation }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 4 }]}>
      <View style={[styles.bar, { backgroundColor: t.card, borderColor: t.line }]}>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          if (route.name === 'Add') {
            return (
              <Pressable key={route.key} onPress={() => navigation.navigate('Compose')} style={styles.addSlot}>
                <View style={[styles.add, { backgroundColor: t.accent, borderColor: t.bg }]}>
                  <Ionicons name="add" size={32} color={t.onAccent} />
                </View>
              </Pressable>
            );
          }
          const ic = ICONS[route.name] || ['ellipse', 'ellipse-outline'];
          return (
            <Pressable
              key={route.key}
              style={[styles.item, focused && { backgroundColor: t.chip }]}
              onPress={() => {
                const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
              }}
            >
              <Ionicons name={focused ? ic[0] : ic[1]} size={25} color={focused ? t.text : t.sub} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 64,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  item: { flex: 1, height: 48, marginHorizontal: 2, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  addSlot: { width: 80, alignItems: 'center', justifyContent: 'center' },
  add: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginTop: -26, borderWidth: 5, elevation: 10 },
});
