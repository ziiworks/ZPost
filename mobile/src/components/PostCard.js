import React, { memo, useState, useCallback } from 'react';
import { View, Text, FlatList, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';
import Avatar from './Avatar';
import { stripHtml, parseRatio, timeAgo } from '../util';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Media({ post, width }) {
  const t = useTheme();
  const [idx, setIdx] = useState(0);
  const first = post.media[0] || {};
  let ratio = parseRatio(post.ratio, 0.8);
  if (post.ratio === 'original' && first.w && first.h) ratio = first.w / first.h;
  const height = Math.round(width / ratio);
  const radius = typeof post.radius === 'number' ? post.radius : 18;
  const onScroll = useCallback(
    (e) => setIdx(Math.round(e.nativeEvent.contentOffset.x / width)),
    [width]
  );
  const renderItem = useCallback(
    ({ item }) =>
      item.type === 'video' ? (
        <View style={{ width, height, backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center' }}>
          {item.poster ? <Image source={{ uri: item.poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          <Ionicons name="play-circle" size={56} color="#fff" />
        </View>
      ) : (
        <Image
          source={{ uri: item.src }}
          style={{ width, height }}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          recyclingKey={item.src}
        />
      ),
    [width, height, t.chip]
  );
  return (
    <View style={{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: t.chip }}>
      <FlatList
        data={post.media}
        keyExtractor={(m, i) => (m.src || '') + i}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        initialNumToRender={1}
        windowSize={3}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />
      {post.media.length > 1 ? (
        <View style={styles.dots}>
          {post.media.map((_, i) => (
            <View key={i} style={[styles.dot, { opacity: i === idx ? 1 : 0.45, width: i === idx ? 14 : 6 }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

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
  const width = sw - 24;
  const isArt = post.type === 'art' && post.media.length > 0;
  const text = stripHtml(post.text);
  return (
    <View style={[styles.card, { backgroundColor: t.card }]}>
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
      {isArt ? <Media post={post} width={width - 0} /> : <Diary post={post} />}
      <View style={styles.actions}>
        <Pressable hitSlop={10} onPress={() => onLike(post)} style={styles.act}>
          <Ionicons name={post.liked ? 'heart' : 'heart-outline'} size={26} color={post.liked ? t.danger : t.text} />
          <Text style={{ color: t.text, marginLeft: 6, fontWeight: '600' }}>{post.likes}</Text>
        </Pressable>
      </View>
      {isArt && text ? (
        <Text style={{ color: t.text, fontSize: 15, lineHeight: 21, paddingHorizontal: 4, paddingBottom: 4 }}>{text}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginBottom: 14, borderRadius: 24, padding: 12 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 2 },
  act: { flexDirection: 'row', alignItems: 'center' },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 4 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  paper: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  paperDate: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  paperDay: { fontSize: 34, fontWeight: '800' },
});

export default memo(PostCard);
