import React, { useCallback, useEffect, useState } from 'react';
import {View, Text, TextInput, FlatList, ActivityIndicator, StyleSheet, ScrollView} from 'react-native';
import Pressable from '../components/Press';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import Avatar from '../components/Avatar';
import { fetchConversations, searchProfiles, searchAll, setChatPref } from '../dm';
import { useDialog } from '../components/Dialog';
import { timeAgo } from '../util';
import { SkeletonList } from '../components/Skeleton';

const LABELS = { inquiry: 'Inquiry', collab: 'Collab', client: 'Client', spam: 'Spam' };

export default function MessagesScreen() {
  const dlg = useDialog();
  const t = useTheme();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState([]);
  const [tab, setTab] = useState('chats');
  const [flt, setFlt] = useState('all');
  const [hits, setHits] = useState([]);

  const load = useCallback(async () => { try { setList(await fetchConversations()); } catch { setList((l) => l || []); } }, []);
  useFocusEffect(useCallback(() => {
    load();
    const id = setInterval(load, 7000);
    return () => clearInterval(id);
  }, [load]));
  useEffect(() => {
    if (!q.trim()) { setHits([]); return setFound([]); }
    const id = setTimeout(() => { searchProfiles(q).then(setFound); searchAll(q).then(setHits); }, 250);
    return () => clearTimeout(id);
  }, [q]);

  const open = (c) => nav.navigate('Chat', { uid: c.uid, name: c.name, handle: c.handle, avatar: c.avatar });
  const reqs = (list || []).filter((c) => c.request && !c.archived);
  const arch = (list || []).filter((c) => c.archived);
  const base = (list || []).filter((c) => !c.request && !c.archived);
  const filtered = base.filter((c) => flt === 'all' || (flt === 'unread' ? c.unread > 0 : c.label === flt));
  const chats = [...filtered].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.lastAt - a.lastAt);
  const pick = (patch) => async (c) => { try { await setChatPref(c.uid, patch); load(); } catch (e) { dlg.alert('Could not update', String(e.message || e)); } };
  const manage = (c) => dlg.actions({ title: c.name, items: [
    { label: c.pinned ? 'Unpin' : 'Pin to top', onPress: () => pick({ pinned: !c.pinned })(c) },
    { label: c.archived ? 'Unarchive' : 'Archive', onPress: () => pick({ archived: !c.archived })(c) },
    { label: 'Label…', onPress: () => dlg.actions({ title: 'Label', items: [
      ...Object.entries(LABELS).map(([k, l]) => ({ label: l + (c.label === k ? '  •' : ''), onPress: () => pick({ label: c.label === k ? null : k })(c) })),
      ...(c.label ? [{ label: 'Remove label', danger: true, onPress: () => pick({ label: null })(c) }] : []),
    ] }) },
  ] });
  const searching = !!q.trim();
  const data = searching
    ? [...(found.length ? [{ k: 'h1', header: 'People' }] : []), ...found.map((p) => ({ ...p, k: 'p' + p.uid })), ...(hits.length ? [{ k: 'h2', header: 'Messages' }] : []), ...hits.map((h) => ({ ...h, hit: true, k: 'm' + h.id }))]
    : tab === 'requests' ? reqs : tab === 'archived' ? arch : chats;

  const renderItem = ({ item }) => item.header ? (
    <Text style={{ color: t.sub, fontWeight: '700', fontSize: 12.5, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 4 }}>{item.header}</Text>
  ) : (
    <Pressable onPress={() => open(item)} onLongPress={item.hit || searching ? undefined : () => manage(item)} delayLongPress={260} style={styles.row} scaleTo={0.97}>
      <Avatar uri={item.avatar} name={item.name} size={52} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {item.pinned ? <Ionicons name="pin" size={13} color={t.sub} style={{ marginRight: 5 }} /> : null}
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15.5, flexShrink: 1 }} numberOfLines={1}>{item.name}</Text>
          {item.label ? <View style={[styles.tag, { backgroundColor: item.label === 'spam' ? t.danger + '33' : t.chip }]}><Text style={{ color: item.label === 'spam' ? t.danger : t.sub, fontSize: 10.5, fontWeight: '800' }}>{LABELS[item.label]}</Text></View> : null}
          <View style={{ flex: 1 }} />
          {item.lastAt || item.at ? <Text style={{ color: t.text3, fontSize: 12 }}>{timeAgo(item.lastAt || item.at)}</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          <Text style={{ color: item.unread ? t.text : t.sub, fontWeight: item.unread ? '700' : '500', fontSize: 13.5, flex: 1 }} numberOfLines={1}>
            {item.hit ? (item.mine ? 'You: ' : '') + item.text : item.last !== undefined ? (item.lastMine ? 'You: ' : '') + item.last : '@' + item.handle}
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
        <TextInput value={q} onChangeText={setQ} placeholder="Search people and messages" placeholderTextColor={t.sub} style={{ flex: 1, marginLeft: 10, color: t.text, fontSize: 15, paddingVertical: 0 }} autoCorrect={false} autoCapitalize="none" />
        {q ? <Ionicons name="close-circle" size={19} color={t.sub} onPress={() => setQ('')} /> : null}
      </View>
      {!q.trim() ? (
        <View style={{ flexDirection: 'row', paddingHorizontal: 18, marginBottom: 4 }}>
          {[['chats', 'Chats'], ['requests', reqs.length ? 'Requests (' + reqs.length + ')' : 'Requests'], ['archived', arch.length ? 'Archived (' + arch.length + ')' : 'Archived']].map(([k, l]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={{ marginRight: 22, paddingVertical: 6 }}>
              <Text style={{ color: tab === k ? t.text : t.text3, fontWeight: '700', fontSize: 15 }}>{l}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!searching && tab === 'chats' ? (
        <View style={{ height: 40 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, alignItems: 'center' }}>
            {[['all', 'All'], ['unread', 'Unread'], ...Object.entries(LABELS)].map(([k, l]) => (
              <Pressable key={k} onPress={() => setFlt(k)} style={[styles.chip, { backgroundColor: flt === k ? t.text : t.chip }]}>
                <Text style={{ color: flt === k ? t.bg : t.text, fontWeight: '700', fontSize: 13 }}>{l}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <FlatList
        data={data}
        keyExtractor={(c) => c.k || c.uid}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 130 }}
        ListEmptyComponent={
          list === null && !q ? <SkeletonList /> : (
            <View style={{ alignItems: 'center', marginTop: 60, paddingHorizontal: 30 }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 17 }}>{q ? 'No results' : tab === 'requests' ? 'No requests' : tab === 'archived' ? 'No archived chats' : flt !== 'all' ? 'Nothing here' : 'No chats yet'}</Text>
              <Text style={{ color: t.sub, marginTop: 6, textAlign: 'center' }}>{q ? 'Try another name or word.' : tab === 'requests' ? 'Messages from people you do not follow show up here.' : tab === 'archived' ? 'Hold a chat and choose Archive to tuck it away.' : 'Search an account above to start a chat.'}</Text>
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
  tag: { borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2, marginLeft: 6 },
  chip: { height: 32, borderRadius: 16, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, marginLeft: 8 },
});
