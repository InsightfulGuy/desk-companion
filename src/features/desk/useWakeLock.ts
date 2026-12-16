// Keeps the desk screen on with the Screen Wake Lock API.
// The browser drops the lock whenever the page is hidden, so we ask again when it becomes visible.
// Needs HTTPS (GitHub Pages) or localhost.

import { useEffect } from 'react';

export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;

    const request = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        // Refused, e.g. low battery. The desk still works; the screen may just turn off.
      }
    };
    const onVisible = () => document.visibilityState === 'visible' && void request();

    void request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);
}
