import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Thumb from './Thumb';
import Icon from './Icon';
import { useTheme } from '../theme';

export function ratioOf(item) {
  const r = String(item.ratio || '4/5').split(/[\/:]/);
  const v = Number(r[0]) / Number(r[1]);
  return v > 0 && isFinite(v) ? v : 0.8; // lebar / tinggi
}
const strip = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** Satu kotak di profil. Ukuran mengikuti rasio postingan; foto >2 tampil sebagai kartu bertumpuk utuh. */
export default function ProfileTile({ item, width, onOpen }) {
  const t = useTheme();
  const m = item.media[0];
  const isVideo = m && m.type === 'video';
  const ar = ratioOf(item);
  const imgs = item.media.filter((x) => x.type !== 'video');
  const stack = item.type === 'art' && !isVideo && imgs.length > 2;
  const lock = item.privacy === 'private' ? <View style={styles.lock}><Icon name="lock" size={11} color="#fff" /></View> : null;

  if (stack) {
    const cw = Math.round(width * 0.74);
    const ch = Math.round(cw / ar);
    const H = ch + 26;
    const cards = [2, 1, 0];
    return (
      <Thumb onOpen={onOpen} style={{ width, height: H, marginBottom: 6, alignItems: 'center', justifyContent: 'center' }}>
        {cards.map((c) => (
          <View key={c} style={[styles.card, { width: cw, height: ch, backgroundColor: t.chip, transform: [{ translateX: c * 9 - 9 }, { rotate: (c === 0 ? 0 : c === 1 ? 4 : -4) + 'deg' }, { scale: 1 - c * 0.04 }], opacity: 1 - c * 0.12 }]}>
            <Image source={{ uri: imgs[c].src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={imgs[c].src} />
          </View>
        ))}
        <View style={[styles.count, { backgroundColor: 'rgba(0,0,0,0.55)' }]}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{imgs.length}</Text></View>
        {lock}
      </Thumb>
    );
  }

  if (item.type !== 'art') {
    const d = new Date(item.createdAt);
    return (
      <Thumb onOpen={onOpen} style={[styles.tile, { width, height: Math.round(width * 1.1), backgroundColor: t.chip }]}>
        <View style={{ flex: 1, padding: 12, justifyContent: 'center' }}>
          <Text style={{ color: t.sub, fontSize: 12, lineHeight: 17, fontWeight: '600', textAlign: 'center' }} numberOfLines={6}>{strip(item.text) || '—'}</Text>
        </View>
        <View style={[styles.date, { backgroundColor: t.card }]}><Text style={{ color: t.text, fontSize: 13, fontWeight: '700' }}>{d.getDate()}</Text></View>
        {lock}
      </Thumb>
    );
  }

  return (
    <Thumb onOpen={onOpen} style={[styles.tile, { width, height: Math.round(width / ar), backgroundColor: t.chip }]}>
      {isVideo ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#111' }]}>
          {m.poster ? <Image source={{ uri: m.poster }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" /> : null}
          <View style={styles.play}><Icon name="play" size={22} color="#fff" /></View>
        </View>
      ) : (
        <Image source={{ uri: m.src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={m.src} />
      )}
      {item.media.length > 1 ? <View style={[styles.count, { backgroundColor: 'rgba(0,0,0,0.55)' }]}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{item.media.length}</Text></View> : null}
      {lock}
    </Thumb>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 0, overflow: 'hidden', marginBottom: 6 },
  card: { position: 'absolute', borderRadius: 0, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, elevation: 3 },
  date: { position: 'absolute', top: 8, left: 8, minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  lock: { position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', bottom: 8, right: 8, minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  play: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', paddingLeft: 3 },
});
