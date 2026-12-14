import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { loadSession, onSession, getSession, signIn, signUp, signOut, resetPassword } from './api';
import { fetchProfile } from './posts';
import { unregisterPush } from './push';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [session, setSess] = useState(null);
  const [profile, setProfile] = useState(null);

  const loadProfile = useCallback(async (s) => {
    if (!s) return setProfile(null);
    try {
      setProfile(await fetchProfile(s.uid));
    } catch {}
  }, []);

  useEffect(() => {
    let off = () => {};
    (async () => {
      const s = await loadSession();
      setSess(s);
      setReady(true);
      loadProfile(s);
      off = onSession((n) => {
        setSess(n);
        loadProfile(n);
      });
    })();
    return () => off();
  }, [loadProfile]);

  const value = { ready, session, profile, uid: session ? session.uid : null, signIn, signUp, signOut: async () => { await unregisterPush().catch(() => {}); return signOut(); }, resetPassword, refreshProfile: () => loadProfile(getSession()) };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
