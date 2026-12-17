import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, useThemePref } from '../theme';
import { useAuth } from '../auth';
import { useDialog } from '../components/Dialog';
import { pushEnabled, enablePush, disablePush, remindersEnabled, setRemindersEnabled } from '../push';
import Segmented from '../components/Segmented';
import { myVisibility, setMyVisibility } from '../presence';
import { getDmSettings, setDmSettings } from '../dm';

export default function SettingsScreen({ navigation }) {
  const t = useTheme();
  const dlg = useDialog();
  const [push, setPush] = useState(false);
  const [remind, setRemind] = useState(true);
  const [showAct, setShowAct] = useState(true);
  const [who, setWho] = useState('everyone');
  const [rcpt, setRcpt] = useState(true);
  useEffect(() => { pushEnabled().then(setPush); remindersEnabled().then(setRemind); myVisibility().then(setShowAct); getDmSettings().then((d) => { setWho(d.who); setRcpt(d.receipts); }); }, []);
  const changeWho = async (v) => { const old = who; setWho(v); try { await setDmSettings({ who: v }); } catch (e) { setWho(old); dlg.alert('Could not change', String(e.message || e)); } };
  const toggleRcpt = async (v) => { setRcpt(v); try { await setDmSettings({ receipts: v }); } catch (e) { setRcpt(!v); dlg.alert('Could not change', String(e.message || e)); } };
  const toggleAct = async (v) => {
    setShowAct(v);
    try { await setMyVisibility(v); } catch (e) { setShowAct(!v); dlg.alert('Could not change', String(e.message || e)); }
  };
  const togglePush = async (v) => {
    setPush(v);
    try { if (v) await enablePush(); else await disablePush(); }
    catch (e) { setPush(!v); dlg.alert('Could not change notifications', String(e.message || e)); }
  };
  const insets = useSafeAreaInsets();
  const [pref, setPref] = useThemePref();
  const { signOut, profile } = useAuth();
  const Row = ({ icon, label, onPress, color }) => (
    <Pressable onPress={onPress} style={[styles.row, { borderBottomColor: t.line }]}>
      <View style={{ width: 30, alignItems: 'center' }}><Ionicons name={icon} size={22} color={color || t.text} /></View>
      <Text style={{ color: color || t.text, fontSize: 15.5, fontWeight: '700', marginLeft: 10, flex: 1 }}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={t.text3} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.bar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="chevron-back" size={22} color={t.text} />
          <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Back</Text>
        </Pressable>
        <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', position: 'absolute', left: 0, right: 0, textAlign: 'center', zIndex: -1 }}>Settings</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        <Text style={[styles.h, { color: t.sub }]}>COLOR THEME</Text>
        <Segmented items={[['system', 'System'], ['light', 'Light'], ['black', 'Black']]} value={pref} onChange={setPref} />
        <Text style={[styles.h, { color: t.sub, marginTop: 24 }]}>NOTIFICATIONS</Text>
        <View style={[styles.group, { backgroundColor: t.card, borderColor: t.line }]}>
          <View style={[styles.row, { borderBottomWidth: 0 }]}>
            <View style={{ width: 30, alignItems: 'center' }}><Ionicons name="notifications" size={22} color={t.text} /></View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '700' }}>Push notifications</Text>
              <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>Likes, reposts, followers, and messages</Text>
            </View>
            <Switch value={push} onValueChange={togglePush} />
          </View>
          <View style={[styles.row, { borderBottomWidth: 0, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}>
            <View style={{ width: 30, alignItems: 'center' }}><Ionicons name="flame" size={22} color={t.text} /></View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '700' }}>Daily streak reminders</Text>
              <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>At 12:00 and 18:00 if you haven't posted yet</Text>
            </View>
            <Switch value={remind} onValueChange={(v) => { setRemind(v); setRemindersEnabled(v).catch(() => {}); }} />
          </View>
        </View>
        <Text style={[styles.h, { color: t.sub, marginTop: 24 }]}>PRIVACY</Text>
        <View style={[styles.group, { backgroundColor: t.card, borderColor: t.line }]}>
          <View style={[styles.row, { borderBottomWidth: 0 }]}>
            <View style={{ width: 30, alignItems: 'center' }}><Ionicons name="radio-button-on" size={22} color={t.text} /></View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '700' }}>Show online status</Text>
              <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>Let others see when you are online or last seen</Text>
            </View>
            <Switch value={showAct} onValueChange={toggleAct} />
          </View>
          <View style={[styles.row, { borderBottomWidth: 0 }]}>
            <View style={{ width: 30, alignItems: 'center' }}><Ionicons name="checkmark-done" size={22} color={t.text} /></View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: t.text, fontSize: 15.5, fontWeight: '700' }}>Read receipts</Text>
              <Text style={{ color: t.sub, fontSize: 12, marginTop: 1 }}>Show "Seen" in chats. If off, you also won't see others' "Seen"</Text>
            </View>
            <Switch value={rcpt} onValueChange={toggleRcpt} />
          </View>
        </View>
        <Text style={[styles.h, { color: t.sub, marginTop: 24 }]}>WHO CAN MESSAGE YOU</Text>
        <Segmented items={[['everyone', 'Everyone'], ['followers', 'Followers'], ['nobody', 'No one']]} value={who} onChange={changeWho} />
        <Text style={[styles.h, { color: t.sub, marginTop: 24 }]}>ACCOUNT</Text>
        <View style={[styles.group, { backgroundColor: t.card, borderColor: t.line }]}>
          <Row icon="person" label="Edit profile" onPress={() => navigation.navigate('EditProfile')} />
          <Row
            icon="log-out"
            label={'Sign out' + (profile && profile.handle ? ' (@' + profile.handle + ')' : '')}
            color={t.danger}
            onPress={() => dlg.confirm({ title: 'Sign out?', message: 'You can sign back in anytime.', confirmText: 'Sign out', danger: true, onConfirm: signOut })}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 48, justifyContent: 'center', paddingHorizontal: 12 },
  h: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, marginBottom: 8, marginLeft: 4 },
  group: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 54, borderBottomWidth: StyleSheet.hairlineWidth },
});
