# PrepPro AI Kitchen

Free zero-waste meal-prep planner. React + Vite, installable PWA, with the AI behind a
Vercel serverless proxy so your API key never touches the browser.

## Deploy to Vercel (your usual GitHub flow)
1. Push this folder to a new GitHub repo.
2. In Vercel: **New Project → import the repo**. Framework auto-detects as Vite.
3. **Settings → Environment Variables** → add:
   - `ANTHROPIC_API_KEY` = your key (sk-ant-...)
4. Deploy. The app calls `/api/anthropic`; the function in `api/anthropic.js` adds the key server-side.

## Local
```
npm install
npm i -g vercel   # once
vercel dev        # runs the app AND the /api function locally (needs the env var)
```
Plain `npm run dev` runs the UI but the `/api/anthropic` route only exists under `vercel dev` or on Vercel, so AI calls 404 locally without it.

## What's inside
- `src/App.jsx` — the full app (inventory, AI planner, expiry, pantry/budget/staples, swaps, shopping, price book, consistency).
- `src/usePersistentState.js` — localStorage persistence (data survives reloads).
- `src/StoreMap.jsx` — embedded Leaflet + OpenStreetMap store finder (no key).
- `api/anthropic.js` — serverless proxy holding `ANTHROPIC_API_KEY`.
- PWA (installable + offline) via `vite-plugin-pwa`.

### Notes
- Price-estimate uses the web-search tool; if your account needs a beta header for it, the proxy forwards `anthropic-beta` if the client sends one. It fails silently otherwise (prices just stay blank).
- The map uses public OSM / Nominatim / Overpass endpoints — fine for low traffic; throttle or move to a paid tile host at scale.
