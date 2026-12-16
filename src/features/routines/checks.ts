// Rules for "check" routines (medication and others). Pure functions,
// so they are easy to explain and to test by hand.
// The app only records whether something was confirmed. It never gives medical or dosing advice.

import type { LogEntry, Routine, TimeOfDay } from '../../data/types';
import { sinceDayStart, toMinutes } from './day';

export type CheckStatus = 'upcoming' | 'due' | 'late' | 'done';

export const UNDO_MINUTES = 10;

/** upcoming → due → late, or done as soon as there is a log entry for today. */
export function checkStatus(routine: Routine, entry: LogEntry | undefined, nowMinutes: number, dayStart: TimeOfDay): CheckStatus {
  if (entry) return 'done';
  if (!routine.window_start || !routine.window_end) return 'due';
  const now = sinceDayStart(nowMinutes, dayStart);
  const start = sinceDayStart(toMinutes(routine.window_start), dayStart);
  const end = sinceDayStart(toMinutes(routine.window_end), dayStart);
  if (now < start) return 'upcoming';
  if (now <= end) return 'due';
  return 'late';
}

/** The log entry for this routine on this logical day, if any. */
export function entryFor(routineId: string, log: LogEntry[], day: string): LogEntry | undefined {
  return log.find((e) => e.routine_id === routineId && e.day === day);
}

/** Undo is only offered for a short time after confirming, to fix mis-taps. */
export function canUndo(entry: LogEntry, now: Date): boolean {
  return now.getTime() - new Date(entry.created_at).getTime() < UNDO_MINUTES * 60_000;
}

export const statusText: Record<CheckStatus, string> = {
  upcoming: 'Later',
  due: 'Now',
  late: 'Still open',
  done: 'Done',
};
