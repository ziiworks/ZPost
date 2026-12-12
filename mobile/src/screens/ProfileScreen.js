import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, Pressable, useWindowDimensions, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import Avatar from '../components/Avatar';
import { fetchUserPosts } from '../posts';
import { onFeedChanged } from '../events';
import { stripHtml } from '../util';

export default function ProfileScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { uid, profile, signOut } = useAuth();
  const [posts, setPosts] = useState([]);
  const cell = Math.floor((width - 4) / 3);

  const load = useCallback(async () => {
    if (!uid) return;
    try {
      setPosts(await fetchUserPosts(uid));
    } catch {}
  }, [uid]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onFeedChanged(load), [load]);

  const header = (
    <View style={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Avatar uri={profile && profile.avatar_url} name={profile && profile.name} size={78} />
        <View style={{ marginLeft: 16, flex: 1 }}>
          <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }} numberOfLines={1}>{(profile && profile.name) || '—'}</Text>
          <Text style={{ color: t.sub }} numberOfLines={1}>{profile && profile.handle ? '@' + profile.handle : ''}</Text>
        </View>
      </View>
      {profile && profile.bio ? <Text style={{ color: t.text, marginTop: 14, lineHeight: 21 }}>{profile.bio}</Text> : null}
      <View style={{ flexDirection: 'row', marginTop: 16, gap: 10 }}>
        <View style={[styles.stat, { backgroundColor: t.card }]}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 18 }}>{posts.length}</Text>
          <Text style={{ color: t.sub, fontSize: 12 }}>Posts</Text>
        </View>
        <Pressable onPress={signOut} style={[styles.stat, { backgroundColor: t.card, flex: 1, flexDirection: 'row' }]}>
          <Text style={{ color: t.danger, fontWeight: '700' }}>Sign out</Text>
        </Pressable>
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
      </View>
    );
  };

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: t.bg }}
      data={posts}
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
  stat: { borderRadius: 16, paddingHorizontal: 18, height: 56, alignItems: 'center', justifyContent: 'center' },
});
