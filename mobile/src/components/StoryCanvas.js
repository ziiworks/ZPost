import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { useVideoPlayer, VideoView } from 'expo-video';
import { parseRatio } from '../util';
import { crumb } from '../crash';

export const STORY_BGS = ['#EDE7DD', '#F5F5F5', '#D9E2DC', '#E4D8D4', '#1F2A3A', '#111111'];
export const LAYOUT_NAMES = ['Frame', 'Poster', 'Minimal'];

export const isDark = (hex) => {
  const h = (hex || '#000000').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16) || 0;
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
};

export function VideoLayer({ uri, active, onEnd, muted = false, style }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = false; p.muted = muted; });
  useEffect(() => { crumb('video mounted'); const s = player.addListener('statusChange', (e) => crumb('video ' + (e && e.status) + (e && e.error ? ' ' + String(e.error.message || e.error).slice(0, 60) : ''))); return () => s.remove(); }, [player]);
  useEffect(() => { try { if (active) player.play(); else player.pause(); } catch {} }, [active, player]);
  useEffect(() => {
    const s = player.addListener('playToEnd', () => onEnd && onEnd());
    return () => s.remove();
  }, [player, onEnd]);
  return <VideoView player={player} style={style} contentFit="cover" nativeControls={false} />;
}

export const INK = ['#FFFFFF', '#111111', '#FF3B30', '#FF9500', '#FFD60A', '#34C759', '#0A84FF', '#BF5AF2'];

const pathOf = (pts, W, H) => {
  if (!pts || !pts.length) return '';
  let d = 'M' + (pts[0][0] * W).toFixed(1) + ' ' + (pts[0][1] * H).toFixed(1);
  if (pts.length === 1) d += ' l0.1 0.1';
  for (let i = 1; i < pts.length; i++) d += ' L' + (pts[i][0] * W).toFixed(1) + ' ' + (pts[i][1] * H).toFixed(1);
  return d;
};

export const textStyle = (it, k) => {
  const size = 30 * (it.s || 1) * k;
  return { fontSize: size, lineHeight: size * 1.25, fontWeight: '800', color: it.c || '#fff', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 4 };
};

/** Lapisan coretan, blur, dan teks. Posisi disimpan sebagai pecahan lebar/tinggi (titik tengah). */
export function Overlays({ ov, W, H, skip, noText }) {
  if (!ov) return null;
  const k = W / 390;
  const d = ov.d || [], b = ov.b || [], t = ov.t || [];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {b.map((x, i) => (
        <View key={'b' + i} style={{ position: 'absolute', left: (x.x - x.w / 2) * W, top: (x.y - x.h / 2) * H, width: x.w * W, height: x.h * H, borderRadius: x.r ? 9999 : 14 * k, overflow: 'hidden' }}>
          <BlurView intensity={60} tint="default" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
        </View>
      ))}
      {d.length ? (
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          {d.map((st, i) => <Path key={i} d={pathOf(st.pts, W, H)} stroke={st.c} strokeWidth={(st.w || 5) * k} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
        </Svg>
      ) : null}
      {noText ? null : t.map((x, i) => skip === i ? null : (
        <View key={'t' + i} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={[textStyle(x, k), { maxWidth: W * 0.86, transform: [{ translateX: (x.x - 0.5) * W }, { translateY: (x.y - 0.5) * H }] }]}>{x.text}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Tampilan story minimalis. Ukuran kartu media mengikuti rasio postingan (meta.ratio).
 * layout 0 = Frame (kartu di atas latar polos), 1 = Poster (penuh layar), 2 = Minimal (kecil, lega).
 */
function Base({ story, width: W, height: H, active = true, onVideoEnd, muted }) {
  const k = W / 390;
  const media = story.media && story.media[0];
  const layout = story.layout || 0;
  const bg = story.bg || (media ? '#000000' : '#EDE7DD');
  const dark = isDark(bg);
  const fg = dark ? '#FFFFFF' : '#1A1A1C';
  const sub = dark ? 'rgba(255,255,255,0.7)' : 'rgba(26,26,28,0.6)';
  let r = parseRatio(story.ratio, 0.8);
  if (media && story.ratio === 'original' && media.w && media.h) r = media.w / media.h;

  // Dipanggil sebagai fungsi (bukan <Media/>) agar pemutar video tidak dibuat ulang tiap render.
  const Media = ({ w, h, radius, cover }) => (
    <View style={{ width: w, height: h, borderRadius: radius, overflow: 'hidden', backgroundColor: 'rgba(128,128,128,0.15)' }}>
      {media && media.type === 'video'
        ? <VideoLayer uri={media.src} active={active} onEnd={onVideoEnd} muted={muted} style={StyleSheet.absoluteFill} />
        : media ? <Image source={{ uri: media.src }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" onLoadStart={() => crumb('image loading')} onLoad={(e) => crumb('image loaded ' + (e && e.source ? e.source.width + 'x' + e.source.height : ''))} onError={() => crumb('image error')} /> : null}
    </View>
  );

  // Hanya teks
  if (!media) {
    const size = layout === 2 ? 17 * k : layout === 1 ? 34 * k : 26 * k;
    return (
      <View style={{ width: W, height: H, backgroundColor: bg, justifyContent: 'center', paddingHorizontal: (layout === 2 ? 56 : 32) * k }}>
        <Text style={{ color: fg, fontSize: size, lineHeight: size * 1.38, fontWeight: layout === 1 ? '800' : '600', letterSpacing: layout === 1 ? -0.8 : -0.2, textAlign: layout === 1 ? 'left' : 'center' }}>{story.caption}</Text>
      </View>
    );
  }

  if (layout === 1) {
    return (
      <View style={{ width: W, height: H, backgroundColor: '#000' }}>
        {Media({ w: W, h: H, radius: 0 })}
        {story.caption ? (
          <>
            <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 220 * k }} pointerEvents="none" />
            <Text style={{ position: 'absolute', left: 24 * k, right: 24 * k, bottom: 96 * k, color: '#fff', fontSize: 20 * k, lineHeight: 27 * k, fontWeight: '700' }} numberOfLines={4}>{story.caption}</Text>
          </>
        ) : null}
      </View>
    );
  }

  const cw0 = layout === 2 ? W * 0.62 : W - 48 * k;
  const maxH = H * (layout === 2 ? 0.55 : 0.66);
  const cw = Math.min(cw0, maxH * r);
  const ch = cw / r;
  return (
    <View style={{ width: W, height: H, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <View style={layout === 2 ? { padding: 5 * k, borderRadius: 18 * k, borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)' } : null}>
        {Media({ w: cw, h: ch, radius: (layout === 2 ? 14 : 22) * k })}
      </View>
      {story.caption ? (
        <Text style={{ color: layout === 2 ? sub : fg, fontSize: (layout === 2 ? 13 : 15.5) * k, lineHeight: (layout === 2 ? 19 : 22) * k, fontWeight: layout === 2 ? '500' : '600', textAlign: 'center', marginTop: 16 * k, paddingHorizontal: 40 * k }} numberOfLines={3}>{story.caption}</Text>
      ) : null}
    </View>
  );
}

export default function StoryCanvas(props) {
  const { story, width: W, height: H } = props;
  return (
    <View style={{ width: W, height: H }}>
      <Base {...props} />
      <Overlays ov={story.ov} W={W} H={H} />
    </View>
  );
}
