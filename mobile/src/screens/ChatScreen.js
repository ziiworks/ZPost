import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, FlatList, Pressable, StyleSheet, Keyboard } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import { fetchThread, sendMessage, markRead, deleteMessage, hideMessage, relations, blockUser, unblockUser, muteUser, unmuteUser, reportUser } from '../dm';

const hhmm = (t) => { const d = new Date(t); return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'); };

export default function ChatScreen({ route, navigation }) {
  const { uid, name, avatar } = route.params;
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();
  const kbStyle = useAnimatedStyle(() => ({ paddingBottom: keyboard.height.value }));
  const [msgs, setMsgs] = useState([]); // terbaru di indeks 0 (FlatList terbalik)
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [kb, setKb] = useState(0);
  const pending = useRef(new Set());
  const [blocked, setBlocked] = useState(false);
  const [muted, setMuted] = useState(false);
  useEffect(() => { relations().then((r) => { setBlocked(r.blocked.has(uid)); setMuted(r.muted.has(uid)); }).catch(() => {}); }, [uid]);

  const menu = () => dlg.actions({ title: name, items: [
    { label: muted ? 'Unmute' : 'Mute', onPress: async () => { try { muted ? await unmuteUser(uid) : await muteUser(uid); setMuted(!muted); } catch (e) { dlg.alert('Failed', String(e.message || e)); } } },
    { label: blocked ? 'Unblock' : 'Block', danger: !blocked, onPress: () => dlg.confirm({ title: blocked ? 'Unblock ' + name + '?' : 'Block ' + name + '?', message: blocked ? 'They can message you again.' : 'They will not be able to message you.', confirmText: blocked ? 'Unblock' : 'Block', danger: !blocked, onConfirm: async () => { try { blocked ? await unblockUser(uid) : await blockUser(uid); setBlocked(!blocked); } catch (e) { dlg.alert('Failed', String(e.message || e)); } } }) },
    { label: 'Report', danger: true, onPress: () => dlg.actions({ title: 'Report ' + name, items: ['Spam', 'Harassment', 'Inappropriate content', 'Other'].map((r) => ({ label: r, onPress: async () => { try { await reportUser(uid, r); dlg.alert('Thanks', 'Your report was sent.'); } catch (e) { dlg.alert('Failed', String(e.message || e)); } } })) }) },
  ] });

  const pull = useCallback(async () => {
    try {
      const r = await fetchThread(uid);
      setMsgs((cur) => {
        const local = cur.filter((m) => pending.current.has(m.id) && !r.find((x) => x.id === m.id));
        return [...local, ...r];
      });
      if (r.some((m) => !m.mine && !m.read)) markRead(uid);
    } catch {}
  }, [uid]);

  useEffect(() => {
    pull();
    const id = setInterval(pull, 4000);
    return () => clearInterval(id);
  }, [pull]);

  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates ? e.endCoordinates.height : 0));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);

  const send = async (imgUri) => {
    const body = text.trim();
    if (!body && !imgUri) return;
    setText('');
    setBusy(true);
    try {
      const m = await sendMessage(uid, body, imgUri);
      setMsgs((cur) => [m, ...cur]);
    } catch (e) {
      if (body) setText(body);
      dlg.alert('Could not send', String(e.message || e));
    }
    setBusy(false);
  };

  const pickImage = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!r.canceled) send(r.assets[0].uri);
    } catch (e) { dlg.alert('Could not open photos', String(e.message || e)); }
  };

  const onLong = (m) => {
    const items = [{ label: 'Delete for me', onPress: async () => {
      setMsgs((cur) => cur.filter((x) => x.id !== m.id));
      try { await hideMessage(m.id); } catch { pull(); }
    } }];
    if (m.mine) items.push({ label: 'Delete for everyone', danger: true, onPress: async () => {
      setMsgs((cur) => cur.filter((x) => x.id !== m.id));
      try { await deleteMessage(m.id); } catch { pull(); }
    } });
    dlg.actions({ items });
  };

  const renderItem = ({ item, index }) => {
    const mine = item.mine;
    const older = msgs[index + 1];
    const gap = !older || older.mine !== mine ? 10 : 3;
    return (
      <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginTop: gap, paddingHorizontal: 14 }}>
        <Pressable onLongPress={() => onLong(item)} style={[styles.bubble, { backgroundColor: mine ? t.accent : t.chip }, item.img && !item.text ? { padding: 3 } : null]}>
          {item.img ? <Image source={{ uri: item.img }} style={{ width: 210, height: 210, borderRadius: 14, marginBottom: item.text ? 6 : 0 }} contentFit="cover" /> : null}
          {item.text ? <Text style={{ color: mine ? t.onAccent : t.text, fontSize: 15.5, lineHeight: 21 }}>{item.text}</Text> : null}
        </Pressable>
        <Text style={{ color: t.text3, fontSize: 10.5, marginTop: 2, marginHorizontal: 4 }}>{hhmm(item.at)}{mine ? (item.read ? ' · Seen' : '') : ''}</Text>
      </View>
    );
  };

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }, kbStyle]}>
      <View style={[styles.bar, { borderBottomColor: t.line }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ padding: 4 }}><Ionicons name="chevron-back" size={26} color={t.text} /></Pressable>
        <Avatar uri={avatar} name={name} size={36} />
        <Text style={{ color: t.text, fontSize: 16.5, fontWeight: '700', marginLeft: 10, flex: 1 }} numberOfLines={1}>{name}{muted ? '  🔕' : ''}</Text>
        <Pressable onPress={menu} hitSlop={10} style={{ padding: 8 }}><Ionicons name="ellipsis-horizontal" size={22} color={t.text} /></Pressable>
      </View>
      <FlatList
        inverted
        data={msgs}
        keyExtractor={(m) => m.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingVertical: 10 }}
        ListEmptyComponent={<Text style={{ color: t.sub, textAlign: 'center', marginTop: 40, transform: [{ scaleY: -1 }] }}>Say hi 👋</Text>}
      />
      {blocked ? (
        <View style={[styles.inputBar, { borderTopColor: t.line, backgroundColor: t.bg, paddingBottom: insets.bottom + 12, justifyContent: 'center' }]}>
          <Text style={{ color: t.sub }}>You blocked this account. Use the menu to unblock.</Text>
        </View>
      ) : (
      <View style={[styles.inputBar, { borderTopColor: t.line, backgroundColor: t.bg, paddingBottom: kb ? 8 : insets.bottom + 8, marginBottom: 0 }]}>
        <Pressable onPress={pickImage} hitSlop={8} style={styles.iconBtn}><Ionicons name="image-outline" size={24} color={t.text} /></Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Write a message..."
          placeholderTextColor={t.sub}
          multiline
          maxLength={2000}
          style={[styles.input, { backgroundColor: t.chip, color: t.text }]}
        />
        <Pressable onPress={() => send()} disabled={busy || !text.trim()} style={[styles.send, { backgroundColor: text.trim() ? t.accent : t.chip }]}>
          <Icon name="share" size={19} color={text.trim() ? t.onAccent : t.text3} />
        </Pressable>
      </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  iconBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, maxHeight: 120, minHeight: 42, borderRadius: 21, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, fontSize: 15.5, marginHorizontal: 4 },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
