# Pocket Pacer: hackathon MVP (web first)

Entry for the **#BuildHybridAI 2026** Devpost hackathon (Google/Firebase).
**Deadline: Nov 30, 2026, 2:00 pm PST.** Keep scope small and working.
Built by two developers, one using Claude Code and one using Codex. This file is the shared
source of truth for both (`CLAUDE.md` just imports it). **Ask before adding scope.**

## Hard requirements (from the rules)
- AI runs through **Firebase AI Logic** at runtime with **hybrid inference**
  (Gemini Nano on-device in Chrome when available, cloud Gemini fallback).
- **Firebase App Check** required (debug tokens OK for the submission).
- **Public** GitHub repo with **Apache 2.0** license. The repo is private until submission:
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
3. History screen with 2–3 basic charts (weekly distance, sleep, load).

**Do not build:** multi-week plan generation, watch sync, social features, multiple watch brands.

## Data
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
   - [ ] Verify the live site on a phone (cloud path with reCAPTCHA Enterprise in production).
2. [ ] Demo data loader + "Today's run" screen with check-in and weather. Warm up the on-device model
   when the screen opens (first call ~10 s cold, ~1.5 s warm on an M1 8 GB).
3. [ ] AI adjustment with JSON validation and safety rules.
4. [ ] History charts.
5. [ ] README: setup, how Firebase AI Logic is used, demo-mode instructions, license.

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
- `npm audit` flags `@grpc/grpc-js` via Firestore: Node-only, not in the browser bundle. Don't run
  `npm audit fix --force` (it downgrades Firebase to v9, which has no AI Logic).

## Commands
- `npm run dev`: local dev server (http://localhost:5173)
- `npm run build`: type-check + production build to `dist/`
- `npx firebase-tools@latest deploy --only hosting`: deploy (after `firebase login`)
