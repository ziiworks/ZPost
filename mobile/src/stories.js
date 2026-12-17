import * as ImageManipulator from 'expo-image-manipulator';
import { rest, sb, getSession, uploadFile } from './api';
import { uuid } from './util';

const HOURS = 24;

const mapRow = (r, seen, liked, me) => {
  const m = r.meta || {};
  return {
    id: r.id, authorId: r.author_id, media: Array.isArray(r.media) ? r.media : [], caption: m.ov ? '' : (r.caption || ''),
    bg: m.bg || null, layout: m.layout || 0, ov: m.ov || null, ratio: m.ratio || '4/5', sharedPostId: r.shared_post_id || null,
    createdAt: +new Date(r.created_at), expiresAt: +new Date(r.expires_at),
    seen: seen.has(r.id), liked: liked.has(r.id), mine: !!me && r.author_id === me.uid,
  };
};

export async function fetchStoryGroups() {
  const me = getSession();
  const now = encodeURIComponent(new Date().toISOString());
  const rows = (await rest(`stories?select=*&archived=eq.false&expires_at=gt.${now}&order=created_at.asc&limit=250`)) || [];
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const aids = [...new Set(rows.map((r) => r.author_id))];
  const [profs, views, likes] = await Promise.all([
    rest(`profiles?select=id,handle,name,avatar_url&id=in.(${aids.join(',')})`).catch(() => []),
    me ? rest(`story_views?select=story_id&viewer_id=eq.${me.uid}&story_id=in.(${ids.join(',')})`).catch(() => []) : [],
    me ? rest(`story_likes?select=story_id&user_id=eq.${me.uid}&story_id=in.(${ids.join(',')})`).catch(() => []) : [],
  ]);
  const pm = new Map((profs || []).map((p) => [p.id, p]));
  const seen = new Set((views || []).map((v) => v.story_id));
  const liked = new Set((likes || []).map((v) => v.story_id));
  const groups = new Map();
  for (const r of rows) {
    const st = mapRow(r, seen, liked, me);
    let g = groups.get(r.author_id);
    if (!g) {
      const p = pm.get(r.author_id) || {};
      g = { authorId: r.author_id, name: p.name || (p.handle ? '@' + p.handle : 'User'), handle: p.handle || '', avatar: p.avatar_url || null, mine: st.mine, stories: [] };
      groups.set(r.author_id, g);
    }
    g.stories.push(st);
  }
  const list = [...groups.values()].map((g) => ({ ...g, allSeen: g.stories.every((s) => s.seen) }));
  list.sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || (a.allSeen ? 1 : 0) - (b.allSeen ? 1 : 0));
  return list;
}

export async function markViewed(id) {
  const me = getSession();
  if (!me) return;
  await rest('story_views?on_conflict=story_id,viewer_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ story_id: id, viewer_id: me.uid }) }).catch(() => {});
}

export async function fetchViewers(id) {
  const rows = (await rest(`story_views?select=viewer_id,created_at&story_id=eq.${id}&order=created_at.desc&limit=200`).catch(() => [])) || [];
  const ids = rows.map((r) => r.viewer_id);
  const pr = ids.length ? (await rest(`profiles?select=id,handle,name&id=in.(${ids.join(',')})`).catch(() => [])) || [] : [];
  const pm = new Map(pr.map((p) => [p.id, p]));
  return rows.map((r) => { const p = pm.get(r.viewer_id) || {}; return { id: r.viewer_id, name: p.name || (p.handle ? '@' + p.handle : 'User') }; });
}

export async function setStoryLike(id, on) {
  const me = getSession();
  if (on) await rest('story_likes?on_conflict=story_id,user_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ story_id: id, user_id: me.uid }) });
  else await rest(`story_likes?story_id=eq.${id}&user_id=eq.${me.uid}`, { method: 'DELETE' });
}

export const deleteStory = (id) => rest(`stories?id=eq.${id}`, { method: 'DELETE' });

export async function createStory({ asset, caption, layout, bg, ratio, sharedPostId, ov }) {
  const me = getSession();
  if (!me) throw new Error('Sign in first');
  const media = [];
  if (asset && asset.remote) {
    media.push({ src: asset.uri, type: 'image', w: asset.width, h: asset.height });
  } else if (asset) {
    const video = asset.type === 'video' || /^video\//.test(asset.mimeType || '');
    const mime = asset.mimeType || (video ? 'video/mp4' : 'image/jpeg');
    const ext = (mime.split('/')[1] || (video ? 'mp4' : 'jpg')).replace(/[^a-z0-9]/gi, '');
    let up = asset.uri, upW = asset.width, upH = asset.height, upMime = mime, upExt = ext;
    if (!video) {
      // Kompres ringan: sisi terpanjang maks 1440 px, JPEG kualitas 0.8.
      try {
        const big = Math.max(asset.width || 0, asset.height || 0);
        const acts = big > 1440 ? [{ resize: (asset.width || 0) >= (asset.height || 0) ? { width: 1440 } : { height: 1440 } }] : [];
        const r = await ImageManipulator.manipulateAsync(asset.uri, acts, { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG });
        up = r.uri; upW = r.width; upH = r.height; upMime = 'image/jpeg'; upExt = 'jpg';
      } catch {}
    }
    const src = await uploadFile(up, 'story.' + upExt, upMime);
    media.push({ src, type: video ? 'video' : 'image', w: upW, h: upH, ...(video && asset.duration ? { dur: asset.duration / 1000 } : {}) });
  }
  const hasOv = !!ov && ((ov.t && ov.t.length) || (ov.d && ov.d.length));
  if (!media.length && !(caption || '').trim() && !hasOv) throw new Error('Add a photo, video, or some text.');
  const now = Date.now();
  await rest('stories', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      id: uuid(), author_id: me.uid, media, caption: (caption || '').trim().slice(0, 140), comments_on: true, shared_post_id: sharedPostId || null,
      expires_at: new Date(now + HOURS * 3600 * 1000).toISOString(), audience: 'public',
      meta: { bg: bg || null, t: { x: 0, y: 0, s: 1 }, layout: layout || 0, drawing: null, ratio: ratio || '4/5', ov: ov || null },
    }),
  });
}

export async function fetchHighlights(ownerId) {
  const rows = (await rest(`highlights?select=*&owner_id=eq.${ownerId}&order=created_at.asc`).catch(() => [])) || [];
  if (!rows.length) return [];
  const ids = [...new Set(rows.flatMap((r) => r.story_ids || []))];
  const srows = ids.length ? (await rest(`stories?select=*&id=in.(${ids.join(',')})`).catch(() => [])) || [] : [];
  const me = getSession();
  const map = new Map(srows.map((r) => [r.id, mapRow(r, new Set(), new Set(), me)]));
  return rows.map((r) => {
    const list = (r.story_ids || []).map((i) => map.get(i)).filter(Boolean);
    return { id: r.id, title: r.title || 'Highlights', stories: list, ids: r.story_ids || [] };
  }).filter((h) => h.stories.length);
}
export async function createHighlight(title, storyId) {
  const me = getSession();
  await rest('highlights', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: uuid(), owner_id: me.uid, title: (title || 'Highlights').slice(0, 30), story_ids: [storyId] }) });
}
export async function addToHighlight(h, storyId) {
  if ((h.ids || []).includes(storyId)) return;
  await rest(`highlights?id=eq.${h.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ story_ids: [...(h.ids || []), storyId] }) });
}
export const deleteHighlight = (id) => rest(`highlights?id=eq.${id}`, { method: 'DELETE' });
