import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Icon from '../components/Icon';
import StoryCanvas, { STORY_BGS, LAYOUT_NAMES } from '../components/StoryCanvas';
import { createStory } from '../stories';

const RATIOS = ['4/5', '1/1', '3/4', '9/16'];

export default function StoryComposeScreen({ navigation, route }) {
  const post = route.params && route.params.post;
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const { width: sw } = useWindowDimensions();
  const [asset, setAsset] = useState(() => {
    const m = post && post.media.find((x) => x.type === 'image');
    return m ? { uri: m.src, type: 'image', width: m.w, height: m.h, remote: true } : null;
  });
  const [caption, setCaption] = useState('');
  const [layout, setLayout] = useState(0);
  const [bg, setBg] = useState(STORY_BGS[0]);
  const [ratio, setRatio] = useState(post && post.ratio && /^\d+\/\d+$/.test(post.ratio) ? post.ratio : '4/5');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');

  const PW = Math.min(250, sw - 120);
  const PH = Math.round(PW * 16 / 9);

  const pick = async (video) => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: [video ? 'videos' : 'images'], quality: 0.85, videoMaxDuration: 30 });
      if (!r.canceled) { setAsset(r.assets[0]); if (!asset && layout === 0) setBg(STORY_BGS[0]); }
    } catch (e) { dlg.alert('Could not open library', String(e.message || e)); }
  };
  const cycle = () => { const n = (layout + 1) % 3; setLayout(n); setHint('Style: ' + LAYOUT_NAMES[n]); setTimeout(() => setHint(''), 1100); };
  const [count, setCount] = useState(0);
  const next = async () => {
    if (!asset && !caption.trim()) return dlg.alert('Add a photo, video or text first');
    setBusy(true);
    try {
      await createStory({ asset, caption, layout, bg, ratio, sharedPostId: null });
      setCount((n) => n + 1);
      setAsset(null);
      setCaption('');
      setHint('Story added · add the next one');
      setTimeout(() => setHint(''), 1400);
    } catch (e) { dlg.alert('Could not share', String(e.message || e)); }
    setBusy(false);
  };
  const share = async () => {
    setBusy(true);
    try { await createStory({ asset, caption, layout, bg, ratio, sharedPostId: post ? post.id : null }); navigation.goBack(); }
    catch (e) { dlg.alert('Could not share', String(e.message || e)); }
    setBusy(false);
  };
  const preview = { id: 'p', media: asset ? [{ src: asset.uri, type: asset.type === 'video' ? 'video' : 'image', w: asset.width, h: asset.height }] : [], caption, bg: asset && layout === 1 ? null : bg, layout, ratio };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}><Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>Cancel</Text></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>{post ? 'Share to story' : 'New story'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          {!post ? <Pressable onPress={next} disabled={busy} hitSlop={10}><Text style={{ color: t.sub, fontSize: 15, fontWeight: '700' }}>Next{count ? ' (' + count + ')' : ''}</Text></Pressable> : null}
        <Pressable onPress={share} disabled={busy} hitSlop={10}>{busy ? <ActivityIndicator color={t.text} /> : <Text style={{ color: t.text, fontSize: 15, fontWeight: '800' }}>Share</Text>}</Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={cycle} style={[styles.preview, { width: PW, height: PH, borderColor: t.line }]}>
          <StoryCanvas story={preview} width={PW} height={PH} active={false} muted />
          {hint ? <View style={styles.hint}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{hint}</Text></View> : null}
        </Pressable>
        <Text style={{ color: t.text3, fontSize: 12, marginTop: 8 }}>Tap the preview to change style ({LAYOUT_NAMES[layout]})</Text>

        <View style={styles.row}>
          <Pressable onPress={() => pick(false)} style={[styles.chip, { backgroundColor: t.chip }]}><Text style={{ color: t.text, fontWeight: '700', fontSize: 13 }}>Photo</Text></Pressable>
          <Pressable onPress={() => pick(true)} style={[styles.chip, { backgroundColor: t.chip }]}><Text style={{ color: t.text, fontWeight: '700', fontSize: 13 }}>Video</Text></Pressable>
          {asset ? <Pressable onPress={() => setAsset(null)} style={[styles.chip, { backgroundColor: t.chip }]}><Text style={{ color: t.sub, fontWeight: '700', fontSize: 13 }}>Text only</Text></Pressable> : null}
        </View>

        {asset ? (
          <View style={styles.row}>
            {RATIOS.map((r) => (
              <Pressable key={r} onPress={() => setRatio(r)} style={[styles.chip, { backgroundColor: ratio === r ? t.accent : t.chip }]}>
                <Text style={{ color: ratio === r ? t.onAccent : t.text, fontWeight: '700', fontSize: 12.5 }}>{r.replace('/', ':')}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {!(asset && layout === 1) ? (
          <View style={styles.row}>
            {STORY_BGS.map((c) => (
              <Pressable key={c} onPress={() => setBg(c)} style={[styles.sw, { backgroundColor: c, borderColor: bg === c ? t.accent : t.line, borderWidth: bg === c ? 2.5 : 1 }]} />
            ))}
          </View>
        ) : null}

        <TextInput
          value={caption} onChangeText={setCaption} maxLength={300} multiline
          placeholder={asset ? 'Add a caption (optional)' : 'Write something…'} placeholderTextColor={t.sub}
          style={[styles.input, { backgroundColor: t.chip, color: t.text }]}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  preview: { marginTop: 10, borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  hint: { position: 'absolute', top: 10, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16, paddingHorizontal: 20, justifyContent: 'center' },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sw: { width: 34, height: 34, borderRadius: 17 },
  input: { alignSelf: 'stretch', marginHorizontal: 20, marginTop: 18, minHeight: 56, maxHeight: 140, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15.5 },
});
