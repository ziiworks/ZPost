// Pemberitahuan sederhana antar layar (mis. setelah unggah, beranda memuat ulang).
const subs = new Set();
export const onFeedChanged = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
export const feedChanged = () => subs.forEach((f) => f());
