// React glue: loads a Snapshot, reloads it whenever the store says something changed,
// and recomputes "now" every 20 seconds so moments and statuses move with the clock.

import { useCallback, useEffect, useState } from 'react';
import { logicalDay, minutesNow } from '../features/routines/day';
import type { Snapshot, Store } from './types';

export function useNow(intervalMs = 20_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export interface Today {
  snapshot: Snapshot | null;
  error: string | null;
  now: Date;
  day: string;
  minutes: number;
  reload: () => void;
}

export function useToday(store: Store): Today {
  const now = useNow();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Until the profile is loaded we assume the defaults from the database.
  const timezone = snapshot?.profile.timezone ?? 'Europe/Zurich';
  const dayStart = snapshot?.profile.day_start ?? '04:00';
  const day = logicalDay(now, timezone, dayStart);

  const reload = useCallback(() => {
    store
      .load(day)
      .then((s) => {
        setSnapshot(s);
        setError(null);
      })
      .catch((e: unknown) => setError(errorText(e)));
  }, [store, day]);

  // Load on start and whenever the logical day changes (e.g. at 04:00).
  useEffect(reload, [reload]);
  // Reload whenever any device changes something.
  useEffect(() => store.subscribe(reload), [store, reload]);

  return { snapshot, error, now, day, minutes: minutesNow(now, timezone), reload };
}

/** Supabase errors are plain objects with a message, not always Error instances. */
export function errorText(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return String(e);
}
