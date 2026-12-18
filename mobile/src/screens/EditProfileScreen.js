import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet, Switch } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import { useDialog } from '../components/Dialog';
import Avatar from '../components/Avatar';
import { updateProfile } from '../posts';
import { uploadFile } from '../api';
import ImageEditor from '../components/ImageEditor';
import BadgeIcon from '../components/BadgeIcon';
import SocialIcon from '../components/SocialIcon';
import { PLATFORMS, detect, hostOf, parseInput } from '../socials';
import { rest } from '../api';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

const MAX_BANNER = 1024 * 1024;
const sizeOf = async (uri) => { try { const i = await FileSystem.getInfoAsync(uri); return i && i.size ? i.size : 0; } catch { return 0; } };
// Kecilkan sampai muat di bawah 1 MB; mengembalikan null jika tetap terlalu besar.
async function fitBanner(a) {
  let cur = a;
  for (const [w, q] of [[null, 0.9], [1200, 0.8], [1000, 0.7], [800, 0.6]]) {
    if ((await sizeOf(cur.uri)) <= MAX_BANNER) return cur;
    const r = await ImageManipulator.manipulateAsync(a.uri, w ? [{ resize: { width: w } }] : [], { compress: q, format: ImageManipulator.SaveFormat.JPEG });
    cur = { uri: r.uri, width: r.width, height: r.height, mimeType: 'image/jpeg' };
  }
  return (await sizeOf(cur.uri)) <= MAX_BANNER ? cur : null;
}

export default function EditProfileScreen({ navigation }) {
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const { uid, profile, refreshProfile } = useAuth();
  const [name, setName] = useState((profile && profile.name) || '');
  const [bio, setBio] = useState((profile && profile.bio) || '');
  const [job, setJob] = useState((profile && profile.job) || '');
  const [place, setPlace] = useState((profile && profile.location) || '');
  const isoToDmy = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const [bday, setBday] = useState(isoToDmy(profile && profile.birthday));
  const [bdayPub, setBdayPub] = useState(!(profile && profile.birthday_public === false));
  const fmtDmy = (v) => { const d = v.replace(/\D/g, '').slice(0, 8); return d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; };
  const [avatar, setAvatar] = useState(null);
  const [banner, setBanner] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null); // { kind, asset }
  const [owned, setOwned] = useState([]);
  const [pins, setPins] = useState((profile && profile.pinned_badges) || []);
  useEffect(() => { rest(`user_badges?select=badge_key,badges(name,sort)&user_id=eq.${uid}`).then((r) => setOwned((r || []).filter((b) => b.badges).sort((a, b) => a.badges.sort - b.badges.sort))).catch(() => {}); }, [uid]);
  const [links, setLinks] = useState((profile && Array.isArray(profile.links) ? profile.links : []));
  const [linkIn, setLinkIn] = useState('');
  const [linkPlat, setLinkPlat] = useState(null);
  const parsed = parseInput(linkIn, linkPlat);
  const needPlat = !!parsed && parsed.need === 'platform';
  const liveKind = parsed && parsed.url ? parsed.kind : (!needPlat && linkIn.trim() ? (detect(/^https?:\/\//i.test(linkIn.trim()) ? linkIn.trim() : 'https://' + linkIn.trim()) || { key: 'link' }).key : null);
  const addLink = () => {
    if (!parsed) return;
    if (parsed.error) return dlg.alert('Cannot add link', parsed.error);
    if (parsed.need) return dlg.alert('Pick a platform', 'Choose where this username is from.');
    if (links.length >= 6) return dlg.alert('Limit reached', 'You can add up to 6 links.');
    if (links.some((l) => l.url === parsed.url)) return dlg.alert('Already added');
    setLinks((a) => [...a, { url: parsed.url, kind: parsed.kind }]);
    setLinkIn(''); setLinkPlat(null);
  };
  const togglePin = (k) => setPins((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length >= 4 ? p : [...p, k]));

  async function pick(kind) {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (r.canceled) return;
      const a = r.assets[0];
      const gif = /gif/i.test(a.mimeType || '') || /\.gif($|\?)/i.test(a.uri || '');
      if (kind === 'banner' && gif) {
        const sz = a.fileSize || (await sizeOf(a.uri));
        if (sz > MAX_BANNER) return dlg.alert('GIF is too large', 'Banner must be 1 MB or smaller. This GIF is ' + (sz / 1048576).toFixed(1) + ' MB.');
        setBanner({ uri: a.uri, width: a.width, height: a.height, mimeType: 'image/gif' });
        return;
      }
      if (kind === 'avatar' && gif) { dlg.alert('GIF not supported here', 'Profile photos must be a still image.'); return; }
      setEditing({ kind, asset: a });
    } catch (e) { dlg.alert('Could not open photos', String(e.message || e)); }
  }
  async function save() {
    if (!name.trim()) return dlg.alert('Name is required');
    setBusy(true);
    try {
      const f = { name: name.trim(), bio: bio.trim(), job: job.trim() || null, location: place.trim() || null };
      f.birthday_public = bdayPub;
      f.links = links.slice(0, 6);
      f.pinned_badges = pins.filter((k) => owned.some((b) => b.badge_key === k)).slice(0, 4);
      if (!bday) f.birthday = null;
      else {
        const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(bday);
        const dt = m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
        if (!m || dt.getDate() !== Number(m[1]) || dt.getMonth() !== Number(m[2]) - 1 || dt.getFullYear() < 1900 || dt > new Date()) { setBusy(false); return dlg.alert('Check the birthday', 'Use DD/MM/YYYY, for example 21/03/2000.'); }
        f.birthday = m[3] + '-' + m[2] + '-' + m[1];
      }
      if (avatar) f.avatar_url = await uploadFile(avatar.uri, 'avatar.jpg', avatar.mimeType || 'image/jpeg');
      if (banner) { const gifB = /gif/i.test(banner.mimeType || ''); f.banner_url = await uploadFile(banner.uri, gifB ? 'banner.gif' : 'banner.jpg', gifB ? 'image/gif' : (banner.mimeType || 'image/jpeg')); }
      await updateProfile(uid, f);
      await refreshProfile();
      navigation.goBack();
    } catch (e) { dlg.alert('Could not save', String(e.message || e)); }
    setBusy(false);
  }
  const bannerUri = (banner && banner.uri) || (profile && profile.banner_url);
  const avatarUri = (avatar && avatar.uri) || (profile && profile.avatar_url);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10}><Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Cancel</Text></Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>Edit Profile</Text>
        <Pressable onPress={save} disabled={busy} hitSlop={10}>{busy ? <ActivityIndicator color={t.text} /> : <Text style={{ color: t.text, fontSize: 15, fontWeight: '800' }}>Save</Text>}</Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => pick('banner')} style={[styles.banner, { backgroundColor: t.chip, borderColor: t.line }]}>
          {bannerUri ? <Image source={{ uri: bannerUri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          <View style={styles.cam}><Ionicons name="camera" size={18} color="#fff" /></View>
        </Pressable>
        <Pressable onPress={() => pick('avatar')} style={{ marginTop: -36, marginLeft: 16, alignSelf: 'flex-start' }}>
          <View style={[styles.av, { borderColor: t.bg }]}><Avatar uri={avatarUri} name={name} size={78} /></View>
          <View style={[styles.cam, { right: -2, bottom: 2 }]}><Ionicons name="camera" size={16} color="#fff" /></View>
        </Pressable>
        <Text style={[styles.l, { color: t.sub }]}>Name</Text>
        <TextInput value={name} onChangeText={setName} maxLength={40} style={[styles.in, { backgroundColor: t.card, borderColor: t.line, color: t.text }]} placeholderTextColor={t.sub} />
        <Text style={[styles.l, { color: t.sub }]}>Bio</Text>
        <TextInput value={bio} onChangeText={setBio} maxLength={160} multiline style={[styles.in, { backgroundColor: t.card, borderColor: t.line, color: t.text, height: 110, textAlignVertical: 'top', paddingTop: 12 }]} placeholderTextColor={t.sub} />
        <Text style={[styles.l, { color: t.sub }]}>Job</Text>
        <TextInput value={job} onChangeText={setJob} maxLength={60} placeholder="e.g. Illustrator" style={[styles.in, { backgroundColor: t.card, borderColor: t.line, color: t.text }]} placeholderTextColor={t.sub} />
        <Text style={[styles.l, { color: t.sub }]}>Location</Text>
        <TextInput value={place} onChangeText={setPlace} maxLength={60} placeholder="e.g. Jakarta, Indonesia" style={[styles.in, { backgroundColor: t.card, borderColor: t.line, color: t.text }]} placeholderTextColor={t.sub} />
        <Text style={[styles.l, { color: t.sub }]}>Birthday</Text>
        <TextInput value={bday} onChangeText={(v) => setBday(fmtDmy(v))} keyboardType="number-pad" maxLength={10} placeholder="DD/MM/YYYY" style={[styles.in, { backgroundColor: t.card, borderColor: t.line, color: t.text }]} placeholderTextColor={t.sub} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <Text style={{ color: t.text, fontSize: 14.5, fontWeight: '700' }}>Show birthday on profile</Text>
          <Switch value={bdayPub} onValueChange={setBdayPub} />
        </View>
        <Text style={[styles.l, { color: t.sub, marginTop: 24 }]}>Social links ({links.length}/6)</Text>
        {links.map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', height: 46 }}>
            <View style={{ width: 32, alignItems: 'center' }}><SocialIcon kind={l.kind} size={19} color={t.text} /></View>
            <Text style={{ color: t.text, fontSize: 14.5, fontWeight: '700', flex: 1, marginLeft: 8 }} numberOfLines={1}>{(PLATFORMS.find((p) => p.key === l.kind) || {}).name || hostOf(l.url)} <Text style={{ color: t.sub, fontWeight: '600' }}>{hostOf(l.url)}</Text></Text>
            <Pressable onPress={() => setLinks((a) => a.filter((_, j) => j !== i))} hitSlop={10}><Ionicons name="close" size={20} color={t.sub} /></Pressable>
          </View>
        ))}
        <View style={[styles.in, { backgroundColor: t.card, borderColor: t.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }]}>
          <View style={{ width: 28, alignItems: 'center' }}>{liveKind ? <SocialIcon kind={liveKind} size={19} color={t.text} /> : <Ionicons name="link" size={19} color={t.sub} />}</View>
          <TextInput value={linkIn} onChangeText={(v) => { setLinkIn(v); setLinkPlat(null); }} autoCapitalize="none" autoCorrect={false} placeholder="Paste a link or @username" placeholderTextColor={t.sub} style={{ flex: 1, marginLeft: 8, color: t.text, fontSize: 15, paddingVertical: 0 }} onSubmitEditing={addLink} />
          <Pressable onPress={addLink} hitSlop={8}><Text style={{ color: parsed && !parsed.error ? t.text : t.text3, fontWeight: '800', fontSize: 14 }}>Add</Text></Pressable>
        </View>
        {needPlat ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {PLATFORMS.filter((p) => p.user).map((p) => (
              <Pressable key={p.key} onPress={() => setLinkPlat(p.key)} style={{ height: 36, paddingHorizontal: 12, borderRadius: 18, flexDirection: 'row', alignItems: 'center', backgroundColor: linkPlat === p.key ? t.accent : t.chip }}>
                <SocialIcon kind={p.key} size={15} color={linkPlat === p.key ? t.onAccent : t.text} />
                <Text style={{ color: linkPlat === p.key ? t.onAccent : t.text, fontWeight: '700', fontSize: 12.5, marginLeft: 6 }}>{p.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Text style={{ color: t.text3, fontSize: 12, marginTop: 8 }}>The icon appears from the link. For a username only, pick the platform.</Text>
        {owned.length ? (
          <>
            <Text style={[styles.l, { color: t.sub, marginTop: 24 }]}>Badges on profile ({pins.length}/4)</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {owned.map((b) => {
                const on = pins.includes(b.badge_key);
                return (
                  <Pressable key={b.badge_key} onPress={() => togglePin(b.badge_key)} style={{ alignItems: 'center', width: 68, opacity: on || pins.length < 4 ? 1 : 0.4 }}>
                    <View style={{ padding: 3, borderRadius: 30, backgroundColor: on ? t.text : 'transparent' }}><BadgeIcon k={b.badge_key} size={52} /></View>
                    <Text style={{ color: t.text, fontSize: 10.5, fontWeight: '700', marginTop: 4, textAlign: 'center' }} numberOfLines={2}>{b.badges.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: t.text3, fontSize: 12, marginTop: 8 }}>Pick up to 4. If you pick none, the first four are shown.</Text>
          </>
        ) : null}
        <Text style={{ color: t.text3, fontSize: 12, marginTop: 8 }}>The day and month only, never the year. Job, location and birthday are optional and visible on your profile.</Text>
      </ScrollView>
      <ImageEditor
        visible={!!editing}
        asset={editing && editing.asset}
        aspect={editing && editing.kind === 'avatar' ? 1 : 4 / 5}
        title={editing && editing.kind === 'avatar' ? 'Profile photo' : 'Banner'}
        onCancel={() => setEditing(null)}
        onDone={async (a) => {
          const kind = editing.kind;
          setEditing(null);
          if (kind === 'avatar') return setAvatar(a);
          const fit = await fitBanner(a);
          if (!fit) return dlg.alert('Banner is too large', 'Banner must be 1 MB or smaller. Try a simpler image.');
          setBanner(fit);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  banner: { height: 150, borderRadius: 22, overflow: 'hidden', borderWidth: 1 },
  av: { borderWidth: 3, borderRadius: 44, overflow: 'hidden' },
  cam: { position: 'absolute', right: 10, bottom: 10, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  l: { fontSize: 12, fontWeight: '700', marginTop: 18, marginBottom: 6, marginLeft: 4 },
  in: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, height: 48, fontSize: 15.5 },
});
