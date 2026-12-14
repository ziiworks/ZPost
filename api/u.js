const { sb, clip, strip, okUrl, page, send, HANDLE, WEB } = require('./_lib');

module.exports = async (req, res) => {
  const h = String((req.query && req.query.h) || '').toLowerCase().replace(/^@/, '');
  const origin = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host || '');
  const url = origin + '/u/' + h;
  const generic = { title: 'ZPost', desc: 'Artworks and diary.', image: '', url, open: 'zpost://', web: WEB, label: 'Get the app' };
  if (!HANDLE.test(h)) return send(res, page(generic), 404);
  try {
    const rows = await sb(`profiles?select=id,name,handle,bio,avatar_url,banner_url,is_private&handle=eq.${h}&limit=1`);
    const u = rows && rows[0];
    if (!u) return send(res, page({ ...generic, title: 'Profile not found', desc: '' }), 404);
    const priv = !!u.is_private;
    return send(res, page({
      title: u.name + ' (@' + u.handle + ') on ZPost',
      desc: priv ? 'This account is private.' : clip(strip(u.bio), 160) || 'See their artworks and diary on ZPost.',
      image: okUrl(u.avatar_url) || (priv ? '' : okUrl(u.banner_url)),
      url, open: 'zpost://u/' + u.id, web: WEB, label: 'Get the app',
    }));
  } catch (e) {
    return send(res, page(generic), 500);
  }
};
