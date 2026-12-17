# Code walkthrough

Written so every part can be explained in an interview. Read it top to bottom once.

## The idea in one paragraph

One React app with two screens: `/` for phone and laptop, `/desk` for the old phone on the desk.
Both screens read and write through one `Store` interface. There are two stores:
a **demo store** (localStorage, invented data, no login) and a **Supabase store** (Postgres in the cloud).
Supabase Realtime tells every open device when something changed, and the device reloads.
That is the whole sync: confirm on the phone, and the desk updates within seconds.

## Folder by folder

```
src/
  main.tsx                  starts React, registers the service worker
  app/
    App.tsx                 chooses demo or Supabase, handles sign-in, picks the screen
    route.ts                tiny router: "/" or "/desk", keeps ?demo=1 in links
    Home.tsx                phone/laptop view: checks, tasks, desk control, settings
    Desk.tsx                desk view: big, calm, one tap to confirm
    Login.tsx               sign-in with an emailed one-time code
  data/
    types.ts                shapes of all data + the Store interface
    demoStore.ts            Store in localStorage, invented data
    supabase.ts             Supabase client from .env.local
    supabaseStore.ts        Store in Supabase + Realtime + offline queue
    offlineQueue.ts         confirmations made offline, sent later
    useToday.ts             React hook: load, reload on change, clock tick
  features/
    routines/day.ts         time zone and "logical day" maths
    routines/checks.ts      upcoming / due / late / done, undo rule
    routines/useConfirm.ts  confirm + feedback sentence, shared by both screens
    moments/moments.ts      morning / day / feierabend / night
    moments/sound.ts        one soft tone for escalation
    transit/transit.ts      departures and "leave in X min"
    weather/weather.ts      temperature and one word
    desk/useWakeLock.ts     keeps the desk screen on
  ui/styles.css             design tokens and all styles
supabase/migrations/        tables, unique rule, RLS, default routines, realtime
public/                     manifest, icon, service worker (the PWA parts)
```

## Key decisions and why

**One `Store` interface, two implementations.** Screens never know where data lives.
Demo mode for reviewers and Supabase for real use run the same UI code. This is the
"program to an interface" principle.

**The database prevents mistakes, not only the app.**
`unique (user_id, routine_id, day)` in `routine_log` means a check can exist only once per day,
even if two devices confirm at the same moment. The second insert fails with Postgres code `23505`,
and the app then shows "Already marked at 07:42" with the first time. First one wins.

**Row Level Security (RLS).** The anon key in the front end is public. That is safe only because
every table has policies like `user_id = auth.uid()`: the database itself refuses other people's rows.
The undo rule is also a policy: delete is only allowed when `created_at > now() - 10 minutes`.

**Sign-in with a code, not only a link.** A magic link works once, and only in the browser that
asked for it. Opening it on the phone when you signed in on the laptop uses it up. So `Login.tsx` asks for the
one-time code from the same email (`verifyOtp`): read it on any device, type it on the device you are
signing in. That matters most for the old desk phone, which has no email app. No password is ever stored.

**Grants and RLS are two separate locks.** Postgres first asks "may this role use the table at all?"
(a `GRANT`), then "which rows may this user see?" (an RLS policy). A missing grant gives
"permission denied for table …"; a missing policy silently gives no rows. Newer Supabase projects
do not grant new tables to the API automatically, so `20261216000001_grants.sql` grants each table
to `authenticated` (signed-in users) with only the operations the app uses, and nothing to `anon`.
`routine_log` gets no `update` grant: a confirmation can be undone, never edited.

**Logical day.** Taking the evening dose at 00:40 should count for the evening that just ended.
`logicalDay()` subtracts `day_start` (04:00) from the time and then reads the date in the
user's time zone (`Intl.DateTimeFormat` with `timeZone`), never the device's.

**Check status.** `checkStatus()` compares "minutes since the day started" for now, window start
and window end. Shifting by `day_start` makes windows that cross midnight work.
No log entry and before the window: *upcoming*. Inside: *due*. After: *late*. Entry exists: *done*.

**Calm escalation.** Only a *late* check gets the accent colour, and one soft tone plays once.
Never after it is confirmed. "Leave in" turns accent only in the last 5 minutes.

**Sync.** `supabaseStore.subscribe()` opens one Realtime channel listening to all four tables.
Any change calls `reload()`. Simple on purpose: the reload goes through RLS again, so it can
only see the user's own rows. In demo mode the browser's `storage` event does the same between tabs.

**Offline.** If the device is offline, a confirmation is put in a queue in localStorage and the UI says
"will sync". On `online` and on every load the queue is sent. The unique rule makes a resend harmless.

**Wizard-of-Oz desk control.** `profiles.desk_override` lets you set the desk's moment by hand from
the laptop. Because it is a database field, it syncs like everything else. Used for testing with people
before trusting the automatic timing.

**Live data never lies.** Transit and weather are refetched regularly (1 min, 15 min).
On failure the desk shows "No live data" rather than old times. Weather uses the coordinates
of the home stop returned by the transit API, so the app never asks for GPS.

**Checked against the live APIs (2026-12-16).** All fields the app reads exist as expected, with one
catch: transport.opendata.ch writes times as `13:27:00+0100` (no colon in the offset). Chrome accepts that,
Firefox and Safari do not. `parseApiTime()` adds the colon, so every browser reads it, and `leaveIn()` drops
any time that still can't be read instead of showing "Leave in NaN min".

**No router library.** There are two screens; `route.ts` is 20 lines.
GitHub Pages cannot route `/desk`, so the build copies `index.html` to `404.html`.

**The home screen icon opens the right screen.** The manifest has one `start_url` ("/") for every device,
but the old desk phone should open "/desk". `rememberedStartPath()` in `route.ts` handles that: only when the
app runs as an installed app (`display-mode: fullscreen` or `standalone`), it remembers the last screen in localStorage
and starts there again. Open the desk view once on the desk phone, and from then on its icon opens the desk. In a normal
browser tab nothing changes, so links like `/desk` and `/?demo=1` behave exactly as typed.
The "Desk view" shortcut (below) is the other way in: it opens `/desk` directly.

**Service worker.** Network first, cache as fallback, only for the app's own files.
So the desk still opens without internet, and API data is never cached.

**Installable app (PWA).** There is no app store and no native code. Three small parts make the
website installable on Android, so it opens like an app, fullscreen, with no address bar:
- `index.html` links the manifest with `<link rel="manifest">`. That is how the browser finds it.
- `public/manifest.webmanifest` is a JSON "ID card" for the app: name, icon, colours, where it
  starts (`start_url`) and how it opens. `"display": "fullscreen"` hides the address bar and the
  status bar, which suits an object on a desk. A browser that cannot do fullscreen falls back to
  `standalone` (its own window, status bar visible) by itself. The `shortcuts` entry adds
  "Desk view" when you long-press the icon, which opens `/desk` directly.
- Icons: Chrome on Android wants PNGs at 192 and 512 pixels. The "maskable" icon has the symbol
  smaller in the middle, because Android cuts icons into circles or rounded squares and would
  otherwise cut off the edge. The SVG stays for desktop browsers.
- The service worker (above) also counts: it lets the installed app open without internet.
Chrome only offers "Install" on HTTPS (GitHub Pages) or localhost, as a safety rule.

## Dependencies

Only React, React DOM, Supabase JS, and the build tools Vite, the Vite React plugin and TypeScript.
