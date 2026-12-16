// Moments of the day: the desk shows different things depending on the time.
// Defaults from the architecture doc. Night wraps around midnight.

import type { Moment } from '../../data/types';

export const MOMENTS: { id: Moment; label: string; from: number; to: number }[] = [
  { id: 'morning', label: 'Morning', from: 5 * 60, to: 10 * 60 },
  { id: 'day', label: 'Day', from: 10 * 60, to: 17 * 60 },
  { id: 'feierabend', label: 'Feierabend', from: 17 * 60, to: 22 * 60 },
  { id: 'night', label: 'Night', from: 22 * 60, to: 5 * 60 },
];

/** Which moment a clock time (minutes after midnight) falls into. */
export function momentAt(minutes: number): Moment {
  const hit = MOMENTS.find((m) => (m.from < m.to ? minutes >= m.from && minutes < m.to : minutes >= m.from || minutes < m.to));
  return hit?.id ?? 'day';
}

export function momentLabel(id: Moment): string {
  return MOMENTS.find((m) => m.id === id)?.label ?? id;
}
