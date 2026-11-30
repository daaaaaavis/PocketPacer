# Pocket Pacer

Adjusts today's planned run to your training, recovery, the weather and how you feel, using
**Firebase AI Logic hybrid inference**: Gemini Nano on-device in Chrome when available, cloud Gemini
as an opt-in fallback.

Built for the #BuildHybridAI 2026 hackathon. **Live:** https://pocketpacer.vercel.app

A native Android version (Kotlin + Jetpack Compose, Gemini Nano through Firebase AI Logic on Android)
lives in a separate repository: [PocketPacer-Android](https://github.com/Kondors/PocketPacer-Android).

## #BuildHybridAI 2026

| | |
|---|---|
| **Platforms** | Web (desktop Chrome: Gemini Nano on-device; any browser: cloud fallback) and native Android (Gemini Nano on supported phones) |
| **Live web app** | https://pocketpacer.vercel.app (demo mode, no account) |
| **Android** | [Source](https://github.com/Kondors/PocketPacer-Android) · [APK on Releases](https://github.com/Kondors/PocketPacer-Android/releases) |
| **Demo video** | [Watch the submitted demo](https://youtu.be/bhYYbBrzgdQ) |
| **Submission** | [Pocket Pacer on Devpost](https://devpost.com/software/pocketpacer) · Public source repository |
| **Team** | [@daaaaaavis](https://github.com/daaaaaavis) (web) and [@Kondors](https://github.com/Kondors) (Android) |

**Built during the contest.** All code was written during the submission period: the web app from
November 21, 2026 and the Android app from November 22. There is no earlier Pocket Pacer code. Not ours:
open-source libraries (Vue, Firebase SDKs, Zod, Tailwind, Jetpack Compose), the Open-Meteo weather API,
Natural Earth map data for the logo outline, and the demo data, which comes from one team member's own
Garmin watch (anonymised, values altered). We used AI coding assistants (Claude Code and Codex) while
building it; [docs/worklog.md](docs/worklog.md) records each step and how it was checked.

**For judges.** Start on the live site in desktop Chrome (139+) for on-device answers, or on a phone and
allow cloud AI when asked. Cloud answers use the free Gemini tier and may be rate-limited at busy times;
on-device answers don't depend on it. The demo is re-dated so "today" is always the last day of the
sample data, with normal recovery and a 7–14.5 km run planned, so the check-in changes the answer: Great
keeps the run, Tired shortens it, Sore halves it or rests, and a note like "only 30 minutes" sets the
distance.

## Try it (no account needed)

The app runs in **demo mode** by default, on 12 weeks of sample data derived from a real runner's watch
(anonymised, with the health values altered), so you don't need a Garmin account or any login.

1. Open the live site, or run it locally (see [Setup](#setup)).
2. **Today** shows the planned session, computed from the training history, with the reasons and the
   key recovery numbers.
3. Pick how you feel (Great / OK / Tired / Sore). Optionally add a note such as "only have 30 minutes" or
   "left calf feels tight".
4. Tap **Adjust with AI**. The adjusted session appears with a one-sentence reason and a badge showing
   whether it ran **On-device** or in the **Cloud**. When running locally (`npm run dev`), a debug
   section also shows exactly what the model saw and answered.
5. On a planned rest day, a note like "I want to run today" can unlock a short optional run when recovery
   allows it; otherwise the app says why not, and **Run anyway** offers a short easy run as your own choice.
6. **Data** shows the history behind it: trend charts plus activities, sleep, recovery and daily stats.
7. **Options** (top right) sets the AI's tone and the weather city. The choices are **Supportive**,
   **Matter-of-fact**, **Firm** and **Cheeky (Explicit)**, matching Android. Tone changes wording,
   not workout limits.

For on-device AI, use desktop Chrome 139+ on supported hardware (see [On-device AI](#on-device-ai-optional)).
On phones and other browsers the app asks before using cloud AI.

## How it decides

```
training history ──► base plan (rules) ──► limits (rules) ──► AI chooses within limits ──► safety rules ──► today's run
check-in, note, weather ─────────────────────┘                       ▲
recovery (HRV, sleep, resting HR) ── statements with verdicts ───────┘
```

1. **Base plan, no AI** (`src/plan/basePlan.ts`): a single-day session from recent training. Examples:
   easy after a hard day, a long run at the weekend, quality work after 3+ easy days. Distance follows a
   weekly target based on your usual week (median of the last 4), capped at +10%; after a much lighter
   week (illness, travel) it eases back in at 75%. Heart-rate targets use your own zones; pace targets
   come from your own pace-to-heart-rate trend.
2. **Limits, no AI** (`src/plan/options.ts`): readiness (good / somewhat reduced / poor) comes from the
   recovery signals and check-in, and decides the allowed session types and distance range.
3. **The AI chooses** the session type, exact distance and reason within those limits. It also reads the
   free-text note, which rules can't: time limits become distances, and the note is classified
   (time limit, tightness, illness or pain, wants more).
4. **Safety rules run after the AI and always win** (`src/plan/safety.ts`): never longer than planned,
   weekly volume capped at about 10% above your usual week, never harder than planned, illness or pain
   with reduced readiness means rest, a thunderstorm forecast means rest, rest is always allowed. On a
   planned rest day the AI may only add a short easy run if you asked for one and recovery is fine.
   **Run anyway** is your own override, decided in code (never by the AI) and blocked only by a
   thunderstorm or illness/pain.

## How Firebase AI Logic is used

- **Hybrid inference** via `getGenerativeModel` with `InferenceMode`
  ([src/ai/hybrid.ts](src/ai/hybrid.ts)):
  - Without consent: `ONLY_ON_DEVICE`, so nothing leaves the device.
  - With the user's consent: `PREFER_ON_DEVICE`, so Gemini Nano runs first and cloud Gemini
    (`gemini-3.5-flash-lite`) is the fallback.
  - If the user declines, the plan is shown with the safety rules only.
- **Structured output on both paths with one JSON Schema:** `onDeviceParams.promptOptions.responseConstraint`
  on-device and `inCloudParams.generationConfig.responseJsonSchema` in the cloud. The system
  instruction goes in as an initial system prompt on-device and as `systemInstruction` in the cloud.
- **Validation** ([src/ai/adjust.ts](src/ai/adjust.ts)):
  - Every answer is checked with Zod, range checks and consistency checks. For example, the
    reason must not call a high resting heart rate "low".
  - A rejected answer gets one retry that tells the model what was wrong. After that, the app falls
    back to the plan.
  - A model call times out after 60 s.
- **Source badge:** every result shows whether it came from on-device or cloud.
- **App Check** is enforced for Firebase AI Logic: reCAPTCHA Enterprise on the web and in the Android release
  build (the signed APK works outside Google Play); debug tokens only in development.
- **Android** uses the native Firebase AI Logic SDK: Gemini Nano on-device first, and with consent a
  cloud attempt if the on-device answer fails (see the Android repo's README).

Designed for a small on-device model: it never sees raw watch data. Code turns the numbers into short
statements with the verdict included ("HRV 50 ms is BELOW the personal baseline of 55–76 ms"), sets the
limits, and gives worked examples. A dev-only evaluation script
([src/dev/evalAdjust.ts](src/dev/evalAdjust.ts)) runs dozens of cases through the real model and flags
answers that don't make sense.

## Privacy

- **Only summaries go to the model:** no raw Garmin data, names, IDs or locations. Cloud AI is used
  only after explicit consent.
- **Anonymised demo data:** names, IDs, GPS, place names, real dates, weight and age are removed by an
  allowlist ([docs/garmin-data.md](docs/garmin-data.md)).
- **Weather location:** The latest activity city is used when explicitly present;
  the anonymised demo has no locations, so Amsterdam is the fallback. A saved selection
  takes precedence. Under **Options** (top right) you can search for a town or city
  as you type; the app does not request device location. Search text and selected city
  coordinates are sent to [Open-Meteo](https://open-meteo.com); the AI receives the forecast without the
  location name or coordinates. The choice and forecast cache stay in your browser.
- **Saved AI answers** stay in your browser (localStorage).

## Setup

Requirements: Node 24 (Node 22 works, with engine warnings from the Firebase SDK) and a Firebase project.

1. In the Firebase console:
   - Add a **Web app** and copy its config.
   - **AI Logic**: get started with the **Gemini Developer API**.
   - **App Check**: register the web app with **reCAPTCHA Enterprise** and copy the site key.
2. `cp .env.example .env.local` and fill in the values. `.env.local` is gitignored.
3. `npm install && npm run dev` (http://localhost:5173)
4. Open the browser console, copy the `AppCheck debug token`, and add it in
   Firebase console > App Check > Apps > **Manage debug tokens**. Put it in
   `.env.development.local` as `VITE_APPCHECK_DEBUG_TOKEN` (only the dev server loads that file, so it
   never ends up in a production build).

### On-device AI (optional)

Desktop Chrome 139+ on supported hardware, with about 22 GB of free disk space for the model download.
Check with `await LanguageModel.availability()` in the DevTools console. If `LanguageModel` is
undefined, enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart Chrome. The
app offers the model download when Chrome reports it as downloadable.

### Your own Garmin data (optional, developers only)

The demo data was produced by local scripts using the read-only Garmin Connect Personal API. Put your
key in `.env.garmin.local` (gitignored) as `GARMIN_API_KEY=...`, then:

```sh
node --env-file=.env.garmin.local scripts/garmin-export.mjs   # raw data into gitignored garmin-raw/
node --experimental-strip-types scripts/garmin-anonymise.mjs # anonymised src/data/demo.json
node scripts/demo-alter.mjs                                   # alter the health values (once)
node scripts/demo-story.mjs                                   # shape "today" for the demo (once)
```

Check the output before committing it (see [docs/garmin-data.md](docs/garmin-data.md)).

## Deploy

The live site runs on Vercel: the static build plus `api/garmin.ts`, a small relay that forwards only the
Garmin endpoints the import uses (Garmin blocks direct browser calls). `vercel.json` routes
`/api/garmin/...` to the relay and everything else to `index.html`.

```sh
npx vercel login
npx vercel link                 # once per checkout
npx vercel deploy --prod        # deploy from a clean checkout (no .env files or garmin-raw/)
```

Set the `VITE_FIREBASE_*` and `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` values from `.env.example` as
environment variables in the Vercel project. Never add the App Check debug token. Add the production
domain to the reCAPTCHA Enterprise key's allowed domains, or App Check (and cloud AI) fails there.
In Google Cloud > Credentials, restrict the browser API key to your domains (and `localhost:5173`) and to
the Firebase AI Logic, Firebase App Check and Firebase Installations APIs. Enforce App Check for
Firebase AI Logic in the Firebase console. The GitHub repository is connected, so pushes to `main` also
deploy to production.

Firebase Hosting (`npm run build && npx firebase-tools@latest deploy --only hosting`) still works for
everything except the Garmin import, which needs the relay.

## Project structure

| Path | What |
|---|---|
| `src/plan/` | Base plan, readiness limits, recovery signals, safety rules (no AI) |
| `src/ai/` | Firebase AI Logic hybrid calls, the AI adjustment, saved results, consent |
| `src/data/` | Demo data loader (Zod-validated), Open-Meteo weather |
| `src/components/`, `src/views/` | Today and Data screens, charts |
| `src/dev/evalAdjust.ts` | Dev-only evaluation of the AI adjustment (not in the bundle) |
| `scripts/` | Garmin export and anonymiser (local only) |
| `docs/` | Data reference, hackathon rules summary, workout-timing requirements, work log |

## License

Copyright 2026 Pocket Pacer contributors. Licensed under the [Apache License 2.0](LICENSE); see also
[NOTICE](NOTICE). The demo data in `src/data/demo.json` is covered by the same license.

Provider names (Garmin, Strava) are trademarks of their owners and are used only to describe compatibility;
Pocket Pacer is not affiliated with or endorsed by them.
