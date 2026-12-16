// Time helpers. Everything is computed in the user's own time zone,
// never in the device's, so a laptop set to UTC still agrees with the desk.

import type { DayString, TimeOfDay } from '../../data/types';

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/** Reads the calendar date and clock time of `date` as seen in `timeZone`. */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute') };
}

/** "07:30" or "07:30:00" → 450 (minutes after midnight). */
export function toMinutes(time: TimeOfDay): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** 450 → "07:30" */
export function fromMinutes(minutes: number): TimeOfDay {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Minutes after midnight right now, in the user's time zone. */
export function minutesNow(now: Date, timeZone: string): number {
  const p = zonedParts(now, timeZone);
  return p.hour * 60 + p.minute;
}

/**
 * The logical day. Before `dayStart` (default 04:00) it is still "yesterday",
 * so confirming the evening dose at 00:40 counts for the evening that just ended.
 * Trick: shift the clock back by dayStart, then read the calendar date.
 */
export function logicalDay(now: Date, timeZone: string, dayStart: TimeOfDay): DayString {
  const shifted = new Date(now.getTime() - toMinutes(dayStart) * 60_000);
  const p = zonedParts(shifted, timeZone);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Clock time of an ISO timestamp in the user's time zone, e.g. "07:42". */
export function clockTime(iso: string, timeZone: string): string {
  const p = zonedParts(new Date(iso), timeZone);
  return fromMinutes(p.hour * 60 + p.minute);
}

/** Minutes since the logical day began. Makes windows that cross midnight comparable. */
export function sinceDayStart(minutes: number, dayStart: TimeOfDay): number {
  return (minutes - toMinutes(dayStart) + 1440) % 1440;
}

/**
 * Builds an ISO timestamp for "today at HH:MM" in the user's time zone,
 * used by "add afterwards". Works by measuring the zone's offset at that moment.
 */
export function isoForClockTime(day: DayString, time: TimeOfDay, timeZone: string, dayStart: TimeOfDay): string {
  const [y, mo, d] = day.split('-').map(Number);
  const minutes = toMinutes(time);
  // A time before dayStart belongs to the next calendar date of this logical day.
  const extraDay = minutes < toMinutes(dayStart) ? 1 : 0;
  const guess = Date.UTC(y, mo - 1, d + extraDay, Math.floor(minutes / 60), minutes % 60);
  const p = zonedParts(new Date(guess), timeZone);
  const seenAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const offset = seenAsUtc - guess; // how far the zone is ahead of UTC
  return new Date(guess - offset).toISOString();
}
