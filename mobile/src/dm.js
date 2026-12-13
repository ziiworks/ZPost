import { rest, sb, getSession, uploadFile } from './api';
import { uuid } from './util';

const prof = async (ids) => {
  if (!ids.length) return new Map();
  const r = await rest(`profiles?select=id,handle,name,avatar_url&id=in.(${ids.join(',')})`).catch(() => []);
  return new Map((r || []).map((p) => [p.id, p]));
};
export const previewOf = (m) => (m.body ? m.body : m.image_url ? '📷 Photo' : '');

export async function fetchConversations() {
  const me = getSession();
  if (!me) return [];
  const rows = (await rest(`messages?select=id,sender_id,recipient_id,body,image_url,read_at,created_at&or=(sender_id.eq.${me.uid},recipient_id.eq.${me.uid})&order=created_at.desc&limit=500`)) || [];
  const map = new Map();
  for (const m of rows) {
    const other = m.sender_id === me.uid ? m.recipient_id : m.sender_id;
    let c = map.get(other);
    if (!c) {
      c = { uid: other, last: previewOf(m), lastAt: new Date(m.created_at).getTime(), lastMine: m.sender_id === me.uid, unread: 0 };
      map.set(other, c);
    }
    if (m.recipient_id === me.uid && !m.read_at) c.unread++;
  }
  const pm = await prof([...map.keys()]);
  return [...map.values()].map((c) => {
    const p = pm.get(c.uid) || {};
    return { ...c, name: p.name || (p.handle ? '@' + p.handle : 'User'), handle: p.handle || '', avatar: p.avatar_url || null };
  });
}

export async function fetchThread(other) {
  const me = getSession();
  const f = `and(sender_id.eq.${me.uid},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me.uid})`;
  const rows = (await rest(`messages?select=*&or=(${f})&order=created_at.desc&limit=150`)) || [];
  return rows.map((m) => ({ id: m.id, mine: m.sender_id === me.uid, text: m.body || '', img: m.image_url || null, at: new Date(m.created_at).getTime(), read: !!m.read_at }));
}

export async function sendMessage(other, text, imgUri, storyId) {
  const me = getSession();
  const id = uuid();
  let img = null;
  if (imgUri) img = await uploadFile(imgUri, 'dm.jpg', 'image/jpeg');
  await rest('messages', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id, sender_id: me.uid, recipient_id: other, body: (text || '').slice(0, 2000), image_url: img, story_id: storyId || null }) });
  return { id, mine: true, text: text || '', img, at: Date.now(), read: false };
}

export async function markRead(other) {
  const me = getSession();
  await rest(`messages?recipient_id=eq.${me.uid}&sender_id=eq.${other}&read_at=is.null`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ read_at: new Date().toISOString() }) }).catch(() => {});
}

export const deleteMessage = (id) => rest(`messages?id=eq.${id}`, { method: 'DELETE' });

export async function searchProfiles(q) {
  const me = getSession();
  const s = q.trim().replace(/[^a-zA-Z0-9_ .-]/g, '');
  if (!s) return [];
  const r = (await rest(`profiles?select=id,handle,name,avatar_url&or=(handle.ilike.*${encodeURIComponent(s)}*,name.ilike.*${encodeURIComponent(s)}*)&limit=20`).catch(() => [])) || [];
  return r.filter((p) => !me || p.id !== me.uid).map((p) => ({ uid: p.id, name: p.name || '@' + p.handle, handle: p.handle, avatar: p.avatar_url }));
}

export async function unreadTotal() {
  const me = getSession();
  if (!me) return 0;
  try {
    const r = await sb(`/rest/v1/messages?recipient_id=eq.${me.uid}&read_at=is.null&select=id`, { method: 'HEAD', headers: { Prefer: 'count=exact' } });
    const n = +(r.headers.get('content-range') || '').split('/')[1];
    return Number.isFinite(n) ? n : 0;
  } catch { return 0; }
}
