import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

// Tema chat disimpan di perangkat ini saja (lawan bicara tidak melihatnya).
const KEY = 'zpost_chat_theme_';
export const BUBBLES = [null, '#0A84FF', '#30D158', '#FF375F', '#BF5AF2', '#FF9F0A', '#64D2FF', '#FFD60A', '#8E8E93'];
export const WALLPAPERS = [
  { id: 'none', name: 'None' },
  { id: 'midnight', name: 'Midnight', colors: ['#0A0F1F', '#1B2A4A'], dark: true },
  { id: 'forest', name: 'Forest', colors: ['#07140E', '#1D4A35'], dark: true },
  { id: 'dusk', name: 'Dusk', colors: ['#1A0B1F', '#4A1D3F'], dark: true },
  { id: 'ember', name: 'Ember', colors: ['#1A0A05', '#5A2410'], dark: true },
  { id: 'slate', name: 'Slate', colors: ['#0E0F12', '#2A2D35'], dark: true },
  { id: 'paper', name: 'Paper', colors: ['#F4EFE6', '#E3D8C4'], dark: false },
];

export function onColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16);
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const L = 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
  return L > 0.4 ? '#000000' : '#FFFFFF';
}

export async function loadChatTheme(uid) {
  try { return JSON.parse((await AsyncStorage.getItem(KEY + uid)) || '{}') || {}; } catch { return {}; }
}
export async function saveChatTheme(uid, th) {
  try { await AsyncStorage.setItem(KEY + uid, JSON.stringify(th)); } catch {}
}

/** Salin foto wallpaper ke penyimpanan aplikasi supaya tidak hilang saat cache dibersihkan. */
export async function keepWallpaper(uid, uri) {
  const dir = FileSystem.documentDirectory + 'chat-wallpapers/';
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const to = dir + uid + '-' + Date.now() + '.jpg';
  await FileSystem.copyAsync({ from: uri, to });
  return to;
}
export async function dropWallpaper(uri) {
  if (uri && uri.startsWith(FileSystem.documentDirectory)) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}
