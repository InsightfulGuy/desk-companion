// Tiny router: the app has only two screens, so no router library is needed.
// BASE_URL is "/" locally and "/<repo>/" on GitHub Pages.

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** The path inside the app, without the GitHub Pages prefix: "/" or "/desk". */
export function currentPath(): string {
  const path = window.location.pathname.slice(base.length) || '/';
  return path.replace(/\/$/, '') || '/';
}

/** True when the URL asks for demo mode (?demo=1). */
export function isDemoUrl(): boolean {
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

/** Builds a link inside the app, keeping ?demo=1 so a reviewer never falls out of the demo. */
export function href(path: string): string {
  return `${base}${path}${isDemoUrl() ? '?demo=1' : ''}`;
}
