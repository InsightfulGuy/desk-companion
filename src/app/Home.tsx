// "/": the phone and laptop view. Today's checks, tasks, the by-hand desk control and settings.

import { useState, type FormEvent } from 'react';
import { resetDemo } from '../data/demoStore';
import { supabase } from '../data/supabase';
import { errorText, useToday } from '../data/useToday';
import type { Moment, Routine, Store } from '../data/types';
import { MOMENTS, momentAt, momentLabel } from '../features/moments/moments';
import { canUndo, checkStatus, entryFor, statusText } from '../features/routines/checks';
import { clockTime, fromMinutes } from '../features/routines/day';
import { thisDevice, useConfirm } from '../features/routines/useConfirm';
import { href } from './route';

export function Home({ store }: { store: Store }) {
  const { snapshot, error, now, day, minutes } = useToday(store);
  const { confirm, undo, message } = useConfirm(store, snapshot, day);

  if (error) return <main className="page"><p>Can't load: {error}</p></main>;
  if (!snapshot) return <main className="page"><p>Loading…</p></main>;

  const { profile, routines, log, tasks } = snapshot;
  const checks = routines.filter((r) => r.kind === 'check');

  return (
    <main className="page">
      <header className="page-head">
        <h1>Today</h1>
        <nav>
          <a href={href('/desk')}>Open desk view</a>
          {store.mode === 'live' && <button className="link" onClick={() => void supabase?.auth.signOut()}>Sign out</button>}
        </nav>
      </header>

      {store.mode === 'demo' && (
        <p className="notice">
          Demo mode: invented data, stored only in this browser. Open the desk view in a second tab to see both stay in sync.{' '}
          <button className="link" onClick={resetDemo}>Reset demo</button>
        </p>
      )}
      <p className="notice">A routine aid, not a medical device. It only records what you confirmed.</p>
      {message && <p className="toast" role="status">{message}</p>}
      {snapshot.pending.length > 0 && <p className="notice">{snapshot.pending.length} confirmation(s) will sync when online.</p>}

      <section>
        <h2>Checks</h2>
        {checks.map((r) => {
          const entry = entryFor(r.id, log, day);
          const status = checkStatus(r, entry, minutes, profile.day_start);
          return (
            <div key={r.id} className={`row check-row ${status}`}>
              <div>
                <strong>{r.label}</strong>
                <span className="muted">
                  {' '}
                  {entry ? `Done at ${clockTime(entry.done_at, profile.timezone)}${entry.added_later ? ' (added later)' : ''}` : statusText[status]}
                </span>
              </div>
              {!entry && <button onClick={() => void confirm(r, thisDevice())}>Confirm</button>}
              {entry && canUndo(entry, now) && <button className="secondary" onClick={() => void undo(entry.id)}>Undo</button>}
              {!entry && <AddLater onSave={(time) => void confirm(r, thisDevice(), time)} />}
            </div>
          );
        })}
      </section>

      <Tasks store={store} day={day} tasks={tasks} />
      <DeskControl store={store} override={profile.desk_override} clockMoment={momentAt(minutes)} />
      <Settings store={store} profile={profile} routines={checks} />
      <p className="muted small">Logical day {day}, now {fromMinutes(minutes)} ({profile.timezone})</p>
    </main>
  );
}

function AddLater({ onSave }: { onSave: (time: string) => void }) {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState('');
  if (!open) return <button className="secondary" onClick={() => setOpen(true)}>Add afterwards</button>;
  return (
    <form className="inline" onSubmit={(e) => { e.preventDefault(); if (time) onSave(time); setOpen(false); }}>
      <label>At <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></label>
      <button type="submit">Save</button>
    </form>
  );
}

function Tasks({ store, day, tasks }: { store: Store; day: string; tasks: { id: string; title: string; done: boolean }[] }) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const run = (p: Promise<void>) => p.catch((e: unknown) => setError(errorText(e)));

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    void run(store.addTask(title.trim(), day));
    setTitle('');
  };

  return (
    <section>
      <h2>What's next</h2>
      <p className="muted small">The desk shows the first three open tasks.</p>
      {tasks.map((t) => (
        <div key={t.id} className="row">
          <label className={t.done ? 'done' : ''}>
            <input type="checkbox" checked={t.done} onChange={(e) => void run(store.setTaskDone(t.id, e.target.checked))} /> {t.title}
          </label>
          <button className="link" onClick={() => void run(store.deleteTask(t.id))} aria-label={`Delete ${t.title}`}>Remove</button>
        </div>
      ))}
      <form className="inline" onSubmit={add}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task for today" />
        <button type="submit">Add</button>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

/**
 * Wizard-of-Oz control: set by hand what the desk shows, from your laptop or phone.
 * For testing the experience with people before the automatic timing is trusted.
 */
function DeskControl({ store, override, clockMoment }: { store: Store; override: Moment | null; clockMoment: Moment }) {
  const set = (value: Moment | null) => void store.updateProfile({ desk_override: value });
  return (
    <section>
      <h2>Desk control</h2>
      <p className="muted small">Choose by hand what the desk shows (for testing). Automatic follows the clock: now {momentLabel(clockMoment)}.</p>
      <div className="segmented">
        <button className={override === null ? 'active' : ''} onClick={() => set(null)}>Automatic</button>
        {MOMENTS.map((m) => (
          <button key={m.id} className={override === m.id ? 'active' : ''} onClick={() => set(m.id)}>{m.label}</button>
        ))}
      </div>
    </section>
  );
}

function Settings({ store, profile, routines }: { store: Store; profile: { home_stop: string | null; walk_minutes: number; day_start: string }; routines: Routine[] }) {
  const [stop, setStop] = useState(profile.home_stop ?? '');
  const [walk, setWalk] = useState(String(profile.walk_minutes));
  const [dayStart, setDayStart] = useState(profile.day_start.slice(0, 5));
  const [saved, setSaved] = useState<string | null>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await store.updateProfile({ home_stop: stop.trim() || null, walk_minutes: Number(walk), day_start: dayStart });
      setSaved('Saved');
    } catch (err) {
      setSaved(errorText(err));
    }
  };

  return (
    <section>
      <h2>Settings</h2>
      <form className="stack" onSubmit={save}>
        <label>Home stop <input value={stop} onChange={(e) => setStop(e.target.value)} placeholder="e.g. Zürich, Central" /></label>
        <label>Minutes to walk there <input type="number" min={0} max={120} value={walk} onChange={(e) => setWalk(e.target.value)} /></label>
        <label>New day starts at <input type="time" value={dayStart} onChange={(e) => setDayStart(e.target.value)} /></label>
        <button type="submit">Save settings</button>
        {saved && <span className="muted">{saved}</span>}
      </form>
      <h3>Checks</h3>
      <p className="muted small">v1 has exactly these checks. Use generic labels; no medication names are needed.</p>
      {routines.map((r) => <RoutineEditor key={r.id} store={store} routine={r} />)}
    </section>
  );
}

function RoutineEditor({ store, routine }: { store: Store; routine: Routine }) {
  const [label, setLabel] = useState(routine.label);
  const [from, setFrom] = useState(routine.window_start?.slice(0, 5) ?? '');
  const [to, setTo] = useState(routine.window_end?.slice(0, 5) ?? '');
  return (
    <form className="inline" onSubmit={(e) => {
      e.preventDefault();
      void store.updateRoutine(routine.id, { label: label.trim() || routine.label, window_start: from || null, window_end: to || null });
    }}>
      <input value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Label" />
      <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Window start" />
      <input type="time" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Window end" />
      <button type="submit" className="secondary">Save</button>
    </form>
  );
}
