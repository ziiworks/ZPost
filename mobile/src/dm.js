import { rest, sb, getSession, uploadFile } from './api';
import { uuid } from './util';

const prof = async (ids) => {
  if (!ids.length) return new Map();
  const r = await rest(`profiles?select=id,handle,name,avatar_url&id=in.(${ids.join(',')})`).catch(() => []);
  return new Map((r || []).map((p) => [p.id, p]));
};
export const previewOf = (m) => (m.body ? m.body : m.image_url ? '📷 Photo' : '');

export async function relations() {
  const me = getSession();
  if (!me) return { blocked: new Set(), muted: new Set(), following: new Set() };
  const [b, m, f] = await Promise.all([
    rest(`blocks?select=blocked_id&blocker_id=eq.${me.uid}`).catch(() => []),
    rest(`mutes?select=muted_id&user_id=eq.${me.uid}`).catch(() => []),
    rest(`follows?select=followee_id&follower_id=eq.${me.uid}&status=eq.accepted&limit=2000`).catch(() => []),
  ]);
  return { blocked: new Set((b || []).map((x) => x.blocked_id)), muted: new Set((m || []).map((x) => x.muted_id)), following: new Set((f || []).map((x) => x.followee_id)) };
}
export const blockUser = (id) => rest('blocks?on_conflict=blocker_id,blocked_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ blocker_id: getSession().uid, blocked_id: id }) });
export const unblockUser = (id) => rest(`blocks?blocker_id=eq.${getSession().uid}&blocked_id=eq.${id}`, { method: 'DELETE' });
export const muteUser = (id) => rest('mutes?on_conflict=user_id,muted_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: getSession().uid, muted_id: id }) });
export const unmuteUser = (id) => rest(`mutes?user_id=eq.${getSession().uid}&muted_id=eq.${id}`, { method: 'DELETE' });
export const reportUser = (id, reason, messageId) => rest('reports', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ reporter_id: getSession().uid, target_id: id, message_id: messageId || null, reason: String(reason || '').slice(0, 500) }) });
export const hideMessage = (id) => rest('message_hidden?on_conflict=user_id,message_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: getSession().uid, message_id: id }) });

export async function fetchConversations() {
  const me = getSession();
  if (!me) return [];
  const rel = await relations();
  const rows = (await rest(`messages?select=id,sender_id,recipient_id,body,image_url,read_at,created_at&or=(sender_id.eq.${me.uid},recipient_id.eq.${me.uid})&order=created_at.desc&limit=500`)) || [];
  const map = new Map();
  for (const m of rows) {
    const other = m.sender_id === me.uid ? m.recipient_id : m.sender_id;
    if (rel.blocked.has(other)) continue;
    let c = map.get(other);
    if (!c) {
      c = { uid: other, last: previewOf(m), lastAt: new Date(m.created_at).getTime(), lastMine: m.sender_id === me.uid, unread: 0, iSent: false, muted: rel.muted.has(other) };
      map.set(other, c);
    }
    if (m.sender_id === me.uid) c.iSent = true;
    if (m.recipient_id === me.uid && !m.read_at) c.unread++;
  }
  const pm = await prof([...map.keys()]);
  return [...map.values()].map((c) => {
    const p = pm.get(c.uid) || {};
    return { ...c, request: !c.iSent && !rel.following.has(c.uid), name: p.name || (p.handle ? '@' + p.handle : 'User'), handle: p.handle || '', avatar: p.avatar_url || null };
  });
}

export async function fetchThread(other) {
  const me = getSession();
  const f = `and(sender_id.eq.${me.uid},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me.uid})`;
  const [rows0, hid] = await Promise.all([
    rest(`messages?select=*&or=(${f})&order=created_at.desc&limit=150`),
    rest(`message_hidden?select=message_id&user_id=eq.${me.uid}&limit=1000`).catch(() => []),
  ]);
  const hidden = new Set((hid || []).map((h) => h.message_id));
  const rows = (rows0 || []).filter((m) => !hidden.has(m.id));
  const ids = rows.map((m) => m.id);
  const rx = ids.length ? (await rest(`message_reactions?select=message_id,user_id,emoji&message_id=in.(${ids.join(',')})`).catch(() => [])) || [] : [];
  const by = new Map();
  for (const r of rx) {
    const l = by.get(r.message_id) || new Map();
    const e = l.get(r.emoji) || { emoji: r.emoji, count: 0, mine: false };
    e.count++; if (r.user_id === me.uid) e.mine = true;
    l.set(r.emoji, e); by.set(r.message_id, l);
  }
  return rows.map((m) => ({ id: m.id, mine: m.sender_id === me.uid, text: m.body || '', img: m.image_url || null, at: new Date(m.created_at).getTime(), read: !!m.read_at, replyTo: m.reply_to || null, reactions: by.has(m.id) ? [...by.get(m.id).values()] : [] }));
}

export async function sendMessage(other, text, imgUri, storyId, replyTo) {
  const me = getSession();
  const id = uuid();
  let img = null;
  if (imgUri) img = await uploadFile(imgUri, 'dm.jpg', 'image/jpeg');
  // id dibuat di perangkat = kunci idempotensi: kirim ulang dengan id yang sama tidak membuat pesan ganda.
  const payload = JSON.stringify({ id, sender_id: me.uid, recipient_id: other, body: (text || '').slice(0, 2000), image_url: img, story_id: storyId || null, reply_to: replyTo || null });
  const post = () => rest('messages?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: payload });
  try { await post(); } catch (e) { await new Promise((r) => setTimeout(r, 800)); await post(); }
  return { id, mine: true, text: text || '', img, at: Date.now(), read: false, replyTo: replyTo || null, reactions: [] };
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

/** Satu reaksi per orang per pesan; emoji null = hapus. */
export async function setReaction(messageId, emoji) {
  const me = getSession();
  if (!emoji) return rest(`message_reactions?message_id=eq.${messageId}&user_id=eq.${me.uid}`, { method: 'DELETE' });
  return rest('message_reactions?on_conflict=message_id,user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ message_id: messageId, user_id: me.uid, emoji }) });
}
