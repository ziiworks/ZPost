import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, FlatList, Pressable, useWindowDimensions, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import Avatar from '../components/Avatar';
import Segmented from '../components/Segmented';
import { fetchUserPosts } from '../posts';
import { onFeedChanged } from '../events';
import { stripHtml } from '../util';

function Stat({ n, label }) {
  const t = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: t.card }]}>
      <Text style={{ color: t.text, fontWeight: '800', fontSize: 20 }}>{n}</Text>
      <Text style={{ color: t.sub, fontSize: 12.5, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { uid, profile, signOut } = useAuth();
  const [posts, setPosts] = useState([]);
  const [filter, setFilter] = useState('all');
  const cell = Math.floor((width - 4) / 3);

  const load = useCallback(async () => {
    if (!uid) return;
    try {
      setPosts(await fetchUserPosts(uid));
    } catch {}
  }, [uid]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onFeedChanged(load), [load]);

  const totalLikes = useMemo(() => posts.reduce((a, p) => a + p.likes, 0), [posts]);
  const data = useMemo(
    () => posts.filter((p) => (filter === 'all' ? true : filter === 'art' ? p.type === 'art' : p.type !== 'art')),
    [posts, filter]
  );

  const header = (
    <View>
      <View style={{ height: 150 + insets.top, backgroundColor: t.chip }}>
        {profile && profile.banner_url ? <Image source={{ uri: profile.banner_url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </View>
      <View style={{ paddingHorizontal: 20 }}>
        <View style={[styles.avatarRing, { backgroundColor: t.bg }]}>
          <Avatar uri={profile && profile.avatar_url} name={profile && profile.name} size={88} />
        </View>
        <Text style={{ color: t.text, fontSize: 26, fontWeight: '800', marginTop: 10 }} numberOfLines={1}>{(profile && profile.name) || '—'}</Text>
        <Text style={{ color: t.sub, marginTop: 2 }}>{profile && profile.handle ? '@' + profile.handle : ''}</Text>
        {profile && profile.bio ? <Text style={{ color: t.text, marginTop: 12, lineHeight: 21, fontSize: 15.5 }}>{profile.bio}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <Stat n={posts.length} label="Posts" />
          <Stat n={totalLikes} label="Likes" />
          <Pressable onPress={signOut} style={[styles.stat, { backgroundColor: t.card, flex: 1.1 }]}>
            <Text style={{ color: t.danger, fontWeight: '800', fontSize: 15 }}>Sign out</Text>
          </Pressable>
        </View>
        <Segmented items={[['all', 'All'], ['art', 'Photo'], ['diary', 'Diary']]} value={filter} onChange={setFilter} style={{ marginTop: 18, marginBottom: 12 }} />
      </View>
    </View>
  );

  const renderItem = ({ item }) => {
    const m = item.media[0];
    return (
      <View style={{ width: cell, height: Math.round(cell * 1.25), margin: 0.5, backgroundColor: t.chip, overflow: 'hidden' }}>
        {m && m.type !== 'video' ? (
          <Image source={{ uri: m.src }} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" recyclingKey={m.src} />
        ) : (
          <View style={{ flex: 1, padding: 8, justifyContent: 'center' }}>
            <Text style={{ color: t.sub, fontSize: 12 }} numberOfLines={5}>{stripHtml(item.text) || '—'}</Text>
          </View>
        )}
        {item.media.length > 1 ? <View style={styles.multi} /> : null}
      </View>
    );
  };

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: t.bg }}
      data={data}
      keyExtractor={(p) => p.id}
      numColumns={3}
      ListHeaderComponent={header}
      renderItem={renderItem}
      contentContainerStyle={{ paddingBottom: 130 }}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews
    />
  );
}

const styles = StyleSheet.create({
  stat: { borderRadius: 18, paddingHorizontal: 18, height: 66, alignItems: 'center', justifyContent: 'center', minWidth: 84 },
  avatarRing: { width: 100, height: 100, borderRadius: 50, marginTop: -50, alignItems: 'center', justifyContent: 'center' },
  multi: { position: 'absolute', top: 6, right: 6, width: 14, height: 14, borderRadius: 4, borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(0,0,0,0.3)' },
});
