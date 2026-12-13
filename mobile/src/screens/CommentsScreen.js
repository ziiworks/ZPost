import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, FlatList, Pressable, ActivityIndicator, StyleSheet, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import { fetchComments, addComment, deleteComment } from '../posts';
import { timeAgo } from '../util';

export default function CommentsScreen({ route, navigation }) {
  const { postId } = route.params;
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();
  const kbStyle = useAnimatedStyle(() => ({ paddingBottom: keyboard.height.value }));
  const [list, setList] = useState(null);
  const [text, setText] = useState('');
  const [reply, setReply] = useState(null);
  const [busy, setBusy] = useState(false);
  const [kb, setKb] = useState(0);

  const load = useCallback(async () => { try { setList(await fetchComments(postId)); } catch { setList((l) => l || []); } }, [postId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates ? e.endCoordinates.height : 1));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      await addComment(postId, body, reply && reply.id);
      setText(''); setReply(null);
      await load();
    } catch (e) { dlg.alert('Could not comment', String(e.message || e)); }
    setBusy(false);
  };
  const del = (c) => dlg.confirm({ title: 'Delete comment?', confirmText: 'Delete', danger: true, onConfirm: async () => { try { await deleteComment(c.id); } catch {} load(); } });

  const Row = ({ c, small }) => (
    <View style={[styles.row, small ? { paddingLeft: 58 } : null]}>
      <Pressable onPress={() => navigation.navigate('UserProfile', { uid: c.authorId })}><Avatar uri={c.avatar} name={c.name} size={small ? 30 : 38} /></Pressable>
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={{ color: t.text, fontSize: 14.5, lineHeight: 20 }}>
          <Text style={{ fontWeight: '700' }}>{c.name}</Text> <Text style={{ color: t.text3, fontSize: 12 }}>{timeAgo(c.at)}</Text>
        </Text>
        <Text style={{ color: t.text, fontSize: 15, lineHeight: 21, marginTop: 1 }}>{c.text}</Text>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
          <Pressable onPress={() => setReply(c)} hitSlop={6}><Text style={{ color: t.sub, fontSize: 12.5, fontWeight: '700' }}>Reply</Text></Pressable>
          {c.mine ? <Pressable onPress={() => del(c)} hitSlop={6}><Text style={{ color: t.danger, fontSize: 12.5, fontWeight: '700' }}>Delete</Text></Pressable> : null}
        </View>
      </View>
    </View>
  );

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }, kbStyle]}>
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ padding: 4 }}><Ionicons name="chevron-back" size={26} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', marginLeft: 6 }}>Comments</Text>
      </View>
      <FlatList
        data={list || []}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View>
            <Row c={item} />
            {item.replies.map((r) => <Row key={r.id} c={r} small />)}
          </View>
        )}
        ListEmptyComponent={list === null ? <ActivityIndicator style={{ marginTop: 40 }} color={t.sub} /> : <Text style={{ color: t.sub, textAlign: 'center', marginTop: 60 }}>No comments yet. Be the first.</Text>}
      />
      {reply ? (
        <View style={[styles.replying, { backgroundColor: t.chip }]}>
          <Text style={{ color: t.sub, flex: 1, fontSize: 12.5 }} numberOfLines={1}>Replying to {reply.name}</Text>
          <Ionicons name="close" size={18} color={t.sub} onPress={() => setReply(null)} />
        </View>
      ) : null}
      <View style={[styles.inputBar, { borderTopColor: t.line, paddingBottom: kb ? 8 : insets.bottom + 8 }]}>
        <TextInput value={text} onChangeText={setText} placeholder="Add a comment..." placeholderTextColor={t.sub} multiline maxLength={1000} style={[styles.input, { backgroundColor: t.chip, color: t.text }]} />
        <Pressable onPress={send} disabled={busy || !text.trim()} style={[styles.send, { backgroundColor: text.trim() ? t.accent : t.chip }]}>
          <Icon name="share" size={19} color={text.trim() ? t.onAccent : t.text3} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  row: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 8 },
  replying: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, maxHeight: 120, minHeight: 42, borderRadius: 21, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15.5, marginRight: 8 },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
