import React, { useMemo } from 'react';
import { SvgXml } from 'react-native-svg';
import { badgeSvg } from '../badgeArt';

/** Ikon achievement berwarna (gaya flat). k = kunci badge. */
export default function BadgeIcon({ k, size = 40 }) {
  const xml = useMemo(() => badgeSvg(k), [k]);
  return <SvgXml xml={xml} width={size} height={size} />;
}
