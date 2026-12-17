import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

// Ikon tebal (solid) ala set Fluent/iOS bold. viewBox 24x24. Warna = prop `color`.
export default function Icon({ name, size = 22, color = '#000', sw }) {
  const f = { fill: color };
  const eo = { fill: color, fillRule: 'evenodd', clipRule: 'evenodd' };
  const st = { fill: 'none', stroke: color, strokeLinecap: 'round', strokeLinejoin: 'round' };
  let body = null;
  switch (name) {
    case 'home': body = <Path {...eo} d="M11.1 2.6a1.5 1.5 0 0 1 1.8 0l8 6.3a1.5 1.5 0 0 1 .6 1.2V20a2 2 0 0 1-2 2h-4.2v-6.3a1 1 0 0 0-1-1h-4.6a1 1 0 0 0-1 1V22H4.5a2 2 0 0 1-2-2v-9.9a1.5 1.5 0 0 1 .6-1.2z" />; break;
    case 'explore': body = <Path {...eo} d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM16.6 7.4l-2.2 6.2-6.2 2.2 2.2-6.2z" />; break;
    case 'plus': body = <Path {...st} strokeWidth={sw || 3.2} d="M12 4.5v15M4.5 12h15" />; break;
    case 'chat':
    case 'comment': body = <Path {...f} d="M12 2.5c5.3 0 9.5 3.7 9.5 8.6s-4.2 8.6-9.5 8.6c-.8 0-1.6-.1-2.4-.3l-4 2.2c-.6.3-1.2-.2-1-.8l.8-3.6C3.2 15.6 2.5 13.5 2.5 11.1 2.5 6.2 6.7 2.5 12 2.5z" />; break;
    case 'profile': body = <><Circle {...f} cx="12" cy="7.8" r="4.8" /><Path {...f} d="M3.5 20.3c0-3.7 3.8-6 8.5-6s8.5 2.3 8.5 6a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7z" /></>; break;
    case 'heart': body = <Path {...f} d="M12 21.2c-.3 0-.6-.1-.8-.3C6.4 17.3 2.5 13.8 2.5 9.5A5.2 5.2 0 0 1 7.7 4.3c1.7 0 3.3.8 4.3 2.2 1-1.4 2.6-2.2 4.3-2.2a5.2 5.2 0 0 1 5.2 5.2c0 4.3-3.9 7.8-8.7 11.4-.2.2-.5.3-.8.3z" />; break;
    case 'share': body = <Path {...f} d="M21.4 11a1.1 1.1 0 0 1 0 2L4.3 21.3c-.9.4-1.8-.5-1.4-1.4L5.8 13H12a1 1 0 0 0 0-2H5.8L2.9 4.1c-.4-.9.5-1.8 1.4-1.4z" />; break;
    case 'repost': body = <><Path {...st} strokeWidth={sw || 2.8} d="M17 2.5l4 4-4 4" /><Path {...st} strokeWidth={sw || 2.8} d="M3.5 12V10a3.5 3.5 0 0 1 3.5-3.5h14" /><Path {...st} strokeWidth={sw || 2.8} d="M7 21.5l-4-4 4-4" /><Path {...st} strokeWidth={sw || 2.8} d="M20.5 12v2a3.5 3.5 0 0 1-3.5 3.5H3" /></>; break;
    case 'lock': body = <><Path {...st} strokeWidth={2.8} d="M7.5 11V7.5a4.5 4.5 0 0 1 9 0V11" /><Path {...f} d="M6 10.5h12A2 2 0 0 1 20 12.5v7A2 2 0 0 1 18 21.5H6A2 2 0 0 1 4 19.5v-7A2 2 0 0 1 6 10.5z" /></>; break;
    case 'more': body = <><Circle {...f} cx="4.5" cy="12" r="2.3" /><Circle {...f} cx="12" cy="12" r="2.3" /><Circle {...f} cx="19.5" cy="12" r="2.3" /></>; break;
    case 'cart': body = <><Circle {...f} cx="9" cy="20.5" r="1.8" /><Circle {...f} cx="18" cy="20.5" r="1.8" /><Path {...f} d="M1.5 2.5a1.2 1.2 0 0 0 0 2.4h2l2.4 11.2a2 2 0 0 0 2 1.6h9.6a2 2 0 0 0 2-1.5L21.3 8a1.2 1.2 0 0 0-1.2-1.5H6.3L5.8 4a1.2 1.2 0 0 0-1.2-1z" /></>; break;
    case 'photo': body = <Path {...eo} d="M6 3h12a3.5 3.5 0 0 1 3.5 3.5v11A3.5 3.5 0 0 1 18 21H6a3.5 3.5 0 0 1-3.5-3.5v-11A3.5 3.5 0 0 1 6 3zM8.5 7.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM4.8 17.2l4.6-5 3.2 3.2 2.4-2.4 4.2 4.2z" />; break;
    case 'video': body = <Path {...eo} d="M6 4.5h12A3.5 3.5 0 0 1 21.5 8v8a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 16V8A3.5 3.5 0 0 1 6 4.5zM10 8.8v6.4l5.4-3.2z" />; break;
    case 'diary': body = <Path {...eo} d="M6.5 2.5H17A2.5 2.5 0 0 1 19.5 5v14a2.5 2.5 0 0 1-2.5 2.5H6.5A2 2 0 0 1 4.5 19.5v-15a2 2 0 0 1 2-2zM8.5 7.5v1.8h7V7.5zM8.5 11.5v1.8h7v-1.8z" />; break;
    case 'play': body = <Path {...f} d="M7.5 4.7a1 1 0 0 1 1.5-.9l11 7.3a1.6 1.6 0 0 1 0 2.7l-11 7.3a1 1 0 0 1-1.5-.9z" />; break;
    case 'bookmark': body = <Path {...f} d="M6.5 2.5h11A2 2 0 0 1 19.5 4.5v16.2a.8.8 0 0 1-1.3.6L12 16.6l-6.2 4.7a.8.8 0 0 1-1.3-.6V4.5a2 2 0 0 1 2-2z" />; break;
    case 'back': body = <Path {...st} strokeWidth={3.2} d="M15 4.5l-7.5 7.5 7.5 7.5" />; break;
    case 'close': body = <Path {...st} strokeWidth={3.2} d="M18 6L6 18M6 6l12 12" />; break;
    case 'settings': body = <Path {...eo} d="M10.3 2.5h3.4l.5 2.3c.5.2 1 .5 1.4.8l2.2-.8 1.7 2.9-1.7 1.6c.1.5.1 1 0 1.5l1.7 1.6-1.7 2.9-2.2-.8c-.4.3-.9.6-1.4.8l-.5 2.3h-3.4l-.5-2.3c-.5-.200-1-.5-1.4-.8l-2.2.8-1.7-2.9 1.7-1.6a4.7 4.7 0 0 1 0-1.5L4.5 7.2l1.7-2.9 2.2.8c.4-.3.9-.6 1.4-.8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />; break;
    case 'cake': body = <><Path {...f} d="M12 1.8c.9 1 1.5 1.9 1.5 2.7a1.5 1.5 0 0 1-3 0c0-.8.6-1.7 1.5-2.7z" /><Path {...f} d="M11.2 6h1.6v3h-1.6z" /><Path {...f} d="M6.5 9.8h11A2 2 0 0 1 19.5 11.8v2h-15v-2a2 2 0 0 1 2-2z" /><Path {...f} d="M4.5 15.6h15V19.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z" /></>; break;
    default: body = null;
  }
  return <Svg width={size} height={size} viewBox="0 0 24 24">{body}</Svg>;
}
