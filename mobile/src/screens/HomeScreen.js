import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {View, Text, TextInput, FlatList, RefreshControl, ActivityIndicator, StyleSheet} from 'react-native';
import Pressable from '../components/Press';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import PostCard from '../components/PostCard';
import RefreshLogo from '../components/RefreshLogo';
import { SkeletonFeed } from '../components/Skeleton';
import Segmented from '../components/Segmented';
import { fetchFeed, setLike, setRepost, deletePost } from '../posts';
import { onFeedChanged } from '../events';
import { stripHtml } from '../util';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import StoriesRow from '../components/StoriesRow';
import { fetchStoryGroups } from '../stories';
import { useActivityDot } from '../unread';
import RefreshLogo from '../components/RefreshLogo';
import { SkeletonFeed } from '../components/Skeleton';

export default function HomeScreen() {
  const t = useTheme();
  const [activeId, setActiveId] = useState(null);
  const viewCfg = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }) => {
    const v = viewableItems.find((x) => x.item && x.item.media && x.item.media[0] && x.item.media[0].type === 'video');
    setActiveId(v ? v.item.id : null);
  }).current;
  const nav = useNavigation();
  const focused = useIsFocused();
  const dot = useActivityDot(focused);
  const [groups, setGroups] = useState([]);
  useEffect(() => { if (focused) fetchStoryGroups().then(setGroups).catch(() => {}); }, [focused]);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('art');
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [end, setEnd] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const itemsRef = useRef([]);
  itemsRef.current = items;

  const load = useCallback(async (reset) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const cur = itemsRef.current;
      const before = !reset && cur.length ? cur[cur.length - 1].createdAt : undefined;
      const r = await fetchFeed({ before });
      setItems((prev) => {
        const base = reset ? [] : prev;
        const seen = new Set(base.map((p) => p.id));
        return [...base, ...r.items.filter((p) => !seen.has(p.id))];
      });
      setEnd(r.end);
      setError('');
    } catch (e) {
      setError(e.message || 'Failed to load');
    }
    busy.current = false;
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(true); }, [load]);
  useEffect(() => onFeedChanged(() => load(true)), [load]);

  const onLike = useCallback(async (post) => {
    const next = !post.liked;
    setItems((cur) => cur.map((p) => (p.id === post.id ? { ...p, liked: next, likes: p.likes + (next ? 1 : -1) } : p)));
    try {
      await setLike(post.id, next);
    } catch {
      setItems((cur) => cur.map((p) => (p.id === post.id ? { ...p, liked: !next, likes: p.likes + (next ? -1 : 1) } : p)));
    }
  }, []);

  const onRepost = useCallback(async (post) => {
    const next = !post.reposted;
    setItems((cur) => cur.map((p) => (p.id === post.id ? { ...p, reposted: next } : p)));
    try { await setRepost(post.id, next); } catch { setItems((cur) => cur.map((p) => (p.id === post.id ? { ...p, reposted: !next } : p))); }
  }, []);
  const onDelete = useCallback(async (post) => {
    setItems((cur) => cur.filter((p) => p.id !== post.id));
    try { await deletePost(post.id); } catch { load(true); }
  }, [load]);

  const data = useMemo(() => {
    const now = Date.now();
    const s = q.trim().toLowerCase();
    return items.filter((p) => {
      if (p.expiresAt && p.expiresAt <= now) return false;
      if (tab === 'art' ? p.type !== 'art' : p.type === 'art') return false;
      if (!s) return true;
      return (p.name + ' ' + p.handle + ' ' + stripHtml(p.text)).toLowerCase().includes(s);
    });
  }, [items, tab, q]);

  const renderItem = useCallback(({ item, index }) => <PostCard post={item} onLike={onLike} onRepost={onRepost} onDelete={onDelete} enter={index < 3 ? index + 1 : 0} active={focused && item.id === activeId} />, [onLike, onRepost, onDelete, focused, activeId]);

  const header = (
    <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={[styles.search, { backgroundColor: t.chip, flex: 1 }]}>
          <Ionicons name="search" size={20} color={t.sub} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search artworks, diary, or accounts"
            placeholderTextColor={t.sub}
            style={{ flex: 1, marginLeft: 10, color: t.text, fontSize: 15.5, paddingVertical: 0 }}
            returnKeyType="search"
            autoCorrect={false}
          />
          {q ? <Ionicons name="close-circle" size={20} color={t.sub} onPress={() => setQ('')} /> : null}
        </View>
        <Pressable onPress={() => nav.navigate('Activity')} hitSlop={8} style={[styles.bell, { backgroundColor: t.chip }]}>
          <Ionicons name="notifications-outline" size={22} color={t.text} />
          {dot ? <View style={styles.dot} /> : null}
        </Pressable>
      </View>
      {!q ? <View style={{ marginHorizontal: -16, marginTop: 12 }}><StoriesRow groups={groups} /></View> : null}
      <Segmented items={[['art', 'Photo'], ['diary', 'Diary']]} value={tab} onChange={setTab} style={{ marginTop: 12 }} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={loading ? [] : data}
        extraData={activeId + String(focused)}
        viewabilityConfig={viewCfg}
        onViewableItemsChanged={onViewable}
        keyExtractor={(p) => p.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 130 }}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        updateCellsBatchingPeriod={60}
        windowSize={5}
        onEndReachedThreshold={0.8}
        onEndReached={() => { if (!end && !busy.current && !q) load(false); }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} colors={['transparent']} tintColor="transparent" progressBackgroundColor="transparent" progressViewOffset={insets.top} />}
        ListEmptyComponent={
          loading ? (
            <SkeletonFeed />
          ) : (
            <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 30 }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 17 }}>{error ? 'Could not load' : 'Nothing here yet'}</Text>
              <Text style={{ color: t.sub, marginTop: 6, textAlign: 'center' }}>
                {error || (q ? 'No results.' : tab === 'art' ? 'Post a photo with the + button.' : 'No diary entries yet.')}
              </Text>
            </View>
          )
        }
        ListFooterComponent={!end && data.length && !q ? <ActivityIndicator style={{ marginVertical: 18 }} color={t.sub} /> : null}
      />
      <RefreshLogo refreshing={refreshing} top={insets.top} />
    </View>
  );
}

const styles = StyleSheet.create({
  bell: { width: 50, height: 50, borderRadius: 25, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 12, right: 13, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF3B5C' },
  search: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 25, paddingHorizontal: 16 },
});
