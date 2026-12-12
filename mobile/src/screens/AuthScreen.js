import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, KeyboardAvoidingView, ScrollView, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { useAuth } from '../auth';

const HANDLE_RE = /^[a-z0-9_.]{3,20}$/;

export default function AuthScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState('in');
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const input = [styles.input, { backgroundColor: t.card, color: t.text, borderColor: t.line }];

  async function submit() {
    setErr('');
    setMsg('');
    const em = email.trim();
    if (!em || !pw) return setErr('Enter your email address and password.');
    if (mode === 'up') {
      const h = handle.trim().toLowerCase().replace(/^@/, '');
      if (!HANDLE_RE.test(h)) return setErr('Username: 3-20 characters (letters, numbers, _ or .).');
      if (pw.length < 8) return setErr('Password must be at least 8 characters.');
    }
    setBusy(true);
    try {
      if (mode === 'in') await signIn(em, pw);
      else {
        const r = await signUp({ email: em, password: pw, name: name.trim() || 'New account', handle: handle.trim().toLowerCase().replace(/^@/, '') });
        if (!r.confirmed) {
          setMsg('Account created. We sent a confirmation link to ' + em + '. Open it, then sign in.');
          setMode('in');
        }
      }
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <Text style={[styles.logo, { color: t.text }]}>ZPost</Text>
        <Text style={{ color: t.sub, textAlign: 'center', marginBottom: 28 }}>Share your artwork and diary</Text>

        {mode === 'up' ? (
          <>
            <TextInput style={input} placeholder="Name" placeholderTextColor={t.sub} value={name} onChangeText={setName} />
            <TextInput style={input} placeholder="Username" placeholderTextColor={t.sub} autoCapitalize="none" autoCorrect={false} value={handle} onChangeText={setHandle} />
          </>
        ) : null}
        <TextInput style={input} placeholder="Email address" placeholderTextColor={t.sub} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} value={email} onChangeText={setEmail} />
        <TextInput style={input} placeholder="Password" placeholderTextColor={t.sub} secureTextEntry value={pw} onChangeText={setPw} onSubmitEditing={submit} />

        {err ? <Text style={{ color: t.danger, marginBottom: 10 }}>{err}</Text> : null}
        {msg ? <Text style={{ color: t.text, marginBottom: 10 }}>{msg}</Text> : null}

        <Pressable disabled={busy} onPress={submit} style={[styles.btn, { backgroundColor: t.accent, opacity: busy ? 0.6 : 1 }]}>
          {busy ? <ActivityIndicator color={t.onAccent} /> : <Text style={{ color: t.onAccent, fontWeight: '700', fontSize: 16 }}>{mode === 'in' ? 'Sign in' : 'Create account'}</Text>}
        </Pressable>

        <Pressable onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); setMsg(''); }} style={{ padding: 16 }}>
          <Text style={{ color: t.sub, textAlign: 'center' }}>{mode === 'in' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 24, flexGrow: 1 },
  logo: { fontSize: 44, fontWeight: '800', textAlign: 'center', letterSpacing: -1 },
  input: { height: 52, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, fontSize: 16, marginBottom: 12 },
  btn: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
