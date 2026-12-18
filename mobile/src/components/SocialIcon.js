import React from 'react';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { PLATFORMS } from '../socials';

export default function SocialIcon({ kind, size = 22, color }) {
  const p = PLATFORMS.find((x) => x.key === kind);
  if (!p) return <Ionicons name="link" size={size} color={color} />;
  return <FontAwesome6 name={p.icon} size={size} color={color} brand />;
}
