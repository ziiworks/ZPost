import React, { memo } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useTheme } from '../theme';
import Avatar from './Avatar';
import DeckMedia from './DeckMedia';
import LikeButton from './LikeButton';
import { stripHtml, timeAgo } from '../util';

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
      {post.text ? <Text style={{ color: t.text, fontSize: 16, lineHeight: 24 }}>{stripHtml(post.text)}</Text> : null}
    </View>
  );
}

function PostCard({ post, onLike, onOpenProfile }) {
  const t = useTheme();
  const { width: sw } = useWindowDimensions();
  const inner = sw - 28 - 2; // lebar kartu penuh (tanpa padding), seperti web
  const isArt = post.type === 'art' && post.media.length > 0;
  const text = stripHtml(post.text);
  return (
    <View style={[styles.card, { backgroundColor: t.card, borderColor: t.line }]}>
      <Pressable style={styles.head} onPress={() => onOpenProfile && onOpenProfile(post)}>
        <Avatar uri={post.avatar} name={post.name} size={40} />
        <View style={{ marginLeft: 10, flex: 1 }}>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>
            {post.name}
          </Text>
          <Text style={{ color: t.sub, fontSize: 12.5 }} numberOfLines={1}>
            {post.label ? post.label : post.type === 'art' ? 'Photo' : 'Diary'} · {timeAgo(post.createdAt)}
            {post.privacy && post.privacy !== 'public' ? ' · ' + post.privacy : ''}
          </Text>
        </View>
      </Pressable>
      {isArt ? <DeckMedia post={post} width={inner} chip={t.chip} dotColor={t.text} /> : <View style={{ paddingHorizontal: 12 }}><Diary post={post} /></View>}
      <View style={styles.actions}>
        <LikeButton liked={post.liked} count={post.likes} onPress={() => onLike(post)} />
      </View>
      {isArt && text ? (
        <Text style={{ color: t.text, fontSize: 15, lineHeight: 21, paddingHorizontal: 16, paddingBottom: 4 }}>{text}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 14, marginBottom: 16, borderRadius: 22, borderWidth: 1, paddingVertical: 4, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 2, paddingHorizontal: 14, paddingTop: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 14 },
  paper: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  paperDate: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  paperDay: { fontSize: 34, fontWeight: '800' },
});

export default memo(PostCard);
