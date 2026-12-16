// Picks the data back end (demo or Supabase), handles sign-in, and shows the right screen.

import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { demoStore } from '../data/demoStore';
import { supabase } from '../data/supabase';
import { createSupabaseStore } from '../data/supabaseStore';
import { Desk } from './Desk';
import { Home } from './Home';
import { Login } from './Login';
import { isDemoUrl, rememberedStartPath } from './route';

export function App() {
  // Demo when asked for (?demo=1) or when no Supabase project is configured yet.
  const demo = isDemoUrl() || !supabase;
  const [session, setSession] = useState<Session | null>(null);
  const [checked, setChecked] = useState(demo);

  useEffect(() => {
    if (demo || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecked(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [demo]);

  const userId = session?.user.id ?? null;
  const store = useMemo(
    () => (demo ? demoStore : supabase && userId ? createSupabaseStore(supabase, userId) : null),
    [demo, userId],
  );

  if (!checked) return null;
  if (!store) return <Login />;
  return rememberedStartPath() === '/desk' ? <Desk store={store} /> : <Home store={store} />;
}
