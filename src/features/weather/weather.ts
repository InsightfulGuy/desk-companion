// Weather from Open-Meteo (free, no API key). Uses the coordinates of the home stop,
// so the app never asks for the device's location.
// API docs: https://open-meteo.com/en/docs

import { useEffect, useState } from 'react';
import type { Live } from '../transit/transit';

export interface Weather {
  temperature: number;
  text: string;
}

/** WMO weather codes, grouped into a few plain words. */
function describe(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 3) return 'Cloudy';
  if (code <= 48) return 'Fog';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Showers';
  if (code <= 86) return 'Snow showers';
  return 'Thunderstorm';
}

export async function fetchWeather(latitude: number, longitude: number): Promise<Weather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API ${res.status}`);
  const json = (await res.json()) as { current: { temperature_2m: number; weather_code: number } };
  return { temperature: Math.round(json.current.temperature_2m), text: describe(json.current.weather_code) };
}

/** Refreshes every 15 minutes. */
export function useWeather(latitude: number | null, longitude: number | null, enabled: boolean): Live<Weather> {
  const [result, setResult] = useState<Live<Weather>>({ state: 'loading' });
  useEffect(() => {
    if (!enabled || latitude == null || longitude == null) return;
    let cancelled = false;
    const run = () =>
      fetchWeather(latitude, longitude)
        .then((data) => !cancelled && setResult({ state: 'ok', data }))
        .catch(() => !cancelled && setResult({ state: 'offline' }));
    void run();
    const timer = setInterval(run, 15 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [latitude, longitude, enabled]);
  return result;
}
