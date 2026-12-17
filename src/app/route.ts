// Tiny router: the app has only two screens, so no router library is needed.
// BASE_URL is "/" locally and "/<repo>/" on GitHub Pages.

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** The path inside the app, without the GitHub Pages prefix: "/" or "/desk". */
export function currentPath(): string {
  const path = window.location.pathname.slice(base.length) || '/';
  return path.replace(/\/$/, '') || '/';
}

/**
 * The home screen icon always starts at "/" (manifest start_url), but on the old desk phone
 * it should open "/desk". So when the app runs as an installed app (fullscreen, or standalone where
 * the browser cannot do fullscreen), it remembers which screen was used last and starts there again.
 * In a normal browser tab nothing changes. Only the path is stored, on this device only.
 */
const LAST_SCREEN_KEY = 'desk-companion-last-screen';

function isInstalledApp(): boolean {
  return window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
}

export function rememberedStartPath(): string {
  const path = currentPath();
  if (!isInstalledApp()) return path;
  if (path === '/' && localStorage.getItem(LAST_SCREEN_KEY) === '/desk') {
    window.history.replaceState(null, '', `${base}/desk${window.location.search}`);
    return '/desk';
  }
  localStorage.setItem(LAST_SCREEN_KEY, path);
  return path;
}

/** True when the URL asks for demo mode (?demo=1). */
export function isDemoUrl(): boolean {
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

/** Builds a link inside the app, keeping ?demo=1 so a reviewer never falls out of the demo. */
export function href(path: string): string {
  return `${base}${path}${isDemoUrl() ? '?demo=1' : ''}`;
}
