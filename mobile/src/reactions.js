import React from 'react';
import { Ionicons } from '@expo/vector-icons';

// Reaksi chat berupa ikon tebal (bukan emoji). Disimpan sebagai kunci di kolom `emoji`.
export const REACTIONS = [
  { k: 'like', icon: 'thumbs-up', color: '#0A84FF' },
  { k: 'love', icon: 'heart', color: '#FF3B5C' },
  { k: 'laugh', icon: 'happy', color: '#FFB800' },
  { k: 'wow', icon: 'flash', color: '#FF9500' },
  { k: 'sad', icon: 'sad', color: '#8E8E93' },
  { k: 'thanks', icon: 'hand-left', color: '#34C759' },
];
const LEGACY = { '👍': 'like', '❤️': 'love', '❤': 'love', '😂': 'laugh', '😮': 'wow', '😢': 'sad', '🙏': 'thanks' };
export const rk = (v) => (REACTIONS.some((r) => r.k === v) ? v : LEGACY[v] || 'like');
export function Rx({ k, size = 18 }) {
  const r = REACTIONS.find((x) => x.k === rk(k)) || REACTIONS[0];
  return <Ionicons name={r.icon} size={size} color={r.color} />;
}
