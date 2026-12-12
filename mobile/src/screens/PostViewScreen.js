import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import PostCard from '../components/PostCard';
import { fetchPost, setLike, setRepost, deletePost } from '../posts';

/** Menampilkan satu atau beberapa postingan (dari Jelajah / profil), mulai dari yang diketuk. */
export default function PostViewScreen({ route, navigation }) {
  const { posts, index = 0, id } = route.params || {};
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState(posts ? posts.slice(index) : null);
  useEffect(() => {
    if (!items && id) fetchPost(id).then((p) => setItems(p ? [p] : [])).catch(() => setItems([]));
  }, []); // eslint-disable-line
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
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ padding: 4 }}><Ionicons name="chevron-back" size={26} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginLeft: 6 }}>Post</Text>
      </View>
      <FlatList
        data={items || []}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <PostCard post={item} onLike={onLike} onRepost={onRepost} onDelete={onDelete} />}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={items === null ? <ActivityIndicator style={{ marginTop: 40 }} color={t.sub} /> : <Text style={{ color: t.sub, textAlign: 'center', marginTop: 60 }}>Post unavailable</Text>}
      />
    </View>
  );
}
