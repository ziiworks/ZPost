import React, { memo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {View, Text, Share, Linking, StyleSheet, useWindowDimensions} from 'react-native';
import Pressable from './Press';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { setSave } from '../posts';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme';
import Avatar from './Avatar';
import DeckMedia from './DeckMedia';
import LikeButton from './LikeButton';
import Icon from './Icon';
import DetailSheet, { artSub } from './DetailSheet';
import SendToSheet from './SendToSheet';
import { stripHtml, timeAgo } from '../util';
import RichText from './RichText';
import { postUrl } from '../api';
import * as Clipboard from 'expo-clipboard';
import { useDialog } from './Dialog';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Diary({ post }) {
  const t = useTheme();
  const d = new Date(post.createdAt);
  return (
    <View style={[styles.paper, { backgroundColor: t.bg, borderColor: t.line }]}>
      <View style={styles.paperDate}>
        <Text style={[styles.paperDay, { color: t.text }]}>{d.getDate()}</Text>
        <Text style={{ color: t.sub, fontSize: 12, marginLeft: 8 }}>
          {MONTHS[d.getMonth()]} {d.getFullYear()}
        </Text>
      </View>
      {post.text ? <RichText html={post.text} style={{ color: t.text, fontSize: 16, lineHeight: 24 }} /> : null}
    </View>
  );
}

function palOf(post, idx = 0) {
  if (post.detail && post.detail.noPalette) return [];
  const m = post.media[idx] && post.media[idx].type === 'image' ? post.media[idx] : null;
  if (m && m.palette && m.palette.length) return m.palette;
  return idx === 0 && Array.isArray(post.palette) ? post.palette : [];
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const stamp = (ts) => {
  const d = new Date(ts);
  const y = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
  return d.getDate() + ' ' + MON[d.getMonth()] + y + ' · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

function PostCard({ post, onLike, onRepost, onDelete, onOpenProfile, enter, active }) {
  const t = useTheme();
  const dlg = useDialog();
  const nav = useNavigation();
  const { width: sw } = useWindowDimensions();
  const inner = sw;
  const [detail, setDetail] = useState(false);
  const [saved, setSaved] = useState(!!post.saved);
  const toggleSave = () => {
    const n = !saved;
    setSaved(n);
    setSave(post.id, n).catch(() => setSaved(!n));
  };
  const [palOpen, setPalOpen] = useState(false);
  const [sendTo, setSendTo] = useState(false);
  const isArt = post.type === 'art' && post.media.length > 0;
  const text = stripHtml(post.text);
  const d = post.detail || {};
  const [slide, setSlide] = useState(0);
  const pal = palOf(post, slide);
  const sub = artSub(d);
  const typeLabel = post.label ? post.label : post.type === 'art' ? (post.media[0] && post.media[0].type === 'video' ? 'Video' : 'Photo') : 'Diary';

  const more = () => {
    const items = [];
    items.push({ label: 'Share', onPress: () => Share.share({ message: `${post.name} on ZPost\n${postUrl(post.id)}` }).catch(() => {}) });
    if (post.mine) items.push({ label: 'Delete post', danger: true, onPress: () => dlg.confirm({ title: 'Delete this post?', message: 'This cannot be undone.', confirmText: 'Delete', danger: true, onConfirm: () => onDelete && onDelete(post) }) });
    dlg.actions({ title: post.name, items });
  };

  return (
    <Animated.View style={styles.card} entering={enter ? FadeInDown.delay(enter * 70).duration(300) : undefined}>
      <View style={styles.head}>
        <Pressable style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }} onPress={() => nav.navigate('UserProfile', { uid: post.authorId })}>
          {post.collabs && post.collabs.length ? (
            <View style={{ width: 54, height: 38 }}>
              <View style={{ position: 'absolute', left: 0 }}><Avatar uri={post.avatar} name={post.name} size={38} /></View>
              <View style={{ position: 'absolute', left: 18, borderWidth: 2, borderColor: t.bg, borderRadius: 21 }}><Avatar uri={post.collabs[0].avatar} name={post.collabs[0].name} size={34} /></View>
            </View>
          ) : <Avatar uri={post.avatar} name={post.name} size={38} />}
          <View style={{ marginLeft: 10, flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 14, letterSpacing: -0.3, flexShrink: 1 }} numberOfLines={1}>{post.collabs && post.collabs.length ? post.name + ' and ' + post.collabs.map((c) => c.name).join(', ') : post.name}</Text>
              {post.verified ? <Ionicons name="checkmark-circle" size={15} color="#1D9BF0" style={{ marginLeft: 4 }} /> : null}
              {post.privacy === 'private' ? (
                <View style={{ marginLeft: 6 }}><Icon name="lock" size={11} color={t.sub} /></View>
              ) : null}
            </View>
            <Text style={{ color: t.text3, fontSize: 12, fontWeight: '600', marginTop: 1 }} numberOfLines={1}>
              {[post.location, stamp(post.createdAt)].filter(Boolean).join(' · ')}{post.expiresAt ? ' · 24h' : ''}
            </Text>
          </View>
        </Pressable>
        <Pressable onPress={more} hitSlop={10} style={styles.more}><Icon name="more" size={21} color={t.text} /></Pressable>
      </View>

      {isArt ? <DeckMedia post={post} width={inner} chip={t.chip} dotColor={t.text} active={!!active} onIndex={setSlide} /> : <View style={{ paddingHorizontal: 12 }}><Diary post={post} /></View>}

      {isArt && (d.title || sub || d.tools || pal.length) ? (
        <View style={styles.label}>
          <Pressable style={{ flex: 1 }} onPress={() => (d.title || sub || d.tools) && setDetail(true)}>
            {d.title ? <Text style={{ color: t.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 }} numberOfLines={2}>{d.title}</Text> : null}
            {sub ? <Text style={{ color: t.sub, fontSize: 11.5, fontWeight: '700' }}>{sub}</Text> : null}
            {d.title || sub || d.tools ? <View style={[styles.more2, { backgroundColor: t.accent }]}><Text style={{ color: t.onAccent, fontSize: 11, fontWeight: '700' }}>View details ›</Text></View> : null}
          </Pressable>
          {pal.length ? (
            <Pressable onPress={() => setPalOpen((v) => !v)} style={[styles.alBtn, { backgroundColor: palOpen ? t.accent : t.chip }]}>
              {pal.slice(0, 3).map((h) => <View key={h} style={[styles.dot, { backgroundColor: h }]} />)}
              <Text style={{ color: palOpen ? t.onAccent : t.text, fontSize: 11.5, fontWeight: '700', marginLeft: 3 }}>Palette</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {isArt && palOpen && pal.length ? (
        <View style={styles.palRow}>
          {pal.map((h, i) => (
            <Animated.View key={h} entering={ZoomIn.delay(i * 40).duration(220)} style={[styles.sw, { backgroundColor: h, borderColor: t.line }]} />
          ))}
        </View>
      ) : null}

      {isArt && text ? <Text style={{ color: t.text, fontSize: 15, lineHeight: 22, fontWeight: '600', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4 }}>{text}</Text> : null}

      <View style={styles.actions}>
        <LikeButton liked={post.liked} count={post.likes} hideCount={post.hideCounts && !post.mine} onPress={() => onLike(post)} />
        <Pressable hitSlop={8} style={[styles.act, { flexDirection: 'row' }]} onPress={() => nav.navigate('Comments', { postId: post.id })}>
          <Icon name="comment" size={21} color={t.sub} />
          {post.comments && !(post.hideCounts && !post.mine) ? <Text style={{ color: t.sub, marginLeft: 6, fontWeight: '700', fontSize: 13 }}>{post.comments}</Text> : null}
        </Pressable>
        {post.privacy !== 'private' ? (
          <Pressable hitSlop={8} style={styles.act} onPress={() => dlg.actions({ title: 'Share', items: [
              ...(isArt && post.media.some((m) => m.type === 'image') ? [{ label: 'Add to your story', onPress: () => nav.navigate('StoryCompose', { post }) }] : []),
              { label: 'Send in chat', onPress: () => setSendTo(true) },
              { label: 'Share as image', onPress: () => nav.navigate('ShareCard', { kind: 'post', post }) },
              { label: 'Share link', onPress: () => Share.share({ message: `${post.name} on ZPost\n${postUrl(post.id)}` }).catch(() => {}) },
              { label: 'Copy link', onPress: () => Clipboard.setStringAsync(postUrl(post.id)).catch(() => {}) },
            ] })}>
            <Icon name="share" size={21} color={t.sub} />
          </Pressable>
        ) : null}
        <Pressable hitSlop={8} style={styles.act} onPress={() => onRepost && onRepost(post)}>
          <Icon name="repost" size={21} color={post.reposted ? t.text : t.sub} />
        </Pressable>
        <Pressable hitSlop={8} style={[styles.act, { marginLeft: 'auto' }]} onPress={toggleSave}>
          <Icon name="bookmark" size={21} color={saved ? t.text : t.sub} fill={saved ? t.text : 'none'} />
        </Pressable>
        {post.forSale ? (
          <Pressable style={[styles.buy, { backgroundColor: t.chip }]} onPress={() => post.buyLink && Linking.openURL(/^https?:/i.test(post.buyLink) ? post.buyLink : 'https://' + post.buyLink).catch(() => {})}>
            <Icon name="cart" size={15} color={t.text} />
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 12.5, marginLeft: 6, maxWidth: 140 }} numberOfLines={1}>{(post.buyLabel || 'Buy') + (post.price ? ' · ' + post.price : '')}</Text>
          </Pressable>
        ) : null}
      </View>
      <DetailSheet post={post} index={slide} visible={detail} onClose={() => setDetail(false)} />
      <SendToSheet post={post} visible={sendTo} onClose={() => setSendTo(false)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
  more: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, marginLeft: 6 },
  label: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 18, paddingTop: 6, paddingBottom: 4, gap: 10 },
  more2: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99 },
  alBtn: { height: 30, paddingHorizontal: 10, borderRadius: 99, flexDirection: 'row', alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 2 },
  palRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingBottom: 8 },
  sw: { width: 28, height: 28, borderRadius: 14, borderWidth: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 2, paddingBottom: 8 },
  act: { height: 38, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  buy: { marginLeft: 8, height: 32, paddingHorizontal: 12, borderRadius: 99, flexDirection: 'row', alignItems: 'center', marginRight: 6 },
  paper: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  paperDate: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  paperDay: { fontSize: 34, fontWeight: '800' },
});

export default memo(PostCard);
