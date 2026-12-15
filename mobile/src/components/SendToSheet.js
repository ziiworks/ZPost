import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, FlatList, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import DragSheet from './DragSheet';
import Avatar from './Avatar';
import Icon from './Icon';
import { fetchConversations, searchProfiles, sendRich } from '../dm';

/** Pilih orang untuk menerima kartu postingan lewat chat. */
export default function SendToSheet({ post, visible, onClose, onSent }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [list, setList] = useState([]);
  const [recent, setRecent] = useState([]);
  const [sent, setSent] = useState({});
  useEffect(() => { if (visible) { setQ(''); setSent({}); fetchConversations().then((c) => setRecent(c.filter((x) => !x.request))).catch(() => {}); } }, [visible]);
  useEffect(() => {
    const s = q.trim();
    if (!s) { setList([]); return undefined; }
    const id = setTimeout(() => searchProfiles(s).then(setList).catch(() => setList([])), 250);
    return () => clearTimeout(id);
  }, [q]);
  if (!visible || !post) return null;
  const data = q.trim() ? list : recent;
  const send = async (p) => {
    setSent((s) => ({ ...s, [p.uid]: 'sending' }));
    try { await sendRich(p.uid, { postId: post.id }); setSent((s) => ({ ...s, [p.uid]: 'sent' })); if (onSent) onSent(p); }
    catch { setSent((s) => ({ ...s, [p.uid]: 'error' })); }
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} />
      <GestureHandlerRootView pointerEvents="box-none" style={{ ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' }}>
        <DragSheet onClose={onClose} style={[styles.sheet, { backgroundColor: t.card, borderColor: t.line, paddingBottom: insets.bottom + 10 }]} header={(
          <View>
            <View style={[styles.grab, { backgroundColor: t.s3 }]} />
            <View style={styles.head}>
              <Text style={{ color: t.text, fontSize: 17, fontWeight: '800', flex: 1 }}>Send in chat</Text>
              <Pressable onPress={onClose} hitSlop={10} style={[styles.x, { backgroundColor: t.chip }]}><Icon name="close" size={16} color={t.text} /></Pressable>
            </View>
            <TextInput value={q} onChangeText={setQ} placeholder="Search an account" placeholderTextColor={t.sub} style={[styles.in, { backgroundColor: t.chip, color: t.text }]} autoCapitalize="none" />
          </View>
        )}>
          <FlatList
            style={{ maxHeight: 360 }}
            data={data}
            keyExtractor={(x) => x.uid}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={{ color: t.sub, textAlign: 'center', padding: 24 }}>{q.trim() ? 'No accounts found' : 'Search an account to send to'}</Text>}
            renderItem={({ item }) => {
              const st = sent[item.uid];
              return (
                <View style={styles.row}>
                  <Avatar uri={item.avatar} name={item.name} size={42} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>{item.name}</Text>
                    {item.handle ? <Text style={{ color: t.sub, fontSize: 12.5 }} numberOfLines={1}>{String(item.handle).startsWith('@') ? item.handle : '@' + item.handle}</Text> : null}
                  </View>
                  <Pressable disabled={st === 'sending' || st === 'sent'} onPress={() => send(item)} style={[styles.btn, { backgroundColor: st === 'sent' ? t.chip : t.accent }]}>
                    <Text style={{ color: st === 'sent' ? t.text : t.onAccent, fontWeight: '700', fontSize: 13 }}>{st === 'sent' ? 'Sent' : st === 'sending' ? '...' : st === 'error' ? 'Retry' : 'Send'}</Text>
                  </Pressable>
                </View>
              );
            }}
          />
        </DragSheet>
      </GestureHandlerRootView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: StyleSheet.hairlineWidth },
  grab: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12 },
  x: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  in: { marginHorizontal: 18, height: 42, borderRadius: 21, paddingHorizontal: 16, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 8 },
  btn: { height: 34, paddingHorizontal: 16, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
