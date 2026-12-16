import React from 'react';
import { Modal, View, Text, Pressable, ScrollView, StyleSheet, ToastAndroid, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import DragSheet from './DragSheet';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import Icon from './Icon';

export const artSub = (d) => [d && d.medium, d && d.size, d && d.year].filter(Boolean).join(' · ');

export default function DetailSheet({ post, visible, onClose, index = 0 }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  if (!post) return null;
  const d = post.detail || {};
  const img = (post.media[index] && post.media[index].type === 'image' ? post.media[index] : null) || post.media.find((m) => m.type === 'image');
  const pal = (img && img.palette && img.palette.length ? img.palette : []) || [];
  const rows = [['Medium', d.medium], ['Size', d.size], ['Year', d.year], ['Tools', d.tools]].filter((r) => r[1]);
  const copy = async (h) => {
    await Clipboard.setStringAsync(h);
    if (Platform.OS === 'android') ToastAndroid.show(h + ' copied', ToastAndroid.SHORT);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} />
      <GestureHandlerRootView pointerEvents="box-none" style={{ ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' }}>
      <DragSheet onClose={onClose} style={[styles.sheet, { backgroundColor: t.card, borderColor: t.line, paddingBottom: insets.bottom + 14 }]} header={(
        <View>
        <View style={[styles.grab, { backgroundColor: t.s3 }]} />
        <View style={styles.head}>
          <Text style={{ color: t.text, fontSize: 17, fontWeight: '800', flex: 1 }} numberOfLines={1}>{d.title || 'Details'}</Text>
          <Pressable onPress={onClose} hitSlop={10} style={[styles.x, { backgroundColor: t.chip }]}><Icon name="close" size={16} color={t.text} /></Pressable>
        </View>
        </View>
      )}>
        <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 6 }}>
          {img ? <Image source={{ uri: img.src }} style={{ width: '100%', height: 260, borderRadius: 12 }} contentFit="contain" /> : null}
          <Text style={{ color: t.sub, fontSize: 12.5, fontWeight: '700', marginTop: 10 }}>{post.name}</Text>
          <View style={{ marginTop: 10 }}>
            {rows.length ? rows.map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', paddingVertical: 3 }}>
                <Text style={{ color: t.sub, width: 70, fontSize: 13, fontWeight: '600' }}>{k}</Text>
                <Text style={{ color: t.text, flex: 1, fontSize: 13, fontWeight: '600' }}>{v}</Text>
              </View>
            )) : <Text style={{ color: t.sub, fontSize: 13, fontWeight: '600' }}>No details yet</Text>}
          </View>
          {pal.length && !d.noPalette ? (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
              {pal.map((h) => (
                <Pressable key={h} onPress={() => copy(h)} style={[styles.sw, { backgroundColor: h, borderColor: t.line }]}>
                  <Text style={styles.swt}>{h}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      </DragSheet>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, paddingTop: 8 },
  grab: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 10 },
  x: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sw: { flex: 1, height: 52, borderRadius: 9, borderWidth: 1, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 5 },
  swt: { color: '#fff', fontSize: 9.5, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 3 },
});
