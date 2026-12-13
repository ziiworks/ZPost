import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import { createArtPost, createDiaryPost } from '../posts';
import { feedChanged } from '../events';

const RATIOS = ['4/5', '1/1', '3/4', '9/16', 'original'];
const MAX_MB = 50;

export default function ComposeScreen({ navigation, route }) {
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const kind = (route.params && route.params.kind) || 'photo';
  const [assets, setAssets] = useState([]);
  const [text, setText] = useState('');
  const [ratio, setRatio] = useState('4/5');
  const [busy, setBusy] = useState(false);
  const diary = kind === 'diary';
  const video = kind === 'video';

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

  const ready = diary ? !!text.trim() : assets.length > 0;

  async function post() {
    if (!ready) return dlg.alert(diary ? 'Write something first' : video ? 'Add a video first' : 'Add a photo first');
    setBusy(true);
    try {
      if (diary) await createDiaryPost({ text });
      else await createArtPost({ assets, text, ratio });
      feedChanged();
      navigation.goBack();
    } catch (e) {
      dlg.alert('Could not post', String(e.message || e));
    }
    setBusy(false);
  }

  const title = diary ? 'New diary' : video ? 'New video' : 'New post';
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.top}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}><Ionicons name="close" size={28} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontWeight: '800', fontSize: 17 }}>{title}</Text>
        <Pressable onPress={post} disabled={busy || !ready} style={[styles.postBtn, { backgroundColor: t.accent, opacity: busy || !ready ? 0.4 : 1 }]}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontWeight: '700' }}>Post</Text>}
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        {!diary ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {assets.map((a, i) => (
              <Animated.View entering={FadeIn.duration(200)} key={a.uri + i} style={{ marginRight: 10 }}>
                {video && !a.poster ? <View style={[styles.thumb, { backgroundColor: '#111' }]} /> : <Image source={{ uri: video ? a.poster : a.uri }} style={styles.thumb} contentFit="cover" />}
                {video ? <View style={styles.play}><Ionicons name="play" size={22} color="#fff" /></View> : null}
                <Pressable onPress={() => setAssets((c) => c.filter((_, j) => j !== i))} style={styles.rm}><Ionicons name="close" size={14} color="#fff" /></Pressable>
              </Animated.View>
            ))}
            {(video ? assets.length < 1 : assets.length < 10) ? (
              <Pressable onPress={pick} style={[styles.thumb, { backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name={video ? 'videocam-outline' : 'images-outline'} size={30} color={t.sub} />
                <Text style={{ color: t.sub, marginTop: 6, fontSize: 12 }}>{video ? 'Add video' : 'Add photos'}</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        ) : null}
        {!diary ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {RATIOS.map((r) => (
              <Pressable key={r} onPress={() => setRatio(r)} style={[styles.chip, { backgroundColor: ratio === r ? t.accent : t.chip }]}>
                <Text style={{ color: ratio === r ? t.onAccent : t.text, fontWeight: '700', fontSize: 12.5 }}>{r === 'original' ? 'Original' : r.replace('/', ':')}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <TextInput
          style={{ color: t.text, fontSize: 16, minHeight: diary ? 260 : 100, textAlignVertical: 'top', backgroundColor: t.card, borderRadius: 16, padding: 14 }}
          placeholder={diary ? 'Write about your day...' : 'Write a caption...'}
          placeholderTextColor={t.sub}
          multiline
          autoFocus={diary}
          value={text}
          onChangeText={setText}
        />
        {video ? <Text style={{ color: t.text3, fontSize: 12, marginTop: 10 }}>Max 60 seconds and {MAX_MB} MB. Hold the video in the feed to play at 2×.</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 56 },
  postBtn: { height: 36, minWidth: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  thumb: { width: 120, height: 150, borderRadius: 0 },
  rm: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  play: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 32, paddingHorizontal: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
