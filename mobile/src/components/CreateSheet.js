import React, { useEffect, useState, useCallback } from 'react';
import { Modal, View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, Easing, cancelAnimation } from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import Press from './Press';
import { light } from '../haptics';

const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1); // kurva sheet iOS
const ROWS = [
  { k: 'story', icon: 'add-circle-outline', title: 'Story', sub: 'Photo or video, visible for 24 hours' },
  { k: 'day', icon: 'time-outline', title: '24-Hour Post', sub: 'Disappears after a day' },
  { k: 'photo', icon: 'image-outline', title: 'Photo', sub: 'Paintings, photos, designs' },
  { k: 'video', icon: 'videocam-outline', title: 'Video', sub: 'One video, original size' },
  { k: 'diary', icon: 'document-text-outline', title: 'Diary', sub: 'Your daily notes' },
];
const project = (v) => { 'worklet'; return (v / 1000) * 0.99 / 0.01; };

function Row({ r, i, p, onPress, t }) {
  const st = useAnimatedStyle(() => {
    const k = Math.max(0, Math.min(1, (p.get() - 0.12 - i * 0.06) / 0.5));
    return { opacity: k, transform: [{ translateY: (1 - k) * 14 }] };
  });
  return (
    <Animated.View style={st}>
      <Press onPress={onPress} scaleTo={0.97} style={styles.row}>
        <Ionicons name={r.icon} size={26} color={t.text} style={{ width: 34 }} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '800' }}>{r.title}</Text>
          <Text style={{ color: t.sub, fontSize: 14, marginTop: 2 }}>{r.sub}</Text>
        </View>
      </Press>
    </Animated.View>
  );
}

/** Sheet "Create": naik dengan kurva iOS, baris muncul berurutan, bisa ditarik turun. Semua gerak di UI thread. */
export default function CreateSheet({ visible, onClose, onPick }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  const [mounted, setMounted] = useState(false);
  const p = useSharedValue(0);       // 0 tertutup, 1 terbuka
  const drag = useSharedValue(0);    // tarikan jari (px)
  const h = useSharedValue(520);

  const finish = useCallback((k) => { setMounted(false); onClose && onClose(); if (k) onPick && onPick(k); }, [onClose, onPick]);
  const closeTo = useCallback((k, vel) => {
    p.set(withTiming(0, { duration: 260, easing: Easing.bezier(0.4, 0, 1, 1) }, (f) => { if (f) scheduleOnRN(finish, k || null); }));
    drag.set(withTiming(0, { duration: 260 }));
  }, [finish]); // eslint-disable-line

  useEffect(() => {
    if (visible) {
      setMounted(true);
      drag.set(0);
      p.set(0);
      p.set(withTiming(1, { duration: 440, easing: EASE_SHEET }));
    }
  }, [visible]); // eslint-disable-line

  const pan = Gesture.Pan()
    .activeOffsetY([-1000, 8])
    .failOffsetX([-24, 24])
    .onStart(() => { cancelAnimation(drag); })
    .onUpdate((e) => { drag.set(Math.max(0, e.translationY)); })
    .onEnd((e) => {
      if (drag.get() + project(e.velocityY) * 0.25 > 120) {
        const rem = Math.max(0, 1 - drag.get() / h.get());
        scheduleOnRN(light);
        p.set(withTiming(0, { duration: 220, easing: Easing.bezier(0.4, 0, 1, 1) }, (f) => { if (f) scheduleOnRN(finish, null); }));
        drag.set(withTiming(0, { duration: 220 }));
      } else {
        drag.set(withSpring(0, { duration: 320, dampingRatio: 1, velocity: e.velocityY }));
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.get()) * h.get() + drag.get() }] }));
  const scrim = useAnimatedStyle(() => ({ opacity: p.get() * 0.55 * (1 - Math.min(1, drag.get() / h.get())) }));

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => closeTo(null)} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, scrim]}>
          <Pressable style={{ flex: 1 }} onPress={() => closeTo(null)} />
        </Animated.View>
        <View style={styles.bottom} pointerEvents="box-none">
          <GestureDetector gesture={pan}>
            <Animated.View
              onLayout={(e) => h.set(e.nativeEvent.layout.height)}
              style={[styles.sheet, { backgroundColor: t.card, paddingBottom: insets.bottom + 10 }, sheetStyle]}
            >
              <View style={[styles.grab, { backgroundColor: t.s3 }]} />
              <View style={styles.head}>
                <Text style={{ color: t.text, fontSize: 21, fontWeight: '800' }}>Create</Text>
                <Pressable onPress={() => closeTo(null)} hitSlop={10} style={[styles.x, { backgroundColor: t.chip }]}><Ionicons name="close" size={20} color={t.text} /></Pressable>
              </View>
              {ROWS.map((r, i) => <Row key={r.k} r={r} i={i} p={p} t={t} onPress={() => { light(); closeTo(r.k); }} />)}
            </Animated.View>
          </GestureDetector>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bottom: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingTop: 8 },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, paddingHorizontal: 4 },
  x: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6 },
});
