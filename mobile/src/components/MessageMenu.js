import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useTheme } from '../theme';
import { light } from '../haptics';

export const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

/** Menu tekan-lama ala Telegram: latar diburamkan, bar reaksi di atas, aksi di bawah pesan. */
export default function MessageMenu({ item, onClose, onReact, onReply, onCopy, onEdit, canEdit, onDeleteMe, onDeleteAll }) {
  const t = useTheme();
  if (!item) return null;
  const mine = item.mine;
  const myEmoji = (item.reactions || []).find((r) => r.mine);
  const act = (fn) => () => { light(); onClose(); setTimeout(fn, 60); };
  const rows = [
    { icon: 'arrow-undo-outline', label: 'Reply', fn: onReply },
    item.text ? { icon: 'copy-outline', label: 'Copy', fn: onCopy } : null,
    canEdit ? { icon: 'create-outline', label: 'Edit', fn: onEdit } : null,
    { icon: 'eye-off-outline', label: 'Delete for me', fn: onDeleteMe },
    mine ? { icon: 'trash-outline', label: 'Delete for everyone', fn: onDeleteAll, danger: true } : null,
  ].filter(Boolean);
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View entering={FadeIn.duration(160)} style={StyleSheet.absoluteFill}>
        <BlurView intensity={55} tint="dark" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.38)' }]} />
      </Animated.View>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View pointerEvents="box-none" style={[styles.wrap, { alignItems: mine ? 'flex-end' : 'flex-start' }]}>
        <Animated.View entering={ZoomIn.duration(170)} style={{ alignItems: mine ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
          <View style={[styles.rx, { backgroundColor: t.card }]}>
            {EMOJIS.map((e) => (
              <Pressable key={e} onPress={act(() => onReact(myEmoji && myEmoji.emoji === e ? null : e))} style={[styles.em, myEmoji && myEmoji.emoji === e ? { backgroundColor: t.chip } : null]}>
                <Text style={{ fontSize: 26 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ marginTop: 10, marginBottom: 10 }}>
            {item.img ? <Image source={{ uri: item.img }} style={{ width: 220, height: 220, borderRadius: 16 }} contentFit="cover" /> : null}
            {item.text ? (
              <View style={[styles.bubble, { backgroundColor: mine ? t.accent : t.chip, marginTop: item.img ? 4 : 0 }]}>
                <Text style={{ color: mine ? t.onAccent : t.text, fontSize: 15.5, lineHeight: 21 }}>{item.text}</Text>
              </View>
            ) : null}
          </View>
          <View style={[styles.card, { backgroundColor: t.card }]}>
            {rows.map((r, i) => (
              <Pressable key={r.label} onPress={act(r.fn)} style={[styles.row, i ? { borderTopColor: t.line, borderTopWidth: StyleSheet.hairlineWidth } : null]}>
                <Text style={{ color: r.danger ? t.danger : t.text, fontSize: 15.5, fontWeight: '600', flex: 1 }}>{r.label}</Text>
                <Ionicons name={r.icon} size={20} color={r.danger ? t.danger : t.text} />
              </Pressable>
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', paddingHorizontal: 14 },
  rx: { flexDirection: 'row', borderRadius: 30, padding: 4 },
  em: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: 300, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  card: { borderRadius: 16, minWidth: 210, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 48 },
});
