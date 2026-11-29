# VAYU — Your Personal Air Defense Intelligence (Phase 1)

VAYU turns air-quality data into daily decisions. It plans your day around the forecast and your real constraints, replays your routine to show what a pollution-aware version looks like, audits your home for indoor sources, and rewards small clean-air actions.

## Quick start

Requires Node.js 18 or newer.

```bash
cp .env.example .env        # optional: add GEMINI_API_KEY
npm run setup               # installs server + client dependencies
npm run dev                 # starts API (8787) and client (5173)
```

Open http://localhost:5173. Run them separately with `npm run dev:server` and `npm run dev:client`.
Production: `npm run build && npm start` serves the built client and API on port 8787.

## Environment variables (`.env`)

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini key. Empty means the planner runs in labelled demo mode. |
| `GEMINI_MODEL` | Model name, default `gemini-2.5-flash`. |
| `PORT` | API port, default `8787`. |
| `CORS_ORIGIN` | Allowed origins in production (comma-separated). |

Get a key at https://aistudio.google.com/apikey, paste it in `.env`, restart the server. The key stays on the server; the browser only calls `/api/plan`.

## APIs

Open-Meteo Air Quality, Forecast and Geocoding APIs; Google Gemini `generateContent` (JSON schema output, server-side); OpenStreetMap tiles via Leaflet.

## What works

- Overview: AQI gauge, PM2.5/PM10, dominant pollutant, map with click-to-pin, 24 h forecast with cleanest-window highlight, weather, adaptive insights, action score (formula shown in UI)
- City search, geolocation, skeletons, retry, cached last-known data, visible timestamps
- AI Daily Planner: profile form, Gemini (or demo) plan, complete / edit / "I cannot do this" replanning, regenerate, save and reload
- Replay My Day: editable routine, original vs optimised timelines, animated replay, proxy metrics, assumptions panel
- Indoor Air Detective: questionnaire, ranked sources, room map, resolve tracking, progress score
- Community Missions: XP, levels, streaks, badges, weekly challenge (localStorage)
- Settings: name, alert threshold, sensitive-group mode, export and reset

## What uses demo data

- Planner without a Gemini key: rule-based sample plan, badged "Demo mode"
- If Open-Meteo fails and nothing is cached: generated sample AQI curve, badged "Demo data"
- Leaderboard and family-challenge members: sample data, badged
- Map rings: illustrative colour of current AQI, not measured dispersion

## Replay My Day model

REI = Σ hours × forecast AQI × environment factor × exertion factor × mitigation. It compares two versions of the same day; it is not an inhaled dose or health prediction. All coefficients are in `client/src/utils/replay.js` and the in-app assumptions panel.

## Limitations

- Model data (CAMS) at coarse resolution, not street-level monitors
- No accounts or backend persistence (browser localStorage only)
- Demo planner rules are simple; time parsing is approximate
- No automated tests; single ~950 kB client bundle

## Visual design (v2)

- Overview is a globe-centred command-centre hero: `react-globe.gl` (three.js), lazy-loaded, with bundled textures in `client/public/textures`. Idle rotation, drag/zoom, click-to-select, live AQI bubbles for 12 major cities (one batched Open-Meteo call), and a WebGL-free CSS fallback.
- Design tokens live in `client/tailwind.config.js` and the `:root` block of `client/src/index.css`. Warm colours are reserved for AQI severity (`client/src/utils/aqi.js`).
- The map uses key-free OpenStreetMap tiles, darkened with a CSS filter (`.vayu-tiles` in `index.css`). Pollution rings on the map are illustrative only.

## Deploy to Vercel (frontend + backend in one project)

The Express routes also exist as Vercel serverless functions in `api/` (`plan.js`, `health.js`), sharing the same code in `server/`. `vercel.json` sets the install/build commands, the output folder (`client/dist`) and a 60 s limit for the planner function.

1. Push the project to a GitHub repository (the `.env` file is git-ignored; never commit it).
2. In Vercel: Add New, Project, import the repository. Leave the root directory as the repo root and the framework preset as "Other"; `vercel.json` supplies the commands.
3. Add environment variables: `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`).
4. Deploy. Open `https://YOUR-APP.vercel.app/api/health` to confirm `"gemini": true`.

Environment variable changes only take effect after a redeploy.
