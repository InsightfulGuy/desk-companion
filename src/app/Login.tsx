// Sign in without a password. Supabase emails a one-time code (and a link).
// Typing the code works on any device, even one without your email app (like the desk phone):
// read the code on your phone, type it on the desk or laptop. The link still works on the same device.

import { useState, type FormEvent } from 'react';
import { supabase } from '../data/supabase';
import { href } from './route';

export function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.href } });
    if (error) setError(error.message);
    else setSent(true);
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    // On success, App.tsx notices the new session through onAuthStateChange and shows the app.
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    if (error) setError(error.message);
  };

  return (
    <main className="page narrow">
      <h1>Desk Companion</h1>
      {sent ? (
        <form className="stack" onSubmit={verify}>
          <p>We emailed a code to {email}. Type it here, on this device.</p>
          <label>
            Code{' '}
            <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code"
              pattern="[0-9]{6,10}" required autoFocus />
          </label>
          <button type="submit">Sign in</button>
          <button type="button" className="link" onClick={() => { setSent(false); setCode(''); }}>Use another email or send again</button>
        </form>
      ) : (
        <form className="stack" onSubmit={send}>
          <label>Email <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <button type="submit">Send sign-in code</button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      <p className="muted">Just looking? <a href={`${href('/')}?demo=1`}>Try the demo</a>, no login needed.</p>
    </main>
  );
}
