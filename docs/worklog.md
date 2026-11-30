# Pocket Pacer work log

Dated record of what was done, how it was validated and what remained, newest at the bottom.
Read it only when you need history: current rules, decisions and milestones live in
[AGENTS.md](../AGENTS.md). Never include secrets or token values here.

## 2026-11-21 — Local setup and tracking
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

## 2026-11-21 — Commit attribution
- [x] Added the Codex co-author convention to `AGENTS.md` while retaining Kondors as the primary
  author. Validation: reviewed the documentation diff and ran `git diff --check`.

## 2026-11-21 — Garmin demo data (Claude Code)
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

## 2026-11-21 — Hackathon rules reference
- [x] Added `docs/hackathon-rules.md`, a source-linked summary of the official Devpost rules
  and requirements, with the review date and a separate demo-data interpretation.
- [x] Linked the reference from the session workflow and clarified that Apache is preferred by
  the hackathon, while Apache 2.0 is this project's license choice.
- Validation: compared the summary with the official pages, checked the local Markdown links,
  and ran `git diff --check`. No application code changed; MVP milestones are unchanged.

## 2026-11-21 — Time-of-day workout requirements
- [x] Added `docs/workout-timing.md` for the requested morning/midday/evening alternatives, including
  intensity limits, bedtime context, stable saved results, fallbacks and implementation acceptance criteria.
- [x] Linked the requirements in the MVP description and added an unchecked implementation task.
- Validation: checked the cited research, local links and `git diff --check`. This is a requirements
  update only; workout timing is not implemented and the MVP milestones remain incomplete.

## 2026-11-21 — Milestone 2 split + Data page (Claude Code)
- [x] Split Milestone 2 into steps 2a–2f above.
- [x] 2a: `src/data/demo.ts` (Zod schema for `demo.json`, `dayToDate()` maps relative days onto
  today), `src/lib/format.ts`, new `/data` route (lazy-loaded) with tabs Activities / Sleep /
  Recovery / Daily (`src/views/DataView.vue`, `src/components/data/*`), and Today/Data nav in `App.vue`.
- [x] Fixed the anonymiser to keep repeat counts of planned-workout repeat steps
  (`REPEAT_UNTIL_STEPS_CMPLT`: `durationValue` = step to jump back to, `targetValue` = repeats).
- Validation: `npm run build` passes; checked all four tabs and an expanded workout in Chrome at
  phone width with real data, with no console errors and no horizontal scroll.
- Next: 2b (today's planned session).

## 2026-11-21 — Trend charts, Milestone 4 (Claude Code)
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

## 2026-11-21 — Pointer cursor (Claude Code)
- [x] Restored the pointer cursor globally in `src/style.css` (Tailwind v4 dropped it): enabled
  buttons, `role="button"`, tabs and `<summary>`; disabled buttons show `not-allowed`.
- Validation: `npm run build`; checked computed cursors in Chrome on tabs, nav links, activity
  cards, "Show table" and the Today button.

## 2026-11-21 — Recommendation baseline confirmed
- [x] The project owner confirmed the base data is available in the working website and designated
  it as the starting point for recommendations. Recorded this baseline in the Data section above.
- Validation: inspected `src/data/demo.ts`, `src/views/DataView.vue` and `src/lib/trends.ts` against
  baseline commit `e93fbb2`; ran `git diff --check`. Website availability is user-confirmed;
  this session did not independently repeat browser tests.
- Remaining: Milestone 2b onward and Milestone 3. No recommendation behavior was implemented here.

## 2026-11-21 — 2b: today's planned session (Claude Code)
- [x] `src/plan/basePlan.ts`: deterministic single-day plan, `planToday(data, asOfDay)` plus
  `computeStats()` (fixed-formula history and recovery facts for the AI step). No AI, no multi-week plans.
  - Weekly target = max(4-week avg, last full week), capped at last full week + 10% (min 10 km).
  - Session rules, first match wins: already ran today → rest; < 3 km left of the weekly target →
    rest; 3+ run days in a row → rest; hard session yesterday → easy; weekend and no long run for
    6+ days → long; 3+ days since a hard session → quality (strides, or tempo if strides were done in
    the last 10 days); otherwise easy. Distance is capped by what's left of the weekly target.
  - "Hard" = Garmin training-effect label tempo or harder, or aerobic TE ≥ 3.5 / anaerobic ≥ 2.
  - Targets come from the user's own HR zones and recent paces (`null` + effort in words when missing).
    `intensity` (rest/easy/moderate/hard) is there for the timing policy (2g).
  - Recovery signals (HRV vs baseline, sleep vs need, resting HR vs 28-day avg) are computed but do
    **not** change the base plan; reacting to them is the AI's job (Milestone 3).
- [x] `src/components/PlanCard.vue` on the Today screen: session, HR zone/bpm, pace, steps, "why"
  rule trace, and key facts with markers for values outside the usual range.
- Validation: `npm run build`; replayed `planToday` for each of the last 56 days in the browser
  (sensible mix of rest/easy/strides/tempo/long; rests mostly from runs already done or weekly
  target reached); phone-width screenshot of the Today screen. Demo today: long run 15 km, zone 2.
- Note: the demo JSON is now in the main bundle (Today needs it; ~+40 KB gzipped).
- Next: 2c (weather).

## 2026-11-21 — Milestone 3: AI adjustment (Claude Code)
- [x] `src/ai/hybrid.ts` `generateStructured()`: one plain JSON Schema for both paths (on-device
  `onDeviceParams.promptOptions.responseConstraint`, cloud `inCloudParams.generationConfig.responseJsonSchema`);
  system instruction via `createOptions.initialPrompts` on-device and `systemInstruction` in the cloud.
  Cloud model `gemini-3.5-flash-lite` (documented hybrid default; `inCloudParams` requires a model).
- [x] `src/ai/adjust.ts`: the model never sees raw Garmin data. Input = planned session + check-in
  sentence + `recovery_concerns` / `recovery_normal` (statements with the verdict already in them,
  from `src/plan/signals.ts`) + one training line + `limits`. Output = the AGENTS contract
  `{ session_type, distance_km, target_pace_or_effort, reason }`. Zod validation plus a consistency
  check (a km number in the reason must match `distance_km`), one retry, then fallback to the plan.
- [x] `src/plan/safety.ts`: limits computed in code and enforced after the AI: never longer than
  planned or the weekly cap, never a harder type, "sore" or 2+ recovery concerns → rest or easy at
  ≤ half the plan, "tired" → no tempo/strides, < 2 km → rest, distances only rounded down.
  Zone/bpm/pace targets always come from code (`targetsByType`), never from the model.
- [x] Pace targets now follow the HR target via a per-user pace-HR fit (`fitPaceModel`: grade-adjusted
  pace vs avg HR, runs ≥ 3 km, last 8 weeks; demo: −2.9 s/km per bpm, r² 0.50). Easy/long/strides = zone 2
  (was zone 1–2) with pace for its upper half; tempo = mid zone 3 to mid zone 4. Marked "≈ / estimate" when
  the HR target is outside the HRs actually run. Replaces paces taken from runs *named* "Easy Run" (run at zone 4).
- [x] Today screen: Before AI (`PlanCard`), check-in + button (`AdjustCard`), After AI with a debug view
  (`AfterAiCard`: plan → AI proposal → after safety, rejected attempts, raw answers, input, system prompt).
  Removed the Milestone 1 test card `AiCheckCard.vue`.
- Validation: `npm run build`; safety rules checked with forced bad proposals (22 km, tempo, 1 km);
  on-device runs for no check-in / great / tired / sore today (all → easy 7.5 km, 4–6 s warm, 17 s cold,
  valid first attempt). Known weakness: on a day with no concerns Nano still shortened the run
  (strides 10 → easy 5) and wording is sometimes off; decide whether code should also enforce
  "keep the plan" when nothing is wrong. Cloud path not tested this session.

## 2026-11-21 — AI as option picker, saved results, desktop layout (Claude Code)
- [x] Every case goes through the model (project owner's decision), including rest days. Code
  computes 1–4 options from readiness (`src/plan/options.ts`: good = keep / slightly shorter;
  mild = shorter / easier / rest; poor = easy at half / short easy / rest). The model answers
  `{ option, reason }` (enum of option ids) with 3 worked examples in the prompt; code maps it onto the
  AGENTS contract `{ session_type, distance_km, target_pace_or_effort, reason }`.
- [x] Consistency checks on the reason: km must match the option (or the original plan), and the
  direction of HRV / resting HR must match the facts, checked per clause.
- [x] 60 s timeout on the model call (a hung on-device call froze the UI); fallback to the plan.
- [x] Saved results (`src/ai/resultCache.ts`, localStorage, keyed by a hash of the model input +
  system prompt): switching check-ins shows the saved answer, "Regenerate" forces a new one, and a
  "Compare check-ins" card lists all saved answers. Not in Firestore yet.
- [x] Desktop layout: app width `lg:max-w-6xl`; Today in two columns; Data tiles in one row, trend
  charts and activity/sleep lists two per row. Loading spinner in the After AI block.
- [x] `src/dev/evalAdjust.ts`: dev-only evaluation (not bundled). It runs past days × check-ins through
  the model and flags nonsense. Run 1 (32 cases, on-device, ~4 s each): 0 "cut on a good day",
  check-in always mentioned; 2 fallbacks + 5 retries all caused by an over-broad contradiction
  regex (fixed afterwards, not yet re-run); 4× rest on a mildly reduced day; 3 reasons over 30 words.
- Validation: `npm run build`; desktop screenshots (1280 px) of Today and Data; checker unit-tested
  on the failing "OK" answer plus true contradictions.
- [x] Follow-up: Nano merged "HRV below" and "resting HR higher" into "both are low". Added a
  direction rule plus a worked example with both concerns; the retry now tells the model why its
  first answer was rejected; if the option was valid but the reason was rejected twice, the option is
  kept and code writes the reason (`reasonByCode`, shown in debug). Fallback label now says "No usable
  AI answer: plan with safety rules". Re-test today (great/ok × 3, on-device): 6/6 valid on the first
  call with the correct directions.

## 2026-11-21 — Latvia logo
- [x] Replaced `public/favicon.svg` with a stylised outline based on the owner's
  reference, using lime contour lines and the app's dark background. Updated
  `src/App.vue` and `index.html` icon URLs to refresh cached artwork.
- Validation: production build passed in the preview checkout; SVG parsing and
  Git diff checks passed here. Owner review of the rendered logo remains; other
  recommendation preview work stays local.

## 2026-11-21 — AI chooses within limits, free-text note (Claude Code)
- [x] Checkpoint before this change: commit `205f75d` (option-menu version).
- [x] `src/plan/options.ts` now returns bounds instead of a fixed menu: allowed types plus a distance
  range per readiness (good 85–100% of the plan, mild 50–85% or rest, poor 0–50% or rest). The max
  is a hard cap; the min only applies without a note. Typical choices are given as anchors. The AI
  answers `{ note_type?, session_type, distance_km, reason }`; an out-of-range answer is retried with
  feedback, then clamped in code (`clamped`).
- [x] "Anything else?" note (≤ 200 chars) is sent as `athlete_note` (information, not instructions),
  with `easy_km_in_minutes` so time limits become distances. The AI classifies the note (`note_type`:
  time_limit / muscle_tightness / illness_or_pain / wants_more / other). Code safety rule:
  illness_or_pain with reduced readiness → rest. Distances quoted from the note are allowed in the reason.
- [x] No on-device temperature control in the SDK, so the answers vary between runs; saved results
  (keyed by input incl. note + prompt) keep them stable until "Regenerate". Compare card shows model
  time per run and has a Clear button (inline confirmation).
- Validation: `npm run build`. Eval (42 on-device cases, before the illness rule): 42/42 AI answers,
  39 valid on the first call, ~6 s avg; the 30-minute note → 4 km, tight calf → easy, "want 30 km" stayed
  within limits. After the illness rule: "my head hurts a little" + tired → illness_or_pain → rest 3/3;
  "feverish" → rest; "want 30 km" → wants_more (after adding a worked example). Clear flow checked in Chrome.
- Open: full eval not re-run after the last prompt changes; cloud path still unverified.

## 2026-11-21 — Work log moved out of AGENTS.md (Claude Code)
- [x] Moved all dated work-log entries from `AGENTS.md` into this file, unchanged apart from
  heading levels, so the file read by every session stays short (project owner's request).
- [x] `AGENTS.md`: the workflow rule now points here; added a "Current decisions" section distilled
  from the log; rewrote "AI design" to match the current design (limits + note + safety rules);
  dropped the outdated "next implement 2b" line from the Data section; added gotchas (small-model
  behaviour, 60 s timeout, headless Chrome width) and commands (Garmin refresh, AI evaluation).
- Validation: `git diff --check`; checked that all 14 previous entries are present here.
# 2026-11-22 — Updated local preview

- Reset the local testing branch to the latest fetched main and preserved the prior
  preview in backup branch `backup/todays-run-preview-20261122` and a named stash.
- Added a persistent AI tone selector and time-of-day choices; midday and evening
  use an easy alternative enforced by the existing safety rules. Cached answers
  are separated by tone and selected slot. Changed `src/App.vue`,
  `src/lib/tone.ts`, `src/views/TodayView.vue`, `src/plan/timing.ts`,
  `src/components/AdjustCard.vue`, `src/ai/adjust.ts` and `src/ai/resultCache.ts`.
- Validation: production build and timing checks for morning, later slots and
  rest pass. Full bedtime, forecast, live AI tone and
  browser checks remain; timing milestone remains open. No push to main.
# 2026-11-22 — Time and check-in distance

- Updated `src/plan/timing.ts` and `src/views/TodayView.vue` so the displayed
  plan and AI bounds use cumulative time-of-day and check-in distance factors.
  Morning/midday/evening use 100%/90%/75%; great/OK/tired use 100%/85%/60%.
  Soreness and adjusted runs below 2 km result in rest. Saved comparisons use
  each check-in's own plan. Added `tests/timing.test.ts`.
- Validation: production build and timing tests pass. The factors are preview
  heuristics; full timing and weather requirements remain open. No push.


## 2026-11-22 — Weather (2c), cloud path verified, README (Claude Code)
- [x] `src/data/weather.ts`: Open-Meteo forecast for the planned run hour (usual start hour from the last
  28 days of runs, or the next full hour) in the fixed demo city Amsterdam. Requested with
  `timezone=GMT` + Unix times and matched to the local clock in the browser, so no user time zone is
  sent (checked: the request only carries coordinates and field names). Zod-validated, cached 30 min,
  labelled "cached" or "unavailable" when the network fails.
- [x] Plan card shows the forecast and warnings (heat, very cold, ice, thunderstorm, heavy rain, strong
  wind). The AI gets `weather_forecast` + `weather_warnings`; warnings open its limits (no minimum,
  rest allowed). New code safety rule: thunderstorm → rest, also in the no-AI fallback.
- [x] `adjustPlan(plan, { checkIn, note, weather }, allowCloud)`: one context object; saved results are
  keyed by it too. New `'cloud-only'` policy for testing the cloud model (app behaviour unchanged).
- [x] Planner fixes found on the way: a capped "long run" shorter than 1.2× a typical easy run becomes
  an easy run; capped distances now round down (4.3 km left had become 4.5 km).
- [x] README rewritten: demo-mode walkthrough, how the decision works, how Firebase AI Logic is used
  (modes, one schema for both paths, validation, source badge), privacy, setup, Garmin scripts, structure.
- Validation: `npm run build`. On-device eval before the storm fix (36 cases): 36/36 AI answers, 31 valid
  on the first call, ~7.5 s avg; heat handled well; thunderstorm on a good day ran 9.5 km because the limits
  had no rest option (fixed). Headless fallback check: storm → rest on both test days; mild good day keeps
  8.5–10 km. Cloud check (headless, `cloud-only`, 5 cases): all valid on the first call (great → keep
  strides 10 km, tired → easy 6, 30-minute note → easy 4, sore → rest, tired + headache → rest).
- Note: `node_modules` disappeared mid-session (not deleted by this session); reinstalled with
  `npm install` after asking. The Chrome extension disconnected after a re-login, so the post-fix
  on-device eval wasn't re-run.
- Remaining: deploy (new milestone 6), 2f warm-up, 2g time-of-day options, saving check-ins to Firestore.

## 2026-11-22 — Merged tone + time-of-day slots with weather (Claude Code)
- [x] Merged commit `9124f05` (tone selector, morning/midday/evening slots, `tests/timing.test.ts`) with the
  uncommitted weather / cloud / README work. Conflicts in `adjust.ts`, `resultCache.ts`, `AdjustCard.vue`,
  `TodayView.vue` came from two different signature changes; resolved by adding `tone` to the
  `AdjustContext` object (it reaches `response_tone` and the saved-result key), keeping the teammate's
  tone prompt line, slot picker, `planForSlot` and per-check-in comparison rows unchanged.
- [x] Forecast hour now follows the chosen slot (`slotHour` in `src/data/weather.ts`); removed the
  unused `plannedHour`.
- Validation: `npm run build`; `node --experimental-strip-types --test tests/timing.test.ts` (2/2 pass;
  passing the `tests/` folder doesn't work on Node 22); desktop screenshot of the merged Today screen.
- Open questions for the team: `planForSlot` reduces distance for the check-in (tired × 0.6) before the AI,
  whose limits reduce again for the same check-in, so it counts twice; later slots drop the HR and pace
  targets (`targetHr`/`targetPace` set to null) although the easy targets exist in `targetsByType`.

## 2026-11-22 — Time-of-day slots: check-in counted once, targets kept (Claude Code)
- [x] `planForSlot(plan, slot)` now adjusts for time of day only (morning keeps the plan; midday ×0.9 and
  evening ×0.75 as easy runs). The check-in is no longer applied here: the AI limits and safety rules
  handle it once (sore → rest or easy ≤ half, tired → no tempo/strides). Resolves the double reduction
  noted in the merge entry above.
- [x] Midday/evening easy alternatives keep the user's easy targets via the new `BasePlan.easyTarget`
  (zone 2 bpm + pace), instead of null targets. Reason text only mentions hard sessions when the plan was one.
- [x] `TodayView`: one slot plan for all check-ins; slot hint text updated. `tests/timing.test.ts` rewritten
  for the new behaviour (4 tests: distances per slot, easy later slots, kept targets, rest cases).
- Validation: `npm run build`; `node --experimental-strip-types --test tests/timing.test.ts` 4/4 pass;
  desktop screenshot shows evening "Zone 2 · 119–138 bpm, ≈ 7:03–7:29 /km".

## 2026-11-22 — Plan: "Connect your data" and hosting on Vercel (Claude Code)
- [x] Wrote `docs/integrations-plan.md` with the decisions and reasoning, agreed with the project owner:
  Garmin via the user's personal API key through a relay; Strava listed as not available (API Policy 5.3,
  5.4, 5.10 forbid AI processing of Strava data, even with consent); plain provider names with a
  "not affiliated" note and no logos; whole app moves from Firebase Hosting to Vercel (free Hobby plan,
  static site + `/api` relay) because a relay on Firebase needs the paid Blaze plan.
- [x] AGENTS.md: milestones 7 (Connect your data) and 8 (Vercel), two Current decisions entries, Stack note;
  milestone 6 marked as replaced by 8.
- Evidence: CORS preflight to the Garmin Personal API token endpoint from our origin returned `403`
  without `Access-Control-Allow-*` headers; Strava's API allows CORS (`access-control-allow-origin: *`).
  Strava terms read from strava.com/legal/api and /legal/api_policy (effective 2026-06-01).
- No code changes. Next: 7a–7d, then 8a; the owner's account and console steps are listed in 8b.
# 2026-11-22 — Selectable weather location (local test)

- Added a town/city search with optional country code, using Open-Meteo geocoding;
  selected location persists locally. Forecast caches are scoped to coordinates,
  stale requests cannot replace the latest selection, and the AI receives weather
  conditions without the selected place name or coordinates.
- Updated weather UI, privacy text and project documentation. Added a cache-isolation
  regression test. Validation: five timing/weather tests and production build pass.
  Live geocoding and browser review remain. The preview stays local on
  `feature/todays-run-preview`.
# 2026-11-22 — Compact weather card

- Updated `src/components/PlanCard.vue` to show only the city in the forecast
  card and an icon based on the selected hour's weather code. Full location
  remains in the picker. Added code-to-icon checks in `tests/weather-location.test.ts`.
- Validation: production build and timing/weather tests pass. Browser visual
  review remains; changes stay on the local preview branch.
# 2026-11-22 — Browser country for city search

- Replaced the manual country-code field with browser geolocation on the first
  city search and BigDataCloud reverse geocoding for its country. If access is
  declined or lookup fails, city search remains available worldwide. Updated
  privacy text and documentation; selected forecast location remains user-chosen.
- Validation: production build and timing/weather regression tests pass.
  Browser permission and live reverse lookup still need manual review. Local test only.
# 2026-11-22 — Browser region without location permission

- Replaced device geolocation and the reverse-geocoding request in
  `WeatherLocationPicker.vue` with the browser language's explicit region.
  Search falls back worldwide and offers a worldwide search option. No location
  permission is requested; browser region can differ from physical location.
- Updated privacy and project documentation. Validation: build and weather/timing
  tests pass; browser search remains to be reviewed. Local test branch only.
# 2026-11-22 — Restore country-code field

- Restored the separate optional country-code field for city search, per owner
  request. The app does not request device location. Other weather changes remain.
- Validation: production build and timing/weather tests pass. Local test only.
# 2026-11-22 — Activity city and compact location picker

- Added optional `weatherLocation` to the validated activity schema and select
  the latest non-future activity containing it. A saved user choice takes precedence;
  Amsterdam is labelled as a demo fallback when the anonymised history has no city.
  No existing data was de-anonymised. The city search is now inside a dropdown.
- Validation: production build and seven timing/weather tests pass, including
  latest activity and missing location cases. Real activity location ingestion and
  browser review remain; this change stays on the local test branch.


## 2026-11-22 — 7a: switchable data source (Claude Code)
- [x] `src/data/source.ts`: active data is the bundled demo (default) or an import saved in this browser
  (localStorage, validated with `TrainingDataSchema`); `saveImport`, `setSource`, `removeImport`,
  `sourceInfo` (label, import age). `App.vue` keys `<RouterView>` on the source, so pages re-mount on a switch.
- [x] `src/data/rebase.ts` + `anchorDate` in the schema: imports are re-dated so day 0 is today (an import
  from 3 days ago shows its last day 3 days back); the demo has no anchor and behaves as before.
- [x] Today, Data and Trends read the active source; the Data page subtitle says which source and how old.
- [x] Planner fix exposed by imports: "HRV last night" only counts if the record is from today, and
  "nights below baseline" requires consecutive nights (before, stale HRV from days ago showed as last night).
- Validation: `npm run build`; `node --experimental-strip-types --test tests/rebase.test.ts tests/timing.test.ts`
  8/8 pass (re-dating incl. a DST change); headless end-to-end with a separate Chrome profile: import of the
  demo dated 3 days ago switches Data and Today, an invalid import is rejected, removing it restores the demo.
- Next: 7b (Garmin conversion in the browser), 7c (Connect page), 7d (Garmin import via the dev proxy).

## 2026-11-22 — 7b–7d: Garmin conversion, Connect page, import via relay (Claude Code)
- [x] 7b `src/data/garminConvert.ts`: the anonymising conversion moved out of the script into shared,
  typed code (`convertGarmin(raw, { anchored })`). `scripts/garmin-anonymise.mjs` now imports it (run with
  `node --experimental-strip-types`); the regenerated `demo.json` is byte-identical to the committed one.
- [x] 7d `src/data/garminFetch.ts`: browser fetch of ~12 weeks (token, activities, daily summaries, sleep,
  HRV, VO2 max, HR zones; ~15 calls, per-run details skipped) through `/api/garmin/...`, with retry on 429
  and clear errors (bad key, no relay on this site, rate limit). The key is only used for the token exchange.
  `vite.config.ts` proxies `/api/garmin` to the Garmin Personal API and strips `origin`/`referer`/`cookie`.
- [x] 7c `src/views/ConnectView.vue` + `/connect` route + nav link: Demo (In use / Use demo data),
  Garmin (key field, progress, import summary, switch, remove with inline confirmation, not-affiliated note,
  link to Garmin's Personal API page), Strava (not available, with the reason).
- Validation: `npm run build`; relay check with a fake key returns Garmin's own `401` (not the app's HTML),
  so requests reach Garmin; headless pipeline test on the raw export files (same shape as the live fetch, no
  per-run details): import → Connect shows "In use" and the summary, Data shows "Imported 1 day ago",
  remove → demo. Desktop screenshot of the Connect page.
- Not done: an import with a real key (needs the owner; I may not enter real credentials). Imports have no
  planned-workout steps or feel/RPE, because those come from per-run detail calls.
- Note: the dev server also serves the gitignored `garmin-raw/` folder on localhost (Vite serves the
  project root); local only.

## 2026-11-22 — 8a: Vercel relay for Garmin (Claude Code)
- [x] `api/garmin.ts`: Vercel function in the documented `export default { fetch(request) }` form (Vercel docs
  read 2026-11-22). Forwards `/api/garmin/<path>` to the Garmin Personal API with: an allowlist of exactly the
  endpoints `garminFetch.ts` uses (POST only for the token exchange), an own-origin check, only
  `Authorization` and `Accept` forwarded, `Cache-Control: no-store`, no logging.
- [x] `vercel.json`: `/api/garmin/:path*` → `/api/garmin?path=...`, everything else except `/api/` → `index.html`.
  The catch-all file name (`[...path].ts`) isn't documented for non-framework projects, hence the rewrite.
- [x] `tests/relay.test.ts` (4 tests): path parsing, allowlist incl. path traversal and the profile endpoint,
  other-site requests refused before forwarding, only two headers forwarded and no caching.
- Validation: 12/12 unit tests pass; the relay type-checks standalone (`tsc --strict`); `npm run build`.
- Open: confirm the rewrite routing on the first preview deploy (docs don't state precedence); owner steps in 8b.

## 2026-11-22 — Direct link to Garmin's key page (Claude Code)
- [x] Connect page: a "Create a key in Garmin Connect" button links straight to
  `https://connect.garmin.com/app/settings/personalApiToken` (the link Garmin's own Personal API and FAQ pages
  use; requires being logged in), with Garmin's three steps (Create Key → accept terms and choose validity →
  Create and copy; shown only once). The developer page stays as a "details" link.
- Validation: `npm run build`; desktop screenshot of the Connect page.

## 2026-11-22 — Garmin import: correct error for wrong keys (Claude Code)
- [x] Bug (reported by the owner): a wrong key could show "The Garmin connection isn't available on this
  site yet". The app guessed "no relay" from any HTML response, but Garmin's firewall can also answer
  with HTML (e.g. after failed attempts).
- [x] Both relays now set `X-PocketPacer-Relay` (Vite proxy: `vite`, Vercel function: `vercel`); only a
  missing header means "no relay". An HTML error that did come through the relay says Garmin refused the
  request and suggests waiting. Keys with non-ASCII characters (e.g. a copied "…") are caught before
  sending instead of surfacing as a network error.
- Validation: 15/15 unit tests (relay test checks the header); dev relay returns the header; headless Chrome
  with fake keys: wrong key → "Garmin rejected this API key…", key with "…" → "contains characters…".
  `vite preview` also uses the proxy (Vite reuses `server.proxy`), so it isn't a no-relay case.

## 2026-11-22 — Recommendation tone prompt

- Updated `src/ai/adjust.ts` to remove the always-supportive coach instruction
  and provide explicit instructions for the selected tone in each request. Cache
  keys in `src/ai/resultCache.ts` include that instruction so older answers are
  not reused. The options menu explains that model wording can vary, and
  `AfterAiCard.vue` identifies explanations written by the app after validation.
- Validation: production build and existing unit tests pass. A live cloud and
  on-device tone comparison remains to be performed; wording is not guaranteed.
  No push or deployment.

## 2026-11-22 — Milestone 7 verified
- [x] The project owner imported their own data with a real Garmin Personal API key through the local dev
  relay: works. 7d and milestone 7 ticked. Remaining: milestone 8 (Vercel account and settings, then deploy).

## 2026-11-29 — Vercel deploy (Claude Code)
- Files: `.gitignore` (ignore `.vercel`; removed the CLI-added `.env*` line, which would have re-ignored
  `.env.example`), `README.md` (live URL, Android repo link, Vercel deploy section), `AGENTS.md`
  (hosting/Android decisions, Stack, milestones 7–8), this log.
- [x] Vercel project `pocketpacer` created and linked (the CLI also connected the GitHub repo, so pushes to
  `main` deploy to production). The seven `VITE_*` web config values set for Production as Config; the App
  Check debug token was not added. Deployed from a clean worktree (no `.env*` or `garmin-raw/` uploaded).
- [x] Live: https://pocketpacer.vercel.app. `/` and `/connect` return 200 (SPA rewrite works);
  `/api/garmin/<token path>` with a fake key returns Garmin's own `401` with `X-PocketPacer-Relay: vercel`;
  another site's `Origin` is refused with `403`. So the rewrite reaches the function (open point from 8a).
- Remaining: owner adds `pocketpacer.vercel.app` to the reCAPTCHA Enterprise key; then verify on-device
  (desktop Chrome), cloud after consent (phone), and a real-key Garmin import on the live site.
  Preview env vars not set (preview URLs would also fail App Check).
- [x] Owner added `pocketpacer.vercel.app` to the reCAPTCHA Enterprise key. The first cloud call failed with
  `401 Firebase App Check token is invalid` (the live bundle's site key and app ID matched `.env.local`, so
  the domain change had not taken effect yet); a few minutes later the owner confirmed cloud AI works on
  the live site. 8b ticked. Still to verify live: on-device in desktop Chrome and a real-key Garmin import.

## 2026-11-29 — Loading message says on-device or cloud (Claude Code)
- Files: `src/ai/hybrid.ts` (`AiRoute` type), `src/components/AdjustCard.vue` (emits the expected route
  instead of a boolean), `src/views/TodayView.vue` (`aiRoute`, `busy` derived from it),
  `src/components/AfterAiCard.vue` (route-specific loading text).
- [x] While a request runs, After AI shows "Running on this device (Gemini Nano)…" (nothing leaves the
  device; first answer ~10 s) or "Running in the cloud (Gemini)…" (on-device unavailable, a summary goes to
  the cloud). The route is predicted from Chrome's model status, matching `PREFER_ON_DEVICE`; the badge on
  the answer still shows the actual source.
- Validation: `npm run build` (type-check) and 12/12 unit tests pass. Not yet seen in a browser.

## 2026-11-29 — Weekly target survives a down week (Claude Code)
- Problem: after a much lighter week (e.g. illness or travel), the plan said rest, because the weekly cap was
  last week + 10%.
- Files: new `src/plan/weekly.ts` (`weeklyVolume`), `src/plan/basePlan.ts` (uses it; new stats
  `usualWeeklyKm`, `comebackWeek`; a "coming back after a lighter week" reason), `src/components/PlanCard.vue`
  (shows usual week / comeback week), `src/plan/safety.ts` (comment), `AGENTS.md` (rules), new
  `tests/weekly.test.ts`.
- [x] Usual week = median of the last 4 full weeks. Normal week: target max(usual, last week), cap 10% above.
  Down week (last week < 70% of usual): comeback target max(75% of usual, last week + 10%), never above usual,
  cap = usual. Recovery signals, check-in and the illness-note rule still apply on top.
- Validation: `npm run build`; 18/18 unit tests (6 new: sick week, comeback ceiling, normal week, one huge
  week, slightly light week, no history). Saved AI answers regenerate where the plan changed (cache key).
- Remaining: mirror the rule in the Android `Planner.kt` (Kondors).

## 2026-11-29 — Optional run on a planned rest day (Claude Code)
- Problem (owner): check-in "Great" plus the note "I want to run today" on a rest day still gave rest, because
  the AI's limits on a rest day were rest only.
- Files: `src/plan/safety.ts` (`optionalRunKm`; rest-day limits allow easy up to it), `src/plan/options.ts`
  (rest-day bounds offer easy only when there is a note), `src/ai/adjust.ts` (passes `hasNote`; prompt rule
  and example 7; safety gate: a rest day becomes a run only when the AI classified the note as `wants_more`),
  `AGENTS.md` (safety rules).
- [x] Optional easy run: ≤ 75% of the typical easy run (50% after 3+ days in a row), within the weekly cap,
  only if not tired/sore, no recovery concerns and no run yet today. Without a note the rest day stands.
- Validation: `npm run build`; 18/18 unit tests; a jiti check on demo rest days: "great" + note → rest/easy
  0–3.5 km, no note → rest, "tired" → rest, already ran today → rest; an oversized easy proposal is capped.
  Not yet run against a real model (system prompt changed, so saved answers regenerate).
- Remaining: check on-device and cloud answers with the note; mirror in Android `Planner.kt`/`AiCoach.kt`.

## 2026-11-29 — Header link, search-as-you-type city, saved city (Claude Code)
- Files: `src/App.vue` (logo + title link to Today), `src/components/WeatherLocationPicker.vue` (debounced
  400 ms search while typing, older requests aborted, inputs stay enabled, Enter searches at once, no Search
  button), `src/data/weather.ts` (`loadSavedLocation`/`saveLocation`, Zod-validated, with the country code),
  `src/views/TodayView.vue` (saved city first, then activity location, then demo default).
- [x] The saved city was already stored and nothing in the code removes it; it now loads through one
  validated helper, remembers the country code for the next search, and is labelled "Your saved city".
- Validation: `npm run build`; 18/18 unit tests. Not yet tried in a browser.

## 2026-11-29 — City search without a country code (Claude Code)
- Files: `src/components/WeatherLocationPicker.vue` (country field and filter removed; results still show
  region and country names), `src/data/weather.ts` (saved city no longer stores a country code; older saved
  values still load), `README.md`, `AGENTS.md`.
- Validation: `npm run build`; 18/18 unit tests.

## 2026-11-29 — Debug details only on the dev server (Claude Code)
- Files: `src/components/AfterAiCard.vue` (Debug block behind `import.meta.env.DEV`), `README.md`.
- [x] The live site no longer shows the Debug block (limits, raw answers, model input, system prompt) under
  AI answers; `npm run dev` still does. The safety notes that matter to users ("written by the app",
  source badge) stay. The block's template remains in the bundle but never renders in production.
- Validation: `npm run build`.

## 2026-11-29 — Time of day and check-in in one block (Claude Code)
- Files: `src/components/AdjustCard.vue` (new `slot` v-model; "When would you like to run?" above
  "How do you feel?", same button style, radio semantics), `src/views/TodayView.vue` (separate slot fieldset
  removed; slot passed to the card).
- Validation: `npm run build`; 18/18 unit tests; desktop screenshot of a production build (with the Firebase
  web config) shows one input card and the plan card still following the chosen slot.

## 2026-11-29 — Milestone 8 done; licence and demo-data review before going public (Claude Code)
- [x] 8c: the owner verified on-device AI in desktop Chrome and a real-key Garmin import on the live site
  (cloud AI was verified earlier). Milestone 8 ticked.
- Licence: `package.json` gets `"license": "Apache-2.0"`; new `NOTICE` (copyright, demo-data origin, Android
  repo); README licence section with the copyright line and a trademark note. `LICENSE` was already the full
  Apache 2.0 text. Runtime dependencies: Firebase (Apache-2.0), Vue, Vue Router, Zod (MIT).
- Repo review (files and full history, web and Android): no API keys, tokens, Firebase config, signing keys,
  raw exports or `.env` files ever committed; long base64 matches are `package-lock.json` hashes. Personal
  data left: commit author emails, and the real health values in `demo.json` (also in history).
- [x] New `scripts/demo-alter.mjs` (fixed seed 0x5eed202d): HR via one transform (max 198 → 194, zones
  follow), HRV and baseline ×1.12, VO2 max −2.3, runs ±6 % distance and 4 % slower pace, start hours ±1 h in
  the same time of day (25 of 34 moved), sleep/steps/stress/Body Battery/calories jittered. Refuses to run
  twice. The seed was picked from 200 so day-by-day plans and recovery verdicts match the original on 20 of
  21 days, including today (easy 3.5 km; HRV and resting HR concerns).
- `docs/garmin-data.md`: pipeline step, altered sample values, exact export date removed (with relative days
  it would date every record). README, AGENTS.md updated.
- Validation: `npm run build`; 21/21 unit tests (incl. `weather-location.test.ts`, now in the documented
  command); behaviour diff of 21 days before/after.
- Remaining: rewrite history in both repos so old `demo.json` / `docs/garmin-data.md` versions are replaced
  (and optionally author emails); copy the new `demo.json` and NOTICE wording into the Android repo.

## 2026-11-29 — Logo outline from Natural Earth (Claude Code)
- The earlier outline was traced by an AI from a reference image whose source is unknown, so its licence was
  unclear. `public/favicon.svg` now uses Latvia from Natural Earth's 1:50m countries (public domain),
  projected with longitudes scaled by cos(latitude) into the same 708×432 box (styling and contour lines
  unchanged), 126 of 140 points kept. New `scripts/logo-outline.mjs` regenerates the path from the GeoJSON.
  Icon cache key bumped to `latvia-3`; NOTICE credits Natural Earth.
- Validation: `npm run build`; side-by-side render of old and new logo at 385 px and 28 px.
- Remaining: the Android `ic_pacer.xml` uses the old outline (Kondors).

## 2026-11-29 — Options menu with the weather location; comparison block dev-only (Claude Code)
- Files: new `src/components/OptionsMenu.vue` (real button with gear icon, chevron, `aria-expanded`;
  closes on outside click, Escape and navigation; icon-only on phones; 20 rem panel with tone and weather
  sections), new `src/data/weatherLocation.ts` (shared city state: saved city, else latest activity, else
  demo default; `aiBusy` blocks changes mid-request), `src/components/WeatherLocationPicker.vue` (menu
  layout, reads/writes the shared state), `src/App.vue` (uses the menu; header fits one line on phones),
  `src/views/TodayView.vue` (picker removed; Compare check-ins card only on `npm run dev`), README, AGENTS.md.
- Validation: `npm run build` (type-check); 21/21 unit tests; screenshots of a production build with the
  menu opened at 1200 px and 390 px: one-line header, panel inside the screen, no comparison card.

## 2026-11-29 — Clear rest-day answers and "Run anyway"; tone dropdown arrow (Claude Code)
- Problem (owner): "Great" + "I want to run" on a rest day got a reason that sounded like a yes ("but since
  you're feeling so good…") and then kept rest; the AI never knew why the optional run was blocked.
- Files: `src/plan/safety.ts` (`optionalRunBlocker` with plain reasons; `runAnyway`), `src/ai/adjust.ts`
  (`extra_run_not_allowed_because` in the model input, prompt rule + example 8, `restBlocker` and
  `thunderstorm` on the result), `src/components/AfterAiCard.vue` (fixed line "You asked to run, but no extra
  run is offered today: …"; **Run anyway** button on a planned rest day with a rest answer only),
  `src/components/OptionsMenu.vue` (tone select uses its own padded, centred chevron), AGENTS.md.
- Run anyway: easy, half the typical easy run, within the weekly cap where possible, at least 2 km, labelled
  "Your choice · not recommended today: <reason>". Blocked only by a thunderstorm forecast or illness/pain
  in the note. Not saved; resets with a new answer.
- Validation: `npm run build`; 21/21 unit tests; jiti check on demo rest days (reasons, 4–4.5 km, storm and
  illness blocks); screenshot of the tone select. Not yet tried against a real model answer.

## 2026-11-29 — Security review of both repos (Claude Code)
- Web: no HTML sinks (`v-html`, `innerHTML`, `eval`), no logging outside the dev eval, outbound calls only to
  Open-Meteo (encoded with `URLSearchParams`) and the own relay; imports re-validated with Zod; Firebase config
  read per variable, debug token dev-only; `npm audit --omit=dev`: only the known Node-only gRPC/Firestore
  chain (not in the bundle). Relay: allowlist, `..`/`//` blocked, fixed host, two headers forwarded.
- Fixed: relay responses now carry `nosniff` and `Content-Security-Policy: default-src 'none'; sandbox` (a Garmin
  HTML error page can't run on our origin), and an unparsable `Origin` ("null") is refused instead of throwing.
  `vercel.json` adds site-wide `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`.
- Android (Kondors/PocketPacer-Android at 4e7c373): `allowBackup=false` + extraction rules exclude all data,
  cleartext off, only the launcher activity exported, no `Log`/`println`; Garmin calls HTTPS-only to the fixed
  host, redirects off, no caching, 10 MB cap, generic errors; key/token in memory only; debug App Check only in
  the debug source set, Play Integrity in release; CI has read-only permissions and no secrets. Kondors's
  history rewrite verified: 13 commits, no old values, only no-reply emails, demo.json identical to the web's.
- Not checkable from code: App Check enforcement, API key restrictions and budget alerts (consoles).
- Validation: 23/23 unit tests (2 new relay tests), `npm run build`.

## 2026-11-29 — Fresh-clone check and README for judges (Claude Code)
- Fresh clone + `npm install` + `.env.local` + `npm run build` + 23/23 tests: works. Found and fixed: the
  lockfile lacked the new `license` field (synced); the Firebase SDK warns below Node 24.12 (README now says
  Node 24, 22 works with warnings); the Firebase CLI is no longer a requirement.
- README: new "#BuildHybridAI 2026" section (platforms, links, team, built during the contest from
  Nov 21/22 with no earlier code, what isn't ours, AI coding assistants, notes for judges incl. the free
  Gemini tier); Try-it steps for rest-day runs and Options; weekly target and safety rules brought up to
  date; App Check per platform; API key restriction note in Deploy.
- Owner checks done today: App Check enforced for Firebase AI Logic (84/101 verified, 17 invalid from before
  the domain fix); Firestore, Storage and Auth not enabled; web API key restricted to the live site and
  localhost and to the AI Logic, App Check and Installations APIs (cloud verified in Firefox afterwards);
  no billing account, so no costs possible.

## 2026-11-29 — Repo public; security features on; grpc-js alert fixed (Claude Code)
- The owner made `daaaaaavis/PocketPacer` public and enabled secret scanning, push protection and Dependabot
  alerts. Checked via the API: public, Apache-2.0 detected, 0 secret-scanning alerts.
- Dependabot: 2 alerts (high, low) for `@grpc/grpc-js` < 1.13.6, pulled in by `@firebase/firestore`
  (Node-only, unused). Fixed with `"overrides": {"@grpc/grpc-js": "^1.13.6"}` → 1.14.7; `npm audit` 0
  vulnerabilities. Fresh-clone install, build and 23/23 tests pass; the browser bundle is byte-identical
  (`index-CJZpSP5q.js`), so nothing users run changed.

## 2026-11-29 — Demo "today" works on every weekday (Claude Code)
- Problem (owner): the demo always answered rest. Day 0 had HRV below baseline and resting HR up, so the
  limits left only rest for every check-in; and because day 0 is the visitor's real today and plans use
  calendar weeks, a Sunday visitor also got only 3.5 km (a day -6 run filled the week).
- New `scripts/demo-story.mjs` (after `demo-alter.mjs`, run-once guard): day 0 HRV 71 ms (baseline 62–85),
  resting HR 54 bpm (28-day average), the day -6 run moved to day -7. `src/data/demo.json` regenerated.
- Checked for all 7 weekdays with a mocked date: 0 recovery warnings; morning plan easy 9.5 km (Mon–Fri) or
  long 14.5 km (Sat/Sun), midday/evening 7–13 km; Great 8.5–14.5 km, Tired 5–12 km or rest, Sore ≤ 4.5–7 km
  or rest. README (judges' note, refresh steps), `docs/garmin-data.md`, AGENTS.md updated.
- Validation: `npm run build`; 23/23 unit tests. Android needs the new `demo.json` (Kondors).


## 2026-11-29 — Local web workspace privacy cleanup

- Fast-forwarded the active web checkout and updated the secondary checkout to
  the rewritten main. Verified a private bundle of the previous local refs and
  stash before changes; legacy branches and stash remain private and must not
  be pushed. Removed an old generated dist and three stale preview screenshots,
  then rebuilt dist. Preserved local configuration and unrelated files.
- Validation: 23 tests and the production build pass. Main history no longer
  includes the checked old demo marker or Gmail author/committer addresses.
  The private backup and old local refs still contain the prior history.
## 2026-11-30 — Match Android tone labels

- Updated the web Options menu to display Supportive, Matter-of-fact, Firm and
  Cheeky (Explicit), matching Android. Existing stored tone values and their
  AI instructions remain compatible. Local preview only, pending owner review.
- Validation: production build passes; existing tone selections remain mapped
  to their original values. No push or deployment.

## 2026-11-30 — Cross-repo check before submission; Android App Check wording (Claude Code)
- Reviewed both repos. Web: Kondors's tone-label commit (684272d) is live with the new demo day. Android
  (Kondors/PocketPacer-Android main 59db184): demo.json identical to web, Natural Earth logo path identical,
  NOTICE updated, stale lines gone, signed v0.2.12 APK + SHA256SUMS released, CI green, no secrets in new
  commits, history clean (only no-reply emails). Still private; video link pending in both READMEs.
- Corrected per Kondors's `docs/submission-review.md`: the Android release build now uses reCAPTCHA Enterprise
  App Check (cloud works in the signed APK), not Play Integrity — README App Check bullet and AGENTS.md updated;
  AGENTS.md Stack no longer lists Auth/Firestore as features (neither is enabled).

## 2026-11-30 — Submission links and current tone labels

Updated README with the uploaded demo video, public Devpost submission and actual Options labels: Supportive, Matter-of-fact, Firm and Cheeky (Explicit). No app behavior changed. Reviewed the prose diff and whitespace; no application tests needed. Preserved unrelated text.txt.
