import React, { useState, useEffect } from 'react';
import { Modal, View, Text, Pressable, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImageManipulator from 'expo-image-manipulator';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { light } from '../haptics';

const MAXD = 1800;
const SPR = { duration: 260, dampingRatio: 1, overshootClamping: true };

/** Editor foto: potong (geser + cubit), putar 90° dan cermin. `aspect` = lebar/tinggi bingkai. */
export default function ImageEditor({ visible, asset, aspect = 1, title = 'Edit photo', onDone, onCancel }) {
  const insets = useSafeAreaInsets();
  const { width: SW, height: SH } = useWindowDimensions();
  const [cur, setCur] = useState(null); // { uri, w, h }
  const [busy, setBusy] = useState(false);
  const fw = Math.min(SW - 32, (SH * 0.55) * aspect), fh = fw / aspect;
  const tx = useSharedValue(0), ty = useSharedValue(0), k = useSharedValue(1);
  const stx = useSharedValue(0), sty = useSharedValue(0), sk = useSharedValue(1);

  useEffect(() => {
    if (!visible || !asset) return;
    tx.set(0); ty.set(0); k.set(1);
    // perkecil dulu supaya putar/cermin cepat di HP kelas bawah
    ImageManipulator.manipulateAsync(asset.uri, [{ resize: (asset.width || 0) >= (asset.height || 0) ? { width: Math.min(MAXD, asset.width || MAXD) } : { height: Math.min(MAXD, asset.height || MAXD) } }], { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG })
      .then((r) => setCur({ uri: r.uri, w: r.width, h: r.height }))
      .catch(() => setCur({ uri: asset.uri, w: asset.width || 1000, h: asset.height || 1000 }));
  }, [visible, asset]); // eslint-disable-line

  const iw = cur ? cur.w : 1, ih = cur ? cur.h : 1;
  const s0 = Math.max(fw / iw, fh / ih);
  const bw = iw * s0, bh = ih * s0;

  const clamp = (x, y, z) => {
    'worklet';
    const mx = Math.max(0, (bw * z - fw) / 2), my = Math.max(0, (bh * z - fh) / 2);
    return [Math.max(-mx, Math.min(mx, x)), Math.max(-my, Math.min(my, y))];
  };
  const pan = Gesture.Pan()
    .onBegin(() => { stx.set(tx.get()); sty.set(ty.get()); })
    .onUpdate((e) => { const [x, y] = clamp(stx.get() + e.translationX, sty.get() + e.translationY, k.get()); tx.set(x); ty.set(y); });
  const pinch = Gesture.Pinch()
    .onBegin(() => { sk.set(k.get()); })
    .onUpdate((e) => {
      const z = Math.max(1, Math.min(5, sk.get() * e.scale));
      k.set(z);
      const [x, y] = clamp(tx.get(), ty.get(), z); tx.set(x); ty.set(y);
    });
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: k.get() }] }));

  async function op(action) {
    if (!cur || busy) return;
    light();
    setBusy(true);
    try {
      const r = await ImageManipulator.manipulateAsync(cur.uri, [action], { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG });
      tx.set(0); ty.set(0); k.set(1);
      setCur({ uri: r.uri, w: r.width, h: r.height });
    } catch {}
    setBusy(false);
  }
  async function done() {
    if (!cur) return;
    setBusy(true);
    try {
      const S = s0 * k.get();
      const cw = fw / S, ch = fh / S;
      const ox = Math.max(0, Math.min(iw - cw, (iw * S / 2 - fw / 2 - tx.get()) / S));
      const oy = Math.max(0, Math.min(ih - ch, (ih * S / 2 - fh / 2 - ty.get()) / S));
      const outW = Math.min(1600, Math.round(cw));
      const r = await ImageManipulator.manipulateAsync(
        cur.uri,
        [{ crop: { originX: Math.round(ox), originY: Math.round(oy), width: Math.round(cw), height: Math.round(ch) } }, { resize: { width: outW } }],
        { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
      );
      onDone({ uri: r.uri, width: r.width, height: r.height, mimeType: 'image/jpeg' });
    } catch (e) { setBusy(false); return; }
    setBusy(false);
  }

  return (
    <Modal visible={!!visible} animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={styles.top}>
          <Pressable onPress={onCancel} hitSlop={12}><Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Cancel</Text></Pressable>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{title}</Text>
          <Pressable onPress={done} disabled={busy || !cur} hitSlop={12}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>Done</Text>}</Pressable>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
            <View style={{ width: fw, height: fh, overflow: 'hidden', backgroundColor: '#111' }}>
              {cur ? (
                <Animated.View style={[{ position: 'absolute', left: (fw - bw) / 2, top: (fh - bh) / 2, width: bw, height: bh }, st]}>
                  <Image source={{ uri: cur.uri }} style={{ width: bw, height: bh }} contentFit="fill" />
                </Animated.View>
              ) : <ActivityIndicator color="#fff" style={{ marginTop: fh / 2 }} />}
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' }]} />
            </View>
          </GestureDetector>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 12 }}>Drag to move, pinch to zoom</Text>
        </View>
        <View style={styles.tools}>
          <Tool icon="arrow-undo" label="Rotate left" onPress={() => op({ rotate: -90 })} />
          <Tool icon="arrow-redo" label="Rotate right" onPress={() => op({ rotate: 90 })} />
          <Tool icon="swap-horizontal" label="Mirror" onPress={() => op({ flip: ImageManipulator.FlipType.Horizontal })} />
          <Tool icon="refresh" label="Reset" onPress={() => { tx.set(withSpring(0, SPR)); ty.set(withSpring(0, SPR)); k.set(withSpring(1, SPR)); }} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function Tool({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center', width: 76, paddingVertical: 8 }}>
      <Ionicons name={icon} size={24} color="#fff" />
      <Text style={{ color: '#fff', fontSize: 11.5, marginTop: 4, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 52 },
  tools: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 8 },
});
