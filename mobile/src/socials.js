// Deteksi platform dari link. Ikon memakai FontAwesome6 (brands).
export const PLATFORMS = [
  { key: 'instagram', name: 'Instagram', icon: 'instagram', hosts: ['instagram.com', 'instagr.am'], user: (u) => 'https://instagram.com/' + u },
  { key: 'tiktok', name: 'TikTok', icon: 'tiktok', hosts: ['tiktok.com'], user: (u) => 'https://tiktok.com/@' + u },
  { key: 'x', name: 'X', icon: 'x-twitter', hosts: ['x.com', 'twitter.com'], user: (u) => 'https://x.com/' + u },
  { key: 'youtube', name: 'YouTube', icon: 'youtube', hosts: ['youtube.com', 'youtu.be'], user: (u) => 'https://youtube.com/@' + u },
  { key: 'facebook', name: 'Facebook', icon: 'facebook', hosts: ['facebook.com', 'fb.com', 'fb.me'], user: (u) => 'https://facebook.com/' + u },
  { key: 'linkedin', name: 'LinkedIn', icon: 'linkedin', hosts: ['linkedin.com'], user: (u) => 'https://linkedin.com/in/' + u },
  { key: 'threads', name: 'Threads', icon: 'threads', hosts: ['threads.net', 'threads.com'], user: (u) => 'https://threads.net/@' + u },
  { key: 'github', name: 'GitHub', icon: 'github', hosts: ['github.com'], user: (u) => 'https://github.com/' + u },
  { key: 'discord', name: 'Discord', icon: 'discord', hosts: ['discord.gg', 'discord.com'], user: null },
  { key: 'twitch', name: 'Twitch', icon: 'twitch', hosts: ['twitch.tv'], user: (u) => 'https://twitch.tv/' + u },
  { key: 'pinterest', name: 'Pinterest', icon: 'pinterest', hosts: ['pinterest.com', 'pin.it'], user: (u) => 'https://pinterest.com/' + u },
  { key: 'behance', name: 'Behance', icon: 'behance', hosts: ['behance.net'], user: (u) => 'https://behance.net/' + u },
  { key: 'dribbble', name: 'Dribbble', icon: 'dribbble', hosts: ['dribbble.com'], user: (u) => 'https://dribbble.com/' + u },
  { key: 'artstation', name: 'ArtStation', icon: 'artstation', hosts: ['artstation.com'], user: (u) => 'https://artstation.com/' + u },
  { key: 'deviantart', name: 'DeviantArt', icon: 'deviantart', hosts: ['deviantart.com'], user: (u) => 'https://deviantart.com/' + u },
  { key: 'spotify', name: 'Spotify', icon: 'spotify', hosts: ['spotify.com', 'open.spotify.com'], user: null },
  { key: 'telegram', name: 'Telegram', icon: 'telegram', hosts: ['t.me', 'telegram.me'], user: (u) => 'https://t.me/' + u },
  { key: 'whatsapp', name: 'WhatsApp', icon: 'whatsapp', hosts: ['wa.me', 'whatsapp.com'], user: null },
  { key: 'patreon', name: 'Patreon', icon: 'patreon', hosts: ['patreon.com'], user: (u) => 'https://patreon.com/' + u },
  { key: 'reddit', name: 'Reddit', icon: 'reddit', hosts: ['reddit.com'], user: (u) => 'https://reddit.com/user/' + u },
  { key: 'snapchat', name: 'Snapchat', icon: 'snapchat', hosts: ['snapchat.com'], user: (u) => 'https://snapchat.com/add/' + u },
  { key: 'bluesky', name: 'Bluesky', icon: 'bluesky', hosts: ['bsky.app'], user: (u) => 'https://bsky.app/profile/' + u },
];

export const hostOf = (url) => {
  const m = /^https?:\/\/([^/?#:]+)/i.exec(url || '');
  return m ? m[1].toLowerCase().replace(/^(www|m|mobile)\./, '') : '';
};

/** Cocokkan host link dengan platform; null jika tidak dikenal. */
export function detect(url) {
  const h = hostOf(url);
  if (!h) return null;
  return PLATFORMS.find((p) => p.hosts.some((x) => h === x || h.endsWith('.' + x))) || null;
}

/** Hasilkan { url, kind } dari input teks; atau { need: 'platform', user } bila hanya username. */
export function parseInput(raw, platformKey) {
  const s = (raw || '').trim();
  if (!s) return null;
  const isUser = /^@?[A-Za-z0-9._-]+$/.test(s);
  if (isUser) {
    const user = s.replace(/^@/, '');
    if (!platformKey) return { need: 'platform', user };
    const p = PLATFORMS.find((x) => x.key === platformKey);
    if (!p || !p.user) return { error: 'This platform needs a full link.' };
    return { url: p.user(user), kind: p.key };
  }
  const url = /^https?:\/\//i.test(s) ? s : 'https://' + s;
  if (!/^https:\/\/[^\s/]+\.[^\s/]+(\/\S*)?$/i.test(url.replace(/^http:/i, 'https:'))) return { error: 'That does not look like a link.' };
  const safe = url.replace(/^http:/i, 'https:');
  const p = detect(safe);
  return { url: safe, kind: p ? p.key : 'link' };
}
