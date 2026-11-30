# Pocket Pacer: hackathon MVP (web first)

Entry for the **#BuildHybridAI 2026** Devpost hackathon (Google/Firebase).
**Deadline: Nov 30, 2026, 2:00 pm PST.** Keep scope small and working.
Built by two developers, one using Claude Code and one using Codex. This file is the shared
source of truth for both (`CLAUDE.md` just imports it). **Ask before adding scope.**

## Session workflow and progress tracking
- At the start of every session, read this file before doing any other project work.
- Consult [the hackathon rules reference](docs/hackathon-rules.md) before changes affecting
  AI integration, data handling, supported platforms or submission requirements.
- Check Git status and the milestones below before editing; preserve unrelated local changes.
- Work on `main` by default. Direct commits and pushes to `main` are allowed by the project owner;
  a separate branch and pull request are optional unless explicitly requested.
- Keep Kondors as the primary commit author. For commits made with Codex, include the trailer
  `Co-authored-by: Codex <codex@openai.com>` in the commit message.
- Keep the milestone checklist current. Mark a task complete only when its required behavior is
  verified; leave unfinished or unverified work unchecked.
- After edits, add a dated entry to [docs/worklog.md](docs/worklog.md) with the files changed,
  validation performed, completed tasks, and remaining work. Never include secrets or token values.
- Keep this file short: record lasting decisions in "Current decisions" below (one or two lines each,
  replacing outdated ones) and history in the work log. Read the work log only when you need history.

## Hard requirements (from the rules)
- AI runs through **Firebase AI Logic** at runtime with **hybrid inference**
  (Gemini Nano on-device in Chrome when available, cloud Gemini fallback).
- **Firebase App Check** required (debug tokens OK for the submission).
- **Public** GitHub repo with an open-source license (Apache preferred; this project uses
  **Apache 2.0**). The repo is private until submission:
  make it public before the deadline (`gh repo edit --visibility public --accept-visibility-change-consequences`).
- No API keys, tokens or secrets committed.
- No third-party logos or trademarks in the UI (no Garmin/Google/Vite/Vue logos).
- Free to use; judges must be able to test with **no Garmin account** (demo mode).

Check the current Firebase AI Logic docs before writing AI code. Don't guess the API from memory.

## What the app does (MVP only)
Before a run, the user sees "Today's run":
1. Inputs: recent training + sleep data, current weather, and a "How do you feel?" check-in
   (great / ok / tired / sore), plus an optional free-text note.
2. The AI adjusts the planned session (distance, pace or effort, workout type) with a one-sentence reason.
   Show morning, midday and evening alternatives, highlighting the current local slot. Prefer hard
   sessions in the morning and easier activity after work; follow [workout timing requirements](docs/workout-timing.md).
3. History screen with 2–3 basic charts (weekly distance, sleep, load).

**Do not build:** multi-week plan generation, watch sync, social features, multiple watch brands.

## Data
- **Recommendation baseline:** the Data page and Trends charts use the validated loader in
  `src/data/demo.ts`. Build recommendation inputs from this same dataset, with consistent units and
  explicitly labelled time windows (calendar weeks versus rolling periods).
- **Demo mode (default):** bundled sample JSON from our own Garmin accounts, anonymised and then with its
  health values altered (`scripts/demo-alter.mjs`, fixed seed), and "today" shaped so it works on any
  weekday (`scripts/demo-story.mjs`: normal recovery, a 7–14.5 km run planned). Judges use this. Never
  commit unaltered personal values. Format, endpoints and what is stripped: [docs/garmin-data.md](docs/garmin-data.md).
- **Optional:** our own data via the Garmin Connect Personal API (personal use, read-only). The key is
  exchanged for a 24h access token (no refresh). Keep it as a local dev script that writes the JSON;
  never ship the key.
- **Weather:** Open-Meteo (free, no key), forecast for the chosen slot's hour (the usual start hour from
  history if it falls in that slot, otherwise 07:00 / 12:00 / 18:00). Use an explicitly provided
  activity city if available, otherwise Amsterdam; a saved user-selected city takes precedence.
  Demo activities have no location. Users search by city as they type (no country code). Requested in UTC so no user time zone is
  sent; cached 30 min; labelled when cached or unavailable. Warnings (heat, cold, ice, storm, heavy rain,
  wind) open the AI's limits (no minimum, rest allowed) and go into its input.

## AI design
- **Plan first, AI second.** `src/plan/basePlan.ts` builds today's session with fixed rules; the AI
  adjusts it. Every case goes through the model (project owner's decision), including rest days.
- **Code sets the limits, the AI chooses within them** (`src/plan/options.ts`): allowed session types
  and a distance range per readiness (good 85–100% of the plan, mild 50–85% or rest, poor 0–50% or
  rest). The AI picks the type, exact distance and a one-sentence reason, and classifies the optional
  note (`note_type`).
- **The model never sees raw Garmin data:** recovery facts go in as statements with the verdict
  included (`src/plan/signals.ts`), plus the check-in, note, limits and typical choices.
- **Output:** `{ note_type?, session_type, distance_km, reason }`, mapped onto the contract
  `{ session_type, distance_km, target_pace_or_effort, reason }`. Targets (zone, bpm, pace) always come
  from code, never from the model. Validated with Zod plus range and consistency checks; one retry
  with feedback; then the plan with safety rules applied.
- **Hard-coded safety rules** (`src/plan/safety.ts`), applied after the AI and never overridden by it:
  never longer than planned, weekly volume capped at ~10% above the usual week, never a harder session type, "sore" or
  2+ recovery concerns → rest or easy at ≤ half the plan, "tired" → no tempo/strides, illness or pain
  in the note with reduced readiness → rest, thunderstorm forecast → rest, rest is always allowed.
  Planned rest day → rest, unless the note asks to run (AI `note_type: wants_more`), check-in isn't
  tired/sore, no recovery concerns and no run yet today: then an optional easy run ≤ 75% of the typical easy
  run (50% after 3+ days in a row), within the weekly cap (`optionalRunKm`). When it's blocked, the AI gets
  the reason (`extra_run_not_allowed_because`) and the card repeats it. **Run anyway** (planned rest day with
  a rest answer only): the athlete's own choice, set in code, not by the AI (`runAnyway`): easy, half the
  typical easy run, ≥ 2 km, labelled "not recommended today"; blocked only by a thunderstorm or illness/pain.
- Only send summarised, non-identifying values to the cloud.
- Show in the UI whether the result came from on-device or cloud.
- **Cloud is opt-in:** without consent use `InferenceMode.ONLY_ON_DEVICE`; after consent use
  `PREFER_ON_DEVICE`. If declined, show the plan without AI (safety rules only).

## Current decisions
- **Plans are our own product:** single-day plan from history; no Garmin Coach upcoming workouts
  (the API doesn't expose them) and no multi-week plans.
- **Weekly target** (`src/plan/weekly.ts`): usual week = median of the last 4 full weeks (robust to one sick
  or big week). Normal: target max(usual, last week), cap +10%. After a down week (< 70% of usual):
  comeback target max(75% of usual, last week + 10%), never above usual. The Android `Planner.kt` should match.
- **Pace follows heart rate:** pace targets come from a per-user pace-HR fit (grade-adjusted pace vs
  average HR, last 8 weeks), never from run names. Easy = zone 2; marked as an estimate when the HR
  target is outside the HRs actually run.
- **AI results are saved** in localStorage keyed by a hash of the model input + system prompt
  (`src/ai/resultCache.ts`), so answers stay stable until "Regenerate". Not in Firestore yet.
- **Charts are hand-built SVG** (`src/components/charts/`), no chart library.
- **Today screen** shows Before AI (plan), one input card (time of day, check-in, note) and After AI.
  The debug view and the comparison of saved answers appear only on the dev server. Desktop gets two
  columns; phone stays single column. The header **Options** menu holds the AI tone and the weather
  location (shared state in `src/data/weatherLocation.ts`).
- Morning/midday/evening choices: later slots use
  an easy alternative; the forecast follows the chosen slot. Bedtime and the remaining timing
  requirements are still incomplete.
- **The AI context** is one object: `adjustPlan(plan, { checkIn, note, weather, tone }, allowCloud)`;
  saved results are keyed by the full model input, so slot, tone and forecast each get their own answer.
- **AI quality is measured** with `src/dev/evalAdjust.ts` (dev-only, not bundled): run it after prompt
  or rule changes and compare flags.
- **Own data via workarounds, not official integrations** ([docs/integrations-plan.md](docs/integrations-plan.md)):
  Garmin through the user's personal API key and a relay (Garmin blocks browser calls: CORS `403`);
  Strava listed as not available (its API Policy forbids using Strava data with AI, even with consent).
  Provider names as plain text with a "not affiliated" note, no logos (hackathon rule).
- **Data source** (`src/data/source.ts`): demo by default, or an import saved in this browser only
  (localStorage, validated with the demo schema). Imports carry `anchorDate` and are re-dated so day 0
  is today (`src/data/rebase.ts`); "last night" values only count if they are from today. Views read
  `activeData.value` once; `App.vue` re-mounts the page when the source changes.
- **Hosted on Vercel** (free Hobby plan: static site + `/api` functions, no card), project `pocketpacer`,
  GitHub-connected (pushes to `main` deploy to production). A relay on Firebase would need the paid Blaze
  plan. Deploy with the CLI only from a clean checkout so `.env*` and `garmin-raw/` are never uploaded.
- **Android app** is a separate repo, [Kondors/PocketPacer-Android](https://github.com/Kondors/PocketPacer-Android)
  (Kotlin + Compose, Firebase AI Logic on-device first). Its signed release APK supports consented cloud
  fallback through reCAPTCHA Enterprise App Check (release build; debug provider only in development), so
  judges can test both paths in the APK as well as on the website.

## Stack
- Vue 3 + Vite + TypeScript, Tailwind CSS v4, Vue Router, Zod. Hosted on Vercel; the old Firebase
  Hosting site is a fallback.
- Firebase: AI Logic (Gemini Developer API backend) and App Check (reCAPTCHA Enterprise), both in use.
  Authentication and Firestore are not enabled: check-ins and AI answers stay in the browser (localStorage).
  Saving them across devices is a possible later step, not a current feature.
- Mobile-first, dark UI, accent colour `#C8F55A` (Tailwind token `accent`).
- Firebase project: `pocketpacer-b4e48`. Live: https://pocketpacer.vercel.app (old: https://pocketpacer-b4e48.web.app,
  still Milestone 1).

## Milestones
1. [x] Firebase project setup, App Check, hosting, "hello world" AI call (on-device + cloud fallback).
   - [x] Verify the live site on a phone (cloud path with reCAPTCHA Enterprise in production).
2. [ ] "Today's run" inputs, split into small steps:
   - [x] Demo data: anonymised Garmin export in `src/data/demo.json` (see `docs/garmin-data.md`).
   - [x] 2a. Demo data loader (Zod-validated, relative days mapped onto today) + "Data" page to browse
     activities, sleep, HRV and daily wellness.
   - [x] 2b. Today's planned session: single-day rule-based plan from recent history (no multi-week plans).
   - [x] 2c. Weather: Open-Meteo forecast for the planned run hour, selectable city (Amsterdam default), shown on the
     plan card and passed to the AI (`src/data/weather.ts`).
   - [x] 2d. "How do you feel?" check-in (great / ok / tired / sore), in `AdjustCard.vue`. Not yet saved to Firestore.
   - [x] 2e. "Today's run" screen combining 2b–2d, replacing the test AI card.
   - [ ] 2f. Warm up the on-device model on the first user click (first call ~10 s cold, ~1.5 s warm
     on an M1 8 GB).
   - [ ] 2g. Implement morning/midday/evening alternatives and timing constraints from `docs/workout-timing.md`.
3. [x] AI adjustment with JSON validation and safety rules. Verified on-device (Gemini Nano) and in the
   cloud (`gemini-3.5-flash-lite`, forced with `allowCloud: 'cloud-only'` in a dev test).
4. [x] History charts: "Trends" tab on the Data page (weekly distance, weekly training load, sleep,
   HRV with baseline, resting HR, VO2 max).
5. [x] README: setup, how Firebase AI Logic is used, demo-mode instructions, license.
6. [ ] Deploy the current version. Replaced by milestone 8 (hosting moves to Vercel); the old Firebase
   Hosting site still runs Milestone 1.
7. [x] "Connect your data" (plan and reasoning: [docs/integrations-plan.md](docs/integrations-plan.md)):
   - [x] 7a. Switchable data source (demo or imported) for Today, Data and the AI step (`src/data/source.ts`).
   - [x] 7b. Shared Garmin conversion + anonymisation (`src/data/garminConvert.ts`), used by the browser import
     and `scripts/garmin-anonymise.mjs` (reproduces the pre-alteration `demo.json` byte for byte).
   - [x] 7c. Connect page (`/connect`): Demo (default), Garmin (personal API key workaround), Strava (not available:
     its API terms forbid AI processing). Plain names, no logos, "not affiliated / no official integration" note.
   - [x] 7d. Garmin import via `/api/garmin/...` (`src/data/garminFetch.ts`): Vite dev-server proxy locally; key
     kept in memory only. Verified with a real key by the owner (2026-11-22).
8. [x] Move hosting to Vercel (same plan doc):
   - [x] 8a. `vercel.json` + `api/garmin.ts` relay (Garmin paths only, own-origin only, no key storage or logs).
     Unit-tested; routing confirmed live (2026-11-29).
   - [x] 8b. Owner: Vercel account + login, the seven `VITE_*` env vars (production), and
     `pocketpacer.vercel.app` added to the reCAPTCHA Enterprise key's domains.
   - [x] 8c. Deployed to https://pocketpacer.vercel.app and README/Stack updated. Verified live by the owner
     (2026-11-29): cloud AI with App Check, on-device AI in desktop Chrome, and a real-key Garmin import.

Keep this checklist up to date as milestones are completed.

## Gotchas learned
- **Env files:** Firebase web config goes in `.env.local`. The App Check debug token goes **only** in
  `.env.development.local` (loaded by `npm run dev`, never by `vite build`). Both are gitignored.
- **Never alias `import.meta.env`** (e.g. `const env = import.meta.env`). Vite then inlines *every*
  env value into the production bundle. Always read `import.meta.env.VITE_X` directly. After a build,
  check that no token is in `dist/`.
- Each developer registers their **own** App Check debug token (Firebase console > App Check > Apps >
  Manage debug tokens).
- On-device model: desktop Chrome 139+ only (no mobile browsers), needs **~22 GB free disk**. With less,
  `availability()` says `downloading` but nothing downloads. `initializeDeviceModel()` must be
  triggered by a user click. Chrome wants an explicit output language (`en`).
- **Gemini Nano is small:** it misreads raw numbers and flips directions (e.g. "HRV and resting HR are
  both low"). Give it statements with the verdict included, worked examples and narrow limits, and check
  its answers in code. The SDK exposes no on-device temperature, so answers vary between runs.
- A hung on-device call can block forever: model calls have a 60 s timeout.
- `@grpc/grpc-js` (via Firestore, Node-only, not in the browser bundle) is forced to a patched version
  with `overrides` in `package.json`; `npm audit` is clean. Drop the override once Firebase ships a fixed
  version. Never run `npm audit fix --force` (it downgrades Firebase to v9, which has no AI Logic).
- Headless Chrome (`--headless=new`) has a ~500 px minimum window width: phone-width screenshots need
  an iframe wrapper. It has no on-device model, but the cloud path works there (the dev server supplies
  the App Check debug token); with `--virtual-time-budget` the measured model times are meaningless.

## Commands
- `npm run dev`: local dev server (http://localhost:5173)
- `npm run build`: type-check + production build to `dist/`
- `node --experimental-strip-types --test tests/timing.test.ts tests/rebase.test.ts tests/relay.test.ts tests/weekly.test.ts tests/weather-location.test.ts`: unit
  tests (Node 22; pass the files, not the folder)
- `npx firebase-tools@latest deploy --only hosting`: deploy (after `firebase login`)
- `node --env-file=.env.garmin.local scripts/garmin-export.mjs && node --experimental-strip-types scripts/garmin-anonymise.mjs && node scripts/demo-alter.mjs && node scripts/demo-story.mjs`:
  refresh the demo data from your own Garmin account (key in gitignored `.env.garmin.local`), then alter it
  and shape "today"
- AI evaluation (dev server, desktop Chrome console):
  `const { runEval } = await import('/src/dev/evalAdjust.ts'); const r = await runEval({ days: 6 }); console.table(r.rows)`
  (add `allowCloud: 'cloud-only'` to test the cloud model)
