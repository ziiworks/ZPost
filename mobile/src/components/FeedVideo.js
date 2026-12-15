import React, { useEffect, useState, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Image } from 'expo-image';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withRepeat, withSequence, withDelay, cancelAnimation, Easing, FadeIn, FadeOut } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import Icon from './Icon';

// Bar equalizer kecil ala Spotify: bergerak saat video diputar, diam saat berhenti.
function Bar({ playing, delay }) {
  const h = useSharedValue(0.2);
  useEffect(() => {
    if (playing) {
      h.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 280 + delay }), withTiming(0.15, { duration: 320 + delay })), -1, true));
    } else {
      cancelAnimation(h);
      h.value = withTiming(0.2, { duration: 200 });
    }
  }, [playing]); // eslint-disable-line
  const st = useAnimatedStyle(() => ({ height: 3 + h.value * 13 }));
  return <Animated.View style={[{ width: 3, borderRadius: 1.5, backgroundColor: '#fff', marginHorizontal: 1.5 }, st]} />;
}

function LiveVideo({ uri, poster, width, height, active }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.muted = true; p.timeUpdateEventInterval = 0.25; });
  const [muted, setMuted] = useState(true);
  const [fast, setFast] = useState(false);
  const [playing, setPlaying] = useState(false);
  const isFast = useRef(false);
  const prog = useSharedValue(0);

  useEffect(() => {
    try {
      if (active) { player.play(); setPlaying(true); }
      else { player.pause(); player.playbackRate = 1; setPlaying(false); }
    } catch {}
  }, [active, player]);
  useEffect(() => { try { player.muted = muted; } catch {} }, [muted, player]);
  useEffect(() => {
    const s = player.addListener('timeUpdate', (e) => {
      const d = player.duration;
      if (d > 0) prog.value = withTiming(Math.min(1, e.currentTime / d), { duration: 260, easing: Easing.linear });
    });
    return () => s.remove();
  }, [player]); // eslint-disable-line

  const gesture = useMemo(() => {
    const hold = Gesture.LongPress()
      .runOnJS(true)
      .minDuration(240)
      .onStart(() => { isFast.current = true; try { player.playbackRate = 2; } catch {} setFast(true); })
      .onFinalize(() => { if (isFast.current) { isFast.current = false; try { player.playbackRate = 1; } catch {} setFast(false); } });
    const tap = Gesture.Tap().runOnJS(true).maxDuration(220).onEnd((_e, ok) => { if (ok) setMuted((m) => !m); });
    return Gesture.Exclusive(hold, tap);
  }, [player]);

  const bar = useAnimatedStyle(() => ({ width: prog.value * width }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height, backgroundColor: '#000', overflow: 'hidden' }}>
        {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
        <View style={styles.eq} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 16 }}>
            <Bar playing={playing} delay={0} />
            <Bar playing={playing} delay={90} />
            <Bar playing={playing} delay={40} />
            <Bar playing={playing} delay={130} />
          </View>
        </View>
        <View style={styles.mute} pointerEvents="none">
          <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={14} color="#fff" />
        </View>
        {fast ? (
          <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(120)} style={styles.fast} pointerEvents="none">
            <Text2 />
          </Animated.View>
        ) : null}
        <View style={styles.track} pointerEvents="none"><Animated.View style={[{ height: 2, backgroundColor: '#fff' }, bar]} /></View>
      </View>
    </GestureDetector>
  );
}

function Text2() {
  return <Animated.Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>2×  ▶▶</Animated.Text>;
}

const styles = StyleSheet.create({
  eq: { position: 'absolute', left: 10, bottom: 12, height: 26, paddingHorizontal: 8, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center' },
  mute: { position: 'absolute', right: 10, bottom: 12, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  fast: { position: 'absolute', top: 12, alignSelf: 'center', height: 26, paddingHorizontal: 12, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
});

// Pemutar hanya dibuat untuk video yang sedang aktif: banyak pemutar sekaligus (ditambah video story)
// bisa menghabiskan decoder di HP kelas bawah dan membuat aplikasi keluar sendiri.
export default function FeedVideo(props) {
  if (!props.active) {
    return (
      <View style={{ width: props.width, height: props.height, backgroundColor: '#000', overflow: 'hidden' }}>
        {props.poster ? <Image source={{ uri: props.poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </View>
    );
  }
  return <LiveVideo {...props} />;
}
