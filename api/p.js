const { sb, strip, clip, okUrl, page, send, UUID, WEB } = require('./_lib');

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '');
  const origin = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host || '');
  const url = origin + '/p/' + id;
  const generic = { title: 'ZPost', desc: 'Artworks and diary.', image: '', url, open: 'zpost://p/' + id, web: WEB + '?p=' + encodeURIComponent(id) };
  if (!UUID.test(id)) return send(res, page(generic), 404);
  try {
    const rows = await sb(`posts?select=id,type,body,media,author_id,privacy&id=eq.${id}&privacy=eq.public&limit=1`);
    const p = rows && rows[0];
    if (!p) return send(res, page({ ...generic, title: 'Post not available', desc: 'This post is private or was removed.' }), 404);
    const who = await sb(`profiles?select=name,handle&id=eq.${p.author_id}&limit=1`);
    const name = (who && who[0] && who[0].name) || 'Someone';
    const m = (p.media || [])[0] || {};
    const image = okUrl(m.type === 'video' ? m.poster : m.src);
    const text = clip(strip(p.body), 160);
    return send(res, page({
      title: name + ' on ZPost',
      desc: text || (p.type === 'art' ? 'See this post on ZPost.' : 'Read this diary on ZPost.'),
      image, url, open: 'zpost://p/' + id, web: WEB + '?p=' + id,
    }));
  } catch (e) {
    return send(res, page(generic), 500);
  }
};
