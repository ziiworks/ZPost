import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, FlatList, Pressable, StyleSheet, Keyboard, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Rx, rk } from '../reactions';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import ChatThemeSheet from '../components/ChatThemeSheet';
import { WALLPAPERS, onColor, loadChatTheme, saveChatTheme, keepWallpaper, dropWallpaper } from '../chatTheme';
import * as Clipboard from 'expo-clipboard';
import MessageMenu from '../components/MessageMenu';
import MediaViewer from '../components/MediaViewer';
import { getQuick, saveQuick } from '../quick';
import * as DocumentPicker from 'expo-document-picker';
import { Linking } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue, withTiming, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { fetchPresence, presenceLabel } from '../presence';
import { medium } from '../haptics';
import { setTyping, isTyping, peerReceipts, editMessage, getDmSettings, sendRich, searchThread, setReaction, fetchThread, sendMessage, markRead, deleteMessage, hideMessage, relations, blockUser, unblockUser, muteUser, unmuteUser, reportUser } from '../dm';

const hhmm = (t) => { const d = new Date(t); return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'); };

const MAX_VIDEO = 50 * 1024 * 1024;
const MAX_FILE = 25 * 1024 * 1024;
const fmtSize = (n) => (!n ? '' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB');

/** Pesan yang baru dikirim muncul dengan sedikit membal (hanya saat baru dibuat, tidak saat digulir). */
function Pop({ on, mine, style, children }) {
  const k = useSharedValue(on ? 0 : 1);
  useEffect(() => { if (on) k.set(withSpring(1, { duration: 420, dampingRatio: 0.6 })); }, []); // eslint-disable-line
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, k.get() * 3), transform: [{ translateY: (1 - k.get()) * 16 }, { scale: 0.85 + 0.15 * k.get() }] }));
  return <Animated.View style={[style, st, { transformOrigin: mine ? '100% 100%' : '0% 100%' }]}>{children}</Animated.View>;
}
const BUBBLE_MAX = Math.round(Dimensions.get('window').width * 0.8);
function SwipeReply({ children, onReply, color }) {
  const x = useSharedValue(0);
  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onUpdate((e) => { x.set(Math.max(-72, Math.min(0, e.translationX))); })
    .onEnd(() => {
      if (x.get() < -52) scheduleOnRN(onReply);
      x.set(withTiming(0, { duration: 180 }));
    });
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const ic = useAnimatedStyle(() => ({ opacity: Math.min(1, -x.get() / 52), transform: [{ scale: 0.6 + Math.min(1, -x.get() / 52) * 0.4 }] }));
  return (
    <View style={{ maxWidth: BUBBLE_MAX }}>
      <Animated.View style={[{ position: 'absolute', right: 18, top: 0, bottom: 0, justifyContent: 'center' }, ic]} pointerEvents="none">
        <Ionicons name="arrow-undo" size={20} color={color} />
      </Animated.View>
      <GestureDetector gesture={pan}><Animated.View style={st}>{children}</Animated.View></GestureDetector>
    </View>
  );
}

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

  const [menuItem, setMenuItem] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [searching, setSearching] = useState(false);
  const [sq, setSq] = useState('');
  const [sres, setSres] = useState([]);
  useEffect(() => {
    if (!searching || !sq.trim()) { setSres([]); return undefined; }
    const id = setTimeout(() => searchThread(uid, sq).then(setSres), 300);
    return () => clearTimeout(id);
  }, [sq, searching, uid]);
  const openMedia = (m) => {
    const all = [...msgs].reverse().filter((x) => x.kind === 'image' || x.kind === 'video').map((x) => (x.kind === 'video' ? { type: 'video', uri: x.fileUrl, id: x.id } : { type: 'image', uri: x.img, id: x.id }));
    const i = Math.max(0, all.findIndex((x) => x.id === m.id));
    setViewer({ items: all, index: i });
  };
  const sendFile = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
      if (r.canceled) return;
      const a = r.assets[0];
      if (a.size && a.size > MAX_FILE) return dlg.alert('File too large', 'Files can be up to 25 MB.');
      setBusy(true);
      const m = await sendRich(uid, { replyTo: replyTo && replyTo.id, file: { uri: a.uri, name: a.name, size: a.size, mime: a.mimeType } });
      setReplyTo(null); setMsgs((cur) => [m, ...cur.filter((x) => x.id !== m.id)]);
    } catch (e) { dlg.alert('Could not send file', String(e.message || e)); } finally { setBusy(false); }
  };
  const sendVideoOrPhoto = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.8 });
      if (r.canceled) return;
      const a = r.assets[0];
      setBusy(true);
      let m;
      if (a.type === 'video') {
        if (a.fileSize && a.fileSize > MAX_VIDEO) { setBusy(false); return dlg.alert('Video too large', 'Videos can be up to 50 MB.'); }
        m = await sendRich(uid, { replyTo: replyTo && replyTo.id, video: { uri: a.uri, mime: a.mimeType, size: a.fileSize } });
      } else m = await sendRich(uid, { replyTo: replyTo && replyTo.id, image: a.uri });
      setReplyTo(null); setMsgs((cur) => [m, ...cur.filter((x) => x.id !== m.id)]);
    } catch (e) { dlg.alert('Could not send', String(e.message || e)); } finally { setBusy(false); }
  };
  const plus = () => dlg.actions({ title: 'Send', items: [
    { label: 'Photo or video', onPress: sendVideoOrPhoto },
    { label: 'File (up to 25 MB)', onPress: sendFile },
    { label: 'Quick replies', onPress: openQuick },
  ] });
  const openQuick = async () => {
    const list = await getQuick();
    dlg.actions({ title: 'Quick replies', items: [
      ...list.map((q) => ({ label: q.length > 48 ? q.slice(0, 48) + '…' : q, onPress: () => setText((cur) => (cur ? cur + ' ' : '') + q) })),
      { label: 'Add a quick reply…', onPress: () => dlg.prompt({ title: 'New quick reply', placeholder: 'e.g. Thanks for your interest!', confirmText: 'Save', onSubmit: async (v) => { if (v && v.trim()) await saveQuick([...list, v.trim()]); } }) },
      ...(list.length ? [{ label: 'Remove a quick reply…', danger: true, onPress: () => dlg.actions({ title: 'Remove which?', items: list.map((q, i) => ({ label: q.length > 48 ? q.slice(0, 48) + '…' : q, danger: true, onPress: () => saveQuick(list.filter((_, j) => j !== i)) })) }) }] : []),
    ] });
  };
  const [replyTo, setReplyTo] = useState(null);
  const [seen, setSeen] = useState(null);
  const [typing, setTypingNow] = useState(false);
  const [rcpt, setRcpt] = useState(true); // aku & lawan bicara sama-sama menyalakan read receipt
  const [editing, setEditing] = useState(null);
  const lastTyped = useRef(0);
  useEffect(() => {
    let on = true;
    Promise.all([peerReceipts(uid), getDmSettings()]).then(([p, me]) => { if (on) setRcpt(p && me.receipts); });
    const id = setInterval(() => isTyping(uid).then((v) => { if (on) setTypingNow(v); }), 2500);
    return () => { on = false; clearInterval(id); };
  }, [uid]);
  const onType = (v) => {
    setText(v);
    const now = Date.now();
    if (v && now - lastTyped.current > 3000) { lastTyped.current = now; setTyping(uid); }
  };
  useEffect(() => {
    let on = true;
    const go = () => fetchPresence(uid).then((v) => { if (on) setSeen(v); });
    go();
    const id = setInterval(go, 30000);
    return () => { on = false; clearInterval(id); };
  }, [uid]);
  const pres = presenceLabel(seen);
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
    { label: 'Search in chat', onPress: () => { setSq(''); setSearching(true); } },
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
    if (editing) {
      const m0 = editing;
      setText(''); setEditing(null);
      if (body === m0.text) return;
      setMsgs((cur) => cur.map((x) => (x.id === m0.id ? { ...x, text: body, edited: true } : x)));
      try { await editMessage(m0.id, body); } catch (e) { dlg.alert('Could not edit', String(e.message || e)); pull(); }
      return;
    }
    setText('');
    // pesan teks langsung muncul (optimistis), lalu diganti hasil server
    const tmpId = 'tmp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const rid = replyTo && replyTo.id;
    if (!imgUri) {
      setReplyTo(null);
      setMsgs((cur) => [{ id: tmpId, mine: true, text: body, img: null, at: Date.now(), read: false, replyTo: rid || null, reactions: [], pending: true }, ...cur]);
    }
    setBusy(true);
    try {
      const m = await sendMessage(uid, body, imgUri, null, rid);
      if (imgUri) { setReplyTo(null); setMsgs((cur) => [m, ...cur]); }
      else setMsgs((cur) => cur.map((x) => (x.id === tmpId ? { ...m, key: tmpId } : x)));
    } catch (e) {
      if (!imgUri) setMsgs((cur) => cur.filter((x) => x.id !== tmpId));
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

  const onLong = (m) => { if (m.pending) return; medium(); setMenuItem(m); };
  const hideMe = async (m) => { setMsgs((cur) => cur.filter((x) => x.id !== m.id)); try { await hideMessage(m.id); } catch { pull(); } };
  const delAll = async (m) => { setMsgs((cur) => cur.filter((x) => x.id !== m.id)); try { await deleteMessage(m.id); } catch { pull(); } };
  const react = async (m, emoji) => { try { await setReaction(m.id, emoji); } catch (e) { dlg.alert('Could not react', String(e.message || e)); } pull(); };
  const quoteOf = (m) => (m ? (m.text ? m.text : m.postId ? 'Shared post' : m.kind === 'video' ? 'Video' : m.kind === 'file' ? (m.fileName || 'File') : m.img ? 'Photo' : '') : 'Original message');

  const renderItem = ({ item, index }) => {
    const mine = item.mine;
    const older = msgs[index + 1];
    const gap = !older || older.mine !== mine ? 10 : 3;
    const q = item.replyTo ? msgs.find((x) => x.id === item.replyTo) : null;
    return (
      <Pop on={mine && Date.now() - item.at < 2000} mine={mine} style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginTop: gap, paddingHorizontal: 14 }}>
        <SwipeReply onReply={() => setReplyTo(item)} color={hasWall ? theirFg : t.sub}>
        <Pressable onLongPress={() => onLong(item)} delayLongPress={260} style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
          {item.replyTo ? (
            <View style={[styles.quote, { backgroundColor: theirBg, borderLeftColor: mineBg }]}>
              <Text style={{ color: theirFg, fontSize: 12, fontWeight: '800' }} numberOfLines={1}>{q ? (q.mine ? 'You' : name) : 'Reply'}</Text>
              <Text style={{ color: theirFg, opacity: 0.8, fontSize: 13 }} numberOfLines={1}>{quoteOf(q)}</Text>
            </View>
          ) : null}
          {item.kind === 'image' || (!item.kind && item.img) ? (
            <Pressable onPress={() => openMedia({ ...item, kind: 'image' })} onLongPress={() => onLong(item)} delayLongPress={260}>
              <Image source={{ uri: item.img }} style={styles.photo} contentFit="cover" />
            </Pressable>
          ) : null}
          {item.kind === 'video' ? (
            <Pressable onPress={() => openMedia(item)} onLongPress={() => onLong(item)} delayLongPress={260} style={styles.photo}>
              {item.img ? <Image source={{ uri: item.img }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: t.chip }]} />}
              <View style={styles.play}><Ionicons name="play" size={26} color="#fff" /></View>
            </Pressable>
          ) : null}
          {item.kind === 'file' ? (
            <Pressable onPress={() => item.fileUrl && Linking.openURL(item.fileUrl).catch(() => {})} onLongPress={() => onLong(item)} delayLongPress={260} style={[styles.file, { backgroundColor: mine ? mineBg : theirBg }]}>
              <Ionicons name="document-text" size={26} color={mine ? mineFg : theirFg} />
              <View style={{ marginLeft: 10, flexShrink: 1 }}>
                <Text style={{ color: mine ? mineFg : theirFg, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{item.fileName || 'File'}</Text>
                <Text style={{ color: mine ? mineFg : theirFg, opacity: 0.7, fontSize: 12 }}>{fmtSize(item.fileSize)}{item.fileSize ? ' · ' : ''}Tap to open</Text>
              </View>
            </Pressable>
          ) : null}
          {item.postId ? (
            item.card && !item.card.missing ? (
              <Pressable onPress={() => navigation.navigate('PostView', { id: item.postId })} onLongPress={() => onLong(item)} delayLongPress={260} style={[styles.postCard, { backgroundColor: theirBg }]}>
                {item.card.thumb ? <Image source={{ uri: item.card.thumb }} style={{ width: 230, height: 230 }} contentFit="cover" /> : <View style={{ width: 230, height: 120, backgroundColor: t.s3, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="book" size={30} color={t.sub} /></View>}
                <View style={{ padding: 10 }}>
                  <Text style={{ color: theirFg, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>{item.card.by}</Text>
                  {item.card.title ? <Text style={{ color: theirFg, opacity: 0.8, fontSize: 13, marginTop: 2 }} numberOfLines={2}>{item.card.title}</Text> : null}
                </View>
              </Pressable>
            ) : (
              <View style={[styles.bubble, { backgroundColor: theirBg }]}><Text style={{ color: theirFg, fontStyle: 'italic' }}>Post unavailable</Text></View>
            )
          ) : null}
          {item.text ? (
            <View style={[styles.bubble, { backgroundColor: mine ? mineBg : theirBg, marginTop: item.img ? 4 : 0 }]}>
              <Text style={{ color: mine ? mineFg : theirFg, fontSize: 15.5, lineHeight: 21 }}>{item.text}</Text>
            </View>
          ) : null}
        </Pressable>
        </SwipeReply>
        {item.reactions && item.reactions.length ? (
          <View style={{ flexDirection: 'row', marginTop: 3, gap: 4 }}>
            {item.reactions.map((r) => (
              <Pressable key={r.emoji} onPress={() => react(item, r.mine ? null : rk(r.emoji))} style={[styles.chipRx, { backgroundColor: theirBg }, r.mine ? { borderColor: mineBg, borderWidth: 1.5 } : null]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Rx k={r.emoji} size={14} />{r.count > 1 ? <Text style={{ fontSize: 12, fontWeight: '800', color: t.text }}>{r.count}</Text> : null}</View>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Text style={{ color: metaFg, fontSize: 10.5, marginTop: 2, marginHorizontal: 4 }}>{item.edited ? 'edited · ' : ''}{hhmm(item.at)}{mine && rcpt && item.read ? ' · Seen' : ''}</Text>
      </Pop>
    );
  };

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }, kbStyle]}>
      {wp && wp.colors ? <LinearGradient colors={wp.colors} style={StyleSheet.absoluteFill} /> : null}
      {cth.wall === 'photo' && cth.photo ? (<><Image source={{ uri: cth.photo }} style={StyleSheet.absoluteFill} contentFit="cover" /><View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} /></>) : null}
      {searching ? (
        <View style={styles.bar}>
          <Pressable onPress={() => { setSearching(false); setSq(''); }} hitSlop={8} style={[styles.circle, { backgroundColor: t.chip }]}><Ionicons name="chevron-back" size={24} color={t.text} /></Pressable>
          <TextInput autoFocus value={sq} onChangeText={setSq} placeholder="Search messages" placeholderTextColor={t.sub} style={[styles.pill, { backgroundColor: t.chip, color: t.text, paddingHorizontal: 16 }]} />
        </View>
      ) : (
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8} style={[styles.circle, { backgroundColor: t.chip }]}><Ionicons name="chevron-back" size={24} color={t.text} /></Pressable>
        <Pressable onPress={() => navigation.navigate('UserProfile', { uid })} style={[styles.pill, { backgroundColor: t.chip }]}>
          <Avatar uri={avatar} name={name} size={36} />
          <View style={{ marginLeft: 10, flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ color: t.text, fontSize: 15.5, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>{name}</Text>{muted ? <Ionicons name="notifications-off" size={13} color={t.sub} style={{ marginLeft: 6 }} /> : null}</View>
            {typing ? <Text style={{ color: '#30D158', fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>typing…</Text> : pres ? <Text style={{ color: pres.online ? '#30D158' : t.sub, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>{pres.text}</Text> : null}
          </View>
          {pres && pres.online ? <View style={styles.onDot} /> : null}
        </Pressable>
        <Pressable onPress={() => setThemeOpen(true)} hitSlop={6} style={[styles.circle, { backgroundColor: t.chip }]}><Ionicons name="color-palette" size={21} color={t.text} /></Pressable>
        <Pressable onPress={menu} hitSlop={6} style={[styles.circle, { backgroundColor: t.chip }]}><Ionicons name="menu" size={24} color={t.text} /></Pressable>
      </View>
      )}
      {searching ? (
        <FlatList
          data={sres}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 14 }}
          ListEmptyComponent={<Text style={{ color: hasWall ? theirFg : t.sub, textAlign: 'center', marginTop: 40 }}>{sq.trim() ? 'No messages found' : 'Type to search this chat'}</Text>}
          renderItem={({ item }) => (
            <View style={[styles.hit, { backgroundColor: theirBg }]}>
              <Text style={{ color: theirFg, fontWeight: '700', fontSize: 12.5 }}>{item.mine ? 'You' : name} · {new Date(item.at).toLocaleDateString()} {hhmm(item.at)}</Text>
              <Text style={{ color: theirFg, fontSize: 15, marginTop: 3 }}>{item.text}</Text>
            </View>
          )}
        />
      ) : (
      <FlatList
        inverted
        data={msgs}
        keyExtractor={(m) => m.key || m.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingVertical: 10 }}
        ListEmptyComponent={<Text style={{ color: t.sub, textAlign: 'center', marginTop: 40, transform: [{ scaleY: -1 }] }}>Say hi</Text>}
      />
      )}
      {searching ? null : null}
      {blocked ? (
        <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: insets.bottom + 12 }}>
          <Text style={{ color: hasWall ? theirFg : t.sub }}>You blocked this account. Use the menu to unblock.</Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: kb ? 8 : insets.bottom + 8 }}>
          {editing ? (
            <View style={[styles.replyBar, { backgroundColor: t.chip, borderLeftColor: mineBg }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 12.5, fontWeight: '800' }}>Editing message</Text>
                <Text style={{ color: t.sub, fontSize: 13 }} numberOfLines={1}>{editing.text}</Text>
              </View>
              <Pressable onPress={() => { setEditing(null); setText(''); }} hitSlop={10}><Ionicons name="close" size={20} color={t.sub} /></Pressable>
            </View>
          ) : null}
          {replyTo && !editing ? (
            <View style={[styles.replyBar, { backgroundColor: t.chip, borderLeftColor: mineBg }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 12.5, fontWeight: '800' }} numberOfLines={1}>Replying to {replyTo.mine ? 'yourself' : name}</Text>
                <Text style={{ color: t.sub, fontSize: 13 }} numberOfLines={1}>{quoteOf(replyTo)}</Text>
              </View>
              <Pressable onPress={() => setReplyTo(null)} hitSlop={10}><Ionicons name="close" size={20} color={t.sub} /></Pressable>
            </View>
          ) : null}
          <View style={[styles.composer, { backgroundColor: t.chip }]}>
            <Pressable onPress={takePhoto} hitSlop={6} style={[styles.cam, { backgroundColor: t.accent }]}><Ionicons name="camera" size={19} color={t.onAccent} /></Pressable>
            <Pressable onPress={plus} hitSlop={6} style={styles.iconBtn}><Ionicons name="add" size={26} color={t.text} /></Pressable>
            <TextInput
              value={text}
              onChangeText={onType}
              placeholder="Send a message..."
              placeholderTextColor={t.sub}
              multiline
              maxLength={2000}
              style={[styles.input, { color: t.text }]}
            />
            {text.trim() ? (
              <Pressable onPress={() => send()} disabled={busy} hitSlop={6} style={[styles.cam, { backgroundColor: mineBg }]}><Icon name="share" size={18} color={mineFg} /></Pressable>
            ) : (
              <Pressable onPress={sendVideoOrPhoto} hitSlop={8} style={styles.iconBtn}><Ionicons name="image" size={24} color={t.text} /></Pressable>
            )}
          </View>
        </View>
      )}
      <MessageMenu
        item={menuItem}
        onClose={() => setMenuItem(null)}
        onReact={(e) => react(menuItem, e)}
        onReply={() => setReplyTo(menuItem)}
        onCopy={() => Clipboard.setStringAsync(menuItem.text)}
        onEdit={() => { setEditing(menuItem); setText(menuItem.text); }}
        canEdit={!!menuItem && menuItem.mine && !!menuItem.text && !menuItem.kind && !menuItem.postId && Date.now() - menuItem.at < 48 * 3600 * 1000}
        onDeleteMe={() => hideMe(menuItem)}
        onDeleteAll={() => delAll(menuItem)}
      />
      {viewer ? <MediaViewer items={viewer.items} index={viewer.index} onClose={() => setViewer(null)} /> : null}
      <ChatThemeSheet visible={themeOpen} onClose={() => setThemeOpen(false)} value={cth} onChange={applyTheme} onPickPhoto={pickWallPhoto} onReset={resetTheme} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pill: { flex: 1, height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingRight: 14 },
  bubble: { maxWidth: BUBBLE_MAX, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', borderRadius: 26, paddingHorizontal: 6, paddingVertical: 6 },
  cam: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  play: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  file: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, maxWidth: 260 },
  postCard: { width: 230, borderRadius: 16, overflow: 'hidden' },
  hit: { borderRadius: 14, padding: 12, marginBottom: 8 },
  photo: { width: 230, height: 230, borderRadius: 16 },
  quote: { borderLeftWidth: 3, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 3, maxWidth: 240 },
  chipRx: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  replyBar: { flexDirection: 'row', alignItems: 'center', borderLeftWidth: 3, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 6 },
  onDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#30D158' },
  input: { flex: 1, maxHeight: 120, minHeight: 38, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 9, fontSize: 15.5 },
});
