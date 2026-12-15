import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { rest, getSession } from './api';

const FLAG = 'zpost_rn_push'; // 'on' | 'off'
const TOK = 'zpost_rn_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const RFLAG = 'zpost_rn_remind'; // 'off' = pengingat harian dimatikan
const CH = { messages: 'Messages', likes: 'Likes & reposts', follows: 'Followers', reminders: 'Daily reminders' };
export const CHANNEL_IDS = { dm: 'zpost_messages', like: 'zpost_likes', repost: 'zpost_likes', follow: 'zpost_follows', follow_request: 'zpost_follows', reminder: 'zpost_reminders' };

/** Kelompok notifikasi Android, semuanya memakai suara ZPost. */
export async function setupChannels() {
  if (Platform.OS !== 'android') return;
  const mk = (id, name, importance) => Notifications.setNotificationChannelAsync(id, {
    name, importance, sound: 'zpost.mp3', vibrationPattern: [0, 120, 80, 120], lightColor: '#FFFFFF', lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  }).catch(() => {});
  const I = Notifications.AndroidImportance;
  await Promise.all([
    mk('zpost_messages', CH.messages, I.HIGH),
    mk('zpost_likes', CH.likes, I.DEFAULT),
    mk('zpost_follows', CH.follows, I.DEFAULT),
    mk('zpost_reminders', CH.reminders, I.DEFAULT),
  ]);
}

export async function remindersEnabled() { return (await AsyncStorage.getItem(RFLAG).catch(() => null)) !== 'off'; }
export async function setRemindersEnabled(on) {
  await AsyncStorage.setItem(RFLAG, on ? 'on' : 'off').catch(() => {});
  if (on) await scheduleReminders(); else await cancelReminders();
}
export async function cancelReminders() {
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(all.filter((n) => n.content && n.content.data && n.content.data.reminder).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {})));
}
const REMIND_TEXT = {
  12: ['Keep your streak going', 'Post something today and keep your ZPost streak alive.'],
  18: ['Your streak is waiting', 'Still time to post today. Share your art or write your diary.'],
};
/** Jadwalkan pengingat jam 12:00 dan 18:00 untuk 7 hari ke depan; hari ini dilewati bila sudah posting. */
export async function scheduleReminders() {
  const s = getSession();
  if (!s || !(await remindersEnabled())) return;
  const p = await Notifications.getPermissionsAsync().catch(() => null);
  if (!p || p.status !== 'granted') return;
  await cancelReminders();
  let postedToday = false;
  try {
    const r = await rest(`posts?select=created_at&author_id=eq.${s.uid}&order=created_at.desc&limit=1`);
    if (r && r[0]) postedToday = new Date(r[0].created_at).toDateString() === new Date().toDateString();
  } catch {}
  const now = Date.now();
  for (let d = 0; d < 7; d++) {
    for (const h of [12, 18]) {
      const at = new Date(); at.setDate(at.getDate() + d); at.setHours(h, 0, 0, 0);
      if (+at <= now + 60000 || (d === 0 && postedToday)) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: REMIND_TEXT[h][0], body: REMIND_TEXT[h][1], sound: 'zpost.mp3', data: { reminder: 1, url: './' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'zpost_reminders' },
      }).catch(() => {});
    }
  }
}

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
    await setupChannels();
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
  await setupChannels();
  if (f !== 'off') { try { await enablePush(); } catch {} }
  scheduleReminders().catch(() => {});
}

export function watchToken() {
  const sub = Notifications.addPushTokenListener((t) => { saveToken(String(t.data)).catch(() => {}); });
  return () => sub.remove();
}
