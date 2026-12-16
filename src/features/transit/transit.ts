// "Leaving on time": next departures from the home stop, via transport.opendata.ch
// (free Swiss public transport API, no key). Read-only, fetched directly by the browser.
// API docs: https://transport.opendata.ch/docs.html

import { useEffect, useState } from 'react';

export interface Departure {
  line: string; // e.g. "T 4"
  to: string;
  departure: Date; // planned time
  delayMinutes: number;
  leaveInMinutes: number;
}

export interface StopInfo {
  departures: Departure[];
  /** Coordinates of the stop, reused for the weather so no GPS is ever needed. */
  latitude: number | null;
  longitude: number | null;
}

interface StationboardResponse {
  station?: { coordinate?: { x: number | null; y: number | null } };
  stationboard?: { category: string; number: string; to: string; stop: { departure: string | null; delay: number | null } }[];
}

/**
 * The API writes times like "2026-12-16T13:27:00+0100": the offset has no colon.
 * Chrome reads that, but stricter browsers (Firefox, Safari) give "Invalid Date".
 * Adding the colon makes it standard ISO 8601 ("+01:00"), which every browser reads.
 * Checked against the live API on 2026-12-16.
 */
export function parseApiTime(value: string): Date {
  return new Date(value.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
}

/**
 * "Leave in X min" = next departure (+ delay) − walking time − now.
 * Departures you can no longer catch are skipped. At most two are shown.
 */
export function leaveIn(response: StationboardResponse, walkMinutes: number, now: Date): Departure[] {
  return (response.stationboard ?? [])
    .filter((s) => s.stop.departure)
    .map((s) => {
      const departure = parseApiTime(s.stop.departure!);
      const delayMinutes = s.stop.delay ?? 0;
      const realDeparture = departure.getTime() + delayMinutes * 60_000;
      const leaveInMinutes = Math.floor((realDeparture - walkMinutes * 60_000 - now.getTime()) / 60_000);
      return { line: `${s.category} ${s.number}`.trim(), to: s.to, departure, delayMinutes, leaveInMinutes };
    })
    // Number.isFinite also drops anything whose time could not be read, instead of showing "NaN min".
    .filter((d) => Number.isFinite(d.leaveInMinutes) && d.leaveInMinutes >= 0)
    .slice(0, 2);
}

export async function fetchStop(stop: string, walkMinutes: number): Promise<StopInfo> {
  const url = `https://transport.opendata.ch/v1/stationboard?station=${encodeURIComponent(stop)}&limit=10`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Transit API ${res.status}`);
  const json = (await res.json()) as StationboardResponse;
  // In this API, coordinate.x is the latitude and coordinate.y the longitude.
  return {
    departures: leaveIn(json, walkMinutes, new Date()),
    latitude: json.station?.coordinate?.x ?? null,
    longitude: json.station?.coordinate?.y ?? null,
  };
}

export type Live<T> = { state: 'loading' } | { state: 'ok'; data: T } | { state: 'offline' };

/** Refreshes every minute. On failure it shows "No live data", never old or wrong times. */
export function useStop(stop: string | null, walkMinutes: number, enabled: boolean): Live<StopInfo> {
  const [result, setResult] = useState<Live<StopInfo>>({ state: 'loading' });
  useEffect(() => {
    if (!enabled || !stop) return;
    let cancelled = false;
    const run = () =>
      fetchStop(stop, walkMinutes)
        .then((data) => !cancelled && setResult({ state: 'ok', data }))
        .catch(() => !cancelled && setResult({ state: 'offline' }));
    void run();
    const timer = setInterval(run, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [stop, walkMinutes, enabled]);
  return result;
}
