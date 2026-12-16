import React from 'react';
import { Text } from 'react-native';

export const HILITE = { y: '#FFE66B', p: '#FFA8D2', g: '#9BEBA0', b: '#9CD3FF' };

/** Tag penanda di editor diary -> HTML yang disimpan: [b] [i] [h=y|p|g|b]. */
export function markupToHtml(s) {
  const esc = String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc
    .replace(/\[b\]/g, '<b>').replace(/\[\/b\]/g, '</b>')
    .replace(/\[i\]/g, '<i>').replace(/\[\/i\]/g, '</i>')
    .replace(/\[h=([ypgb])\]/g, '<mark class="$1">').replace(/\[\/h\]/g, '</mark>')
    .replace(/\n/g, '<br>');
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const dec = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENT[m] || m);

/** Urai HTML sederhana (<b> <i> <mark class="x"> <br>) menjadi potongan teks berformat. */
export function parseRich(html) {
  const out = [];
  const st = { b: 0, i: 0, h: [] };
  const re = /<\s*(\/?)\s*(b|strong|i|em|mark|br|p|div)\b([^>]*)>|([^<]+)/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    if (m[4] != null) { out.push({ t: dec(m[4]), b: st.b > 0, i: st.i > 0, h: st.h.length ? st.h[st.h.length - 1] : null }); continue; }
    const close = m[1] === '/'; const tag = m[2].toLowerCase();
    if (tag === 'br') out.push({ t: '\n' });
    else if (tag === 'p' || tag === 'div') { if (close) out.push({ t: '\n' }); }
    else if (tag === 'b' || tag === 'strong') st.b += close ? -1 : 1;
    else if (tag === 'i' || tag === 'em') st.i += close ? -1 : 1;
    else if (tag === 'mark') { if (close) st.h.pop(); else { const c = /class="?([ypgb])/.exec(m[3] || ''); st.h.push(c ? c[1] : 'y'); } }
  }
  return out;
}

export default function RichText({ html, style }) {
  const parts = parseRich(html);
  return (
    <Text style={style}>
      {parts.map((p, i) => (
        <Text key={i} style={[p.b ? { fontWeight: '800' } : null, p.i ? { fontStyle: 'italic' } : null, p.h ? { backgroundColor: HILITE[p.h], color: '#111' } : null]}>{p.t}</Text>
      ))}
    </Text>
  );
}
