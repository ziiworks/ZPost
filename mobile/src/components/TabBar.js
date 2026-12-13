import React, { useRef, useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, Vibration } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import Icon from './Icon';
import { useUnread } from '../unread';
import { useDialog } from './Dialog';

const ICONS = { Home: 'home', Explore: 'explore', Messages: 'chat', Profile: 'profile' };
const SPRING = { stiffness: 260, damping: 30, mass: 0.9 };

function Item({ i, hover, name, focused, color, onPress, onLayout, badge }) {
  const st = useAnimatedStyle(() => {
    const h = hover.value;
    const on = h === i;
    const near = h >= 0 && Math.abs(h - i) === 1;
    return {
      transform: [
        { translateY: withSpring(on ? -22 : near ? -6 : 0, SPRING) },
        { scale: withSpring(on ? 1.45 : near ? 1.1 : 1, SPRING) },
      ],
    };
  });
  return (
    <Pressable style={styles.item} onPress={onPress} onLayout={onLayout}>
      <Animated.View style={st}>
        <Icon name={ICONS[name]} size={24} color={color} />
        {badge ? <View style={styles.badge} /> : null}
      </Animated.View>
    </Pressable>
  );
}

export default function TabBar({ state, navigation }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const unread = useUnread();
  const hover = useSharedValue(-1);
  const lensX = useSharedValue(0);
  const lensW = useSharedValue(0);
  const scale = useSharedValue(1);
  const pos = useRef({}).current; // i -> {x,w}
  const [ready, setReady] = useState(0);
  const idxRef = useRef(state.index);
  idxRef.current = state.index;

  const focusedRoute = state.routes[state.index];
  const lensOn = focusedRoute && focusedRoute.name !== 'Add';

  useEffect(() => {
    const p = pos[state.index];
    if (p && lensOn) {
      lensW.value = p.w;
      lensX.value = withSpring(p.x, SPRING);
    }
  }, [state.index, ready, lensOn]); // eslint-disable-line

  const dlg = useDialog();
  const go = (route) => {
    if (route.name === 'Add') {
      return dlg.actions({
        title: 'Create',
        items: [
          { label: 'Photo post', onPress: () => navigation.navigate('Compose', { kind: 'photo' }) },
          { label: 'Video post', onPress: () => navigation.navigate('Compose', { kind: 'video' }) },
          { label: 'Story', onPress: () => navigation.navigate('StoryCompose') },
          { label: 'Diary', onPress: () => navigation.navigate('Compose', { kind: 'diary' }) },
          { label: 'Camera · coming soon', onPress: () => dlg.alert('Camera', 'Coming soon.') },
        ],
      });
    }
    const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!e.defaultPrevented) navigation.navigate(route.name);
  };

  const nearest = (x) => {
    let best = -1, d = 1e9;
    Object.keys(pos).forEach((k) => {
      const p = pos[k];
      const dd = Math.abs(x - (p.x + p.w / 2));
      if (dd < d) { d = dd; best = +k; }
    });
    return best;
  };

  const scrub = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .runOnJS(true)
    .onStart((e) => {
      scale.value = withSpring(1.035, SPRING);
      const b = nearest(e.x);
      hover.value = b;
      try { Vibration.vibrate(8); } catch {}
    })
    .onUpdate((e) => {
      const b = nearest(e.x);
      if (b !== hover.value) { hover.value = b; try { Vibration.vibrate(8); } catch {} }
      const w = lensW.value || 52;
      lensX.value = withSpring(Math.max(4, e.x - w / 2), { stiffness: 500, damping: 40 });
    })
    .onFinalize((_e, ok) => {
      const b = hover.value;
      hover.value = -1;
      scale.value = withSpring(1, SPRING);
      if (ok && b >= 0 && state.routes[b]) go(state.routes[b]);
      const p = pos[idxRef.current];
      if (p) lensX.value = withSpring(p.x, SPRING);
    });

  const lens = useAnimatedStyle(() => ({
    width: lensW.value,
    opacity: lensOn || hover.value >= 0 ? 1 : 0,
    transform: [{ translateX: lensX.value }, { scale: 1 + (scale.value - 1) * 3.4 }],
  }));
  const barScale = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 4 }]}>
      <GestureDetector gesture={scrub}>
        <Animated.View style={[styles.bar, { backgroundColor: t.card, borderColor: t.line }, barScale]}>
          <Animated.View pointerEvents="none" style={[styles.lens, { backgroundColor: t.chip }, lens]} />
          {state.routes.map((route, i) => {
            const focused = state.index === i;
            const onLayout = (e) => {
              const { x, width } = e.nativeEvent.layout;
              if (route.name === 'Add') { pos[i] = { x: x + 10, w: width - 20 }; } else { pos[i] = { x, w: width }; }
              if (i === state.routes.length - 1) setReady((n) => n + 1);
            };
            if (route.name === 'Add') {
              return (
                <Pressable key={route.key} onPress={() => go(route)} style={styles.addSlot} onLayout={onLayout}>
                  <AddBtn i={i} hover={hover} t={t} />
                </Pressable>
              );
            }
            return <Item key={route.key} i={i} hover={hover} name={route.name} focused={focused} color={focused ? t.text : t.text3} onPress={() => go(route)} onLayout={onLayout} badge={route.name === 'Messages' && unread > 0} />;
          })}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function AddBtn({ i, hover, t }) {
  const st = useAnimatedStyle(() => ({
    transform: [{ translateY: withSpring(hover.value === i ? -18 : 0, SPRING) }, { scale: withSpring(hover.value === i ? 1.18 : 1, SPRING) }],
  }));
  return (
    <Animated.View style={[styles.add, { backgroundColor: t.accent, borderColor: t.bg }, st]}>
      <Icon name="plus" size={28} color={t.onAccent} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    paddingHorizontal: 6,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  badge: { position: 'absolute', top: -2, right: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF3B5C' },
  lens: { position: 'absolute', top: 7, bottom: 7, left: 0, borderRadius: 999 },
  item: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
  addSlot: { width: 80, height: 64, alignItems: 'center', justifyContent: 'center' },
  add: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', marginTop: -24, borderWidth: 5, elevation: 10 },
});
