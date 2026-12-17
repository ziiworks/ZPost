import React, { useState } from 'react';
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

  async function pick(kind) {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (r.canceled) return;
      setEditing({ kind, asset: r.assets[0] });
    } catch (e) { dlg.alert('Could not open photos', String(e.message || e)); }
  }
  async function save() {
    if (!name.trim()) return dlg.alert('Name is required');
    setBusy(true);
    try {
      const f = { name: name.trim(), bio: bio.trim(), job: job.trim() || null, location: place.trim() || null };
      f.birthday_public = bdayPub;
      if (!bday) f.birthday = null;
      else {
        const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(bday);
        const dt = m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
        if (!m || dt.getDate() !== Number(m[1]) || dt.getMonth() !== Number(m[2]) - 1 || dt.getFullYear() < 1900 || dt > new Date()) { setBusy(false); return dlg.alert('Check the birthday', 'Use DD/MM/YYYY, for example 21/03/2000.'); }
        f.birthday = m[3] + '-' + m[2] + '-' + m[1];
      }
      if (avatar) f.avatar_url = await uploadFile(avatar.uri, 'avatar.jpg', avatar.mimeType || 'image/jpeg');
      if (banner) f.banner_url = await uploadFile(banner.uri, 'banner.jpg', banner.mimeType || 'image/jpeg');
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
        <Text style={{ color: t.text3, fontSize: 12, marginTop: 8 }}>The day and month only, never the year. Job, location and birthday are optional and visible on your profile.</Text>
      </ScrollView>
      <ImageEditor
        visible={!!editing}
        asset={editing && editing.asset}
        aspect={editing && editing.kind === 'avatar' ? 1 : 4 / 5}
        title={editing && editing.kind === 'avatar' ? 'Profile photo' : 'Banner'}
        onCancel={() => setEditing(null)}
        onDone={(a) => { (editing.kind === 'avatar' ? setAvatar : setBanner)(a); setEditing(null); }}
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
