import { rest, sb, getSession, uploadFile } from './api';
import { uuid, escapeHtml, isUuid } from './util';

const PAGE = 20;

/** Gabungkan karya + penulis + jumlah suka (permintaan terpisah, sama seperti versi web). */
async function decorate(rows) {
  if (!rows.length) return [];
  const me = getSession();
  const aids = [...new Set(rows.map((r) => r.author_id))].join(',');
  const pids = rows.map((r) => r.id).join(',');
  const [authors, likes, mine, myRep] = await Promise.all([
    rest(`profiles?select=id,handle,name,avatar_url&id=in.(${aids})`).catch(() => []),
    rest(`likes?select=post_id&post_id=in.(${pids})&limit=5000`).catch(() => []),
    me ? rest(`likes?select=post_id&user_id=eq.${me.uid}&post_id=in.(${pids})`).catch(() => []) : Promise.resolve([]),
    me ? rest(`reposts?select=post_id&user_id=eq.${me.uid}&post_id=in.(${pids})`).catch(() => []) : Promise.resolve([]),
  ]);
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
      type: r.type,
      text: r.body || '',
      media: Array.isArray(r.media) ? r.media : [],
      ratio: r.ratio,
      radius: r.radius,
      privacy: r.privacy,
      label: (r.detail && r.detail.label) || '',
      createdAt: +new Date(r.created_at),
      expiresAt: r.expires_at ? +new Date(r.expires_at) : null,
      likes: cnt[r.id] || 0,
      liked: likedSet.has(r.id),
      reposted: repSet.has(r.id),
      mine: !!me && r.author_id === me.uid,
      detail: r.detail || {},
      palette: Array.isArray(r.palette) ? r.palette : null,
      forSale: !!r.for_sale,
      price: r.price || '',
      buyLink: r.buy_link || '',
    };
  });
}

export async function fetchFeed({ before } = {}) {
  let q = `posts?select=*&order=created_at.desc&limit=${PAGE}`;
  if (before) q += `&created_at=lt.${encodeURIComponent(new Date(before).toISOString())}`;
  const rows = await rest(q);
  const list = await decorate(rows || []);
  return { items: list, end: (rows || []).length < PAGE };
}

export async function fetchUserPosts(uid) {
  const rows = await rest(`posts?select=*&author_id=eq.${uid}&order=created_at.desc&limit=200`);
  return decorate(rows || []);
}

export async function fetchProfile(uid) {
  const r = await rest(`profiles?select=*&id=eq.${uid}`);
  return r && r[0] ? r[0] : null;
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
export async function createArtPost({ assets, text }) {
  const me = getSession();
  if (!me) throw new Error('Sign in first');
  const media = [];
  for (const a of assets) {
    const mime = a.mimeType || 'image/jpeg';
    const ext = (mime.split('/')[1] || 'jpg').replace(/[^a-z0-9]/gi, '') || 'jpg';
    const src = await uploadFile(a.uri, 'post.' + ext, mime);
    media.push({ src, type: 'image', w: a.width, h: a.height });
  }
  const row = {
    id: uuid(),
    author_id: me.uid,
    type: 'art',
    body: escapeHtml(text || '').replace(/\n/g, '<br>'),
    media,
    ratio: '4/5',
    radius: null,
    privacy: 'public',
    for_sale: false,
    critique_on: true,
    created_at: new Date().toISOString(),
  };
  await rest('posts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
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
