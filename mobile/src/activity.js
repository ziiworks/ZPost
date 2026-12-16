import AsyncStorage from '@react-native-async-storage/async-storage';
import { rest, getSession } from './api';

const SEEN = 'zpost_rn_activity_seen';
export const getSeen = async () => +(await AsyncStorage.getItem(SEEN).catch(() => 0)) || 0;
export const setSeen = (t) => AsyncStorage.setItem(SEEN, String(t)).catch(() => {});

export async function fetchActivity() {
  const me = getSession();
  if (!me) return [];
  const mine = (await rest(`posts?select=id,type,media&author_id=eq.${me.uid}&order=created_at.desc&limit=100`).catch(() => [])) || [];
  const ids = mine.map((p) => p.id);
  const pm = new Map(mine.map((p) => [p.id, p]));
  const [likes, reps, fol, myCollabs, myTags] = await Promise.all([
    ids.length ? rest(`likes?select=post_id,user_id,created_at&post_id=in.(${ids.join(',')})&user_id=neq.${me.uid}&order=created_at.desc&limit=40`).catch(() => []) : [],
    ids.length ? rest(`reposts?select=post_id,user_id,created_at&post_id=in.(${ids.join(',')})&user_id=neq.${me.uid}&order=created_at.desc&limit=40`).catch(() => []) : [],
    rest(`follows?select=follower_id,status,created_at&followee_id=eq.${me.uid}&order=created_at.desc&limit=40`).catch(() => []),
    rest(`post_collabs?select=post_id,status,created_at&user_id=eq.${me.uid}&order=created_at.desc&limit=20`).catch(() => []),
    rest(`post_tags?select=post_id&user_id=eq.${me.uid}&limit=20`).catch(() => []),
  ]);
  const otherIds = [...new Set([...(myCollabs || []), ...(myTags || [])].map((x) => x.post_id))];
  const others = otherIds.length ? (await rest(`posts?select=id,author_id,media,created_at&id=in.(${otherIds.join(',')})`).catch(() => [])) || [] : [];
  const om = new Map(others.map((p) => [p.id, p]));
  const othThumb = (id) => { const p = om.get(id); const m = p && (p.media || [])[0]; return m && m.type === 'image' ? m.src : (m && m.poster) || null; };
  const thumb = (id) => {
    const p = pm.get(id);
    const m = p && (p.media || [])[0];
    return m && m.type === 'image' ? m.src : null;
  };
  const items = [
    ...(likes || []).map((x) => ({ key: 'l' + x.post_id + x.user_id, kind: 'like', uid: x.user_id, at: new Date(x.created_at).getTime(), thumb: thumb(x.post_id) })),
    ...(reps || []).map((x) => ({ key: 'r' + x.post_id + x.user_id, kind: 'repost', uid: x.user_id, at: new Date(x.created_at).getTime(), thumb: thumb(x.post_id) })),
    ...(fol || []).map((x) => ({ key: 'f' + x.follower_id, kind: x.status === 'pending' ? 'request' : 'follow', uid: x.follower_id, at: new Date(x.created_at).getTime() })),
    ...(myCollabs || []).filter((x) => om.get(x.post_id)).map((x) => ({ key: 'c' + x.post_id, kind: x.status === 'pending' ? 'collab' : 'collab_ok', postId: x.post_id, uid: om.get(x.post_id).author_id, at: new Date(x.created_at).getTime(), thumb: othThumb(x.post_id) })),
    ...(myTags || []).filter((x) => om.get(x.post_id)).map((x) => ({ key: 't' + x.post_id, kind: 'tag', postId: x.post_id, uid: om.get(x.post_id).author_id, at: new Date(om.get(x.post_id).created_at).getTime(), thumb: othThumb(x.post_id) })),
  ].sort((a, b) => b.at - a.at).slice(0, 60);
  const uids = [...new Set(items.map((i) => i.uid))];
  const profs = uids.length ? (await rest(`profiles?select=id,handle,name,avatar_url&id=in.(${uids.join(',')})`).catch(() => [])) || [] : [];
  const pmap = new Map(profs.map((p) => [p.id, p]));
  return items.map((i) => {
    const p = pmap.get(i.uid) || {};
    return { ...i, name: p.name || (p.handle ? '@' + p.handle : 'Someone'), avatar: p.avatar_url || null };
  });
}

export async function answerRequest(followerId, ok) {
  const me = getSession();
  const q = `follows?follower_id=eq.${followerId}&followee_id=eq.${me.uid}`;
  if (ok) await rest(q, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'accepted' }) });
  else await rest(q, { method: 'DELETE' });
}

export async function answerCollab(postId, ok) {
  const me = getSession();
  const q = `post_collabs?post_id=eq.${postId}&user_id=eq.${me.uid}`;
  if (ok) await rest(q, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'accepted' }) });
  else await rest(q, { method: 'DELETE' });
}
