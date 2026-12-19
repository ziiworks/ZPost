import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Thumb from './Thumb';
import { Ionicons } from '@expo/vector-icons';
import Icon from './Icon';
import { useTheme } from '../theme';

const strip = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** Kotak profil: 3 kolom, rasio 4:5. Foto tunggal dipotong rapi (cover); banyak foto tampil seperti tumpukan kartu seperti di beranda. */
export default function ProfileTile({ item, width, onOpen, ratio = 1.25 }) {
  const t = useTheme();
  const m = item.media[0];
  const isVideo = m && m.type === 'video';
  const imgs = item.media.filter((x) => x.type !== 'video');
  const multi = item.type === 'art' && !isVideo && imgs.length > 1;
  const h = Math.round(width * ratio);
  const lock = item.privacy === 'private' ? <View style={styles.lock}><Icon name="lock" size={10} color="#fff" /></View> : null;

  if (item.type !== 'art') {
    const d = new Date(item.createdAt);
    return (
      <Thumb onOpen={onOpen} style={[styles.tile, { width, height: h, backgroundColor: t.chip }]}>
        <View style={{ flex: 1, padding: 10, justifyContent: 'center' }}>
          <Text style={{ color: t.sub, fontSize: 11.5, lineHeight: 16, fontWeight: '700', textAlign: 'center' }} numberOfLines={7}>{strip(item.text) || '—'}</Text>
        </View>
        <View style={[styles.date, { backgroundColor: t.card }]}><Text style={{ color: t.text, fontSize: 12, fontWeight: '700' }}>{d.getDate()}</Text></View>
        {lock}
      </Thumb>
    );
  }
  if (multi) {
    const iw = width - 10, ih = h - 10;
    const card = (im, extra, dim) => (
      <View style={[styles.card, { left: 5, top: 5, width: iw, height: ih, backgroundColor: t.chip }, extra]}>
        <Image source={{ uri: im.src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={im.src} />
        {dim ? <View style={[StyleSheet.absoluteFill, { backgroundColor: dim }]} /> : null}
      </View>
    );
    // Tumpukan kartu seperti di beranda: kartu belakang sedikit miring dan lebih kecil.
    return (
      <Thumb onOpen={onOpen} style={{ width, height: h }}>
        {imgs[2] ? card(imgs[2], { transform: [{ rotate: '-4.5deg' }, { scale: 0.96 }] }, 'rgba(0,0,0,0.4)') : null}
        {card(imgs[1], { transform: [{ rotate: '4.5deg' }, { scale: 0.96 }] }, 'rgba(0,0,0,0.22)')}
        {card(imgs[0], null, null)}
        <View style={styles.multi}><Ionicons name="copy" size={11} color="#fff" /><Text style={{ color: '#fff', fontSize: 10.5, fontWeight: '700', marginLeft: 3 }}>{imgs.length}</Text></View>
        {lock}
      </Thumb>
    );
  }
  return (
    <Thumb onOpen={onOpen} style={[styles.tile, { width, height: h, backgroundColor: t.chip }]}>
      {isVideo ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#111' }]}>
          {m.poster ? <Image source={{ uri: m.poster }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" /> : null}
          <View style={styles.play}><Icon name="play" size={18} color="#fff" /></View>
        </View>
      ) : (
        <Image source={{ uri: m.src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={m.src} />
      )}
      {lock}
    </Thumb>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 0, overflow: 'hidden' },
  card: { position: 'absolute', borderRadius: 0, overflow: 'hidden' },
  date: { position: 'absolute', top: 6, left: 6, minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  lock: { position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  multi: { position: 'absolute', top: 11, right: 11, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)' },
  play: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
});
