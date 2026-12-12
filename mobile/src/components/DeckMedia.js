import React, { memo, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { parseRatio } from '../util';

const PEEK = 18;

function Card({ item, i, pos, cw, ch, radius, bg }) {
  const style = useAnimatedStyle(() => {
    const d = i - pos.value;
    const behind = Math.min(Math.max(d, 0), 2);
    let x = 0;
    let rot = 0;
    let op = 1;
    let z = 50 - behind * 10;
    if (d < 0) {
      // kartu yang sudah digeser: ikut jari lalu keluar
      x = d * (cw + PEEK + 24);
      rot = d * 7;
      z = 100;
      op = d < -1.05 ? 0 : 1;
    } else {
      x = Math.min(d, 1) * PEEK + Math.max(Math.min(d - 1, 1), 0) * PEEK * 0.6;
      rot = Math.min(d, 1) * 2.5;
      op = d > 2.2 ? 0 : 1;
    }
    return {
      opacity: op,
      zIndex: z,
      transform: [{ translateX: x }, { rotateZ: rot + 'deg' }, { scale: 1 - 0.035 * behind }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: cw, height: ch, borderRadius: radius, overflow: 'hidden', backgroundColor: bg }, style]}>
      {item.type === 'video' ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          {item.poster ? <Image source={{ uri: item.poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          <Ionicons name="play-circle" size={56} color="#fff" />
        </View>
      ) : (
        <Image source={{ uri: item.src }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} cachePolicy="memory-disk" recyclingKey={item.src} />
      )}
    </Animated.View>
  );
}

function Dot({ i, pos }) {
  const s = useAnimatedStyle(() => {
    const a = Math.min(Math.abs(i - pos.value), 1);
    return { width: 16 - 10 * a, opacity: 1 - 0.55 * a };
  });
  return <Animated.View style={[styles.dot, s]} />;
}

function DeckMedia({ post, width, onLike, dotColor = '#888', chip = '#333' }) {
  const media = post.media;
  const n = media.length;
  const first = media[0] || {};
  let ratio = parseRatio(post.ratio, 0.8);
  if (post.ratio === 'original' && first.w && first.h) ratio = first.w / first.h;
  ratio = Math.min(Math.max(ratio, 0.55), 1.8);
  const gutter = n > 1 ? PEEK + 2 : 0;
  const cw = width - gutter * 2;
  const ch = Math.round(cw / ratio);
  const radius = typeof post.radius === 'number' ? post.radius : 22;

  const pos = useSharedValue(0);
  const start = useSharedValue(0);
  const pop = useSharedValue(0);

  const likeRef = useRef({ post, onLike });
  likeRef.current = { post, onLike };

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .enabled(n > 1)
      .activeOffsetX([-12, 12])
      .failOffsetY([-16, 16])
      .onBegin(() => {
        'worklet';
        start.value = pos.value;
      })
      .onUpdate((e) => {
        'worklet';
        const p = start.value - e.translationX / cw;
        pos.value = Math.max(-0.2, Math.min(n - 1 + 0.2, p));
      })
      .onEnd((e) => {
        'worklet';
        let t = Math.round(pos.value - (e.velocityX / cw) * 0.22);
        t = Math.max(0, Math.min(n - 1, t));
        pos.value = withSpring(t, { damping: 24, stiffness: 220, mass: 0.9 });
      });
    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .runOnJS(true)
      .onEnd((_e, ok) => {
        if (!ok) return;
        pop.value = 0;
        pop.value = withSequence(withSpring(1, { damping: 9, stiffness: 220 }), withDelay(350, withTiming(0, { duration: 220 })));
        const c = likeRef.current;
        if (!c.post.liked && c.onLike) c.onLike(c.post);
      });
    return Gesture.Race(pan, doubleTap);
  }, [n, cw]); // eslint-disable-line
  const heart = useAnimatedStyle(() => ({ opacity: pop.value, transform: [{ scale: 0.4 + pop.value * 0.9 }] }));

  return (
    <View style={{ width, alignItems: 'center' }}>
      <GestureDetector gesture={gesture}>
        <View style={{ width, height: ch, paddingHorizontal: gutter }}>
          <View style={{ width: cw, height: ch }}>
            {media.map((m, i) => (
              <Card key={(m.src || '') + i} item={m} i={i} pos={pos} cw={cw} ch={ch} radius={radius} bg={chip} />
            ))}
            <Animated.View pointerEvents="none" style={[styles.heart, heart]}>
              <Ionicons name="heart" size={96} color="#fff" style={{ textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 12 }} />
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
      {n > 1 ? (
        <View style={styles.dots}>
          {media.map((_, i) => (
            <View key={i} style={{ marginHorizontal: 2 }}>
              <Dot i={i} pos={pos} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', marginTop: 10, height: 6, alignItems: 'center' },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#8a8a93' },
  heart: { position: 'absolute', zIndex: 999, left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});

export default memo(DeckMedia);
