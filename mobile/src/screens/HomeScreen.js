import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import PostCard from '../components/PostCard';
import { fetchFeed, setLike } from '../posts';
import { onFeedChanged } from '../events';

export default function HomeScreen({ navigation }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('art');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [end, setEnd] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);

  const load = useCallback(async (reset) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const before = !reset && items.length ? items[items.length - 1].createdAt : undefined;
      const r = await fetchFeed({ before });
      setItems((cur) => {
        const base = reset ? [] : cur;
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
  }, [items]);

  useEffect(() => { load(true); }, []); // eslint-disable-line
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

  const now = Date.now();
  const data = items.filter((p) => (!p.expiresAt || p.expiresAt > now) && (tab === 'art' ? p.type === 'art' : p.type !== 'art'));

  const renderItem = useCallback(({ item }) => <PostCard post={item} onLike={onLike} />, [onLike]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10 }}>
        <View style={[styles.seg, { backgroundColor: t.chip }]}>
          {[['art', 'Photo'], ['diary', 'Diary']].map(([k, label]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[styles.segItem, tab === k && { backgroundColor: t.card }]}>
              <Text style={{ color: tab === k ? t.text : t.sub, fontWeight: '700' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={t.sub} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 130, paddingTop: 4 }}
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={7}
          removeClippedSubviews
          onEndReachedThreshold={0.8}
          onEndReached={() => { if (!end && !busy.current) load(false); }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={t.sub} />}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 30 }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 17 }}>{error ? 'Could not load' : 'Nothing here yet'}</Text>
              <Text style={{ color: t.sub, marginTop: 6, textAlign: 'center' }}>{error || (tab === 'art' ? 'Post a photo with the + button.' : 'No diary entries yet.')}</Text>
            </View>
          }
          ListFooterComponent={!end && data.length ? <ActivityIndicator style={{ marginVertical: 18 }} color={t.sub} /> : null}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', borderRadius: 16, padding: 4 },
  segItem: { flex: 1, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
