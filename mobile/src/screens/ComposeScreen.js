import React, { useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet, Switch, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, useSharedValue, useAnimatedStyle, useAnimatedKeyboard } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Avatar from '../components/Avatar';
import PeoplePicker from '../components/PeoplePicker';
import RichText, { markupToHtml, HILITE } from '../components/RichText';
import { createArtPost, createDiaryPost } from '../posts';
import { feedChanged } from '../events';
import { tick, light } from '../haptics';

const PHOTO_RATIOS = [['original', 'Original'], ['210/297', 'A4'], ['3/4', '3:4'], ['1/1', '1:1'], ['4/5', '4:5']];
const VIDEO_RATIOS = [['original', 'Original'], ['210/297', 'A4'], ['4/5', '4:5'], ['1/1', '1:1'], ['16/9', '16:9'], ['9/16', '9:16']];
const BUY_LABELS = ['Buy', 'Download', 'Get template', 'Custom'];
const MAX_MB = 50;
const MAX_R = 60;

function Chip({ on, label, onPress, t }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} style={[styles.chip, { backgroundColor: on ? t.accent : t.chip }]}>
      <Text style={{ color: on ? t.onAccent : t.text, fontWeight: '700', fontSize: 12.5 }}>{label}</Text>
    </Pressable>
  );
}

function Section({ title, children, t }) {
  return (
    <View style={{ marginTop: 20 }}>
      <Text style={{ color: t.sub, fontSize: 12.5, fontWeight: '700', marginBottom: 8, letterSpacing: 0.3 }}>{title}</Text>
      {children}
    </View>
  );
}

function RowBtn({ icon, title, value, onPress, t }) {
  return (
    <Pressable onPress={onPress} style={[styles.rowBtn, { backgroundColor: t.card, borderColor: t.line }]}>
      <Ionicons name={icon} size={20} color={t.text} />
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 15, marginLeft: 12, flex: 1 }}>{title}</Text>
      <Text style={{ color: t.sub, fontSize: 13.5, maxWidth: 150 }} numberOfLines={1}>{value}</Text>
      <Ionicons name="chevron-forward" size={17} color={t.sub} style={{ marginLeft: 4 }} />
    </Pressable>
  );
}

/** Penggeser radius: gerak di UI thread, nilai akhir dikirim ke React saat lepas. */
function RadiusSlider({ rv, onEnd, t, width }) {
  const TW = width, TH = 28;
  const start = useSharedValue(0);
  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => { rv.set(Math.max(0, Math.min(MAX_R, Math.round((e.x - TH / 2) / (TW - TH) * MAX_R)))); })
    .onUpdate((e) => { rv.set(Math.max(0, Math.min(MAX_R, Math.round((e.x - TH / 2) / (TW - TH) * MAX_R)))); })
    .onFinalize(() => { scheduleOnRN(onEnd, rv.get()); });
  const fill = useAnimatedStyle(() => ({ width: (rv.get() / MAX_R) * (TW - TH) + TH / 2 }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: (rv.get() / MAX_R) * (TW - TH) }] }));
  return (
    <GestureDetector gesture={pan}>
      <View style={{ width: TW, height: 40, justifyContent: 'center' }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: t.chip }} />
        <Animated.View style={[{ position: 'absolute', left: 0, height: 6, borderRadius: 3, backgroundColor: t.accent }, fill]} />
        <Animated.View style={[{ position: 'absolute', left: 0, width: TH, height: TH, borderRadius: TH / 2, backgroundColor: t.accent, borderWidth: 3, borderColor: t.bg }, thumb]} />
      </View>
    </GestureDetector>
  );
}

export default function ComposeScreen({ navigation, route }) {
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const { width: SW, height: SH } = useWindowDimensions();
  const kind = (route.params && route.params.kind) || 'photo';
  const ephemeral = !!(route.params && route.params.ephemeral);
  const diary = kind === 'diary';
  const video = kind === 'video';
  const RATIOS = video ? VIDEO_RATIOS : PHOTO_RATIOS;

  const [step, setStep] = useState(1);
  const [assets, setAssets] = useState([]);
  const [sel, setSel] = useState(0);
  const [text, setText] = useState('');
  const [ratio, setRatio] = useState(video ? 'original' : '4/5');
  const [radius, setRadius] = useState(0);
  const rv = useSharedValue(0);
  const [privacy, setPrivacy] = useState('public');
  const [loc, setLoc] = useState('');
  const [recents, setRecents] = useState([]);
  useEffect(() => { AsyncStorage.getItem('zpost_recent_places').then((v) => { try { setRecents(v ? JSON.parse(v) : []); } catch {} }).catch(() => {}); }, []);
  const saveRecent = (v) => { const x = (v || '').trim(); if (!x) return; AsyncStorage.setItem('zpost_recent_places', JSON.stringify([x, ...recents.filter((r) => r !== x)].slice(0, 8))).catch(() => {}); };
  const [hideCounts, setHideCounts] = useState(false);
  const [tags, setTags] = useState([]);
  const [collabs, setCollabs] = useState([]);
  const [picker, setPicker] = useState(null); // 'tags' | 'collabs'
  const [buyOn, setBuyOn] = useState(false);
  const [buyLabel, setBuyLabel] = useState('Buy');
  const [customLabel, setCustomLabel] = useState('');
  const [buyUrl, setBuyUrl] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [detailOn, setDetailOn] = useState(false);
  const [dTitle, setDTitle] = useState('');
  const [dMedium, setDMedium] = useState('');
  const [dSize, setDSize] = useState('');
  const [dYear, setDYear] = useState('');
  const [dTools, setDTools] = useState('');
  const [showPal, setShowPal] = useState(true);
  const [busy, setBusy] = useState(false);
  // editor diary
  const [selr, setSelr] = useState({ start: 0, end: 0 });
  const [forced, setForced] = useState(null);
  const [preview, setPreview] = useState(false);
  const kb = useAnimatedKeyboard();
  const kbStyle = useAnimatedStyle(() => ({ paddingBottom: kb.height.get() }));
  const asked = useRef(false);

  async function pick() {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: [video ? 'videos' : 'images'],
        allowsMultipleSelection: !video,
        selectionLimit: video ? 1 : 10,
        quality: 0.85,
        videoMaxDuration: 60,
        exif: false,
      });
      if (r.canceled) return;
      if (video) {
        const a = r.assets[0];
        if (a.fileSize && a.fileSize > MAX_MB * 1024 * 1024) return dlg.alert('Video too large', 'Pick a video under ' + MAX_MB + ' MB.');
        let poster = null;
        try { poster = (await VideoThumbnails.getThumbnailAsync(a.uri, { time: 600, quality: 0.7 })).uri; } catch {}
        setAssets([{ ...a, type: 'video', poster }]);
      } else setAssets((cur) => [...cur, ...r.assets].slice(0, 10));
    } catch (e) {
      dlg.alert('Could not open library', String(e.message || e));
    }
  }
  useEffect(() => { if (!diary && !asked.current) { asked.current = true; pick(); } }, []); // eslint-disable-line

  const ready = diary ? !!text.trim() : assets.length > 0;
  const label = buyLabel === 'Custom' ? customLabel.trim() : buyLabel;

  async function post() {
    if (!ready) return dlg.alert(diary ? 'Write something first' : video ? 'Add a video first' : 'Add a photo first');
    if (buyOn && !buyUrl.trim()) return dlg.alert('Add a link', 'Paste the link people should open when they tap your button.');
    if (buyOn && buyLabel === 'Custom' && !label) return dlg.alert('Add button text', 'Type what the button should say.');
    setBusy(true);
    try {
      if (diary) await createDiaryPost({ text, privacy, hideCounts, location: loc });
      else await createArtPost({
        assets, text, ratio, radius, privacy, hideCounts, ephemeral, location: loc,
        tags: tags.map((u) => u.uid), collabs: collabs.map((u) => u.uid),
        buy: buyOn ? { url: buyUrl, label, price: buyPrice } : null,
        detail: (detailOn || !showPal) ? {
          ...(detailOn ? { title: dTitle.trim(), medium: dMedium.trim(), size: dSize.trim(), year: dYear.trim(), tools: dTools.trim() } : {}),
          ...(!showPal ? { noPalette: true } : {}),
        } : null,
      });
      saveRecent(loc);
      feedChanged();
      navigation.goBack();
    } catch (e) {
      dlg.alert('Could not post', String(e.message || e));
    }
    setBusy(false);
  }

  // ---------- Diary ----------
  function wrap(open, close) {
    const { start, end } = selr;
    const a = Math.min(start, end), b = Math.max(start, end);
    const nt = text.slice(0, a) + open + text.slice(a, b) + close + text.slice(b);
    setText(nt);
    const pos = a === b ? a + open.length : b + open.length + close.length;
    setForced({ start: pos, end: pos });
  }

  const header = (title, right) => (
    <View style={styles.top}>
      <Pressable onPress={() => (step === 2 ? setStep(1) : navigation.goBack())} hitSlop={12}>
        <Ionicons name={step === 2 ? 'chevron-back' : 'close'} size={28} color={t.text} />
      </Pressable>
      <Text style={{ color: t.text, fontWeight: '800', fontSize: 17 }}>{title}</Text>
      {right}
    </View>
  );
  const pill = (txt, onPress, disabled) => (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.postBtn, { backgroundColor: t.accent, opacity: disabled ? 0.4 : 1 }]}>
      {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontWeight: '700' }}>{txt}</Text>}
    </Pressable>
  );

  const locBlock = (
    <Section title="LOCATION" t={t}>
      <View style={[styles.rowBtn, { backgroundColor: t.card, borderColor: t.line }]}>
        <Ionicons name="location" size={20} color={t.text} />
        <TextInput value={loc} onChangeText={setLoc} maxLength={80} placeholder="Add location" placeholderTextColor={t.sub} style={{ flex: 1, marginLeft: 12, color: t.text, fontSize: 15, fontWeight: '700', paddingVertical: 0 }} />
        {loc ? <Ionicons name="close-circle" size={18} color={t.sub} onPress={() => setLoc('')} /> : null}
      </View>
      {recents.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {recents.filter((r) => r !== loc).slice(0, 5).map((r) => <Chip key={r} on={false} label={r} onPress={() => setLoc(r)} t={t} />)}
        </View>
      ) : null}
    </Section>
  );

  const privacyBlock = (
    <>
      {locBlock}
      <Section title="AUDIENCE" t={t}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip on={privacy === 'public'} label="Public" onPress={() => setPrivacy('public')} t={t} />
          <Chip on={privacy === 'private'} label="Private" onPress={() => setPrivacy('private')} t={t} />
        </View>
      </Section>
      <View style={[styles.rowBtn, { backgroundColor: t.card, borderColor: t.line, marginTop: 12 }]}>
        <Ionicons name="eye-off" size={20} color={t.text} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>Hide like counts</Text>
          <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>Others won't see likes and comment numbers. You still do.</Text>
        </View>
        <Switch value={hideCounts} onValueChange={setHideCounts} />
      </View>
    </>
  );

  if (diary) {
    return (
      <Animated.View style={[{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }, kbStyle]}>
        {header('New diary', pill('Post', post, busy || !ready))}
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <Chip on={!preview} label="Write" onPress={() => setPreview(false)} t={t} />
            <Chip on={preview} label="Preview" onPress={() => setPreview(true)} t={t} />
          </View>
          {preview ? (
            <View style={{ minHeight: 260, backgroundColor: t.card, borderRadius: 16, padding: 14 }}>
              {text.trim() ? <RichText html={markupToHtml(text)} style={{ color: t.text, fontSize: 16, lineHeight: 24 }} /> : <Text style={{ color: t.sub }}>Nothing to preview yet.</Text>}
            </View>
          ) : (
            <TextInput
              style={{ color: t.text, fontSize: 16, minHeight: 260, textAlignVertical: 'top', backgroundColor: t.card, borderRadius: 16, padding: 14 }}
              placeholder="Write about your day..."
              placeholderTextColor={t.sub}
              multiline
              autoFocus
              value={text}
              onChangeText={setText}
              selection={forced || undefined}
              onSelectionChange={(e) => { setSelr(e.nativeEvent.selection); if (forced) setForced(null); }}
            />
          )}
          <Text style={{ color: t.text3, fontSize: 12, marginTop: 8 }}>Select text, then tap B, I or a highlighter. Tags like [b]…[/b] show in the editor; see Preview for the result.</Text>
          {privacyBlock}
        </ScrollView>
        {!preview ? (
          <View style={[styles.toolbar, { backgroundColor: t.card, borderTopColor: t.line, paddingBottom: Math.max(insets.bottom, 8) }]}>
            <Pressable onPress={() => { light(); wrap('[b]', '[/b]'); }} style={styles.tbtn}><Text style={{ color: t.text, fontWeight: '900', fontSize: 18 }}>B</Text></Pressable>
            <Pressable onPress={() => { light(); wrap('[i]', '[/i]'); }} style={styles.tbtn}><Text style={{ color: t.text, fontStyle: 'italic', fontWeight: '700', fontSize: 18 }}>I</Text></Pressable>
            <View style={{ width: 1, height: 22, backgroundColor: t.line, marginHorizontal: 6 }} />
            <Ionicons name="color-fill" size={18} color={t.sub} style={{ marginRight: 4 }} />
            {Object.keys(HILITE).map((k) => (
              <Pressable key={k} onPress={() => { light(); wrap('[h=' + k + ']', '[/h]'); }} style={styles.tbtn}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: HILITE[k] }} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </Animated.View>
    );
  }

  // ---------- Foto / Video ----------
  const first = assets[sel] || assets[0];
  let rt = ratio === 'original' ? (first && first.width && first.height ? first.width / first.height : 0.8) : (() => { const [a, b] = ratio.split('/'); return +a / +b; })();
  rt = Math.min(Math.max(rt, 0.5), 1.9);
  const maxW = SW - 32, maxH = SH * 0.5;
  let fw = maxW, fh = fw / rt;
  if (fh > maxH) { fh = maxH; fw = fh * rt; }
  const prevStyle = useAnimatedStyle(() => ({ borderRadius: Math.round(rv.get() * (fw / maxW)) }));
  const title = ephemeral ? 'New 24h post' : video ? 'New video' : 'New photo';

  if (step === 1) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
        {header(title, pill('Next', () => { if (!ready) return dlg.alert(video ? 'Add a video first' : 'Add a photo first'); setStep(2); }, !ready))}
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
          <View style={{ alignItems: 'center' }}>
            {first ? (
              <Animated.View entering={FadeIn.duration(220)} style={[{ width: fw, height: fh, overflow: 'hidden', backgroundColor: t.chip }, prevStyle]}>
                <Image source={{ uri: video ? first.poster : first.uri }} style={{ width: fw, height: fh }} contentFit="cover" />
                {video ? <View style={styles.play}><Ionicons name="play" size={34} color="#fff" /></View> : null}
              </Animated.View>
            ) : (
              <Pressable onPress={pick} style={{ width: maxW, height: maxW * 0.8, backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={video ? 'videocam' : 'images'} size={36} color={t.sub} />
                <Text style={{ color: t.sub, marginTop: 8 }}>{video ? 'Choose a video' : 'Choose photos'}</Text>
              </Pressable>
            )}
          </View>

          {assets.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14 }}>
              {assets.map((a, i) => (
                <Pressable key={a.uri + i} onPress={() => setSel(i)} style={{ marginRight: 8, opacity: i === sel || assets.length === 1 ? 1 : 0.55 }}>
                  <Image source={{ uri: video ? a.poster : a.uri }} style={{ width: 64, height: 64, borderRadius: 8 }} contentFit="cover" />
                  <Pressable onPress={() => { setAssets((c) => c.filter((_, j) => j !== i)); setSel(0); }} style={styles.rm}><Ionicons name="close" size={12} color="#fff" /></Pressable>
                </Pressable>
              ))}
              {(video ? assets.length < 1 : assets.length < 10) ? (
                <Pressable onPress={pick} style={{ width: 64, height: 64, borderRadius: 8, backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="add" size={26} color={t.sub} />
                </Pressable>
              ) : null}
            </ScrollView>
          ) : null}

          <Section title="SIZE" t={t}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {RATIOS.map(([r, l]) => <Chip key={r} on={ratio === r} label={l} onPress={() => setRatio(r)} t={t} />)}
            </View>
          </Section>
          <Section title={'CORNER RADIUS · ' + radius + ' px'} t={t}>
            <RadiusSlider rv={rv} t={t} width={SW - 32} onEnd={(v) => setRadius(v)} />
          </Section>
          {video ? <Text style={{ color: t.text3, fontSize: 12, marginTop: 14 }}>Max 60 seconds and {MAX_MB} MB. Hold the video in the feed to play at 2×.</Text> : null}
        </ScrollView>
      </View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(200)} style={[{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }, kbStyle]}>
      {header('Details', pill('Post', post, busy || !ready))}
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row' }}>
          {first ? <Image source={{ uri: video ? first.poster : first.uri }} style={{ width: 84, height: 84, borderRadius: Math.min(radius, 42) }} contentFit="cover" /> : null}
          <TextInput
            style={{ flex: 1, marginLeft: 12, color: t.text, fontSize: 16, minHeight: 84, textAlignVertical: 'top', backgroundColor: t.card, borderRadius: 14, padding: 12 }}
            placeholder="Write a caption..."
            placeholderTextColor={t.sub}
            multiline
            value={text}
            onChangeText={setText}
          />
        </View>

        <Section title="PEOPLE" t={t}>
          <RowBtn icon="pricetag" title="Tag people" value={tags.length ? tags.map((u) => '@' + u.handle).join(' ') : ''} onPress={() => setPicker('tags')} t={t} />
          <View style={{ height: 8 }} />
          <RowBtn icon="people" title="Invite collaborators" value={collabs.length ? collabs.map((u) => '@' + u.handle).join(' ') : ''} onPress={() => setPicker('collabs')} t={t} />
          {collabs.length ? <Text style={{ color: t.text3, fontSize: 12, marginTop: 6 }}>Collaborators get an invite. The post shows their name after they accept.</Text> : null}
        </Section>

        {privacyBlock}

        <Section title="DETAILS (OPTIONAL)" t={t}>
          <View style={[styles.rowBtn, { backgroundColor: t.card, borderColor: t.line }]}>
            <Ionicons name="information-circle" size={20} color={t.text} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>Add details</Text>
              <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>Title, medium, size, year and tools.</Text>
            </View>
            <Switch value={detailOn} onValueChange={setDetailOn} />
          </View>
          {detailOn ? (
            <Animated.View entering={FadeInDown.duration(220)}>
              <TextInput value={dTitle} onChangeText={setDTitle} maxLength={80} placeholder="Title" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} />
              <TextInput value={dMedium} onChangeText={setDMedium} maxLength={60} placeholder="Medium, e.g. Oil on canvas" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} />
              <TextInput value={dSize} onChangeText={setDSize} maxLength={40} placeholder="Size, e.g. 40 × 50 cm" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} />
              <TextInput value={dYear} onChangeText={setDYear} maxLength={4} keyboardType="number-pad" placeholder="Year" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} />
              <TextInput value={dTools} onChangeText={setDTools} maxLength={80} placeholder="Tools, e.g. Procreate" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} />
            </Animated.View>
          ) : null}
          {!video ? (
            <View style={[styles.rowBtn, { backgroundColor: t.card, borderColor: t.line, marginTop: 8 }]}>
              <Ionicons name="color-palette" size={20} color={t.text} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>Show color palette</Text>
                <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>Colors are picked from each photo.</Text>
              </View>
              <Switch value={showPal} onValueChange={setShowPal} />
            </View>
          ) : null}
        </Section>

        <Section title="BUTTON (OPTIONAL)" t={t}>
          <View style={[styles.rowBtn, { backgroundColor: t.card, borderColor: t.line }]}>
            <Ionicons name="cart" size={20} color={t.text} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>Add a link button</Text>
              <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>Sell it, or share a template or download.</Text>
            </View>
            <Switch value={buyOn} onValueChange={setBuyOn} />
          </View>
          {buyOn ? (
            <Animated.View entering={FadeInDown.duration(220)} style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {BUY_LABELS.map((l) => <Chip key={l} on={buyLabel === l} label={l} onPress={() => setBuyLabel(l)} t={t} />)}
              </View>
              {buyLabel === 'Custom' ? <TextInput value={customLabel} onChangeText={setCustomLabel} maxLength={24} placeholder="Button text" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} /> : null}
              <TextInput value={buyUrl} onChangeText={setBuyUrl} autoCapitalize="none" keyboardType="url" placeholder="Link, e.g. shop.com/my-template" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} />
              <TextInput value={buyPrice} onChangeText={setBuyPrice} maxLength={30} placeholder="Price (optional), e.g. $12" placeholderTextColor={t.sub} style={[styles.input, { backgroundColor: t.card, color: t.text }]} />
            </Animated.View>
          ) : null}
        </Section>
      </ScrollView>
      <PeoplePicker visible={picker === 'tags'} title="Tag people" value={tags} onChange={setTags} onClose={() => setPicker(null)} />
      <PeoplePicker visible={picker === 'collabs'} title="Collaborators" value={collabs} onChange={setCollabs} onClose={() => setPicker(null)} max={5} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 56 },
  postBtn: { height: 36, minWidth: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  rm: { position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  play: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 34, paddingHorizontal: 15, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  rowBtn: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingVertical: 13 },
  input: { height: 46, borderRadius: 12, paddingHorizontal: 14, fontSize: 15, marginTop: 10 },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  tbtn: { width: 40, height: 38, alignItems: 'center', justifyContent: 'center' },
});
