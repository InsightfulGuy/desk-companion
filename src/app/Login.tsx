// Sign in with a magic link: no password, Supabase emails a one-time link.

import { useState, type FormEvent } from 'react';
import { supabase } from '../data/supabase';
import { href } from './route';

export function Login() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sent' | string>('idle');

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href } });
    setState(error ? error.message : 'sent');
  };

  return (
    <main className="page narrow">
      <h1>Desk Companion</h1>
      {state === 'sent' ? (
        <p>Check your email for the sign-in link.</p>
      ) : (
        <form className="stack" onSubmit={send}>
          <label>Email <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <button type="submit">Send sign-in link</button>
          {state !== 'idle' && <p className="error">{state}</p>}
        </form>
      )}
      <p className="muted">Just looking? <a href={`${href('/')}?demo=1`}>Try the demo</a>, no login needed.</p>
    </main>
  );
}
