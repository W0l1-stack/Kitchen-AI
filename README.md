# PrepPro AI Kitchen

Free zero-waste meal-prep planner. React + Vite, installable PWA, with the AI behind a
Vercel serverless proxy so your API key never touches the browser.

## Languages & Tools

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=000000) ![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8) ![Leaflet](https://img.shields.io/badge/Leaflet-199900?style=for-the-badge&logo=leaflet&logoColor=white) ![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-267E45?style=for-the-badge&logo=openstreetmap&logoColor=white) ![Groq](https://img.shields.io/badge/Groq-E24B36?style=for-the-badge) ![Vercel](https://img.shields.io/badge/Vercel-111111?style=for-the-badge&logo=vercel&logoColor=white)

## Deploy to Vercel
1. Push this folder to a new GitHub repo.
2. In Vercel: **New Project → import the repo**. Framework auto-detects as Vite.
3. **Settings → Environment Variables** → add:
   - `GROQ_API_KEY` = your Groq API key
   - (optional) `GROQ_MODEL` = model name (default: `llama-3.3-70b-versatile`)
4. Deploy. The app calls `/api/ai`; the function in `api/ai.js` adds the key server-side.

## Local
```
npm install
npm i -g vercel
vercel dev        # runs the app AND the /api/ai function locally (needs the env var)
```
Plain `npm run dev` runs the UI but the `/api/ai` route only exists under `vercel dev` or on Vercel.

## What's inside
- `src/utils/helpers.js` — shared constants and utility functions
- `src/components/` — reusable UI components
- `src/App.jsx` — the full app (inventory, AI planner, expiry, shopping, price book, consistency)
- `src/usePersistentState.js` — localStorage persistence (data survives reloads)
- `src/StoreMap.jsx` — embedded Leaflet + OpenStreetMap store finder
- `api/ai.js` — serverless proxy holding `GROQ_API_KEY`
- PWA (installable + offline) via `vite-plugin-pwa`

## Tech Stack
- React 18 + Vite
- Tailwind CSS
- Lucide icons
- Leaflet maps (store finder)
- Groq API (llama-3.3-70b-versatile) via Vercel serverless function
