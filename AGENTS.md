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
- After edits, add a dated entry to the work log below with the files changed, validation performed,
  completed tasks, and remaining work. Never include secrets or token values in tracking notes.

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
   (great / ok / tired / sore).
2. The AI adjusts the planned session (distance, pace or effort, workout type) with a one-sentence reason.
   Show morning, midday and evening alternatives, highlighting the current local slot. Prefer hard
   sessions in the morning and easier activity after work; follow [workout timing requirements](docs/workout-timing.md).
3. History screen with 2–3 basic charts (weekly distance, sleep, load).

**Do not build:** multi-week plan generation, watch sync, social features, multiple watch brands.

## Data
- **Recommendation baseline:** the working Data page and Trends charts are the starting point,
  using the validated loader in `src/data/demo.ts`. Build recommendation inputs from this same
  dataset, with consistent units and explicitly labelled time windows (calendar weeks versus
  rolling periods). Next implement the deterministic single-day plan (2b), then the remaining
  inputs and bounded Firebase AI Logic adjustment; the displayed history is already available.
- **Demo mode (default):** bundled, anonymised sample JSON (from our own Garmin accounts). Judges use this.
- **Optional:** our own data via the Garmin Connect Personal API (personal use, read-only). The key is
  exchanged for a 24h access token (no refresh). Keep it as a local dev script that writes the JSON;
  never ship the key.
- **Weather:** Open-Meteo (free, no key), forecast for the planned run hour.

## AI design
- Model returns strict JSON: `{ session_type, distance_km, target_pace_or_effort, reason }`.
  Validate it (Zod); if invalid, retry once, then fall back to the original plan.
- Hard-coded safety rules applied **after** the AI and never overridden by it: never increase today's
  distance above the plan, cap weekly increase at ~10%, always allow "rest day".
- Only send summarised, non-identifying values to the cloud.
- Show in the UI whether the result came from on-device or cloud.
- **Cloud is opt-in:** without consent use `InferenceMode.ONLY_ON_DEVICE`; after consent use
  `PREFER_ON_DEVICE`. If declined, show the plan without AI (safety rules only).

## Stack
- Vue 3 + Vite + TypeScript, Tailwind CSS v4, Vue Router, Zod. Firebase Hosting.
- Firebase: AI Logic (Gemini Developer API backend), App Check (reCAPTCHA Enterprise),
  Authentication (anonymous), Firestore for saving check-ins and results.
- Mobile-first, dark UI, accent colour `#C8F55A` (Tailwind token `accent`).
- Firebase project: `pocketpacer-b4e48`. Live: https://pocketpacer-b4e48.web.app

## Milestones
1. [x] Firebase project setup, App Check, hosting, "hello world" AI call (on-device + cloud fallback).
   - [x] Verify the live site on a phone (cloud path with reCAPTCHA Enterprise in production).
2. [ ] "Today's run" inputs, split into small steps:
   - [x] Demo data: anonymised Garmin export in `src/data/demo.json` (see `docs/garmin-data.md`).
   - [x] 2a. Demo data loader (Zod-validated, relative days mapped onto today) + "Data" page to browse
     activities, sleep, HRV and daily wellness.
   - [ ] 2b. Today's planned session: single-day rule-based plan from recent history (no multi-week plans).
   - [ ] 2c. Weather: Open-Meteo forecast for the planned run hour, fixed demo city (Amsterdam).
   - [ ] 2d. "How do you feel?" check-in (great / ok / tired / sore).
   - [ ] 2e. "Today's run" screen combining 2b–2d, replacing the test AI card.
   - [ ] 2f. Warm up the on-device model on the first user click (first call ~10 s cold, ~1.5 s warm
     on an M1 8 GB).
   - [ ] 2g. Implement morning/midday/evening alternatives and timing constraints from `docs/workout-timing.md`.
3. [ ] AI adjustment with JSON validation and safety rules.
4. [x] History charts: "Trends" tab on the Data page (weekly distance, weekly training load, sleep,
   HRV with baseline, resting HR, VO2 max).
5. [ ] README: setup, how Firebase AI Logic is used, demo-mode instructions, license.

Keep this checklist up to date as milestones are completed.

## Work log

### 2026-11-21 — Local setup and tracking
- [x] Cloned the repository into `PocketPacer/` and verified `origin` points to
  `https://github.com/daaaaaavis/PocketPacer.git`.
- [x] Verified Node 26.12.0 meets the Node 22+ requirement, installed dependencies, and ran
  `npm run build` successfully during setup. Confirmed `.env.local` is Git-ignored.
- [x] Confirmed access to the `pocketpacer-b4e48` Firebase project.
- [x] Added the session workflow and this work log to `AGENTS.md`, plus a startup pointer in
  `../AGENTS.md`. Documentation validation: reviewed the changes and ran `git diff --check`.
- [x] Updated the Git workflow in `AGENTS.md` to allow working and pushing directly on `main`,
  per the project owner's instruction. Validation: reviewed the documentation diff and ran
  `git diff --check`.
- [x] Live-site cloud testing on a phone verified by another developer, recorded in `origin/main`
  commit `b0949ec` ("Mark live-site phone check as done"). Synced that commit into the tracking
  branch while preserving the local tracking edits; reviewed the merged file and ran
  `git diff --check`. This session did not independently repeat the live test.
- [ ] Local setup follow-up: confirm this developer's App Check debug token registration and a
  desktop Chrome test returning a sentence with a Cloud badge. This personal setup check is
  separate from the verified live-site cloud path.
- Remaining MVP work is tracked in Milestones above.

### 2026-11-21 — Commit attribution
- [x] Added the Codex co-author convention to `AGENTS.md` while retaining Kondors as the primary
  author. Validation: reviewed the documentation diff and ran `git diff --check`.

### 2026-11-21 — Garmin demo data (Claude Code)
- [x] Added `scripts/garmin-export.mjs` (Personal API, 84 days, waits and retries on the
  ~100-call rate limit) writing to gitignored `garmin-raw/`, and `scripts/garmin-anonymise.mjs`
  writing allowlisted, de-identified `src/data/demo.json` (dates as relative `day` offsets).
- [x] Documented endpoints, the demo format and removed PII in `docs/garmin-data.md`.
- Validation: export ran with 0 failed endpoints; scanned `demo.json` for name, IDs, place names,
  coordinates, URLs and real dates (no hits); confirmed key, token cache and raw data are gitignored.
- Decisions: "today's planned session" will come from our own single-day logic (no Garmin Coach
  upcoming workouts: the API doesn't expose them, and plans are our own product); weather uses a fixed
  demo city (Amsterdam proposed), not the real location.
- Remaining for Milestone 2: demo data loader in the app, today's planned session, weather,
  check-in UI, on-device warm-up.

### 2026-11-21 — Hackathon rules reference
- [x] Added `docs/hackathon-rules.md`, a source-linked summary of the official Devpost rules
  and requirements, with the review date and a separate demo-data interpretation.
- [x] Linked the reference from the session workflow and clarified that Apache is preferred by
  the hackathon, while Apache 2.0 is this project's license choice.
- Validation: compared the summary with the official pages, checked the local Markdown links,
  and ran `git diff --check`. No application code changed; MVP milestones are unchanged.

### 2026-11-21 — Time-of-day workout requirements
- [x] Added `docs/workout-timing.md` for the requested morning/midday/evening alternatives, including
  intensity limits, bedtime context, stable saved results, fallbacks and implementation acceptance criteria.
- [x] Linked the requirements in the MVP description and added an unchecked implementation task.
- Validation: checked the cited research, local links and `git diff --check`. This is a requirements
  update only; workout timing is not implemented and the MVP milestones remain incomplete.

### 2026-11-21 — Milestone 2 split + Data page (Claude Code)
- [x] Split Milestone 2 into steps 2a–2f above.
- [x] 2a: `src/data/demo.ts` (Zod schema for `demo.json`, `dayToDate()` maps relative days onto
  today), `src/lib/format.ts`, new `/data` route (lazy-loaded) with tabs Activities / Sleep /
  Recovery / Daily (`src/views/DataView.vue`, `src/components/data/*`), and Today/Data nav in `App.vue`.
- [x] Fixed the anonymiser to keep repeat counts of planned-workout repeat steps
  (`REPEAT_UNTIL_STEPS_CMPLT`: `durationValue` = step to jump back to, `targetValue` = repeats).
- Validation: `npm run build` passes; checked all four tabs and an expanded workout in Chrome at
  phone width with real data, with no console errors and no horizontal scroll.
- Next: 2b (today's planned session).

### 2026-11-21 — Trend charts, Milestone 4 (Claude Code)
- [x] Added a "Trends" tab (default) to `/data` with six charts: weekly running distance and weekly
  training load (calendar weeks; current week marked "so far"), sleep (nights + 7-day average +
  sleep need), HRV with baseline band, resting HR (+ 7-day average), and VO2 max.
- [x] Hand-built SVG chart with no new dependency (`src/components/charts/TimeChart.vue`, `ChartCard.vue`):
  one y-axis, hover/keyboard crosshair tooltip (arrow keys), legend for multi-series charts,
  "Show table" view per chart, and axis labels that drop out when they don't fit. Data prep is in `src/lib/trends.ts`.
- [x] The "Weekly distance" summary tile now uses the same definition as the chart (average over
  full calendar weeks).
- Validation: `npm run build` passes; screenshots at 390 px width (iframe in headless Chrome)
  show no clipping; tooltips checked by pointer and keyboard; no console errors.
- Gotcha: headless Chrome (`--headless=new`) has a ~500 px minimum window width, so phone-width
  screenshots need an iframe wrapper.
- Merged with the teammate's workout-timing task (kept as 2g in the Milestone 2 split).

### 2026-11-21 — Pointer cursor (Claude Code)
- [x] Restored the pointer cursor globally in `src/style.css` (Tailwind v4 dropped it): enabled
  buttons, `role="button"`, tabs and `<summary>`; disabled buttons show `not-allowed`.
- Validation: `npm run build`; checked computed cursors in Chrome on tabs, nav links, activity
  cards, "Show table" and the Today button.

### 2026-11-21 — Recommendation baseline confirmed
- [x] The project owner confirmed the base data is available in the working website and designated
  it as the starting point for recommendations. Recorded this baseline in the Data section above.
- Validation: inspected `src/data/demo.ts`, `src/views/DataView.vue` and `src/lib/trends.ts` against
  baseline commit `e93fbb2`; ran `git diff --check`. Website availability is user-confirmed;
  this session did not independently repeat browser tests.
- Remaining: Milestone 2b onward and Milestone 3. No recommendation behavior was implemented here.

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
- `npm audit` flags `@grpc/grpc-js` via Firestore: Node-only, not in the browser bundle. Don't run
  `npm audit fix --force` (it downgrades Firebase to v9, which has no AI Logic).

## Commands
- `npm run dev`: local dev server (http://localhost:5173)
- `npm run build`: type-check + production build to `dist/`
- `npx firebase-tools@latest deploy --only hosting`: deploy (after `firebase login`)
