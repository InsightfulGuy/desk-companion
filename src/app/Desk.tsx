// /desk: the desk companion itself. Full screen, readable from across the room,
// shows only what matters in this moment of the day. One action: tap to confirm.

import { useEffect, useRef, useState } from 'react';
import { useToday } from '../data/useToday';
import type { Moment, Routine, Store } from '../data/types';
import { useWakeLock } from '../features/desk/useWakeLock';
import { momentAt, momentLabel } from '../features/moments/moments';
import { playSoftTone, soundUnlocked, unlockSound } from '../features/moments/sound';
import { checkStatus, entryFor, type CheckStatus } from '../features/routines/checks';
import { clockTime, fromMinutes } from '../features/routines/day';
import { useConfirm } from '../features/routines/useConfirm';
import { useStop, type Departure } from '../features/transit/transit';
import { useWeather } from '../features/weather/weather';

export function Desk({ store }: { store: Store }) {
  useWakeLock();
  const { snapshot, error, day, minutes } = useToday(store);
  const { confirm, message } = useConfirm(store, snapshot, day);
  const [soundOn, setSoundOn] = useState(soundUnlocked());
  const playedFor = useRef(new Set<string>());

  const profile = snapshot?.profile;
  const routines = snapshot?.routines ?? [];
  const moment: Moment = profile?.desk_override ?? momentAt(minutes);
  const showsInfo = (source: string) => routines.some((r) => r.kind === 'info' && r.source === source && r.moment === moment);

  const stop = useStop(profile?.home_stop ?? null, profile?.walk_minutes ?? 0, showsInfo('transit'));
  const coords = stop.state === 'ok' ? stop.data : null;
  const weather = useWeather(coords?.latitude ?? null, coords?.longitude ?? null, showsInfo('weather'));

  const checks = routines
    .filter((r) => r.kind === 'check')
    .map((r) => {
      const entry = entryFor(r.id, snapshot?.log ?? [], day);
      return { routine: r, entry, status: checkStatus(r, entry, minutes, profile?.day_start ?? '04:00') };
    });

  // Which checks this moment shows. Day: everything, small. Night: only a missing evening check.
  const visibleChecks =
    moment === 'day' ? checks
    : moment === 'night' ? checks.filter((c) => c.routine.moment === 'feierabend' && c.status !== 'done')
    : checks.filter((c) => c.routine.moment === moment);

  // Escalation: a soft tone once when a visible check becomes late. Never after it is confirmed.
  useEffect(() => {
    for (const c of visibleChecks) {
      const key = `${c.routine.id}-${day}`;
      if (c.status === 'late' && !playedFor.current.has(key)) {
        playedFor.current.add(key);
        playSoftTone();
      }
    }
  });

  if (error) return <main className="desk"><p className="desk-quiet">Can't load: {error}</p></main>;
  if (!snapshot || !profile) return <main className="desk" />;

  const openTasks = snapshot.tasks.filter((t) => !t.done).slice(0, 3);

  return (
    <main className={`desk desk-${moment}`}>
      <header className="desk-top">
        <span>{fromMinutes(minutes)}</span>
        <span>{momentLabel(moment)}{profile.desk_override ? ' (set by hand)' : ''}</span>
      </header>

      {moment === 'night' && visibleChecks.length === 0 && <p className="desk-clock">{fromMinutes(minutes)}</p>}

      <section className={moment === 'day' ? 'desk-checks small' : 'desk-checks'}>
        {visibleChecks.map(({ routine, entry, status }) => (
          <CheckTile key={routine.id} routine={routine} status={status}
            doneAt={entry ? clockTime(entry.done_at, profile.timezone) : null}
            onConfirm={() => void confirm(routine, 'desk')} />
        ))}
      </section>

      {showsInfo('transit') && (
        <section className="desk-info">
          {!profile.home_stop && <p className="desk-quiet">Set your home stop in Settings</p>}
          {profile.home_stop && stop.state === 'offline' && <p className="desk-quiet">No live data</p>}
          {stop.state === 'ok' && stop.data.departures.map((d) => <DepartureLine key={d.departure.toISOString() + d.line} d={d} />)}
        </section>
      )}

      {showsInfo('weather') && weather.state === 'ok' && (
        <p className="desk-weather">{weather.data.temperature}° {weather.data.text}</p>
      )}

      {(moment === 'morning' || moment === 'feierabend') && openTasks.length > 0 && (
        <ul className="desk-tasks">
          {openTasks.map((t) => <li key={t.id}>{t.title}</li>)}
        </ul>
      )}

      <footer className="desk-bottom">
        {message && <p className="desk-message">{message}</p>}
        {snapshot.pending.length > 0 && <p className="desk-quiet">{snapshot.pending.length} will sync</p>}
        {!soundOn && (
          <button className="desk-sound" onClick={() => { unlockSound(); setSoundOn(true); }}>Allow soft sound</button>
        )}
      </footer>
    </main>
  );
}

function CheckTile(props: { routine: Routine; status: CheckStatus; doneAt: string | null; onConfirm: () => void }) {
  const { routine, status, doneAt, onConfirm } = props;
  return (
    <button className={`check-tile ${status}`} onClick={onConfirm} aria-label={`${routine.label}: ${status}`}>
      <span className="check-mark" aria-hidden>{status === 'done' ? '✓' : '○'}</span>
      <span className="check-label">{routine.label}</span>
      {doneAt && <span className="check-time">{doneAt}</span>}
    </button>
  );
}

function DepartureLine({ d }: { d: Departure }) {
  // The last 5 minutes are more noticeable. Before that it stays calm.
  const urgent = d.leaveInMinutes <= 5;
  return (
    <p className={urgent ? 'departure urgent' : 'departure'}>
      <strong>Leave in {d.leaveInMinutes} min</strong>
      <span> {d.line} → {d.to}{d.delayMinutes > 0 ? `, +${d.delayMinutes} min late` : ''}</span>
    </p>
  );
}
