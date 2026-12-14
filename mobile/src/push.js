import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { rest, getSession } from './api';

const FLAG = 'zpost_rn_push'; // 'on' | 'off'
const TOK = 'zpost_rn_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function saveToken(tok) {
  const s = getSession();
  if (!s || !tok) return;
  await rest('push_subs?on_conflict=endpoint', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ endpoint: 'fcm:' + tok, p256dh: 'fcm', auth: 'fcm', user_id: s.uid }),
  });
  await AsyncStorage.setItem(TOK, tok).catch(() => {});
}

export async function pushEnabled() {
  const f = await AsyncStorage.getItem(FLAG).catch(() => null);
  if (f === 'off') return false;
  const p = await Notifications.getPermissionsAsync().catch(() => null);
  return !!p && p.status === 'granted';
}

export async function enablePush() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'ZPost', importance: Notifications.AndroidImportance.HIGH }).catch(() => {});
  }
  let p = await Notifications.getPermissionsAsync();
  if (p.status !== 'granted') p = await Notifications.requestPermissionsAsync();
  if (p.status !== 'granted') throw new Error('Notification permission was not granted. Turn it on in Android settings.');
  const t = await Notifications.getDevicePushTokenAsync();
  await saveToken(String(t.data));
  await AsyncStorage.setItem(FLAG, 'on').catch(() => {});
}

export async function disablePush() {
  const tok = await AsyncStorage.getItem(TOK).catch(() => null);
  if (tok) await rest('push_subs?endpoint=eq.' + encodeURIComponent('fcm:' + tok), { method: 'DELETE' }).catch(() => {});
  await AsyncStorage.removeItem(TOK).catch(() => {});
  await AsyncStorage.setItem(FLAG, 'off').catch(() => {});
}

/** Dipanggil sebelum sign out: lepaskan token HP dari akun ini (tanpa mematikan pengaturan). */
export async function unregisterPush() {
  const tok = await AsyncStorage.getItem(TOK).catch(() => null);
  if (tok) await rest('push_subs?endpoint=eq.' + encodeURIComponent('fcm:' + tok), { method: 'DELETE' }).catch(() => {});
  await AsyncStorage.removeItem(TOK).catch(() => {});
}

/** Dipanggil setelah masuk: aktifkan otomatis kecuali pengguna mematikannya sendiri. */
export async function autoPush() {
  const f = await AsyncStorage.getItem(FLAG).catch(() => null);
  if (f === 'off') return;
  try { await enablePush(); } catch {}
}

export function watchToken() {
  const sub = Notifications.addPushTokenListener((t) => { saveToken(String(t.data)).catch(() => {}); });
  return () => sub.remove();
}
