import React, { useCallback, useEffect, useState } from 'react';
import {View, Text, TextInput, FlatList, ActivityIndicator, StyleSheet} from 'react-native';
import Pressable from '../components/Press';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import Avatar from '../components/Avatar';
import { fetchConversations, searchProfiles } from '../dm';
import { timeAgo } from '../util';

export default function MessagesScreen() {
  const t = useTheme();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState([]);
  const [tab, setTab] = useState('chats');

  const load = useCallback(async () => { try { setList(await fetchConversations()); } catch { setList((l) => l || []); } }, []);
  useFocusEffect(useCallback(() => {
    load();
    const id = setInterval(load, 7000);
    return () => clearInterval(id);
  }, [load]));
  useEffect(() => {
    if (!q.trim()) return setFound([]);
    const id = setTimeout(() => searchProfiles(q).then(setFound), 250);
    return () => clearTimeout(id);
  }, [q]);

  const open = (c) => nav.navigate('Chat', { uid: c.uid, name: c.name, handle: c.handle, avatar: c.avatar });
  const reqs = (list || []).filter((c) => c.request);
  const chats = (list || []).filter((c) => !c.request);
  const data = q.trim() ? found : tab === 'requests' ? reqs : chats;

  const renderItem = ({ item }) => (
    <Pressable onPress={() => open(item)} style={styles.row} scaleTo={0.97}>
      <Avatar uri={item.avatar} name={item.name} size={52} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15.5, flex: 1 }} numberOfLines={1}>{item.name}</Text>
          {item.lastAt ? <Text style={{ color: t.text3, fontSize: 12 }}>{timeAgo(item.lastAt)}</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          <Text style={{ color: item.unread ? t.text : t.sub, fontWeight: item.unread ? '700' : '500', fontSize: 13.5, flex: 1 }} numberOfLines={1}>
            {item.last !== undefined ? (item.lastMine ? 'You: ' : '') + item.last : '@' + item.handle}
          </Text>
          {item.unread ? <View style={[styles.badge, { backgroundColor: t.accent }]}><Text style={{ color: t.onAccent, fontSize: 11.5, fontWeight: '800' }}>{item.unread}</Text></View> : null}
        </View>
      </View>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 10 }}>
      <Text style={{ color: t.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.8, paddingHorizontal: 18 }}>Messages</Text>
      <View style={[styles.search, { backgroundColor: t.chip }]}>
        <Ionicons name="search" size={19} color={t.sub} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search accounts to message" placeholderTextColor={t.sub} style={{ flex: 1, marginLeft: 10, color: t.text, fontSize: 15, paddingVertical: 0 }} autoCorrect={false} autoCapitalize="none" />
        {q ? <Ionicons name="close-circle" size={19} color={t.sub} onPress={() => setQ('')} /> : null}
      </View>
      {!q.trim() ? (
        <View style={{ flexDirection: 'row', paddingHorizontal: 18, marginBottom: 4 }}>
          {[['chats', 'Chats'], ['requests', reqs.length ? 'Requests (' + reqs.length + ')' : 'Requests']].map(([k, l]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={{ marginRight: 22, paddingVertical: 6 }}>
              <Text style={{ color: tab === k ? t.text : t.text3, fontWeight: '700', fontSize: 15 }}>{l}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <FlatList
        data={data}
        keyExtractor={(c) => c.uid}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 130 }}
        ListEmptyComponent={
          list === null && !q ? <ActivityIndicator style={{ marginTop: 40 }} color={t.sub} /> : (
            <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 30 }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 17 }}>{q ? 'No accounts found' : tab === 'requests' ? 'No requests' : 'No chats yet'}</Text>
              <Text style={{ color: t.sub, marginTop: 6, textAlign: 'center' }}>{q ? 'Try another name.' : tab === 'requests' ? 'Messages from people you do not follow show up here.' : 'Search an account above to start a chat.'}</Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', height: 46, borderRadius: 23, paddingHorizontal: 16, marginHorizontal: 16, marginTop: 12, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 10 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, marginLeft: 8 },
});
