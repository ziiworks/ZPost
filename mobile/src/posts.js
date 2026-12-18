import { rest, sb, getSession, uploadFile } from './api';
import * as ImageManipulator from 'expo-image-manipulator';
import { uuid, escapeHtml, isUuid } from './util';
import { markupToHtml } from './components/RichText';
import { scheduleReminders } from './push';

const PAGE = 20;

/** Gabungkan karya + penulis + jumlah suka (permintaan terpisah, sama seperti versi web). */
async function decorate(rows) {
  if (!rows.length) return [];
  const me = getSession();
  const aids = [...new Set(rows.map((r) => r.author_id))].join(',');
  const pids = rows.map((r) => r.id).join(',');
  const [authors, likes, mine, myRep, cmts, mySaves, tagRows, collabRows] = await Promise.all([
    rest(`profiles?select=id,handle,name,avatar_url,verified&id=in.(${aids})`).catch(() => []),
    rest(`likes?select=post_id&post_id=in.(${pids})&limit=5000`).catch(() => []),
    me ? rest(`likes?select=post_id&user_id=eq.${me.uid}&post_id=in.(${pids})`).catch(() => []) : Promise.resolve([]),
    me ? rest(`reposts?select=post_id&user_id=eq.${me.uid}&post_id=in.(${pids})`).catch(() => []) : Promise.resolve([]),
    rest(`comments?select=post_id&post_id=in.(${pids})&limit=5000`).catch(() => []),
    me ? rest(`saves?select=post_id&user_id=eq.${me.uid}&post_id=in.(${pids})`).catch(() => []) : Promise.resolve([]),
    rest(`post_tags?select=post_id,user_id&post_id=in.(${pids})`).catch(() => []),
    rest(`post_collabs?select=post_id,user_id&status=eq.accepted&post_id=in.(${pids})`).catch(() => []),
  ]);
  const extraIds = [...new Set([...(tagRows || []), ...(collabRows || [])].map((x) => x.user_id))];
  const extra = extraIds.length ? (await rest(`profiles?select=id,handle,name,avatar_url&id=in.(${extraIds.join(',')})`).catch(() => [])) || [] : [];
  const em = new Map(extra.map((x) => [x.id, { id: x.id, handle: x.handle, name: x.name, avatar: x.avatar_url }]));
  const group = (rows) => { const g = {}; (rows || []).forEach((x) => { if (em.get(x.user_id)) (g[x.post_id] = g[x.post_id] || []).push(em.get(x.user_id)); }); return g; };
  const tagsBy = group(tagRows), collabsBy = group(collabRows);
  const saveSet = new Set((mySaves || []).map((x) => x.post_id));
  const ccnt = {};
  (cmts || []).forEach((x) => (ccnt[x.post_id] = (ccnt[x.post_id] || 0) + 1));
  const repSet = new Set((myRep || []).map((x) => x.post_id));
  const am = new Map(authors.map((a) => [a.id, a]));
  const cnt = {};
  likes.forEach((x) => (cnt[x.post_id] = (cnt[x.post_id] || 0) + 1));
  const likedSet = new Set(mine.map((x) => x.post_id));
  return rows.map((r) => {
    const a = am.get(r.author_id) || {};
    return {
      id: r.id,
      authorId: r.author_id,
      name: a.name || '—',
      handle: a.handle ? '@' + a.handle : '',
      avatar: a.avatar_url || null,
      verified: !!a.verified,
      type: r.type,
      text: r.body || '',
      media: Array.isArray(r.media) ? r.media : [],
      ratio: r.ratio,
      radius: r.radius,
      privacy: r.privacy,
      location: r.location || '',
      label: (r.detail && r.detail.label) || '',
      createdAt: +new Date(r.created_at),
      expiresAt: r.expires_at ? +new Date(r.expires_at) : null,
      likes: cnt[r.id] || 0,
      liked: likedSet.has(r.id),
      reposted: repSet.has(r.id),
      saved: saveSet.has(r.id),
      comments: ccnt[r.id] || 0,
      mine: !!me && r.author_id === me.uid,
      detail: r.detail || {},
      palette: Array.isArray(r.palette) ? r.palette : null,
      forSale: !!r.for_sale,
      price: r.price || '',
      buyLink: r.buy_link || '',
      buyLabel: r.buy_label || '',
      hideCounts: !!r.hide_counts,
      tags: tagsBy[r.id] || [],
      collabs: collabsBy[r.id] || [],
    };
  });
}

export async function fetchFeed({ before } = {}) {
  let q = `posts?select=*&order=created_at.desc&limit=${PAGE}`;
  if (before) q += `&created_at=lt.${encodeURIComponent(new Date(before).toISOString())}`;
  const rows = await rest(q);
  const list = (await decorate(rows || [])).filter((p) => !p.expiresAt || p.expiresAt > Date.now());
  return { items: list, end: (rows || []).length < PAGE };
}

export async function fetchUserPosts(uid) {
  const [rows, cl] = await Promise.all([
    rest(`posts?select=*&author_id=eq.${uid}&order=created_at.desc&limit=200`),
    rest(`post_collabs?select=post_id&user_id=eq.${uid}&status=eq.accepted`).catch(() => []),
  ]);
  let all = rows || [];
  if (cl && cl.length) {
    const more = (await rest(`posts?select=*&id=in.(${cl.map((x) => x.post_id).join(',')})`).catch(() => [])) || [];
    all = [...all, ...more].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  }
  return (await decorate(all)).filter((p) => !p.expiresAt || p.expiresAt > Date.now());
}

export async function fetchProfile(uid) {
  const r = await rest(`profiles?select=*&id=eq.${uid}`);
  const p = r && r[0] ? r[0] : null;
  const me = getSession();
  if (p && p.birthday_public === false && !(me && me.uid === uid)) p.birthday = null;
  return p;
}

export async function setLike(postId, liked) {
  const me = getSession();
  if (!me) throw new Error('Sign in first');
  if (liked) {
    await rest('likes', {
      method: 'POST',
      headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' },
      body: JSON.stringify({ post_id: postId, user_id: me.uid }),
    });
  } else {
    await rest(`likes?post_id=eq.${postId}&user_id=eq.${me.uid}`, { method: 'DELETE' });
  }
}

/** assets: [{uri, mimeType, fileName}] dari image picker */
/** Palet warna tiap foto: gambar kecil dikirim ke fungsi server yang menghitung warna dominan. Gagal = tanpa palet. */
async function paletteFor(assets) {
  try {
    const idx = [], b64 = [];
    for (let i = 0; i < assets.length; i++) {
      if (assets[i].type === 'video') continue;
      const r = await ImageManipulator.manipulateAsync(assets[i].uri, [{ resize: { width: 56 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (r.base64) { idx.push(i); b64.push(r.base64); }
    }
    if (!b64.length) return {};
    const res = await Promise.race([
      sb('/functions/v1/palette', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ images: b64 }) }).then((r) => r.json()),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000)),
    ]);
    const out = {};
    (res.palettes || []).forEach((p, k) => { if (Array.isArray(p) && p.length) out[idx[k]] = p.filter((h) => /^#[0-9a-f]{6}$/i.test(h)); });
    return out;
  } catch { return {}; }
}

export async function createArtPost({ assets, text, ratio = '4/5', radius = 0, privacy = 'public', hideCounts = false, tags = [], collabs = [], buy = null, ephemeral = false, detail = null, location = '' }) {
  const me = getSession();
  if (!me) throw new Error('Sign in first');
  const media = [];
  const pals = await paletteFor(assets);
  let ai = -1;
  for (const a of assets) {
    ai++;
    const video = a.type === 'video';
    const mime = a.mimeType || (video ? 'video/mp4' : 'image/jpeg');
    const ext = (mime.split('/')[1] || (video ? 'mp4' : 'jpg')).replace(/[^a-z0-9]/gi, '') || 'jpg';
    const src = await uploadFile(a.uri, 'post.' + ext, mime);
    if (video) {
      let poster = null;
      if (a.poster) { try { poster = await uploadFile(a.poster, 'poster.jpg', 'image/jpeg'); } catch {} }
      media.push({ src, type: 'video', poster, w: a.width, h: a.height, duration: a.duration || null });
    } else media.push({ src, type: 'image', w: a.width, h: a.height, ...(pals[ai] && pals[ai].length ? { palette: pals[ai] } : {}) });
  }
  const row = {
    id: uuid(),
    author_id: me.uid,
    type: 'art',
    location: (location || '').trim().slice(0, 80) || null,
    body: escapeHtml(text || '').replace(/\n/g, '<br>'),
    media,
    ratio,
    radius: radius > 0 ? Math.min(60, Math.round(radius)) : null,
    privacy,
    hide_counts: !!hideCounts,
    for_sale: !!(buy && buy.url),
    buy_link: buy && buy.url ? buy.url.trim() : null,
    buy_label: buy && buy.url && buy.label ? buy.label.trim().slice(0, 24) : null,
    price: buy && buy.url && buy.price ? buy.price.trim().slice(0, 30) : null,
    detail: detail || null,
    expires_at: ephemeral ? new Date(Date.now() + 86400000).toISOString() : null,
    critique_on: true,
    created_at: new Date().toISOString(),
  };
  await rest('posts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  await attachPeople(row.id, tags, collabs);
  scheduleReminders().catch(() => {});
  return row.id;
}

async function attachPeople(postId, tags, collabs) {
  const h = { Prefer: 'return=minimal' };
  if (tags && tags.length) await rest('post_tags', { method: 'POST', headers: h, body: JSON.stringify(tags.map((u) => ({ post_id: postId, user_id: u }))) }).catch(() => {});
  if (collabs && collabs.length) await rest('post_collabs', { method: 'POST', headers: h, body: JSON.stringify(collabs.map((u) => ({ post_id: postId, user_id: u }))) }).catch(() => {});
}

export async function createDiaryPost({ text, privacy = 'public', hideCounts = false, location = '' }) {
  const me = getSession();
  if (!me) throw new Error('Sign in first');
  const row = {
    id: uuid(),
    author_id: me.uid,
    type: 'diary',
    location: (location || '').trim().slice(0, 80) || null,
    body: markupToHtml(text),
    media: [],
    ratio: '4/5',
    privacy,
    hide_counts: !!hideCounts,
    for_sale: false,
    critique_on: false,
    created_at: new Date().toISOString(),
  };
  await rest('posts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  scheduleReminders().catch(() => {});
  return row.id;
}

export async function fetchFollowerCount(uid) {
  try {
    const r = await sb(`/rest/v1/follows?followee_id=eq.${uid}&status=eq.accepted&select=follower_id`, { method: 'HEAD', headers: { Prefer: 'count=exact' } });
    const n = +(r.headers.get('content-range') || '').split('/')[1];
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export async function fetchReposts(uid) {
  const rows = await rest(`reposts?select=post_id&user_id=eq.${uid}&order=created_at.desc&limit=100`);
  const ids = (rows || []).map((r) => r.post_id).filter(isUuid);
  if (!ids.length) return [];
  const posts = await rest(`posts?select=*&id=in.(${ids.join(',')})`);
  return decorate(posts || []);
}

export async function setSave(postId, on) {
  const me = getSession();
  if (!me) throw new Error('Sign in first');
  if (on) await rest('saves', { method: 'POST', headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' }, body: JSON.stringify({ post_id: postId, user_id: me.uid }) });
  else await rest(`saves?post_id=eq.${postId}&user_id=eq.${me.uid}`, { method: 'DELETE' });
}

export async function fetchSaved() {
  const me = getSession();
  if (!me) return [];
  const rows = await rest(`saves?select=post_id,created_at&user_id=eq.${me.uid}&order=created_at.desc&limit=200`);
  const ids = (rows || []).map((r) => r.post_id).filter(isUuid);
  if (!ids.length) return [];
  const posts = await rest(`posts?select=*&id=in.(${ids.join(',')})`);
  const dec = await decorate(posts || []);
  const order = new Map(ids.map((id, i) => [id, i]));
  return dec.sort((a, b) => order.get(a.id) - order.get(b.id));
}

export async function updateProfile(uid, fields) {
  await rest(`profiles?id=eq.${uid}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(fields) });
}

export function calcStreak(posts) {
  const key = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  const dates = new Set(posts.map((p) => key(new Date(p.createdAt))));
  if (!dates.size) return 0;
  let n = 0;
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  if (!dates.has(key(day))) day.setDate(day.getDate() - 1);
  while (dates.has(key(day))) { n++; day.setDate(day.getDate() - 1); }
  return n;
}

export async function setRepost(postId, on) {
  const me = getSession();
  if (!me) throw new Error('Sign in first');
  if (on) {
    await rest('reposts', { method: 'POST', headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' }, body: JSON.stringify({ post_id: postId, user_id: me.uid }) });
  } else {
    await rest(`reposts?post_id=eq.${postId}&user_id=eq.${me.uid}`, { method: 'DELETE' });
  }
}

export async function deletePost(postId) {
  await rest(`posts?id=eq.${postId}`, { method: 'DELETE' });
}

export async function fetchPost(id) {
  if (!isUuid(id)) return null;
  const rows = await rest(`posts?select=*&id=eq.${id}`);
  const l = await decorate(rows || []);
  return l[0] || null;
}

export async function fetchExplore({ before, type = 'art' } = {}) {
  let q = `posts?select=*&type=eq.${type}&privacy=neq.private&order=created_at.desc&limit=30`;
  if (before) q += `&created_at=lt.${encodeURIComponent(new Date(before).toISOString())}`;
  const rows = await rest(q);
  const list = await decorate(rows || []);
  return { items: list, end: (rows || []).length < 30 };
}

export async function followState(uid) {
  const me = getSession();
  if (!me) return null;
  const r = await rest(`follows?follower_id=eq.${me.uid}&followee_id=eq.${uid}&select=status`).catch(() => []);
  return r && r[0] ? r[0].status : null;
}
export async function followUser(uid) {
  const me = getSession();
  await rest('follows', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ follower_id: me.uid, followee_id: uid }) });
  return (await followState(uid)) || 'accepted';
}
export async function unfollowUser(uid) {
  const me = getSession();
  await rest(`follows?follower_id=eq.${me.uid}&followee_id=eq.${uid}`, { method: 'DELETE' });
}

export async function fetchComments(postId) {
  const rows = (await rest(`comments?select=*&post_id=eq.${postId}&order=created_at.asc&limit=300`)) || [];
  const ids = [...new Set(rows.map((r) => r.author_id))];
  const pr = ids.length ? (await rest(`profiles?select=id,handle,name,avatar_url&id=in.(${ids.join(',')})`).catch(() => [])) || [] : [];
  const pm = new Map(pr.map((p) => [p.id, p]));
  const me = getSession();
  const mk = (r) => {
    const a = pm.get(r.author_id) || {};
    return { id: r.id, parent: r.parent_id, authorId: r.author_id, name: a.name || (a.handle ? '@' + a.handle : 'User'), avatar: a.avatar_url || null, text: r.body || '', at: +new Date(r.created_at), mine: !!me && r.author_id === me.uid, pinned: !!r.pinned, replies: [] };
  };
  const all = rows.map(mk);
  const byId = new Map(all.map((c) => [c.id, c]));
  const top = [];
  all.forEach((c) => {
    const par = c.parent && byId.get(c.parent);
    if (par) (par.parent && byId.get(par.parent) ? byId.get(par.parent) : par).replies.push(c);
    else top.push(c);
  });
  return top.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
}
export async function addComment(postId, body, parentId) {
  const me = getSession();
  await rest('comments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ post_id: postId, author_id: me.uid, body: body.slice(0, 1000), parent_id: parentId || null }) });
}
export const deleteComment = (id) => rest(`comments?id=eq.${id}`, { method: 'DELETE' });
