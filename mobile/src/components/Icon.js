import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

// Ikon yang sama dengan versi web (viewBox 24x24)
export default function Icon({ name, size = 22, color = '#000', fill = 'none', sw }) {
  const p = { fill: 'none', stroke: color, strokeLinecap: 'round', strokeLinejoin: 'round' };
  let body = null;
  switch (name) {
    case 'home': body = <Path {...p} strokeWidth={sw || 2} d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />; break;
    case 'explore': body = <><Circle {...p} strokeWidth={sw || 1.8} cx="12" cy="12" r="9" /><Path {...p} strokeWidth={sw || 1.8} d="M15.5 8.5l-2 5-5 2 2-5z" /></>; break;
    case 'plus': body = <Path {...p} strokeWidth={sw || 2.4} d="M12 5v14M5 12h14" />; break;
    case 'chat': body = <Path {...p} strokeWidth={sw || 2} d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5z" />; break;
    case 'profile': body = <><Circle {...p} strokeWidth={sw || 2} cx="12" cy="8" r="4" /><Path {...p} strokeWidth={sw || 2} d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></>; break;
    case 'heart': body = <Path {...p} fill={fill} strokeWidth={sw || 1.9} d="M12 20.5s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3.5c0 5.4-7.5 10-7.5 10z" />; break;
    case 'comment': body = <Path {...p} strokeWidth={sw || 1.9} d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5z" />; break;
    case 'share': body = <><Path {...p} strokeWidth={sw || 1.9} d="M22 2L11 13" /><Path {...p} strokeWidth={sw || 1.9} d="M22 2l-7 20-4-9-9-4z" /></>; break;
    case 'repost': body = <><Path {...p} strokeWidth={sw || 2} d="M17 2l4 4-4 4" /><Path {...p} strokeWidth={sw || 2} d="M3 11V9a4 4 0 0 1 4-4h14" /><Path {...p} strokeWidth={sw || 2} d="M7 22l-4-4 4-4" /><Path {...p} strokeWidth={sw || 2} d="M21 13v2a4 4 0 0 1-4 4H3" /></>; break;
    case 'lock': body = <><Rect {...p} strokeWidth={2} x="4" y="11" width="16" height="10" rx="2" /><Path {...p} strokeWidth={2} d="M8 11V7a4 4 0 0 1 8 0v4" /></>; break;
    case 'more': body = <><Circle cx="5" cy="12" r="1.7" fill={color} /><Circle cx="12" cy="12" r="1.7" fill={color} /><Circle cx="19" cy="12" r="1.7" fill={color} /></>; break;
    case 'cart': body = <><Circle {...p} strokeWidth={2.4} cx="9" cy="21" r="1" /><Circle {...p} strokeWidth={2.4} cx="20" cy="21" r="1" /><Path {...p} strokeWidth={2.4} d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" /></>; break;
    case 'photo': body = <><Rect {...p} strokeWidth={sw || 1.9} x="3" y="4" width="18" height="16" rx="3" /><Circle {...p} strokeWidth={sw || 1.9} cx="9" cy="10" r="1.6" /><Path {...p} strokeWidth={sw || 1.9} d="M21 16l-5-5-9 9" /></>; break;
    case 'video': body = <><Rect {...p} strokeWidth={sw || 1.9} x="3" y="5" width="18" height="14" rx="3" /><Path {...p} strokeWidth={sw || 1.9} fill={fill} d="M10.5 9.5v5l4.2-2.5z" /></>; break;
    case 'diary': body = <><Path {...p} strokeWidth={sw || 1.9} d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z" /><Path {...p} strokeWidth={sw || 1.9} d="M6 3v18M10 8h5M10 12h5" /></>; break;
    case 'play': body = <Path {...p} strokeWidth={sw || 1.9} fill={color} d="M8 5.5v13l11-6.5z" />; break;
    case 'bookmark': body = <Path {...p} strokeWidth={sw || 1.9} fill={fill} d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />; break;
    case 'back': body = <Path {...p} strokeWidth={2.4} d="M15 5l-7 7 7 7" />; break;
    case 'close': body = <Path {...p} strokeWidth={2.4} d="M18 6L6 18M6 6l12 12" />; break;
    case 'settings': body = <><Circle {...p} strokeWidth={1.8} cx="12" cy="12" r="3" /><Path {...p} strokeWidth={1.8} d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>; break;
    default: body = null;
  }
  return <Svg width={size} height={size} viewBox="0 0 24 24">{body}</Svg>;
}
