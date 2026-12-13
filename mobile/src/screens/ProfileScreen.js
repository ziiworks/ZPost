import Thumb from '../components/Thumb';
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {View, Text, FlatList, Share, useWindowDimensions, StyleSheet} from 'react-native';
import Pressable from '../components/Press';
import { Image } from 'expo-image';
import Animated, { useSharedValue, useAnimatedScrollHandler, useAnimatedStyle } from 'react-native-reanimated';
import { useDialog } from '../components/Dialog';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Icon from '../components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import Avatar from '../components/Avatar';
import Segmented from '../components/Segmented';
import { fetchUserPosts, fetchReposts, fetchFollowerCount, calcStreak, fetchProfile, followState, followUser, unfollowUser } from '../posts';
import { onFeedChanged } from '../events';
import { stripHtml } from '../util';
import { WEB_URL } from '../api';
import { fetchHighlights, deleteHighlight } from '../stories';

const BANNER_H = 300;

function Stat({ n, label, t }) {
  return (
    <View style={styles.stat}>
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 18, letterSpacing: -0.5 }}>{n}</Text>
      <Text style={{ color: t.sub, fontSize: 11.5, fontWeight: '500', marginTop: 2 }}>{label}</Text>
    </View>
  );
}

function RoundBtn({ icon, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.roundBtn} hitSlop={6}>
      <Icon name={icon} size={21} color="#fff" />
    </Pressable>
  );
}

export default function ProfileScreen() {
  const t = useTheme();
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const route = useRoute();
  const dlg = useDialog();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  const bannerAnim = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scrollY.value) * 0.45 }, { scale: 1 + Math.max(0, -scrollY.value) / 300 }] }));
  const [hls, setHls] = useState([]);
  const { uid: myUid, profile: myProfile } = useAuth();
  const pu = route.params && route.params.uid;
  const other = !!pu && pu !== myUid;
  const uid = other ? pu : myUid;
  const [otherProfile, setOtherProfile] = useState(null);
  const [fol, setFol] = useState(null);
  const profile = other ? otherProfile : myProfile;
  useEffect(() => {
    if (!other) return;
    fetchProfile(pu).then(setOtherProfile).catch(() => {});
    followState(pu).then(setFol);
  }, [other, pu]);
  const locked = other && !!(otherProfile && otherProfile.is_private) && fol !== 'accepted';
  const toggleFollow = async () => {
    const was = fol;
    try {
      if (fol) { setFol(null); await unfollowUser(pu); setFollowers((n) => Math.max(0, n - (was === 'accepted' ? 1 : 0))); }
      else { const st = await followUser(pu); setFol(st); if (st === 'accepted') setFollowers((n) => n + 1); }
    } catch { setFol(was); }
  };
  const [posts, setPosts] = useState([]);
  const [reposts, setReposts] = useState([]);
  const [followers, setFollowers] = useState(0);
  const [filter, setFilter] = useState('all');
  const cell = Math.floor((width - 24 - 4) / 3);

  const load = useCallback(async () => {
    if (!uid) return;
    try { setPosts(await fetchUserPosts(uid)); } catch {}
    if (!other) { try { setReposts(await fetchReposts(uid)); } catch {} }
    setFollowers(await fetchFollowerCount(uid));
    try { setHls(await fetchHighlights(uid)); } catch {}
  }, [uid, other]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onFeedChanged(load), [load]);

  const live = useMemo(() => (locked ? [] : posts.filter((p) => (!p.expiresAt || p.expiresAt > Date.now()) && (!other || p.privacy !== 'private'))), [posts, locked, other]);
  const totalLikes = useMemo(() => live.reduce((a, p) => a + p.likes, 0), [live]);
  const streak = useMemo(() => calcStreak(live), [live]);
  const data = useMemo(() => {
    if (filter === 'repost') return reposts;
    return live.filter((p) =>
      filter === 'all' ? true : filter === 'art' ? p.type === 'art' : filter === 'diary' ? p.type !== 'art' : p.privacy === 'private'
    );
  }, [live, reposts, filter]);

  const name = (profile && profile.name) || '—';
  const grad = t.bg;
  const hexA = (a) => grad + Math.round(a * 255).toString(16).padStart(2, '0');

  const header = (
    <View>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: BANNER_H, backgroundColor: '#6b6b72' }, bannerAnim]}>
        {profile && profile.banner_url ? <Image source={{ uri: profile.banner_url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : (
          <LinearGradient colors={['#8d8d93', '#5b5b61', t.bg]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
        )}
        <LinearGradient colors={['rgba(0,0,0,0.38)', 'rgba(0,0,0,0)']} locations={[0, 0.26]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <LinearGradient colors={[hexA(0), hexA(0.62), hexA(1)]} locations={[0.3, 0.58, 0.97]} style={[StyleSheet.absoluteFill, { bottom: -1 }]} pointerEvents="none" />
      </Animated.View>

      <View style={[styles.top, { marginTop: 104 }]}>
        <View style={styles.avatarWrap}>
          <Avatar uri={profile && profile.avatar_url} name={name} size={86} />
        </View>
        <View style={styles.stats}>
          <Stat n={live.length} label="Posts" t={t} />
          <Stat n={followers} label="Followers" t={t} />
          <Stat n={totalLikes} label="Likes" t={t} />
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: t.text, fontSize: 19, fontWeight: '700', letterSpacing: -0.5, textShadowColor: t.bg + '80', textShadowRadius: 8 }} numberOfLines={1}>{name}</Text>
          <Ionicons name="checkmark-circle" size={16} color="#7a5cff" style={{ marginLeft: 6 }} />
        </View>
        <Text style={{ color: t.sub, fontSize: 13.5, fontWeight: '500', marginTop: 2 }}>{profile && profile.handle ? '@' + profile.handle : ''}</Text>
        {profile && profile.bio ? <Text style={{ color: t.text, fontSize: 14, lineHeight: 20, fontWeight: '500', marginTop: 9 }}>{profile.bio}</Text> : null}
        <View style={[styles.streak, { backgroundColor: t.chip }]}>
          <Ionicons name={streak > 0 ? 'flame' : 'pencil'} size={14} color={streak > 0 ? '#ff7a1a' : t.sub} />
          <Text style={{ color: streak > 0 ? t.text : t.sub, fontSize: 12, fontWeight: '700', marginLeft: 6 }}>
            {streak > 0 ? `${streak}-day streak` : 'Start your streak today'}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        {other ? (
          <>
            <Pressable style={[styles.btn, { backgroundColor: fol ? t.chip : t.accent }]} onPress={toggleFollow}>
              <Text style={[styles.btnText, { color: fol ? t.text : t.onAccent }]}>{fol === 'accepted' ? 'Following' : fol === 'pending' ? 'Requested' : 'Follow'}</Text>
            </Pressable>
            <Pressable style={[styles.btn, { backgroundColor: t.chip }]} onPress={() => nav.navigate('Chat', { uid: pu, name: name, handle: profile && profile.handle, avatar: profile && profile.avatar_url })}>
              <Text style={[styles.btnText, { color: t.text }]}>Message</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable style={[styles.btn, { backgroundColor: t.chip }]} onPress={() => nav.navigate('EditProfile')}>
              <Text style={[styles.btnText, { color: t.text }]}>Edit Profile</Text>
            </Pressable>
            <Pressable style={[styles.btn, { backgroundColor: t.chip }]} onPress={() => Share.share({ message: `${name} on ZPost — ${WEB_URL}` }).catch(() => {})}>
              <Text style={[styles.btnText, { color: t.text }]}>Share Profile</Text>
            </Pressable>
          </>
        )}
      </View>

      {hls.length ? (
        <FlatList
          horizontal
          data={hls}
          keyExtractor={(h) => h.id}
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 16 }}
          contentContainerStyle={{ paddingHorizontal: 16 }}
          renderItem={({ item: h }) => {
            const m = h.stories[0] && h.stories[0].media[0];
            return (
              <Pressable
                style={{ width: 74, alignItems: 'center', marginRight: 6 }}
                onPress={() => nav.navigate('StoryViewer', { groups: [{ authorId: uid, name, avatar: profile && profile.avatar_url, mine: !other, hl: true, stories: h.stories }], gi: 0 })}
                onLongPress={() => { if (!other) dlg.confirm({ title: 'Delete highlight?', message: 'The stories inside are not deleted from the app.', confirmText: 'Delete', danger: true, onConfirm: async () => { try { await deleteHighlight(h.id); setHls((c) => c.filter((x) => x.id !== h.id)); } catch {} } }); }}
              >
                <View style={{ width: 66, height: 66, borderRadius: 33, borderWidth: 1.5, borderColor: t.line, padding: 3 }}>
                  <View style={{ flex: 1, borderRadius: 30, overflow: 'hidden', backgroundColor: h.stories[0] && h.stories[0].bg ? h.stories[0].bg : t.chip }}>
                    {m && m.type === 'image' ? <Image source={{ uri: m.src }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                  </View>
                </View>
                <Text style={{ color: t.text, fontSize: 11.5, fontWeight: '600', marginTop: 5, maxWidth: 70 }} numberOfLines={1}>{h.title}</Text>
              </Pressable>
            );
          }}
        />
      ) : null}
      <Segmented
        items={other ? [['all', 'All'], ['art', 'Photo'], ['diary', 'Diary']] : [['all', 'All'], ['art', 'Photo'], ['diary', 'Diary'], ['private', 'Private'], ['repost', 'Repost']]}
        value={filter}
        onChange={setFilter}
        style={{ marginHorizontal: 16, marginTop: 14, marginBottom: 12 }}
      />
    </View>
  );

  const renderItem = ({ item, index }) => {
    const m = item.media[0];
    const img = m && m.type !== 'video';
    const d = new Date(item.createdAt);
    return (
      <Thumb onOpen={(origin) => nav.navigate('PostView', { posts: data, index, origin })} style={{ width: cell, height: Math.round(cell * 1.25), margin: 1, backgroundColor: t.chip, borderRadius: 6, overflow: 'hidden' }}>
        {img ? (
          <Image source={{ uri: m.src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={m.src} />
        ) : (
          <View style={{ flex: 1, padding: 8, justifyContent: 'center' }}>
            <Text style={{ color: t.sub, fontSize: 11, lineHeight: 15, fontWeight: '600', textAlign: 'center' }} numberOfLines={4}>{stripHtml(item.text) || '—'}</Text>
          </View>
        )}
        {item.type !== 'art' ? (
          <View style={[styles.date, { backgroundColor: t.card }]}>
            <Text style={{ color: t.text, fontSize: 13, fontWeight: '700' }}>{d.getDate()}</Text>
          </View>
        ) : null}
        {item.privacy === 'private' ? (
          <View style={styles.lock}><Ionicons name="lock-closed" size={11} color="#fff" /></View>
        ) : null}
        {item.media.length > 1 ? (
          <View style={styles.multi}>
            {item.media.slice(0, 5).map((_, i) => <View key={i} style={styles.mdot} />)}
          </View>
        ) : null}
      </Thumb>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Animated.FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={data}
        keyExtractor={(p) => p.id}
        numColumns={3}
        ListHeaderComponent={header}
        columnWrapperStyle={{ paddingHorizontal: 11 }}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 130 }}
        initialNumToRender={12}
        windowSize={7}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingTop: 30 }}>
            <Text style={{ color: t.text, fontWeight: '700', fontSize: 16 }}>{locked ? 'This account is private' : 'Nothing yet'}</Text>
            <Text style={{ color: t.sub, marginTop: 4 }}>{locked ? 'Follow to see their posts.' : other ? '' : 'Tap + to start.'}</Text>
          </View>
        }
      />
      <View pointerEvents="box-none" style={[styles.topbar, { paddingTop: insets.top + 10 }]}>
        {other ? <RoundBtn icon="back" onPress={() => nav.goBack()} /> : <Text style={styles.title}>Profile</Text>}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {other ? null : <RoundBtn icon="settings" onPress={() => nav.navigate('Settings')} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: -0.5, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 8 },
  roundBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.32)', alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 16, paddingRight: 6 },
  avatarWrap: { width: 92, height: 92, borderRadius: 46, borderWidth: 3, borderColor: '#fff', overflow: 'hidden', elevation: 6 },
  stats: { flex: 1, flexDirection: 'row', marginBottom: 4 },
  stat: { flex: 1, alignItems: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingTop: 12 },
  btn: { flex: 1, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 14, fontWeight: '700' },
  date: { position: 'absolute', left: 6, top: 6, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  lock: { position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  multi: { position: 'absolute', bottom: 5, left: 5, flexDirection: 'row', gap: 2 },
  mdot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.9)' },
});
