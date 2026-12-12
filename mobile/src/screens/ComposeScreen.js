import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import { createArtPost } from '../posts';
import { feedChanged } from '../events';

export default function ComposeScreen({ navigation }) {
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const [assets, setAssets] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function pick() {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 10,
        quality: 0.85,
        exif: false,
      });
      if (!r.canceled) setAssets((cur) => [...cur, ...r.assets].slice(0, 10));
    } catch (e) {
      dlg.alert('Could not open photos', String(e.message || e));
    }
  }

  async function post() {
    if (!assets.length) return dlg.alert('Add a photo first');
    setBusy(true);
    try {
      await createArtPost({ assets, text });
      feedChanged();
      navigation.goBack();
    } catch (e) {
      dlg.alert('Could not post', String(e.message || e));
    }
    setBusy(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.top}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}><Ionicons name="close" size={28} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontWeight: '800', fontSize: 17 }}>New post</Text>
        <Pressable onPress={post} disabled={busy || !assets.length} style={[styles.postBtn, { backgroundColor: t.accent, opacity: busy || !assets.length ? 0.4 : 1 }]}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontWeight: '700' }}>Post</Text>}
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          {assets.map((a, i) => (
            <View key={a.uri + i} style={{ marginRight: 10 }}>
              <Image source={{ uri: a.uri }} style={styles.thumb} contentFit="cover" />
              <Pressable onPress={() => setAssets((c) => c.filter((_, j) => j !== i))} style={styles.rm}><Ionicons name="close" size={14} color="#fff" /></Pressable>
            </View>
          ))}
          {assets.length < 10 ? (
            <Pressable onPress={pick} style={[styles.thumb, { backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="images-outline" size={30} color={t.sub} />
              <Text style={{ color: t.sub, marginTop: 6, fontSize: 12 }}>Add photos</Text>
            </Pressable>
          ) : null}
        </ScrollView>
        <TextInput
          style={{ color: t.text, fontSize: 16, minHeight: 100, textAlignVertical: 'top', backgroundColor: t.card, borderRadius: 16, padding: 14 }}
          placeholder="Write a caption..."
          placeholderTextColor={t.sub}
          multiline
          value={text}
          onChangeText={setText}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 56 },
  postBtn: { height: 36, minWidth: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  thumb: { width: 120, height: 150, borderRadius: 16 },
  rm: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
