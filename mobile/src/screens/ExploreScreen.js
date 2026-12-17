import Thumb from '../components/Thumb';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {View, Text, TextInput, FlatList, ActivityIndicator, useWindowDimensions, StyleSheet} from 'react-native';
import Pressable from '../components/Press';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import Avatar from '../components/Avatar';
import { fetchExplore } from '../posts';
import { searchProfiles } from '../dm';
import PullList from '../components/PullList';
import { SkeletonGrid } from '../components/Skeleton';
import Segmented from '../components/Segmented';
import ProfileTile from '../components/ProfileTile';

export default function ExploreScreen() {
  const t = useTheme();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - 3 * 4) / 3);
  const [tab, setTab] = useState('photo');
  const [sale, setSale] = useState(false);
  const [collab, setCollab] = useState(false);
  const [top, setTop] = useState(false);
  const [items, setItems] = useState([]);
  const [end, setEnd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [people, setPeople] = useState([]);
  const busy = useRef(false);
  const ref = useRef([]);
  ref.current = items;
  const tabRef = useRef('photo');
  tabRef.current = tab;

  const load = useCallback(async (reset) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const cur = ref.current;
      const r = await fetchExplore({ type: tabRef.current === 'diary' ? 'diary' : 'art', before: !reset && cur.length ? cur[cur.length - 1].createdAt : undefined });
      setItems((p) => { const base = reset ? [] : p; const seen = new Set(base.map((x) => x.id)); return [...base, ...r.items.filter((x) => !seen.has(x.id))]; });
      setEnd(r.end);
    } catch {}
    busy.current = false; setLoading(false); setRefreshing(false);
  }, []);
  useEffect(() => { if (tab === 'diary' || ref.current.some((x) => x.type === 'diary')) { setItems([]); setLoading(true); busy.current = false; } load(true); }, [load, tab === 'diary']); // eslint-disable-line
  useEffect(() => {
    if (!q.trim()) return setPeople([]);
    const id = setTimeout(() => searchProfiles(q).then(setPeople), 250);
    return () => clearTimeout(id);
  }, [q]);

  const text = q.trim().toLowerCase();
  const isVid = (p) => p.type === 'art' && p.media[0] && p.media[0].type === 'video';
  let shown = items.filter((p) => (tab === 'diary' ? p.type === 'diary' : tab === 'video' ? isVid(p) : p.type === 'art' && !isVid(p) && p.media.some((m) => m.type === 'image')));
  if (sale) shown = shown.filter((p) => p.forSale || p.buyLabel || p.buyLink);
  if (collab) shown = shown.filter((p) => p.collabs && p.collabs.length);
  if (text) shown = shown.filter((p) => ((p.detail && p.detail.title) || '').toLowerCase().includes(text) || p.text.toLowerCase().includes(text) || p.name.toLowerCase().includes(text));
  if (top) shown = shown.slice().sort((a, b) => b.likes - a.likes);

  const header = (
    <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 10 }}>
      <Text style={{ color: t.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.8, marginBottom: 12 }}>Explore</Text>
      <View style={[styles.search, { backgroundColor: t.chip }]}>
        <Ionicons name="search" size={20} color={t.sub} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search artworks or accounts" placeholderTextColor={t.sub} style={{ flex: 1, marginLeft: 10, color: t.text, fontSize: 15.5, paddingVertical: 0 }} autoCorrect={false} autoCapitalize="none" />
        {q ? <Ionicons name="close-circle" size={20} color={t.sub} onPress={() => setQ('')} /> : null}
      </View>
      <Segmented items={[['photo', 'Photo'], ['video', 'Video'], ['diary', 'Diary']]} value={tab} onChange={setTab} style={{ marginTop: 12 }} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {(tab === 'diary' ? [['top', 'Most liked', top, setTop]] : [['sale', 'For sale', sale, setSale], ['collab', 'Collab', collab, setCollab], ['top', 'Most liked', top, setTop]]).map(([k, l, on, set]) => (
          <Pressable key={k} onPress={() => set(!on)} style={{ height: 34, paddingHorizontal: 14, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.accent : t.chip }}>
            <Text style={{ color: on ? t.onAccent : t.text, fontWeight: '700', fontSize: 13 }}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {people.length ? (
        <View style={{ marginTop: 12 }}>
          {people.slice(0, 5).map((p) => (
            <Pressable key={p.uid} onPress={() => nav.navigate('UserProfile', { uid: p.uid })} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7 }}>
              <Avatar uri={p.avatar} name={p.name} size={42} />
              <View style={{ marginLeft: 12 }}>
                <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>{p.name}</Text>
                <Text style={{ color: t.sub, fontSize: 12.5 }}>@{p.handle}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
    <PullList refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }}
      style={{ flex: 1, backgroundColor: t.bg }}
      data={loading ? [] : shown}
      keyExtractor={(p) => p.id}
      numColumns={3}
      ListHeaderComponent={header}
      columnWrapperStyle={{ paddingHorizontal: 1.5 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 130 }}
      onEndReachedThreshold={0.8}
      onEndReached={() => { if (!end && !text) load(false); }}
      renderItem={({ item, index }) => <View style={{ margin: 1.5 }}><ProfileTile item={item} width={cell} onOpen={(origin) => nav.navigate('PostView', { posts: shown, index, origin })} /></View>}
      ListEmptyComponent={loading ? <SkeletonGrid /> : <Text style={{ color: t.sub, textAlign: 'center', marginTop: 50 }}>Nothing to show</Text>}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 25, paddingHorizontal: 16 },
  multi: { position: 'absolute', top: 6, right: 6, width: 14, height: 14, borderRadius: 4, borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(0,0,0,0.3)' },
});
