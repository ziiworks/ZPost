import AsyncStorage from '@react-native-async-storage/async-storage';

export const SB_URL = 'https://jwuuaxblxxsrizlfeymu.supabase.co';
export const SB_KEY = 'sb_publishable_Zlv9mW0_xOgSVjdTGMdNyQ_bE2LgGxe';
export const WEB_URL = 'https://ziiworks.github.io/ZPost/';
export const SHARE_URL = 'https://zpostapp.vercel.app';
export const postUrl = (id) => SHARE_URL + '/p/' + id;
export const profileUrl = (h) => SHARE_URL + '/u/' + encodeURIComponent(String(h || '').replace('@', '').toLowerCase());
const KEY = 'zpost_rn_session';

let session = null;
const listeners = new Set();
export const getSession = () => session;
export const onSession = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

async function setSession(s) {
  session = s;
  try {
    if (s) await AsyncStorage.setItem(KEY, JSON.stringify(s));
    else await AsyncStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((f) => f(s));
}

export async function loadSession() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    session = raw ? JSON.parse(raw) : null;
  } catch {
    session = null;
  }
  return session;
}

const toSession = (j, old) => ({
  access_token: j.access_token,
  refresh_token: j.refresh_token,
  expires_at: Date.now() + (j.expires_in || 3600) * 1000 - 30000,
  uid: (j.user && j.user.id) || (old && old.uid),
  email: (j.user && j.user.email) || (old && old.email),
});

const AUTH_ERR = [
  [/invalid login/i, 'Wrong email or password.'],
  [/already registered|already been registered/i, 'This email is already registered. Try signing in.'],
  [/password.*(least|short|weak)/i, 'Password must be at least 8 characters.'],
  [/rate limit|too many/i, 'Too many attempts. Please wait a moment.'],
  [/email.*(not confirmed|confirm)/i, 'Please confirm your email first.'],
];

async function authCall(path, body) {
  let r;
  try {
    r = await fetch(SB_URL + '/auth/v1/' + path, {
      method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('No internet connection.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = j.msg || j.error_description || j.message || j.error || '';
    const hit = AUTH_ERR.find((e) => e[0].test(m));
    throw new Error(hit ? hit[1] : m || 'Failed (' + r.status + ')');
  }
  return j;
}

export async function signIn(email, password) {
  const j = await authCall('token?grant_type=password', { email, password });
  await setSession(toSession(j));
}

export async function signUp({ email, password, name, handle }) {
  const j = await authCall('signup?redirect_to=' + encodeURIComponent(WEB_URL), {
    email,
    password,
    data: { name, handle },
  });
  if (j.access_token) {
    await setSession(toSession(j));
    return { confirmed: true };
  }
  return { confirmed: false };
}

export async function resetPassword(email) {
  await authCall('recover?redirect_to=' + encodeURIComponent(WEB_URL), { email });
}

export async function signOut() {
  try {
    if (session)
      await fetch(SB_URL + '/auth/v1/logout', {
        method: 'POST',
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + session.access_token },
      });
  } catch {}
  await setSession(null);
}

async function token() {
  if (!session) return null;
  if (Date.now() > session.expires_at) {
    try {
      const j = await authCall('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
      await setSession(toSession(j, session));
    } catch (e) {
      if (/internet/i.test(e.message)) return session.access_token;
      await setSession(null);
      return null;
    }
  }
  return session.access_token;
}

export async function sb(path, opt = {}) {
  const t = await token();
  const headers = { apikey: SB_KEY, ...(opt.headers || {}) };
  if (t) headers.Authorization = 'Bearer ' + t;
  const r = await fetch(SB_URL + path, { ...opt, headers });
  if (!r.ok) {
    let m = '';
    try {
      m = (await r.text()).slice(0, 160);
    } catch {}
    throw new Error('HTTP ' + r.status + (m ? ' ' + m : ''));
  }
  return r;
}

export async function rest(path, opt = {}) {
  const r = await sb('/rest/v1/' + path, {
    ...opt,
    headers: { 'Content-Type': 'application/json', ...(opt.headers || {}) },
  });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

export async function uploadFile(uri, name, mime) {
  const s = getSession();
  const blob = await (await fetch(uri)).blob();
  const path = `${s.uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${name}`;
  await sb('/storage/v1/object/media/' + path, {
    method: 'POST',
    headers: { 'Content-Type': mime || blob.type || 'application/octet-stream' },
    body: blob,
  });
  return SB_URL + '/storage/v1/object/public/media/' + path;
}
