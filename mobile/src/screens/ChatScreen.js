import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, FlatList, Pressable, StyleSheet, Keyboard } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import ChatThemeSheet from '../components/ChatThemeSheet';
import { WALLPAPERS, onColor, loadChatTheme, saveChatTheme, keepWallpaper, dropWallpaper } from '../chatTheme';
import { fetchThread, sendMessage, markRead, deleteMessage, hideMessage, relations, blockUser, unblockUser, muteUser, unmuteUser, reportUser } from '../dm';

const hhmm = (t) => { const d = new Date(t); return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'); };

export default function ChatScreen({ route, navigation }) {
  const { uid, name, avatar, handle } = route.params;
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

  const [cth, setCth] = useState({});
  const [themeOpen, setThemeOpen] = useState(false);
  useEffect(() => { loadChatTheme(uid).then(setCth); }, [uid]);
  const applyTheme = (n) => { setCth(n); saveChatTheme(uid, n); };
  const pickWallPhoto = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (r.canceled) return;
      const kept = await keepWallpaper(uid, r.assets[0].uri);
      if (cth.photo && cth.photo !== kept) dropWallpaper(cth.photo);
      applyTheme({ ...cth, wall: 'photo', photo: kept });
    } catch (e) { dlg.alert('Could not set wallpaper', String(e.message || e)); }
  };
  const resetTheme = () => { dropWallpaper(cth.photo); applyTheme({}); };
  const wp = WALLPAPERS.find((w) => w.id === cth.wall);
  const hasWall = (wp && wp.colors) || (cth.wall === 'photo' && cth.photo);
  const wallDark = cth.wall === 'photo' ? true : wp && wp.colors ? wp.dark : t.name !== 'light';
  const mineBg = cth.bubble || t.accent;
  const mineFg = cth.bubble ? onColor(cth.bubble) : t.onAccent;
  const theirBg = hasWall ? (wallDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)') : t.chip;
  const theirFg = hasWall ? (wallDark ? '#FFFFFF' : '#111111') : t.text;
  const metaFg = hasWall ? (wallDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.5)') : t.text3;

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

  const takePhoto = async () => {
    try {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return dlg.alert('Camera permission needed', 'Allow the camera in Android settings to send a photo.');
      const r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      if (!r.canceled) send(r.assets[0].uri);
    } catch (e) { dlg.alert('Could not open camera', String(e.message || e)); }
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
        <Pressable onLongPress={() => onLong(item)} style={[styles.bubble, { backgroundColor: mine ? mineBg : theirBg }, item.img && !item.text ? { padding: 3 } : null]}>
          {item.img ? <Image source={{ uri: item.img }} style={{ width: 210, height: 210, borderRadius: 14, marginBottom: item.text ? 6 : 0 }} contentFit="cover" /> : null}
          {item.text ? <Text style={{ color: mine ? mineFg : theirFg, fontSize: 15.5, lineHeight: 21 }}>{item.text}</Text> : null}
        </Pressable>
        <Text style={{ color: metaFg, fontSize: 10.5, marginTop: 2, marginHorizontal: 4 }}>{hhmm(item.at)}{mine ? (item.read ? ' · Seen' : '') : ''}</Text>
      </View>
    );
  };

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }, kbStyle]}>
      {wp && wp.colors ? <LinearGradient colors={wp.colors} style={StyleSheet.absoluteFill} /> : null}
      {cth.wall === 'photo' && cth.photo ? (<><Image source={{ uri: cth.photo }} style={StyleSheet.absoluteFill} contentFit="cover" /><View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} /></>) : null}
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8} style={[styles.circle, { backgroundColor: t.chip }]}><Ionicons name="chevron-back" size={24} color={t.text} /></Pressable>
        <Pressable onPress={() => navigation.navigate('UserProfile', { uid })} style={[styles.pill, { backgroundColor: t.chip }]}>
          <Avatar uri={avatar} name={name} size={36} />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '800' }} numberOfLines={1}>{name}{muted ? '  🔕' : ''}</Text>
            {handle ? <Text style={{ color: t.sub, fontSize: 12.5, fontWeight: '600' }} numberOfLines={1}>@{handle}</Text> : null}
          </View>
        </Pressable>
        <Pressable onPress={() => setThemeOpen(true)} hitSlop={6} style={[styles.circle, { backgroundColor: t.chip }]}><Ionicons name="color-palette-outline" size={21} color={t.text} /></Pressable>
        <Pressable onPress={menu} hitSlop={6} style={[styles.circle, { backgroundColor: t.chip }]}><Ionicons name="menu" size={24} color={t.text} /></Pressable>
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
        <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: insets.bottom + 12 }}>
          <Text style={{ color: hasWall ? theirFg : t.sub }}>You blocked this account. Use the menu to unblock.</Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: kb ? 8 : insets.bottom + 8 }}>
          <View style={[styles.composer, { backgroundColor: t.chip }]}>
            <Pressable onPress={takePhoto} hitSlop={6} style={[styles.cam, { backgroundColor: t.accent }]}><Ionicons name="camera" size={19} color={t.onAccent} /></Pressable>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Send a message..."
              placeholderTextColor={t.sub}
              multiline
              maxLength={2000}
              style={[styles.input, { color: t.text }]}
            />
            {text.trim() ? (
              <Pressable onPress={() => send()} disabled={busy} hitSlop={6} style={[styles.cam, { backgroundColor: mineBg }]}><Icon name="share" size={18} color={mineFg} /></Pressable>
            ) : (
              <Pressable onPress={pickImage} hitSlop={8} style={styles.iconBtn}><Ionicons name="image-outline" size={24} color={t.text} /></Pressable>
            )}
          </View>
        </View>
      )}
      <ChatThemeSheet visible={themeOpen} onClose={() => setThemeOpen(false)} value={cth} onChange={applyTheme} onPickPhoto={pickWallPhoto} onReset={resetTheme} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pill: { flex: 1, height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingRight: 14 },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', borderRadius: 26, paddingHorizontal: 6, paddingVertical: 6 },
  cam: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, maxHeight: 120, minHeight: 38, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 9, fontSize: 15.5 },
});
