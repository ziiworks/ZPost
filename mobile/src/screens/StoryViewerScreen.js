import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet, useWindowDimensions, Keyboard } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle as useAS, useSharedValue, useAnimatedReaction, withTiming, cancelAnimation, Easing } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '../theme';
import { useDialog } from '../components/Dialog';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import StoryCanvas from '../components/StoryCanvas';
import { crumb, crumbClear } from '../crash';
import { markViewed, setStoryLike, deleteStory, fetchViewers, fetchHighlights, createHighlight, addToHighlight } from '../stories';
import { sendMessage } from '../dm';
import { timeAgo } from '../util';

const IMG_MS = 5500;

export default function StoryViewerScreen({ route, navigation }) {
  const { groups, gi: gi0 = 0 } = route.params;
  const t = useTheme();
  const dlg = useDialog();
  const insets = useSafeAreaInsets();
  const [kbH, setKbH] = useState(0);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKbH(e.endCoordinates ? e.endCoordinates.height : 0));
    const b = Keyboard.addListener('keyboardDidHide', () => setKbH(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  const { width: W, height: H } = useWindowDimensions();
  const [gi, setGi] = useState(gi0);
  const [si, setSi] = useState(() => {
    const g = groups[gi0];
    const i = g.stories.findIndex((s) => !s.seen);
    return g.mine || i < 0 ? 0 : i;
  });
  const progV = useSharedValue(0);
  const nextRef = useRef(() => {});
  const callNext = useCallback(() => nextRef.current(), []);
  useAnimatedReaction(() => progV.get() >= 1, (done, was) => { if (done && !was) scheduleOnRN(callNext); });
  const barStyle = useAS(() => ({ width: progV.get() * 100 + '%' }));
  const [paused, setPaused] = useState(false);
  const [text, setText] = useState('');
  const [likes, setLikes] = useState({});
  const [focus, setFocus] = useState(false);
  const [viewerN, setViewerN] = useState(null);
  const press = useRef({ t: 0, held: false });

  const g = groups[gi];
  const s = g.stories[si];
  const isVideo = s.media[0] && s.media[0].type === 'video';
  const dur = isVideo ? Math.max(3000, ((s.media[0].dur || 8) * 1000)) : IMG_MS;
  const liked = likes[s.id] !== undefined ? likes[s.id] : s.liked;

  const next = useCallback(() => {
    progV.set(0);
    if (si < g.stories.length - 1) setSi(si + 1);
    else if (gi < groups.length - 1) { setGi(gi + 1); setSi(0); }
    else navigation.goBack();
  }, [si, gi, g, groups, navigation]);
  const prev = useCallback(() => {
    progV.set(0);
    if (si > 0) setSi(si - 1);
    else if (gi > 0) { setGi(gi - 1); setSi(0); }
  }, [si, gi]);

  useEffect(() => { crumb('viewer story ' + String(s.id).slice(0, 8) + ' ' + ((s.media[0] && s.media[0].type) || 'text') + ' ' + (s.media[0] ? String(s.media[0].src).slice(-24) : '')); }, [s.id]); // eslint-disable-line
  useEffect(() => () => { crumbClear(); }, []);
  useEffect(() => { if (!s.mine && !g.hl) markViewed(s.id); setViewerN(null); if (s.mine && !g.hl) fetchViewers(s.id).then((v) => setViewerN(v)); }, [s.id]); // eslint-disable-line
  nextRef.current = next;
  useEffect(() => {
    if (paused || focus) { cancelAnimation(progV); return undefined; }
    const left = Math.max(0, 1 - progV.get());
    progV.set(withTiming(1, { duration: dur * left, easing: Easing.linear }));
    return () => cancelAnimation(progV);
  }, [paused, focus, s.id, dur]); // eslint-disable-line

  const swipe = Gesture.Pan().runOnJS(true).activeOffsetY([-1000, 10]).failOffsetX([-30, 30]).onEnd((e) => { if (e.translationY > 110) navigation.goBack(); });

  const like = async () => {
    const n = !liked;
    setLikes((l) => ({ ...l, [s.id]: n }));
    try { await setStoryLike(s.id, n); } catch { setLikes((l) => ({ ...l, [s.id]: !n })); }
  };
  const reply = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    try { await sendMessage(g.authorId, body, null, s.id); dlg.alert('Sent', 'Your reply was sent as a message.'); } catch (e) { setText(body); dlg.alert('Could not send', String(e.message || e)); }
  };
  const del = () => { setPaused(true); dlg.confirm({ title: 'Delete this story?', confirmText: 'Delete', danger: true, onConfirm: async () => { try { await deleteStory(s.id); } catch {} navigation.goBack(); } }); };
  const addHl = async () => {
    setPaused(true);
    let list = [];
    try { list = await fetchHighlights(s.authorId); } catch {}
    const items = list.map((h) => ({ label: 'Add to “' + h.title + '”', onPress: async () => { try { await addToHighlight(h, s.id); dlg.alert('Added', 'Saved to your highlight.'); } catch (e) { dlg.alert('Could not add', String(e.message || e)); } } }));
    items.push({ label: 'New highlight…', onPress: () => dlg.prompt({ title: 'Name your highlight', placeholder: 'e.g. Sketches', confirmText: 'Create', onSubmit: async (v) => { try { await createHighlight(v || 'Highlights', s.id); dlg.alert('Created', 'Find it on your profile.'); } catch (e) { dlg.alert('Could not create', String(e.message || e)); } } }) });
    dlg.actions({ title: 'Highlights', items });
  };
  const showViewers = () => dlg.actions({ title: `${(viewerN || []).length} viewers`, items: (viewerN || []).slice(0, 30).map((v) => ({ label: v.name })) });

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <GestureDetector gesture={swipe}>
        <View style={{ flex: 1 }}>
          <StoryCanvas key={s.id} story={s} width={W} height={H} active={!paused && !focus} onVideoEnd={next} />
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPressIn={() => { press.current = { t: Date.now(), held: false }; setTimeout(() => { if (press.current.t) { press.current.held = true; setPaused(true); } }, 220); }}
              onPressOut={() => { const held = press.current.held; press.current.t = 0; if (held) setPaused(false); }}
              onPress={(e) => { if (press.current.held) return; if (focus) return setFocus(false); e.nativeEvent.locationX < W * 0.32 ? prev() : next(); }}
            />
          </View>
        </View>
      </GestureDetector>

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={styles.bars}>
          {g.stories.map((x, i) => (
            <View key={x.id} style={styles.bar}>{i === si ? <Animated.View style={[{ height: 2, borderRadius: 1, backgroundColor: '#fff' }, barStyle]} /> : <View style={{ height: 2, borderRadius: 1, backgroundColor: '#fff', width: (i < si ? 100 : 0) + '%' }} />}</View>
          ))}
        </View>
        <View style={styles.head}>
          <Pressable onPress={() => navigation.replace('UserProfile', { uid: g.authorId })} style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <Avatar uri={g.avatar} name={g.name} size={32} />
            <Text style={styles.name} numberOfLines={1}>{g.name}</Text>
            <Text style={styles.time}>{timeAgo(s.createdAt)}</Text>
          </Pressable>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={{ padding: 6 }}><Icon name="close" size={22} color="#fff" /></Pressable>
        </View>
      </View>

      {s.sharedPostId ? (
        <Pressable onPress={() => navigation.navigate('PostView', { id: s.sharedPostId })} style={[styles.viewPost, { bottom: insets.bottom + 70 }]}><Text style={styles.pillT}>View post ›</Text></Pressable>
      ) : null}
      <Animated.View style={[styles.foot, { paddingBottom: insets.bottom + 12, transform: [{ translateY: -kbH }] }]} pointerEvents="box-none">
        {g.hl ? null : s.mine ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }}>
            <Pressable onPress={showViewers} style={styles.pill}><Text style={styles.pillT}>{viewerN === null ? '…' : viewerN.length} viewers</Text></Pressable>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={addHl} style={styles.pill}><Text style={styles.pillT}>Highlight</Text></Pressable>
              <Pressable onPress={del} style={styles.pill}><Text style={[styles.pillT, { color: '#FF6369' }]}>Delete</Text></Pressable>
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 }}>
            <TextInput
              value={text} onChangeText={setText} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
              placeholder={'Reply to ' + g.name + '…'} placeholderTextColor="rgba(255,255,255,0.6)" style={styles.input} returnKeyType="send" onSubmitEditing={reply}
            />
            {text.trim() ? (
              <Pressable onPress={reply} style={styles.round}><Icon name="share" size={20} color="#fff" /></Pressable>
            ) : (
              <Pressable onPress={like} style={styles.round}><Icon name="heart" size={22} color={liked ? '#FF4D6D' : '#fff'} fill={liked ? '#FF4D6D' : 'none'} /></Pressable>
            )}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  name: { color: '#fff', fontWeight: '700', fontSize: 14, marginLeft: 9, textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 4, flexShrink: 1 },
  time: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginLeft: 8 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  input: { flex: 1, height: 46, borderRadius: 23, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', paddingHorizontal: 18, color: '#fff', fontSize: 15, backgroundColor: 'rgba(0,0,0,0.25)' },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  viewPost: { position: 'absolute', alignSelf: 'center', height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center' },
  pill: { height: 38, paddingHorizontal: 16, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center' },
  pillT: { color: '#fff', fontWeight: '700', fontSize: 13.5 },
});
