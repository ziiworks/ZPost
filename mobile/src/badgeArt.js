// Ikon achievement: gaya flat dua-warna dengan bayangan panjang (viewBox 512).
// Dipakai lewat SvgXml; berupa string agar mudah diuji di luar app.

const BG = {
  dev: ['#FFE27A', '#FFD23F'], early: ['#BDE7FF', '#8FD3FF'], first_post: ['#CFF5C8', '#A6E89B'],
  streak7: ['#FFD6A8', '#FFBC73'], streak30: ['#FFC9C2', '#FFA59A'], streak100: ['#E3CCFF', '#C9A6FF'],
  likes100: ['#FFD0DC', '#FFA9BE'], collab: ['#C8DEFF', '#9DC3FF'], seller: ['#FFF0B8', '#FFE184'],
  trophy: ['#FFE27A', '#FFD23F'],
};
const INK = {
  dev: ['#A67CFF', '#7B3FE4'], early: ['#FF8A4C', '#F2622A'], first_post: ['#FF9F43', '#F2790F'],
  streak7: ['#FF8A1F', '#F26B00'], streak30: ['#FF5A4F', '#E03A2E'], streak100: ['#B05CFF', '#8A34E8'],
  likes100: ['#FF5C84', '#E63B66'], collab: ['#4F95FF', '#2E6FE0'], seller: ['#FFB020', '#F28A00'],
  trophy: ['#A67CFF', '#7B3FE4'],
};

const FLAME = 'M256 80C270 150 360 190 360 290C360 360 315 420 256 420C197 420 152 360 152 290C152 230 190 200 205 150C225 175 235 190 256 80Z';

// Tiap glyph menerima warna isi (f) dan mengembalikan potongan SVG.
const GLYPH = {
  dev: (f) => `<g fill="none" stroke="${f}" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"><path d="M215 165L125 256L215 347"/><path d="M297 165L387 256L297 347"/><path d="M280 140L232 372"/></g>`,
  early: (f) => `<path fill="${f}" d="M256 80C325 140 345 240 325 335H187C167 240 187 140 256 80Z"/><path fill="${f}" d="M190 285L125 360V405L198 365Z"/><path fill="${f}" d="M322 285L387 360V405L314 365Z"/>`,
  first_post: (f) => `<g transform="rotate(45 256 256)"><rect fill="${f}" x="216" y="70" width="80" height="260" rx="14"/><path fill="${f}" d="M216 335H296L256 430Z"/></g>`,
  flame: (f) => `<path fill="${f}" d="${FLAME}"/>`,
  likes100: (f) => `<path fill="${f}" d="M256 425C150 345 95 282 95 208C95 158 134 122 183 122C217 122 244 140 256 168C268 140 295 122 329 122C378 122 417 158 417 208C417 282 362 345 256 425Z"/>`,
  collab: (f) => `<circle fill="${f}" cx="185" cy="190" r="48"/><path fill="${f}" d="M95 400C95 325 140 285 185 285C230 285 275 325 275 400Z"/><circle fill="${f}" cx="327" cy="190" r="48"/><path fill="${f}" d="M237 400C237 325 282 285 327 285C372 285 417 325 417 400Z"/>`,
  seller: (f) => `<path fill="none" stroke="${f}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" d="M92 118H158L205 318H372"/><path fill="${f}" d="M172 168H420L388 284H196Z"/><circle fill="${f}" cx="228" cy="388" r="32"/><circle fill="${f}" cx="350" cy="388" r="32"/>`,
  trophy: (f) => `<path fill="${f}" d="M130 100H385V170C385 240 330 282 258 282C186 282 130 240 130 170Z"/><path fill="none" stroke="${f}" stroke-width="34" d="M135 130H112C86 130 74 150 74 176C74 204 92 226 122 226H146"/><path fill="none" stroke="${f}" stroke-width="34" d="M380 130H403C429 130 441 150 441 176C441 204 423 226 393 226H369"/><rect fill="${f}" x="205" y="282" width="104" height="28"/><rect fill="${f}" x="232" y="310" width="50" height="62"/><rect fill="${f}" x="205" y="365" width="104" height="26"/>`,
};

// Aksen satu warna di atas glyph.
const ACCENT = {
  early: '<circle fill="#FFFFFF" cx="256" cy="205" r="34"/><path fill="#FFD23F" d="M226 350L256 440L286 350Z"/>',
  first_post: '',
  dev: '',
  trophy: '<path fill="#FFC21A" d="M258 128L271 160L306 163L279 185L288 219L258 200L228 219L237 185L210 163L245 160Z"/>',
};

export function badgeSvg(key) {
  const k = BG[key] ? key : 'dev';
  const [bg, sh] = BG[k];
  const [L, D] = INK[k];
  const g = k.startsWith('streak') ? GLYPH.flame : GLYPH[k];
  let extra = ACCENT[k] || '';
  if (k.startsWith('streak')) {
    const n = k === 'streak7' ? '7' : k === 'streak30' ? '30' : '100';
    extra = `<text x="256" y="${n.length === 3 ? 355 : 368}" font-size="${n.length === 3 ? 80 : 124}" font-weight="bold" fill="#FFFFFF" text-anchor="middle">${n}</text>`;
  }
  const id = 'b' + k;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><clipPath id="${id}c"><circle cx="256" cy="256" r="256"/></clipPath><clipPath id="${id}r"><rect x="256" y="0" width="256" height="512"/></clipPath></defs>
<g clip-path="url(#${id}c)">
<rect width="512" height="512" fill="${bg}"/>
<path fill="${sh}" d="M385 100L512 230V512H215L165 455Z"/>
${g(L)}
<g clip-path="url(#${id}r)">${g(D)}</g>
${extra}
</g></svg>`;
}
