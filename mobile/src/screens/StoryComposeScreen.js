import React, { useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, StyleSheet, useWindowDimensions, KeyboardAvoidingView, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Path } from 'react-native-svg';
import { BlurView } from 'expo-blur';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDialog } from '../components/Dialog';
import StoryCanvas, { STORY_BGS, INK, Overlays, textStyle } from '../components/StoryCanvas';
import { createStory } from '../stories';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pathOf = (pts, W, H) => {
  if (!pts.length) return '';
  let d = 'M' + (pts[0][0] * W).toFixed(1) + ' ' + (pts[0][1] * H).toFixed(1);
  if (pts.length === 1) d += ' l0.1 0.1';
  for (let i = 1; i < pts.length; i++) d += ' L' + (pts[i][0] * W).toFixed(1) + ' ' + (pts[i][1] * H).toFixed(1);
  return d;
};

// Item yang bisa digeser dan dicubit (teks / kotak blur). Posisi dikomit sekali saat jari dilepas.
function Drag({ x, y, W, H, onCommit, onTap, enabled, children }) {
  const tx = useSharedValue(0), ty = useSharedValue(0), sc = useSharedValue(1), base = useSharedValue(1);
  const done = (dx, dy, s) => { onCommit(dx / W, dy / H, s); tx.set(0); ty.set(0); sc.set(1); base.set(1); };
  const pan = Gesture.Pan().enabled(enabled)
    .onUpdate((e) => { tx.set(e.translationX); ty.set(e.translationY); })
    .onEnd(() => { scheduleOnRN(done, tx.get(), ty.get(), sc.get()); });
  const pinch = Gesture.Pinch().enabled(enabled)
    .onUpdate((e) => { sc.set(clamp(e.scale, 0.4, 4)); })
    .onEnd(() => { scheduleOnRN(done, tx.get(), ty.get(), sc.get()); });
  const tap = Gesture.Tap().enabled(enabled).onEnd((_e, ok) => { if (ok) scheduleOnRN(onTap); });
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: sc.get() }] }));
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch, tap)}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, alignItems: 'center', justifyContent: 'center' }, ]} pointerEvents={enabled ? 'box-none' : 'none'}>
        <Animated.View style={[{ transform: [{ translateX: (x - 0.5) * W }, { translateY: (y - 0.5) * H }] }]}>
          <Animated.View style={st}>{children}</Animated.View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

export default function StoryComposeScreen({ navigation, route }) {
  const post = route.params && route.params.post;
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const { width: sw, height: sh } = useWindowDimensions();
  const W = sw;
  const H = Math.min(Math.round(sw * 16 / 9), sh - insets.top - insets.bottom - 150);
  const [asset, setAsset] = useState(() => {
    const m = post && post.media.find((x) => x.type === 'image');
    return m ? { uri: m.src, type: 'image', width: m.w, height: m.h, remote: true } : null;
  });
  const [bg, setBg] = useState(STORY_BGS[0]);
  const [mode, setMode] = useState('none'); // none | draw | blur
  const [texts, setTexts] = useState([]);
  const [strokes, setStrokes] = useState([]);
  const [blurs, setBlurs] = useState([]);
  const [ink, setInk] = useState('#FFFFFF');
  const [live, setLive] = useState(null);
  const [edit, setEdit] = useState(null); // {i, text, c, s, x, y}
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const liveRef = useRef([]);

  const pick = async (video) => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: [video ? 'videos' : 'images'], quality: 0.85, videoMaxDuration: 30 });
      if (!r.canceled) setAsset(r.assets[0]);
    } catch (e) { dlg.alert('Could not open library', String(e.message || e)); }
  };

  // --- coret ---
  const addPt = (x, y) => {
    const p = [clamp(x / W, 0, 1), clamp(y / H, 0, 1)];
    const a = liveRef.current;
    const l = a[a.length - 1];
    if (l && Math.abs(l[0] - p[0]) * W < 3 && Math.abs(l[1] - p[1]) * H < 3) return;
    a.push(p);
    setLive(a.slice());
  };
  const endStroke = () => {
    const a = liveRef.current;
    if (a.length) setStrokes((s) => [...s, { c: ink, w: 6, pts: a.slice(0, 600) }]);
    liveRef.current = []; setLive(null);
  };
  const startStroke = (x, y) => { liveRef.current = []; addPt(x, y); };
  const drawGesture = Gesture.Pan().enabled(mode === 'draw').minDistance(0)
    .onStart((e) => { scheduleOnRN(startStroke, e.x, e.y); })
    .onUpdate((e) => { scheduleOnRN(addPt, e.x, e.y); })
    .onEnd(() => { scheduleOnRN(endStroke); });

  // --- teks ---
  const openText = (i) => {
    if (i == null) setEdit({ i: null, text: '', c: ink === '#111111' && !asset ? '#111111' : '#FFFFFF', s: 1, x: 0.5, y: 0.45 });
    else setEdit({ i, ...texts[i] });
  };
  const doneText = () => {
    const e = edit;
    setEdit(null);
    if (!e) return;
    const tx = (e.text || '').trim();
    if (e.i == null) { if (tx) setTexts((a) => [...a, { text: tx, c: e.c, s: e.s, x: e.x, y: e.y }]); }
    else setTexts((a) => tx ? a.map((v, j) => j === e.i ? { ...v, text: tx, c: e.c } : v) : a.filter((_, j) => j !== e.i));
  };

  const addBlur = (round) => { setBlurs((a) => [...a, { x: 0.5, y: 0.5, w: round ? 0.5 : 0.7, h: round ? 0.5 * W / H : 0.2, r: round ? 1 : 0 }]); setMode('none'); };

  const hasContent = !!asset || texts.length > 0 || strokes.length > 0;
  const ov = { t: texts, d: strokes, b: blurs };
  const reset = () => { setAsset(null); setTexts([]); setStrokes([]); setBlurs([]); setMode('none'); };
  const send = async (stay) => {
    if (!hasContent) return dlg.alert('Add a photo, video or text first');
    setBusy(true);
    try {
      await createStory({ asset, caption: texts.length ? texts[0].text : '', layout: asset ? 1 : 2, bg: asset ? null : bg, ratio: '9/16', sharedPostId: post ? post.id : null, ov });
      if (stay) { setCount((n) => n + 1); reset(); } else navigation.goBack();
    } catch (e) { dlg.alert('Could not share', String(e.message || e)); }
    setBusy(false);
  };

  const preview = { id: 'p', media: asset ? [{ src: asset.uri, type: asset.type === 'video' ? 'video' : 'image', w: asset.width, h: asset.height }] : [], caption: '', bg: asset ? null : bg, layout: asset ? 1 : 3, ratio: '9/16', ov: null };
  const k = W / 390;
  const pill = { height: 38, paddingHorizontal: 16, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' };
  const lbl = { color: '#fff', fontWeight: '700', fontSize: 14 };

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 14, height: insets.top + 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={pill}><Text style={lbl}>Close</Text></Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => openText(null)} style={pill}><Text style={lbl}>Aa</Text></Pressable>
          <Pressable onPress={() => setMode(mode === 'draw' ? 'none' : 'draw')} style={[pill, mode === 'draw' && { backgroundColor: '#fff' }]}><Text style={[lbl, mode === 'draw' && { color: '#000' }]}>Draw</Text></Pressable>
          <Pressable onPress={() => setMode(mode === 'blur' ? 'none' : 'blur')} style={[pill, mode === 'blur' && { backgroundColor: '#fff' }]}><Text style={[lbl, mode === 'blur' && { color: '#000' }]}>Blur</Text></Pressable>
        </View>
      </View>

      <View style={{ width: W, height: H, overflow: 'hidden', borderRadius: 18 }}>
        <StoryCanvas story={preview} width={W} height={H} active={false} muted />
        {!asset && !texts.length && !strokes.length ? (
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="box-none">
            <Text style={{ color: 'rgba(0,0,0,0.35)', fontSize: 15, fontWeight: '700' }}>Pick a photo or tap Aa</Text>
          </View>
        ) : null}
        {/* hasil yang sudah jadi */}
        <Overlays ov={{ d: strokes }} W={W} H={H} />
        {blurs.map((b, i) => (
          <Drag key={'b' + i} x={b.x} y={b.y} W={W} H={H} enabled={mode === 'none'}
            onCommit={(dx, dy, s) => setBlurs((a) => a.map((v, j) => j === i ? { ...v, x: clamp(v.x + dx, 0, 1), y: clamp(v.y + dy, 0, 1), w: clamp(v.w * s, 0.1, 1.4), h: clamp(v.h * s, 0.05, 1.4) } : v))}
            onTap={() => dlg.confirm({ title: 'Remove blur?', confirmText: 'Remove', danger: true, onConfirm: () => setBlurs((a) => a.filter((_, j) => j !== i)) })}>
            <View style={{ width: b.w * W, height: b.h * H, borderRadius: b.r ? 9999 : 14 * k, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.7)' }}>
              <BlurView intensity={60} tint="default" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
            </View>
          </Drag>
        ))}
        {texts.map((x, i) => (
          <Drag key={'t' + i} x={x.x} y={x.y} W={W} H={H} enabled={mode === 'none'}
            onCommit={(dx, dy, s) => setTexts((a) => a.map((v, j) => j === i ? { ...v, x: clamp(v.x + dx, 0, 1), y: clamp(v.y + dy, 0, 1), s: clamp(v.s * s, 0.5, 4) } : v))}
            onTap={() => openText(i)}>
            <Text style={[textStyle(x, k), { maxWidth: W * 0.86 }]}>{x.text}</Text>
          </Drag>
        ))}
        {live ? (
          <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path d={pathOf(live, W, H)} stroke={ink} strokeWidth={6 * k} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        ) : null}
        {mode === 'draw' ? <GestureDetector gesture={drawGesture}><View style={StyleSheet.absoluteFill} /></GestureDetector> : null}
      </View>

      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 14, gap: 10 }}>
        {mode === 'draw' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            {INK.map((c) => <Pressable key={c} onPress={() => setInk(c)} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: ink === c ? 3 : 1, borderColor: ink === c ? '#fff' : 'rgba(255,255,255,0.4)' }} />)}
            <Pressable onPress={() => setStrokes((s) => s.slice(0, -1))} style={pill}><Text style={lbl}>Undo</Text></Pressable>
          </View>
        ) : mode === 'blur' ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
            <Pressable onPress={() => addBlur(false)} style={pill}><Text style={lbl}>Box</Text></Pressable>
            <Pressable onPress={() => addBlur(true)} style={pill}><Text style={lbl}>Circle</Text></Pressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {!post ? <Pressable onPress={() => pick(false)} style={pill}><Text style={lbl}>Photo</Text></Pressable> : null}
              {!post ? <Pressable onPress={() => pick(true)} style={pill}><Text style={lbl}>Video</Text></Pressable> : null}
              {asset && !post ? <Pressable onPress={() => setAsset(null)} style={pill}><Text style={lbl}>Text only</Text></Pressable> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {!post ? <Pressable onPress={() => send(true)} disabled={busy} style={pill}><Text style={lbl}>Next{count ? ' (' + count + ')' : ''}</Text></Pressable> : null}
              <Pressable onPress={() => send(false)} disabled={busy} style={[pill, { backgroundColor: '#fff' }]}>{busy ? <ActivityIndicator color="#000" /> : <Text style={[lbl, { color: '#000' }]}>Share</Text>}</Pressable>
            </View>
          </View>
        )}
        {!asset && mode === 'none' ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10 }}>
            {STORY_BGS.map((c) => <Pressable key={c} onPress={() => setBg(c)} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: bg === c ? 3 : 1, borderColor: bg === c ? '#fff' : 'rgba(255,255,255,0.4)' }} />)}
          </View>
        ) : null}
      </View>

      {edit ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.72)', paddingTop: insets.top + 10 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, alignItems: 'center' }}>
            <Pressable onPress={() => setEdit(null)} style={pill}><Text style={lbl}>Cancel</Text></Pressable>
            <Pressable onPress={doneText} style={[pill, { backgroundColor: '#fff' }]}><Text style={[lbl, { color: '#000' }]}>Done</Text></Pressable>
          </View>
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
            <TextInput
              autoFocus multiline maxLength={140} value={edit.text} onChangeText={(v) => setEdit((e) => ({ ...e, text: v }))}
              placeholder="Type…" placeholderTextColor="rgba(255,255,255,0.4)"
              style={[textStyle({ c: edit.c, s: 1 }, k), { padding: 0 }]}
            />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, paddingBottom: 24 }}>
            {INK.map((c) => <Pressable key={c} onPress={() => setEdit((e) => ({ ...e, c }))} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: edit.c === c ? 3 : 1, borderColor: edit.c === c ? '#fff' : 'rgba(255,255,255,0.4)' }} />)}
          </View>
        </KeyboardAvoidingView>
      ) : null}
    </View>
  );
}
