import AsyncStorage from '@react-native-async-storage/async-storage';

// Balasan cepat disimpan di perangkat ini.
const KEY = 'zpost_quick_replies';
export const DEFAULT_QUICK = ['Thanks!', 'Let me check and get back to you.', 'Please share your budget and deadline.'];
export async function getQuick() {
  try { const v = await AsyncStorage.getItem(KEY); return v ? JSON.parse(v).map((x) => String(x).replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '').trim()).filter(Boolean) : DEFAULT_QUICK; } catch { return DEFAULT_QUICK; }
}
export async function saveQuick(list) {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(list.slice(0, 20))); } catch {}
}
