import { useEffect, useState } from 'react';
import { unreadTotal } from './dm';
import { fetchActivity, getSeen } from './activity';
import { useAuth } from './auth';

export function useUnread() {
  const { uid } = useAuth();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!uid) return setN(0);
    let live = true;
    const tick = () => unreadTotal().then((v) => live && setN(v));
    tick();
    const id = setInterval(tick, 8000);
    return () => { live = false; clearInterval(id); };
  }, [uid]);
  return n;
}

export function useActivityDot(refreshKey) {
  const { uid } = useAuth();
  const [dot, setDot] = useState(false);
  useEffect(() => {
    if (!uid) return setDot(false);
    let live = true;
    (async () => {
      try {
        const [a, seen] = await Promise.all([fetchActivity(), getSeen()]);
        if (live) setDot(!!a[0] && a[0].at > seen);
      } catch {}
    })();
    return () => { live = false; };
  }, [uid, refreshKey]);
  return dot;
}
