import * as H from 'expo-haptics';

// Satu tempat untuk semua getar; tidak pernah melempar error (HP tanpa haptic tetap aman).
const safe = (f) => {
  try {
    const r = f();
    if (r && r.catch) r.catch(() => {});
  } catch {}
};
export const tick = () => safe(() => H.selectionAsync());
export const light = () => safe(() => H.impactAsync(H.ImpactFeedbackStyle.Light));
export const medium = () => safe(() => H.impactAsync(H.ImpactFeedbackStyle.Medium));
export const success = () => safe(() => H.notificationAsync(H.NotificationFeedbackType.Success));
export const error = () => safe(() => H.notificationAsync(H.NotificationFeedbackType.Error));
