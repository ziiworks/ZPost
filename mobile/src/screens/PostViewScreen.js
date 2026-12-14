import React, { useEffect, useState, useRef, useMemo } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, useWindowDimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, cancelAnimation, Easing } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import * as haptic from '../haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useIsFocused } from '@react-navigation/native';
import PostCard from '../components/PostCard';
import { fetchPost, setLike, setRepost, deletePost } from '../posts';

/** Menampilkan satu atau beberapa postingan (dari Jelajah / profil), mulai dari yang diketuk. */
function project(v, d = 0.99) {
  'worklet';
  return ((v / 1000) * d) / (1 - d);
}

export default function PostViewScreen({ route, navigation }) {
  const { posts, index = 0, id, origin } = route.params || {};
  const { width: W, height: H } = useWindowDimensions();
  const p = useSharedValue(origin ? 0 : 1);
  const dy = useSharedValue(0);
  const closing = useRef(false);
  const EASE = Easing.bezier(0.25, 0.8, 0.25, 1);
  const t = useTheme();
  const focused = useIsFocused();
  const [activeId, setActiveId] = useState(null);
  const viewCfg = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }) => {
    const v = viewableItems.find((x) => x.item && x.item.media && x.item.media[0] && x.item.media[0].type === 'video');
    setActiveId(v ? v.item.id : null);
  }).current;
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState(posts ? posts.slice(index) : null);
  useEffect(() => {
    if (!items && id) fetchPost(id).then((p) => setItems(p ? [p] : [])).catch(() => setItems([]));
  }, []); // eslint-disable-line
  useEffect(() => {
    p.value = withTiming(1, { duration: 320, easing: EASE });
  }, []); // eslint-disable-line
  const timer = useRef(null);
  const closingSV = useSharedValue(false);
  const scrollSV = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const base = useSharedValue(0);
  const close = (v = 0) => {
    if (closing.current) return;
    closing.current = true;
    closingSV.set(true);
    haptic.light();
    if (origin) {
      p.set(withSpring(0, { duration: 300, dampingRatio: 1, overshootClamping: true }));
      dy.set(withSpring(0, { duration: 300, dampingRatio: 1, overshootClamping: true }));
    } else dy.set(withSpring(H, { duration: 300, dampingRatio: 1, velocity: v, overshootClamping: true }));
    timer.current = setTimeout(() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs')), 260);
  };
  // Dipegang lagi saat sedang menutup: batalkan penutupan, ikuti jari dari posisi saat ini.
  const ungrab = () => {
    clearTimeout(timer.current);
    closing.current = false;
  };
  useEffect(() => {
    const off = navigation.addListener('beforeRemove', (e) => {
      if (closing.current) return;
      e.preventDefault();
      close();
    });
    return off;
  }, [navigation]); // eslint-disable-line
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .manualActivation(true)
        .onTouchesDown((e) => {
          const f = e.allTouches[0];
          sx.set(f.absoluteX);
          sy.set(f.absoluteY);
        })
        .onTouchesMove((e, sm) => {
          const f = e.allTouches[0];
          const mx = f.absoluteX - sx.get();
          const my = f.absoluteY - sy.get();
          if (closingSV.get()) sm.activate();
          else if (scrollSV.get() <= 0 && (my > 10 || dy.get() > 2) && Math.abs(mx) < Math.max(my, 1)) sm.activate();
          else if (Math.abs(mx) > 12 || my < -8) sm.fail();
        })
        .onStart(() => {
          if (closingSV.get()) {
            closingSV.set(false);
            cancelAnimation(p);
            cancelAnimation(dy);
            scheduleOnRN(ungrab);
          }
          base.set(dy.get());
        })
        .onUpdate((e) => {
          const y = base.get() + e.translationY;
          dy.set(y > 0 ? y : 0);
        })
        .onEnd((e) => {
          if (dy.get() + project(e.velocityY) > 150) scheduleOnRN(close, e.velocityY);
          else {
            dy.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityY }));
            p.set(withSpring(1, { duration: 300, dampingRatio: 1 }));
          }
        }),
    [] // eslint-disable-line
  );
  const wrap = useAnimatedStyle(() => {
    const o = origin;
    const drag = Math.min(dy.value / H, 0.5);
    let sc = 1 - drag * 0.35, tx = 0, ty = dy.value, r = 0, op = 1;
    if (o) {
      const k = o.w / W;
      sc = (k + (1 - k) * p.value) * (1 - drag * 0.35);
      tx = (o.x + o.w / 2 - W / 2) * (1 - p.value);
      ty = (o.y + o.h / 2 - H / 2) * (1 - p.value) + dy.value;
      r = 14 * (1 - p.value);
      op = Math.min(1, 0.35 + p.value * 1.5);
    }
    return { opacity: op, borderRadius: r, overflow: 'hidden', transform: [{ translateX: tx }, { translateY: ty }, { scale: sc }] };
  });
  const dim = useAnimatedStyle(() => ({ opacity: Math.max(0, p.value * (1 - dy.value / (H * 0.6))) }));
  const upd = (pid, fn) => setItems((c) => c.map((p) => (p.id === pid ? fn(p) : p)));
  const onLike = async (post) => {
    const n = !post.liked;
    upd(post.id, (p) => ({ ...p, liked: n, likes: p.likes + (n ? 1 : -1) }));
    try { await setLike(post.id, n); } catch { upd(post.id, (p) => ({ ...p, liked: !n, likes: p.likes + (n ? -1 : 1) })); }
  };
  const onRepost = async (post) => {
    const n = !post.reposted;
    upd(post.id, (p) => ({ ...p, reposted: n }));
    try { await setRepost(post.id, n); } catch { upd(post.id, (p) => ({ ...p, reposted: !n })); }
  };
  const onDelete = async (post) => {
    setItems((c) => c.filter((p) => p.id !== post.id));
    try { await deletePost(post.id); } catch {}
  };
  return (
    <View style={{ flex: 1 }}>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: t.bg }, dim]} />
    <GestureDetector gesture={pan}>
    <Animated.View style={[{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }, wrap]}>
      <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }}>
        <Pressable onPress={() => close()} hitSlop={10} style={{ padding: 4 }}><Ionicons name="chevron-back" size={26} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginLeft: 6 }}>Post</Text>
      </View>
      <FlatList
        data={items || []}
        extraData={activeId + String(focused)}
        viewabilityConfig={viewCfg}
        onViewableItemsChanged={onViewable}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <PostCard post={item} onLike={onLike} onRepost={onRepost} onDelete={onDelete} active={focused && item.id === activeId} />}
        onScroll={(e) => { scrollSV.set(e.nativeEvent.contentOffset.y); }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={items === null ? <ActivityIndicator style={{ marginTop: 40 }} color={t.sub} /> : <Text style={{ color: t.sub, textAlign: 'center', marginTop: 60 }}>Post unavailable</Text>}
      />
    </Animated.View>
    </GestureDetector>
    </View>
  );
}
