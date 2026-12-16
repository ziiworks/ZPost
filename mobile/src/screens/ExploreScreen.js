import Thumb from '../components/Thumb';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {View, Text, TextInput, FlatList, ActivityIndicator, RefreshControl, useWindowDimensions, StyleSheet} from 'react-native';
import Pressable from '../components/Press';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import Avatar from '../components/Avatar';
import { fetchExplore } from '../posts';
import { searchProfiles } from '../dm';
import RefreshLogo from '../components/RefreshLogo';
import { SkeletonGrid } from '../components/Skeleton';

export default function ExploreScreen() {
  const t = useTheme();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - 4) / 3);
  const [items, setItems] = useState([]);
  const [end, setEnd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [people, setPeople] = useState([]);
  const busy = useRef(false);
  const ref = useRef([]);
  ref.current = items;

  const load = useCallback(async (reset) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const cur = ref.current;
      const r = await fetchExplore({ before: !reset && cur.length ? cur[cur.length - 1].createdAt : undefined });
      setItems((p) => { const base = reset ? [] : p; const seen = new Set(base.map((x) => x.id)); return [...base, ...r.items.filter((x) => !seen.has(x.id) && x.media.some((m) => m.type === 'image'))]; });
      setEnd(r.end);
    } catch {}
    busy.current = false; setLoading(false); setRefreshing(false);
  }, []);
  useEffect(() => { load(true); }, [load]);
  useEffect(() => {
    if (!q.trim()) return setPeople([]);
    const id = setTimeout(() => searchProfiles(q).then(setPeople), 250);
    return () => clearTimeout(id);
  }, [q]);

  const text = q.trim().toLowerCase();
  const shown = text ? items.filter((p) => ((p.detail && p.detail.title) || '').toLowerCase().includes(text) || p.text.toLowerCase().includes(text) || p.name.toLowerCase().includes(text)) : items;

  const header = (
    <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 10 }}>
      <Text style={{ color: t.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.8, marginBottom: 12 }}>Explore</Text>
      <View style={[styles.search, { backgroundColor: t.chip }]}>
        <Ionicons name="search" size={20} color={t.sub} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search artworks or accounts" placeholderTextColor={t.sub} style={{ flex: 1, marginLeft: 10, color: t.text, fontSize: 15.5, paddingVertical: 0 }} autoCorrect={false} autoCapitalize="none" />
        {q ? <Ionicons name="close-circle" size={20} color={t.sub} onPress={() => setQ('')} /> : null}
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
    <View style={{ flex: 1 }}>
    <FlatList
      style={{ flex: 1, backgroundColor: t.bg }}
      data={loading ? [] : shown}
      keyExtractor={(p) => p.id}
      numColumns={3}
      ListHeaderComponent={header}
      columnWrapperStyle={{ paddingHorizontal: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 130 }}
      onEndReachedThreshold={0.8}
      onEndReached={() => { if (!end && !text) load(false); }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} colors={['transparent']} tintColor="transparent" progressBackgroundColor="transparent" progressViewOffset={insets.top} />}
      renderItem={({ item, index }) => {
        const m = item.media.find((x) => x.type === 'image');
        return (
          <Thumb onOpen={(origin) => nav.navigate('PostView', { posts: shown, index, origin })} style={{ width: cell, height: Math.round(cell * 1.25), margin: 1, backgroundColor: t.chip }}>
            <Image source={{ uri: m.src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={m.src} />
            {item.media.length > 1 ? <View style={styles.multi} /> : null}
          </Thumb>
        );
      }}
      ListEmptyComponent={loading ? <SkeletonGrid /> : <Text style={{ color: t.sub, textAlign: 'center', marginTop: 50 }}>Nothing to show</Text>}
    />
    <RefreshLogo refreshing={refreshing} top={insets.top} />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 25, paddingHorizontal: 16 },
  multi: { position: 'absolute', top: 6, right: 6, width: 14, height: 14, borderRadius: 4, borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(0,0,0,0.3)' },
});
