import React, { useEffect, useState, useRef, useMemo } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, useWindowDimensions, Vibration } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import PostCard from '../components/PostCard';
import { fetchPost, setLike, setRepost, deletePost } from '../posts';

/** Menampilkan satu atau beberapa postingan (dari Jelajah / profil), mulai dari yang diketuk. */
export default function PostViewScreen({ route, navigation }) {
  const { posts, index = 0, id, origin } = route.params || {};
  const { width: W, height: H } = useWindowDimensions();
  const p = useSharedValue(origin ? 0 : 1);
  const dy = useSharedValue(0);
  const scrollY = useRef(0);
  const closing = useRef(false);
  const EASE = Easing.bezier(0.25, 0.8, 0.25, 1);
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState(posts ? posts.slice(index) : null);
  useEffect(() => {
    if (!items && id) fetchPost(id).then((p) => setItems(p ? [p] : [])).catch(() => setItems([]));
  }, []); // eslint-disable-line
  useEffect(() => {
    p.value = withTiming(1, { duration: 320, easing: EASE });
  }, []); // eslint-disable-line
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (origin) p.value = withTiming(0, { duration: 260, easing: EASE });
    else dy.value = withTiming(H, { duration: 240, easing: EASE });
    setTimeout(() => navigation.goBack(), origin ? 250 : 230);
  };
  useEffect(() => {
    const off = navigation.addListener('beforeRemove', (e) => {
      if (closing.current) return;
      e.preventDefault();
      close();
    });
    return off;
  }, [navigation]); // eslint-disable-line
  const pan = useMemo(() => {
    let sx = 0, sy = 0;
    return Gesture.Pan()
      .runOnJS(true)
      .manualActivation(true)
      .onTouchesDown((e) => { const f = e.allTouches[0]; sx = f.absoluteX; sy = f.absoluteY; })
      .onTouchesMove((e, sm) => {
        const f = e.allTouches[0];
        const mx = f.absoluteX - sx, my = f.absoluteY - sy;
        if (scrollY.current <= 0 && my > 12 && Math.abs(mx) < my) sm.activate();
        else if (Math.abs(mx) > 12 || my < -8) sm.fail();
      })
      .onUpdate((e) => { dy.value = Math.max(0, e.translationY); })
      .onEnd((e) => {
        if (e.translationY > 120 || e.velocityY > 900) { Vibration.vibrate(8); close(); }
        else dy.value = withTiming(0, { duration: 220, easing: EASE });
      });
  }, []); // eslint-disable-line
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
        <Pressable onPress={close} hitSlop={10} style={{ padding: 4 }}><Ionicons name="chevron-back" size={26} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginLeft: 6 }}>Post</Text>
      </View>
      <FlatList
        data={items || []}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <PostCard post={item} onLike={onLike} onRepost={onRepost} onDelete={onDelete} />}
        onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={items === null ? <ActivityIndicator style={{ marginTop: 40 }} color={t.sub} /> : <Text style={{ color: t.sub, textAlign: 'center', marginTop: 60 }}>Post unavailable</Text>}
      />
    </Animated.View>
    </GestureDetector>
    </View>
  );
}
