import React, { useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Share, ToastAndroid, Platform, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Icon from '../components/Icon';
import { postUrl, profileUrl } from '../api';
import { parseRatio, stripHtml } from '../util';
import * as haptic from '../haptics';

const CW = 340; // lebar kartu (dirender 1080 px saat dibagikan)
const toast = (m) => Platform.OS === 'android' && ToastAndroid.show(m, ToastAndroid.SHORT);

function Mark({ c }) {
  return <Text style={{ color: c, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 }}>ZPOST</Text>;
}

function PostCardImage({ post, dark }) {
  const fg = dark ? '#fff' : '#161618';
  const sub = dark ? 'rgba(255,255,255,0.6)' : '#7C7C82';
  const imgs = post.media.filter((m) => m.type !== 'video' ? true : !!m.poster).map((m) => ({ src: m.type === 'video' ? m.poster : m.src }));
  const first = post.media[0] || {};
  let ar = parseRatio(post.ratio, 0.8);
  if (post.ratio === 'original' && first.w && first.h) ar = first.w / first.h;
  ar = Math.min(Math.max(ar, 0.55), 1.8);
  const inner = CW - 32;
  const multi = imgs.length > 1;
  const cw = multi ? Math.round(inner * 0.8) : inner;
  const ch = Math.round(cw / ar);
  const text = stripHtml(post.text);
  const d = new Date(post.createdAt);
  return (
    <View style={{ width: CW, backgroundColor: dark ? '#111113' : '#fff', padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        {post.avatar ? <Image source={{ uri: post.avatar }} style={{ width: 32, height: 32, borderRadius: 16 }} /> : <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: dark ? '#2a2a2e' : '#E6E6E9', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: sub, fontWeight: '700' }}>{(post.name || '?')[0].toUpperCase()}</Text></View>}
        <View style={{ marginLeft: 10, flex: 1 }}>
          <Text style={{ color: fg, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{post.name}</Text>
          <Text style={{ color: sub, fontSize: 11.5 }} numberOfLines={1}>{post.handle}</Text>
        </View>
        <Mark c={sub} />
      </View>
      {imgs.length ? (
        <View style={{ height: ch + (multi ? 18 : 0), marginBottom: 12 }}>
          {(multi ? [2, 1, 0] : [0]).filter((c) => c < imgs.length).map((c) => (
            <View key={c} style={{ position: 'absolute', left: 0, top: multi ? 6 : 0, width: cw, height: ch, backgroundColor: dark ? '#222' : '#eee', transform: multi ? [{ translateX: c * 14 }, { rotate: (c === 0 ? 0 : c === 1 ? 3 : 6) + 'deg' }, { scale: 1 - c * 0.04 }] : [], shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, elevation: multi ? 3 : 0 }}>
              <Image source={{ uri: imgs[c].src }} style={StyleSheet.absoluteFill} contentFit="cover" />
            </View>
          ))}
        </View>
      ) : (
        <Text style={{ color: sub, fontSize: 12, marginBottom: 6 }}>{d.getDate()} {d.toLocaleString('en', { month: 'long' })} {d.getFullYear()}</Text>
      )}
      {text ? <Text style={{ color: fg, fontSize: 14, lineHeight: 20 }} numberOfLines={imgs.length ? 4 : 14}>{text}</Text> : null}
      <View style={{ height: 1, backgroundColor: dark ? 'rgba(255,255,255,0.12)' : '#ECECEE', marginTop: 14, marginBottom: 10 }} />
      <Text style={{ color: sub, fontSize: 11 }}>Shared from ZPost</Text>
    </View>
  );
}

function ProfileCardImage({ profile, stats, dark }) {
  const fg = dark ? '#fff' : '#1A1A1C';
  const sub = dark ? 'rgba(255,255,255,0.6)' : '#7C7C82';
  const bg = dark ? '#111113' : '#fff';
  const url = profileUrl(profile.handle);
  return (
    <View style={{ width: CW, backgroundColor: bg, alignItems: 'center', paddingBottom: 22 }}>
      <View style={{ width: CW, height: 110, backgroundColor: dark ? '#26262a' : '#E3E3E6' }}>
        {profile.banner_url ? <Image source={{ uri: profile.banner_url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </View>
      <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: bg, marginTop: -42, backgroundColor: dark ? '#2a2a2e' : '#EDEDEF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {profile.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text style={{ color: sub, fontSize: 30, fontWeight: '700' }}>{(profile.name || '?')[0].toUpperCase()}</Text>}
      </View>
      <Text style={{ color: fg, fontSize: 19, fontWeight: '800', marginTop: 8 }} numberOfLines={1}>{profile.name}</Text>
      <Text style={{ color: sub, fontSize: 13, marginTop: 1 }}>@{String(profile.handle || '').replace('@', '')}</Text>
      {profile.bio ? <Text style={{ color: fg, fontSize: 13, textAlign: 'center', marginTop: 8, paddingHorizontal: 24 }} numberOfLines={2}>{profile.bio}</Text> : null}
      <Text style={{ color: fg, fontSize: 12.5, fontWeight: '700', marginTop: 12 }}>{stats.posts} posts  ·  {stats.followers} followers  ·  {stats.likes} likes</Text>
      <View style={{ marginTop: 16, padding: 10, backgroundColor: '#fff', borderRadius: 4 }}>
        <QRCode value={url} size={128} color="#111" backgroundColor="#fff" />
      </View>
      <Text style={{ color: sub, fontSize: 11.5, marginTop: 10 }}>Scan to see my profile on ZPost</Text>
    </View>
  );
}

export default function ShareCardScreen({ navigation, route }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const dlg = useDialog();
  const { kind, post, profile, stats } = route.params;
  const shot = useRef(null);
  const [dark, setDark] = useState(t.name !== 'light');
  const [busy, setBusy] = useState(false);
  const link = kind === 'post' ? postUrl(post.id) : profileUrl(profile.handle);

  const shareImage = async () => {
    setBusy(true);
    try {
      const uri = await captureRef(shot, { format: 'png', quality: 1, result: 'tmpfile', width: 1080 });
      haptic.light();
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share' });
      else dlg.alert('Sharing not available', 'This device cannot share files.');
    } catch (e) {
      dlg.alert('Could not create the image', String(e.message || e));
    }
    setBusy(false);
  };
  const shareLink = () => Share.share({ message: (kind === 'post' ? post.name + ' on ZPost\n' : profile.name + ' on ZPost\n') + link }).catch(() => {});
  const copy = async () => { await Clipboard.setStringAsync(link); haptic.light(); toast('Link copied'); };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}><Icon name="close" size={24} color={t.text} /></Pressable>
        <Text style={{ color: t.text, fontSize: 17, fontWeight: '800' }}>{kind === 'post' ? 'Share post' : 'Share profile'}</Text>
        <Pressable onPress={() => setDark((d) => !d)} hitSlop={10}><Text style={{ color: t.sub, fontWeight: '700' }}>{dark ? 'Light' : 'Dark'}</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingVertical: 14, paddingBottom: 24 }}>
        <View ref={shot} collapsable={false}>
          {kind === 'post' ? <PostCardImage post={post} dark={dark} /> : <ProfileCardImage profile={profile} stats={stats} dark={dark} />}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 12, gap: 8 }}>
        <Pressable onPress={shareImage} disabled={busy} style={[styles.btn, { backgroundColor: t.accent }]}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontWeight: '800', fontSize: 15 }}>Share image</Text>}
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={shareLink} style={[styles.btn, { flex: 1, backgroundColor: t.chip }]}><Text style={{ color: t.text, fontWeight: '700' }}>Share link</Text></Pressable>
          <Pressable onPress={copy} style={[styles.btn, { flex: 1, backgroundColor: t.chip }]}><Text style={{ color: t.text, fontWeight: '700' }}>Copy link</Text></Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ btn: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' } });
