import { AppState } from 'react-native';
import { rest, getSession } from './api';

export const ONLINE_MS = 100000; // dianggap online jika terlihat <100 dtk lalu
const hhmm = (d) => d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');

async function ping() {
  const s = getSession();
  if (!s) return;
  await rest('presence?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: s.uid, last_seen: new Date().toISOString() }),
  }).catch(() => {});
}

/** Kirim "terakhir terlihat" tiap 45 dtk saat aplikasi terbuka. */
export function startPresence() {
  let timer = null;
  const run = () => { ping(); if (!timer) timer = setInterval(ping, 45000); };
  const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
  if (AppState.currentState === 'active') run();
  const sub = AppState.addEventListener('change', (st) => { if (st === 'active') run(); else { ping(); stop(); } });
  return () => { stop(); sub.remove(); };
}

export async function myVisibility() {
  const s = getSession();
  if (!s) return true;
  const r = await rest(`presence?select=visible&user_id=eq.${s.uid}`).catch(() => []);
  return r && r[0] ? !!r[0].visible : true;
}
export async function setMyVisibility(v) {
  const s = getSession();
  await rest('presence?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: s.uid, visible: !!v, last_seen: new Date().toISOString() }),
  });
}

/** Umur "terakhir terlihat" dalam detik menurut jam server; null jika disembunyikan / belum pernah. */
export async function fetchPresence(uid) {
  const r = await rest('rpc/presence_age', { method: 'POST', body: JSON.stringify({ peer: uid }) }).catch(() => null);
  if (typeof r !== 'number') return null;
  return Date.now() - r * 1000;
}

export function presenceLabel(ts) {
  if (!ts) return null;
  const diff = Date.now() - ts;
  if (diff < ONLINE_MS) return { online: true, text: 'Online' };
  const d = new Date(ts), now = new Date();
  const min = Math.floor(diff / 60000);
  if (min < 60) return { online: false, text: 'Last seen ' + min + ' min ago' };
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86400000);
  if (days === 0) return { online: false, text: 'Last seen today at ' + hhmm(d) };
  if (days === 1) return { online: false, text: 'Last seen yesterday at ' + hhmm(d) };
  return { online: false, text: 'Last seen ' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear() };
}
