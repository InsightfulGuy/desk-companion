# Desk Companion

A calm routine companion made from an old phone that stands on the desk.
It supports three daily routines (taking medication, leaving on time, knowing what's next)
and shows only what matters at this moment of the day. Phone, laptop and desk stay in sync.

A routine aid, not a medical device. It only records what you confirmed.

## Open in IntelliJ

1. Install Node.js 22 (LTS) from nodejs.org.
2. In IntelliJ: **File > Open** and choose this `desk-companion` folder.
   JavaScript and TypeScript support is needed (IntelliJ IDEA Ultimate, or WebStorm).
3. Open the terminal in IntelliJ and run `npm install`.
4. Run the shared run configuration **dev (Vite)** (from the `.run` folder), or `npm run dev` in the terminal.
5. Open http://localhost:5173/?demo=1 for the phone/laptop view and http://localhost:5173/desk?demo=1 for the desk.

Without a Supabase project the app always runs in demo mode: invented data, stored only in the browser.

## Connect Supabase (real data, sync across devices)

1. Create a free project at supabase.com.
2. In the dashboard, open **SQL Editor** and run the files in `supabase/migrations/` one by one, oldest first:
   `20261216000000_init.sql` (tables, rules, RLS), then `20261216000001_grants.sql` (table privileges).
3. In **Authentication > URL Configuration**, add `http://localhost:5173` and your GitHub Pages URL as redirect URLs.
4. Copy `.env.example` to `.env.local` and fill in the project URL and anon key (**Project Settings > API**).
5. In **Authentication > Emails > Templates > Magic Link**, add the code to the email body, e.g. `<p>Your code: {{ .Token }}</p>`.
6. Restart `npm run dev` and sign in with the code from the email. Your profile and the v1 routines are created automatically.

## Deploy to GitHub Pages

1. Push to a GitHub repository with `main` as the default branch.
2. **Settings > Pages > Source: GitHub Actions.**
3. **Settings > Secrets and variables > Actions**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Every push to `main` builds and deploys (`.github/workflows/deploy.yml`).
5. Demo link for the portfolio: `https://<user>.github.io/<repo>/?demo=1`.

## Desk setup (old Android phone)

1. Open `https://<user>.github.io/<repo>/desk` in Chrome, sign in, then **Add to Home screen**.
2. Start it from the home screen icon, then use Android **screen pinning** so it stays on the app.
3. The app keeps the screen on with the Wake Lock API. Turn on a battery protection or charging limit if the phone has one.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run typecheck` | TypeScript check, no output files |
| `npm run build` | Type check, production build into `dist/`, plus `404.html` for GitHub Pages |
| `npm run preview` | Serve the production build locally |

## Not in this version yet

From the architecture doc, priority 4: voice commands and Mapvent events. The focus timer (optional) and web push are also left out.

See `docs/code-walkthrough.md` for how every part works.

## Install on Android (as an app)

1. Open the GitHub Pages address (it must start with `https://`) in **Chrome**.
   Other browsers such as DuckDuckGo only add a plain shortcut, not a fullscreen app.
2. Tap the three-dot menu, then **Add to home screen** (or **Install app**), then **Install**.
3. Open Desk Companion from the home screen. It runs fullscreen, without the address bar.
4. For the desk phone: long-press the icon and choose **Desk view**, or drag that shortcut to the home screen.
