import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Modal, View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import DragSheet from './DragSheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

const Ctx = createContext(null);
export const useDialog = () => useContext(Ctx);

export function DialogProvider({ children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState(null);
  const [val, setVal] = useState('');
  const next = useRef(null);

  const close = useCallback(() => {
    setD(null);
    const n = next.current;
    next.current = null;
    if (n) setTimeout(n, 260);
  }, []);

  const api = useRef({
    alert: (title, message) => setD({ title, message, items: [{ label: 'OK' }] }),
    confirm: ({ title, message, confirmText = 'OK', danger, onConfirm }) =>
      setD({ title, message, items: [{ label: confirmText, danger, onPress: onConfirm }], cancel: true }),
    actions: ({ title, message, items }) => setD({ title, message, items, cancel: true }),
    prompt: ({ title, placeholder, confirmText = 'OK', onSubmit }) => { setVal(''); setD({ title, input: placeholder || '', items: [{ label: confirmText, prompt: onSubmit }], cancel: true }); },
    close: () => setD(null),
  }).current;
  api.queue = (fn) => { next.current = fn; };

  const pick = (it) => {
    if (it.onPress) next.current = it.onPress;
    if (it.prompt) { const v = val.trim(); next.current = () => it.prompt(v); }
    close();
  };

  return (
    <Ctx.Provider value={api}>
      {children}
      <Modal visible={!!d} transparent animationType="fade" onRequestClose={() => { next.current = null; close(); }} statusBarTranslucent navigationBarTranslucent>
        <Pressable style={styles.scrim} onPress={() => { next.current = null; close(); }} />
        {d ? (
          <GestureHandlerRootView pointerEvents="box-none" style={styles.wrap}>
            <DragSheet onClose={() => { next.current = null; close(); }} style={[styles.sheet, { backgroundColor: t.card, borderColor: t.line, paddingBottom: insets.bottom + 12 }]} header={(
              <View>
              <View style={[styles.grab, { backgroundColor: t.s3 }]} />
              {d.title ? <Text style={{ color: t.text, fontSize: 17, fontWeight: '800', paddingHorizontal: 20, paddingTop: 6 }}>{d.title}</Text> : null}
              {d.message ? <Text style={{ color: t.sub, fontSize: 14, lineHeight: 20, paddingHorizontal: 20, paddingTop: 6 }}>{d.message}</Text> : null}
              {d.input !== undefined ? <TextInput value={val} onChangeText={setVal} placeholder={d.input} placeholderTextColor={t.sub} autoFocus maxLength={30} style={{ marginHorizontal: 14, marginTop: 12, height: 48, borderRadius: 14, paddingHorizontal: 14, backgroundColor: t.chip, color: t.text, fontSize: 15.5 }} /> : null}
              <View style={{ paddingHorizontal: 14, paddingTop: 12, gap: 8 }}>
                {d.items.map((it, i) => (
                  <Pressable key={i} onPress={() => pick(it)} style={({ pressed }) => [styles.btn, { backgroundColor: t.chip, opacity: pressed ? 0.7 : 1 }]}>
                    <Text style={{ color: it.danger ? t.danger : t.text, fontSize: 15.5, fontWeight: '700' }}>{it.label}</Text>
                  </Pressable>
                ))}
                {d.cancel ? (
                  <Pressable onPress={() => { next.current = null; close(); }} style={({ pressed }) => [styles.btn, { backgroundColor: 'transparent', opacity: pressed ? 0.6 : 1 }]}>
                    <Text style={{ color: t.sub, fontSize: 15.5, fontWeight: '700' }}>Cancel</Text>
                  </Pressable>
                ) : null}
              </View>
              </View>
            )} />
          </GestureHandlerRootView>
        ) : null}
      </Modal>
    </Ctx.Provider>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  wrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, paddingTop: 8 },
  grab: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3 },
  btn: { height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
