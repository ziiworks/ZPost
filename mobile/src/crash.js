import AsyncStorage from '@react-native-async-storage/async-storage';

// Pencatat langkah: ditulis sebelum langkah berisiko. Jika app tertutup mendadak,
// langkah terakhir tetap tersimpan dan ditampilkan saat app dibuka lagi.
const KEY = 'zpost_crumb';
let trail = [];
export function crumb(step) {
  trail.push(new Date().toISOString().slice(11, 19) + ' ' + step);
  if (trail.length > 8) trail = trail.slice(-8);
  try { AsyncStorage.setItem(KEY, JSON.stringify(trail)).catch(() => {}); } catch {}
}
export function crumbClear() {
  trail = [];
  try { AsyncStorage.removeItem(KEY).catch(() => {}); } catch {}
}
export async function crumbRead() {
  try { const v = await AsyncStorage.getItem(KEY); return v ? JSON.parse(v) : null; } catch { return null; }
}
