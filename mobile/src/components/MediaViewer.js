import React, { useRef, useCallback } from 'react';
import { Modal, View, FlatList, StyleSheet, useWindowDimensions, Pressable } from 'react-native';
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, interpolate, Easing } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const EASE = { duration: 200, easing: Easing.out(Easing.cubic) };

function VideoPage({ uri, W, H }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = false; p.play(); });
  return <VideoView player={player} style={{ width: W, height: H }} contentFit="contain" nativeControls />;
}

function Page({ item, W, H, drag, onClose }) {
  const scale = useSharedValue(1);
  const start = useSharedValue(1);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const bx = useSharedValue(0);
  const by = useSharedValue(0);
  const t0x = useSharedValue(0);
  const t0y = useSharedValue(0);
  const isVideo = item.type === 'video';

  const pinch = Gesture.Pinch()
    .onStart(() => { start.set(scale.get()); })
    .onUpdate((e) => { scale.set(Math.min(5, Math.max(1, start.get() * e.scale))); })
    .onEnd(() => {
      if (scale.get() < 1.05) { scale.set(withTiming(1, EASE)); sx.set(withTiming(0, EASE)); sy.set(withTiming(0, EASE)); }
    });
  const pan = Gesture.Pan()
    .manualActivation(true)
    .onTouchesDown((e) => { t0x.set(e.allTouches[0].absoluteX); t0y.set(e.allTouches[0].absoluteY); })
    .onTouchesMove((e, sm) => {
      const dx = e.allTouches[0].absoluteX - t0x.get();
      const dy = e.allTouches[0].absoluteY - t0y.get();
      if (scale.get() > 1.02) sm.activate();
      else if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) sm.activate();
      else if (Math.abs(dx) > 10) sm.fail();
    })
    .onStart(() => { bx.set(sx.get()); by.set(sy.get()); })
    .onUpdate((e) => {
      if (scale.get() > 1.02) { sx.set(bx.get() + e.translationX); sy.set(by.get() + e.translationY); }
      else { sy.set(e.translationY); drag.set(e.translationY); }
    })
    .onEnd((e) => {
      if (scale.get() > 1.02) return;
      if (Math.abs(e.translationY) + Math.abs(e.velocityY) * 0.15 > 150) {
        sy.set(withTiming(e.translationY > 0 ? H : -H, { duration: 220 }, (f) => { if (f) scheduleOnRN(onClose); }));
      } else {
        sy.set(withTiming(0, EASE)); drag.set(withTiming(0, EASE));
      }
    });
  const dbl = Gesture.Tap().numberOfTaps(2).onEnd(() => {
    if (scale.get() > 1.02) { scale.set(withTiming(1, EASE)); sx.set(withTiming(0, EASE)); sy.set(withTiming(0, EASE)); }
    else scale.set(withTiming(2.5, EASE));
  });
  const gesture = Gesture.Exclusive(dbl, Gesture.Simultaneous(pinch, pan));
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: sx.get() }, { translateY: sy.get() }, { scale: scale.get() }] }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[{ width: W, height: H, alignItems: 'center', justifyContent: 'center' }, st]}>
        {isVideo ? <VideoPage uri={item.uri} W={W} H={H} /> : <Image source={{ uri: item.uri }} style={{ width: W, height: H }} contentFit="contain" />}
      </Animated.View>
    </GestureDetector>
  );
}

/** Penampil layar penuh: geser kiri/kanan, cubit & ketuk dua kali untuk zoom, tarik turun untuk menutup. */
export default function MediaViewer({ items, index = 0, onClose }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const drag = useSharedValue(0);
  const bg = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(drag.get()), [0, 300], [1, 0.25], 'clamp') }));
  const render = useCallback(({ item }) => <Page item={item} W={W} H={H} drag={drag} onClose={onClose} />, [W, H]); // eslint-disable-line
  if (!items || !items.length) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, bg]} />
        <FlatList
          data={items}
          keyExtractor={(x, i) => x.uri + i}
          renderItem={render}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(index, items.length - 1)}
          getItemLayout={(_, i) => ({ length: W, offset: W * i, index: i })}
          windowSize={3}
        />
        <Pressable onPress={onClose} hitSlop={12} style={[styles.x, { top: insets.top + 10 }]}><Ionicons name="close" size={22} color="#fff" /></Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  x: { position: 'absolute', left: 14, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
});
