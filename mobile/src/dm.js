import { rest, sb, getSession, uploadFile } from './api';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { uuid } from './util';

const prof = async (ids) => {
  if (!ids.length) return new Map();
  const r = await rest(`profiles?select=id,handle,name,avatar_url&id=in.(${ids.join(',')})`).catch(() => []);
  return new Map((r || []).map((p) => [p.id, p]));
};
export const previewOf = (m) => (m.body ? m.body : m.post_id ? '🖼 Shared post' : m.media_kind === 'video' ? '🎬 Video' : m.media_kind === 'file' ? '📎 ' + (m.file_name || 'File') : m.image_url ? '📷 Photo' : '');
const safeName = (n, fb) => String(n || fb).replace(/[^A-Za-z0-9._-]/g, '_').slice(-80) || fb;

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
  const [rel, unread, prefsRows] = await Promise.all([
    relations(),
    unreadMap(),
    rest(`chat_prefs?select=peer_id,pinned,archived,label&user_id=eq.${me.uid}`).catch(() => []),
  ]);
  const prefs = new Map((prefsRows || []).map((p) => [p.peer_id, p]));
  const rows = (await rest(`messages?select=id,sender_id,recipient_id,body,image_url,post_id,media_kind,file_name,read_at,created_at&or=(sender_id.eq.${me.uid},recipient_id.eq.${me.uid})&order=created_at.desc&limit=500`)) || [];
  const map = new Map();
  for (const m of rows) {
    const other = m.sender_id === me.uid ? m.recipient_id : m.sender_id;
    if (rel.blocked.has(other)) continue;
    let c = map.get(other);
    if (!c) {
      c = { uid: other, last: previewOf(m), lastAt: new Date(m.created_at).getTime(), lastMine: m.sender_id === me.uid, unread: unread.get(other) || 0, iSent: false, pinned: !!(prefs.get(other) || {}).pinned, archived: !!(prefs.get(other) || {}).archived, label: (prefs.get(other) || {}).label || null, muted: rel.muted.has(other) };
      map.set(other, c);
    }
    if (m.sender_id === me.uid) c.iSent = true;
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
  const out = rows.map((m) => ({ id: m.id, mine: m.sender_id === me.uid, text: m.body || '', img: m.image_url || null, at: new Date(m.created_at).getTime(), read: !!m.read_at, replyTo: m.reply_to || null, reactions: by.has(m.id) ? [...by.get(m.id).values()] : [], kind: m.media_kind || (m.image_url ? 'image' : null), fileUrl: m.file_url || null, fileName: m.file_name || '', fileSize: m.file_size || 0, postId: m.post_id || null, edited: !!m.edited_at }));
  const pids = [...new Set(out.filter((m) => m.postId).map((m) => m.postId))];
  if (pids.length) {
    const cards = await fetchCards(pids);
    out.forEach((m) => { if (m.postId) m.card = cards.get(m.postId) || { missing: true }; });
  }
  return out;
}

export async function fetchCards(ids) {
  const rows = (await rest(`posts?select=id,type,body,media,author_id&id=in.(${ids.join(',')})`).catch(() => [])) || [];
  const pm = await prof([...new Set(rows.map((r) => r.author_id))]);
  return new Map(rows.map((r) => {
    const m0 = Array.isArray(r.media) ? r.media[0] : null;
    const a = pm.get(r.author_id) || {};
    return [r.id, { id: r.id, thumb: m0 ? (m0.type === 'video' ? m0.poster : m0.src) || null : null, title: (r.body || '').slice(0, 80), by: a.name || (a.handle ? '@' + a.handle : ''), diary: r.type === 'diary' }];
  }));
}

/** Pesan kaya: teks, foto, video (dengan poster), file, atau kartu postingan. id dibuat di perangkat = idempotensi. */
export async function sendRich(other, { text = '', replyTo = null, postId = null, image = null, video = null, file = null } = {}) {
  const me = getSession();
  const id = uuid();
  const row = { id, sender_id: me.uid, recipient_id: other, body: String(text).slice(0, 2000), reply_to: replyTo, post_id: postId };
  const local = { id, mine: true, text: row.body, img: null, at: Date.now(), read: false, replyTo, reactions: [], kind: null, postId };
  if (image) {
    row.image_url = await uploadFile(image, 'dm.jpg', 'image/jpeg'); row.media_kind = 'image';
    local.img = row.image_url; local.kind = 'image';
  } else if (video) {
    let thumb = null;
    try { const t = await VideoThumbnails.getThumbnailAsync(video.uri, { time: 0 }); thumb = await uploadFile(t.uri, 'thumb.jpg', 'image/jpeg'); } catch {}
    const ext = (String(video.mime || 'video/mp4').split('/')[1] || 'mp4').replace(/[^a-z0-9]/gi, '') || 'mp4';
    row.file_url = await uploadFile(video.uri, 'video.' + ext, video.mime || 'video/mp4');
    row.image_url = thumb; row.media_kind = 'video'; row.file_size = video.size || null;
    Object.assign(local, { img: thumb, kind: 'video', fileUrl: row.file_url });
  } else if (file) {
    row.file_url = await uploadFile(file.uri, safeName(file.name, 'file'), file.mime || 'application/octet-stream');
    row.media_kind = 'file'; row.file_name = String(file.name || 'File').slice(0, 200); row.file_size = file.size || null;
    Object.assign(local, { kind: 'file', fileUrl: row.file_url, fileName: row.file_name, fileSize: row.file_size || 0 });
  }
  const payload = JSON.stringify(row);
  const post = () => rest('messages?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: payload });
  try { await post(); } catch (e) { await new Promise((r) => setTimeout(r, 800)); await post(); }
  return local;
}

export async function searchThread(other, q) {
  const me = getSession();
  const s = String(q || '').trim().replace(/[*(),]/g, ' ');
  if (!s) return [];
  const f = `and(sender_id.eq.${me.uid},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me.uid})`;
  const rows = (await rest(`messages?select=id,sender_id,body,created_at&or=(${f})&body=ilike.*${encodeURIComponent(s)}*&order=created_at.desc&limit=50`).catch(() => [])) || [];
  return rows.map((m) => ({ id: m.id, mine: m.sender_id === me.uid, text: m.body, at: new Date(m.created_at).getTime() }));
}

export async function sendMessage(other, text, imgUri, storyId, replyTo) {
  if (!storyId) return sendRich(other, { text, replyTo, image: imgUri || null });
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
  rest('dm_reads?on_conflict=user_id,peer_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: me.uid, peer_id: other, last_read_at: new Date().toISOString() }) }).catch(() => {});
  // read_at = tanda "Seen" untuk pengirim; server mengabaikannya bila kamu mematikan read receipt.
  await rest(`messages?recipient_id=eq.${me.uid}&sender_id=eq.${other}&read_at=is.null`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ read_at: new Date().toISOString() }) }).catch(() => {});
}

export async function unreadMap() {
  const r = await rest('rpc/dm_unread', { method: 'POST', body: '{}' }).catch(() => []);
  return new Map((r || []).map((x) => [x.peer, +x.n || 0]));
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
  if (!getSession()) return 0;
  try { let n = 0; (await unreadMap()).forEach((v) => { n += v; }); return n; } catch { return 0; }
}

/** Satu reaksi per orang per pesan; emoji null = hapus. */
export async function setReaction(messageId, emoji) {
  const me = getSession();
  if (!emoji) return rest(`message_reactions?message_id=eq.${messageId}&user_id=eq.${me.uid}`, { method: 'DELETE' });
  return rest('message_reactions?on_conflict=message_id,user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ message_id: messageId, user_id: me.uid, emoji }) });
}

export const editMessage = (id, body) => rest(`messages?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ body: String(body).slice(0, 2000) }) });

// --- indikator mengetik (waktu server, bukan jam HP) ---
export const setTyping = (peer) => rest('typing?on_conflict=user_id,peer_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: getSession().uid, peer_id: peer }) }).catch(() => {});
export async function isTyping(peer) {
  const r = await rest('rpc/typing_now', { method: 'POST', body: JSON.stringify({ peer }) }).catch(() => false);
  return r === true;
}
export async function peerReceipts(peer) {
  const r = await rest('rpc/peer_receipts', { method: 'POST', body: JSON.stringify({ peer }) }).catch(() => true);
  return r !== false;
}

// --- pengaturan DM & preferensi chat ---
export async function getDmSettings() {
  const me = getSession();
  const r = await rest(`dm_settings?select=who,read_receipts&user_id=eq.${me.uid}`).catch(() => []);
  return { who: (r && r[0] && r[0].who) || 'everyone', receipts: r && r[0] ? r[0].read_receipts !== false : true };
}
export function setDmSettings(patch) {
  const body = { user_id: getSession().uid };
  if (patch.who) body.who = patch.who;
  if (patch.receipts !== undefined) body.read_receipts = !!patch.receipts;
  return rest('dm_settings?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body) });
}
export function setChatPref(peer, patch) {
  return rest('chat_prefs?on_conflict=user_id,peer_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: getSession().uid, peer_id: peer, ...patch }) });
}

/** Cari isi pesan di semua percakapanmu. */
export async function searchAll(q) {
  const me = getSession();
  const s = String(q || '').trim().replace(/[*(),]/g, ' ');
  if (!s) return [];
  const rows = (await rest(`messages?select=id,sender_id,recipient_id,body,created_at&or=(sender_id.eq.${me.uid},recipient_id.eq.${me.uid})&body=ilike.*${encodeURIComponent(s)}*&order=created_at.desc&limit=30`).catch(() => [])) || [];
  const peers = [...new Set(rows.map((m) => (m.sender_id === me.uid ? m.recipient_id : m.sender_id)))];
  const pm = peers.length ? await prof(peers) : new Map();
  return rows.map((m) => {
    const uid = m.sender_id === me.uid ? m.recipient_id : m.sender_id;
    const p = pm.get(uid) || {};
    return { id: m.id, uid, mine: m.sender_id === me.uid, text: m.body, at: new Date(m.created_at).getTime(), name: p.name || (p.handle ? '@' + p.handle : 'User'), handle: p.handle || '', avatar: p.avatar_url || null };
  });
}
