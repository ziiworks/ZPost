import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, KeyboardAvoidingView, ScrollView, Platform, StyleSheet, Vibration } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, FadeIn, FadeOut, LinearTransition, useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useAuth } from '../auth';
import { useDialog } from '../components/Dialog';

const HANDLE_RE = /^[a-z0-9_]{3,8}$/;
const SPRING = { damping: 20, stiffness: 220 };
const LAYOUT = LinearTransition.springify().damping(20).stiffness(200);

function Field({ label, value, onChangeText, placeholder, t, right, delay = 0, ...rest }) {
  const f = useSharedValue(0);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: f.value }], opacity: f.value }));
  return (
    <Animated.View
      layout={LAYOUT}
      entering={FadeInDown.delay(delay).springify().damping(18)}
      exiting={FadeOutUp.duration(140)}
      style={styles.field}
    >
      <Text style={[styles.label, { color: t.text }]}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { color: t.text }]}
          placeholder={placeholder}
          placeholderTextColor={t.text3}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => (f.value = withTiming(1, { duration: 220 }))}
          onBlur={() => (f.value = withTiming(0, { duration: 180 }))}
          {...rest}
        />
        {right}
      </View>
      <View style={[styles.hair, { backgroundColor: t.line }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.text }, line]} />
      </View>
    </Animated.View>
  );
}

export default function AuthScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const dlg = useDialog();
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState('in');
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [tw, setTw] = useState(0);

  const sheetBg = t.name === 'light' ? '#fff' : '#121212';
  const up = mode === 'up';

  const pos = useSharedValue(0);
  useEffect(() => { pos.value = withSpring(up ? 1 : 0, SPRING); }, [up]); // eslint-disable-line
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value * (tw / 2) }] }));
  const shake = useSharedValue(0);
  const shakeSt = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const press = useSharedValue(1);
  const btnSt = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  function fail(m) {
    setErr(m);
    Vibration.vibrate(30);
    shake.value = withSequence(withTiming(-9, { duration: 50 }), withTiming(9, { duration: 70 }), withTiming(-6, { duration: 60 }), withTiming(0, { duration: 60 }));
  }

  function switchMode(m) {
    if (m === mode) return;
    setMode(m);
    setErr('');
    setMsg('');
  }

  async function submit() {
    setErr('');
    setMsg('');
    const em = email.trim();
    if (!em || !pw) return fail('Enter your email address and password.');
    const h = handle.trim().toLowerCase().replace(/^@/, '');
    if (up) {
      if (!name.trim()) return fail('Enter your name.');
      if (!HANDLE_RE.test(h)) return fail('Username: 3-8 characters (a-z, 0-9, _).');
      if (pw.length < 6) return fail('Password must be at least 6 characters.');
    }
    setBusy(true);
    try {
      if (!up) await signIn(em, pw);
      else {
        const r = await signUp({ email: em, password: pw, name: name.trim(), handle: h });
        if (!r.confirmed) {
          setMsg('Account created. We sent a confirmation link to ' + em + '. Open it, then log in.');
          switchMode('in');
          setMsg('Account created. We sent a confirmation link to ' + em + '. Open it, then log in.');
        }
      }
    } catch (e) {
      fail(e.message);
    }
    setBusy(false);
  }

  async function forgot() {
    const em = email.trim();
    if (!em) return fail('Enter your email address first.');
    try {
      await resetPassword(em);
      dlg.alert('Check your email', 'We sent a password reset link to ' + em + '.');
    } catch (e) {
      fail(e.message);
    }
  }

  const eye = (
    <Pressable onPress={() => setShow(!show)} hitSlop={10}>
      <Text style={[styles.show, { color: t.sub }]}>{show ? 'Hide' : 'Show'}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={[styles.head, { paddingTop: insets.top }]}>
        <Animated.Text key={mode} entering={FadeInDown.springify().damping(16)} exiting={FadeOut.duration(120)} style={styles.title}>
          {up ? 'Sign up' : 'Welcome back'}
        </Animated.Text>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View entering={FadeInDown.delay(80).springify().damping(20)} style={[styles.sheet, { backgroundColor: sheetBg }]}>
          <ScrollView contentContainerStyle={[styles.pad, { paddingBottom: insets.bottom + 28 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={[styles.toggle, { backgroundColor: t.name === 'light' ? '#ececec' : '#262626' }]} onLayout={(e) => setTw(e.nativeEvent.layout.width - 8)}>
              {tw ? <Animated.View style={[styles.ind, { width: tw / 2, backgroundColor: t.name === 'light' ? '#000' : '#fff' }, ind]} /> : null}
              <Pressable style={styles.tbtn} onPress={() => switchMode('in')}>
                <Text style={[styles.ttxt, { color: !up ? (t.name === 'light' ? '#fff' : '#000') : t.sub }]}>Log in</Text>
              </Pressable>
              <Pressable style={styles.tbtn} onPress={() => switchMode('up')}>
                <Text style={[styles.ttxt, { color: up ? (t.name === 'light' ? '#fff' : '#000') : t.sub }]}>Sign up</Text>
              </Pressable>
            </View>

            <Animated.View layout={LAYOUT} style={shakeSt}>
              {up ? <Field key="name" label="Name" placeholder="Your name" value={name} onChangeText={setName} t={t} delay={0} /> : null}
              {up ? (
                <Field key="user" label="Username" placeholder="3-8 characters: lower case, numbers, and underscore" value={handle} onChangeText={(v) => setHandle(v.toLowerCase())} t={t} delay={50} autoCapitalize="none" autoCorrect={false} maxLength={8} />
              ) : null}
              <Field key="email" label={up ? 'Email address' : 'Email'} placeholder={up ? 'name@gmail.com' : 'name@gmail.com'} value={email} onChangeText={setEmail} t={t} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} />
              <Field key="pw" label="Password" placeholder={up ? '6 characters, numbers, and symbols' : 'Your password'} value={pw} onChangeText={setPw} t={t} secureTextEntry={!show} autoCapitalize="none" right={eye} onSubmitEditing={submit} />
            </Animated.View>

            {err ? <Animated.Text entering={FadeIn} exiting={FadeOut} style={{ color: t.danger, marginTop: 14 }}>{err}</Animated.Text> : null}
            {msg ? <Animated.Text entering={FadeIn} exiting={FadeOut} style={{ color: t.text, marginTop: 14 }}>{msg}</Animated.Text> : null}

            <Animated.View layout={LAYOUT} style={btnSt}>
              <Pressable
                disabled={busy}
                onPress={submit}
                onPressIn={() => (press.value = withSpring(0.96, SPRING))}
                onPressOut={() => (press.value = withSpring(1, SPRING))}
                style={[styles.cta, { backgroundColor: t.name === 'light' ? '#000' : '#fff' }]}
              >
                {busy ? <ActivityIndicator color={t.name === 'light' ? '#fff' : '#000'} /> : <Text style={{ color: t.name === 'light' ? '#fff' : '#000', fontWeight: '700', fontSize: 16 }}>{up ? 'Sign up' : 'Log in'}</Text>}
              </Pressable>
            </Animated.View>

            {!up ? (
              <Animated.View entering={FadeIn.delay(120)} exiting={FadeOut.duration(100)}>
                <Pressable onPress={forgot} style={{ padding: 18 }}>
                  <Text style={{ color: t.sub, textAlign: 'center' }}>Forgot password?</Text>
                </Pressable>
              </Animated.View>
            ) : null}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { height: 220, justifyContent: 'center', alignItems: 'center' },
  title: { color: '#fff', fontSize: 38, fontWeight: '800', letterSpacing: -1, textAlign: 'center' },
  sheet: { flex: 1, borderTopLeftRadius: 36, borderTopRightRadius: 36, overflow: 'hidden' },
  pad: { paddingHorizontal: 28, paddingTop: 28 },
  toggle: { alignSelf: 'center', width: 230, height: 44, borderRadius: 22, padding: 4, flexDirection: 'row', marginBottom: 16 },
  ind: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: 18 },
  tbtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ttxt: { fontWeight: '700', fontSize: 14 },
  field: { marginTop: 18 },
  label: { fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, height: 44, fontSize: 15, paddingHorizontal: 0 },
  show: { fontSize: 13, fontWeight: '600' },
  hair: { height: 1.5, overflow: 'hidden' },
  cta: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', marginTop: 30 },
});
