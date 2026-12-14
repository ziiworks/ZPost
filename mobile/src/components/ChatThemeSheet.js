import React from 'react';
import { Modal, View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import DragSheet from './DragSheet';
import Icon from './Icon';
import { BUBBLES, WALLPAPERS } from '../chatTheme';
import { tick } from '../haptics';

export default function ChatThemeSheet({ visible, onClose, value, onChange, onPickPhoto, onReset }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const set = (patch) => { tick(); onChange({ ...value, ...patch }); };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} />
      <GestureHandlerRootView pointerEvents="box-none" style={{ ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' }}>
        <DragSheet onClose={onClose} style={[styles.sheet, { backgroundColor: t.card, borderColor: t.line, paddingBottom: insets.bottom + 14 }]} header={(
          <View>
            <View style={[styles.grab, { backgroundColor: t.s3 }]} />
            <View style={styles.head}>
              <Text style={{ color: t.text, fontSize: 17, fontWeight: '800', flex: 1 }}>Chat theme</Text>
              <Pressable onPress={onClose} hitSlop={10} style={[styles.x, { backgroundColor: t.chip }]}><Icon name="close" size={16} color={t.text} /></Pressable>
            </View>
          </View>
        )}>
          <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 6 }}>
            <Text style={[styles.lab, { color: t.sub }]}>Bubble color</Text>
            <View style={styles.row}>
              {BUBBLES.map((c) => {
                const on = (value.bubble || null) === c;
                return (
                  <Pressable key={c || 'def'} onPress={() => set({ bubble: c })} style={[styles.dot, { backgroundColor: c || t.accent, borderColor: on ? t.text : t.line, borderWidth: on ? 2.5 : 1 }]}>
                    {!c ? <Text style={{ color: t.onAccent, fontSize: 10, fontWeight: '800' }}>Aa</Text> : null}
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.lab, { color: t.sub }]}>Wallpaper</Text>
            <View style={styles.row}>
              {WALLPAPERS.map((w) => {
                const on = (value.wall || 'none') === w.id;
                return (
                  <Pressable key={w.id} onPress={() => set({ wall: w.id })} style={[styles.wall, { borderColor: on ? t.text : t.line, borderWidth: on ? 2.5 : 1, backgroundColor: t.chip }]}>
                    {w.colors ? <LinearGradient colors={w.colors} style={StyleSheet.absoluteFill} /> : <Ionicons name="ban-outline" size={20} color={t.sub} />}
                  </Pressable>
                );
              })}
              <Pressable onPress={onPickPhoto} style={[styles.wall, { borderColor: value.wall === 'photo' ? t.text : t.line, borderWidth: value.wall === 'photo' ? 2.5 : 1, backgroundColor: t.chip }]}>
                {value.photo ? <Image source={{ uri: value.photo }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                <Ionicons name="image-outline" size={20} color={value.photo ? '#fff' : t.sub} />
              </Pressable>
            </View>
            <Pressable onPress={onReset} style={[styles.reset, { backgroundColor: t.chip }]}><Text style={{ color: t.text, fontWeight: '700' }}>Reset to default</Text></Pressable>
            <Text style={{ color: t.text3, fontSize: 12, marginTop: 10 }}>Only you see this theme, on this device.</Text>
          </ScrollView>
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
  lab: { fontSize: 12.5, fontWeight: '700', marginTop: 8, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  wall: { width: 58, height: 84, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  reset: { height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
});
