import React, { useCallback, useState } from 'react';
import {View, Text, FlatList, ActivityIndicator, StyleSheet} from 'react-native';
import Pressable from '../components/Press';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../theme';
import Avatar from '../components/Avatar';
import { fetchActivity, answerRequest, answerCollab, setSeen } from '../activity';
import { timeAgo } from '../util';
import { SkeletonList } from '../components/Skeleton';

const TEXT = { like: 'liked your post', repost: 'reposted your post', follow: 'started following you', request: 'requested to follow you', collab: 'invited you to collaborate on a post', collab_ok: 'added you as a collaborator', tag: 'tagged you in a post' };

export default function ActivityScreen({ navigation }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState(null);
  useFocusEffect(useCallback(() => {
    fetchActivity().then((r) => { setItems(r); if (r[0]) setSeen(r[0].at); }).catch(() => setItems([]));
  }, []));
  const answer = async (it, ok) => {
    setItems((c) => c.filter((x) => x.key !== it.key));
    try { if (it.kind === 'collab') await answerCollab(it.postId, ok); else await answerRequest(it.uid, ok); } catch {}
  };
  const render = ({ item }) => (
    <Pressable onPress={() => (item.postId ? navigation.navigate('PostView', { id: item.postId }) : navigation.navigate('UserProfile', { uid: item.uid }))} style={styles.row}>
      <Avatar uri={item.avatar} name={item.name} size={46} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: t.text, fontSize: 14.5, lineHeight: 20 }}>
          <Text style={{ fontWeight: '700' }}>{item.name}</Text> {TEXT[item.kind]} <Text style={{ color: t.text3 }}>{timeAgo(item.at)}</Text>
        </Text>
        {item.kind === 'request' || item.kind === 'collab' ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Pressable onPress={() => answer(item, true)} style={[styles.btn, { backgroundColor: t.accent }]}><Text style={{ color: t.onAccent, fontWeight: '700', fontSize: 13 }}>Accept</Text></Pressable>
            <Pressable onPress={() => answer(item, false)} style={[styles.btn, { backgroundColor: t.chip }]}><Text style={{ color: t.text, fontWeight: '700', fontSize: 13 }}>Decline</Text></Pressable>
          </View>
        ) : null}
      </View>
      {item.thumb ? <Image source={{ uri: item.thumb }} style={{ width: 46, height: 46, borderRadius: 8, marginLeft: 10 }} contentFit="cover" /> : null}
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ padding: 4 }}><Ionicons name="chevron-back" size={26} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginLeft: 6 }}>Activity</Text>
      </View>
      <FlatList
        data={items || []}
        keyExtractor={(i) => i.key}
        renderItem={render}
        contentContainerStyle={{ paddingBottom: 60 }}
        ListEmptyComponent={items === null ? <SkeletonList /> : <Text style={{ color: t.sub, textAlign: 'center', marginTop: 60 }}>No activity yet</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  btn: { height: 32, paddingHorizontal: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
