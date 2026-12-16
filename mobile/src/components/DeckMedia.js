import React, { memo, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, Easing } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { parseRatio } from '../util';
import FeedVideo from './FeedVideo';

const GUTTER = 34; // sama seperti web (stack-inner margin 0 34px)

// Pose kartu — salinan persis dari cardPose() di versi web
function Card({ item, i, pos, cw, ch, radius, bg }) {
  const style = useAnimatedStyle(() => {
    const d = i - pos.value;
    const ad = Math.min(Math.abs(d), 2);
    const c = Math.min(ad, 1);
    const sg = d < 0 ? -1 : d > 0 ? 1 : 0;
    const xPct = sg * (c * 10 + Math.sin(c * Math.PI) * 38);
    return {
      opacity: ad <= 1 ? 1 : Math.max(0, 2 - ad),
      zIndex: 100 - Math.round(ad * 10),
      transform: [
        { translateX: (xPct / 100) * cw },
        { rotateZ: sg * c * 3.2 + 'deg' },
        { scale: 1 - ad * 0.085 },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, top: 0, width: cw, height: ch, borderRadius: radius, overflow: 'hidden', backgroundColor: bg },
        style,
      ]}
    >
      {item.type === 'video' ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          {item.poster ? <Image source={{ uri: item.poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          <Ionicons name="play-circle" size={56} color="#fff" />
        </View>
      ) : (
        <Image source={{ uri: item.src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={item.src} />
      )}
    </Animated.View>
  );
}

function Dot({ i, pos, color }) {
  const s = useAnimatedStyle(() => {
    const a = Math.min(Math.abs(i - pos.value), 1);
    return { width: 18 - 12 * a, opacity: 1 - 0.5 * a };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: color }, s]} />;
}

function DeckMedia({ post, width, chip = '#333', dotColor = '#888', active = false }) {
  const media = post.media;
  const n = media.length;
  const first = media[0] || {};
  let ratio = parseRatio(post.ratio, 0.8);
  if (post.ratio === 'original' && first.w && first.h) ratio = first.w / first.h;
  ratio = Math.min(Math.max(ratio, 0.55), 1.8);
  const gutter = n > 1 ? GUTTER : 14;
  const cw = width - gutter * 2;
  const ch = Math.round(cw / ratio);
  const radius = Math.max(0, Math.min(60, +post.radius || 0));

  const pos = useSharedValue(0);
  const start = useSharedValue(0);
  const solo = n === 1 && first.type === 'video';

  const gesture = useMemo(() => {
    const W = width * 0.75;
    const pan = Gesture.Pan()
      .enabled(n > 1)
      .activeOffsetX([-8, 8])
      .failOffsetY([-12, 12])
      .onBegin(() => {
        'worklet';
        start.value = Math.round(pos.value);
      })
      .onUpdate((e) => {
        'worklet';
        let p = start.value - e.translationX / W;
        if (p < 0) p *= 0.28;
        if (p > n - 1) p = n - 1 + (p - (n - 1)) * 0.28;
        pos.value = p;
      })
      .onEnd((e) => {
        'worklet';
        const v = -e.velocityX / W;
        let t = Math.round(pos.value + v * 0.18);
        t = Math.max(0, Math.min(n - 1, Math.max(start.value - 1, Math.min(start.value + 1, t))));
        pos.value = withSpring(t, { stiffness: 210, damping: 29, mass: 1, velocity: v, overshootClamping: true });
      });
    const tap = Gesture.Tap()
      .maxDuration(250)
      .runOnJS(false)
      .onEnd((_e, ok) => {
        'worklet';
        if (!ok || n < 2) return;
        const cur = Math.round(pos.value);
        const next = (cur + 1) % n;
        pos.value = withTiming(next, { duration: 460, easing: Easing.out(Easing.cubic) });
      });
    return Gesture.Exclusive(pan, tap);
  }, [n, width]); // eslint-disable-line

  if (solo) {
    return (
      <View style={{ width, alignItems: 'center', paddingVertical: 6 }}>
        <View style={{ borderRadius: radius, overflow: 'hidden' }}>
          <FeedVideo uri={first.src} poster={first.poster} width={radius ? width - 28 : width} height={Math.round((radius ? width - 28 : width) / ratio)} active={active} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ width, alignItems: 'center' }}>
      <GestureDetector gesture={gesture}>
        <View style={{ width, height: ch + 12, paddingHorizontal: gutter, paddingVertical: 6 }}>
          <View style={{ width: cw, height: ch }}>
            {media.map((m, i) => (
              <Card key={(m.src || '') + i} item={m} i={i} pos={pos} cw={cw} ch={ch} radius={radius} bg={chip} />
            ))}
          </View>
        </View>
      </GestureDetector>
      {n > 1 ? (
        <View style={styles.dots}>
          {media.map((_, i) => (
            <View key={i} style={{ marginHorizontal: 2.5 }}>
              <Dot i={i} pos={pos} color={dotColor} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', marginTop: 8, height: 6, alignItems: 'center' },
  dot: { height: 6, borderRadius: 3 },
});

export default memo(DeckMedia);
