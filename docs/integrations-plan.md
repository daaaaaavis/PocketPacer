# Plan: "Connect your data" and moving hosting to Vercel

Status: agreed with the project owner on 2026-11-22; not implemented yet. Milestones 7–8 in
[AGENTS.md](../AGENTS.md) track the work.

## Goal

Make Pocket Pacer usable with a runner's own data, not only the bundled demo. Present data sources
like integrations, while being honest that no official integration exists yet and a workaround is
needed. Demo mode stays the default, because judges must be able to test without any account.

## Decisions and reasoning

### Providers: Garmin and Strava, plain names, no logos

- Cards show the provider name as plain text, no logo, with: "Not affiliated with or endorsed by
  <provider>. Official integration not available yet."
- Why: the hackathon rules say to avoid third-party logos, trademarks and implied endorsements
  ([hackathon-rules.md](hackathon-rules.md)). A plain name with a disclaimer describes compatibility
  without implying a partnership. Styling them as "official integrations" would imply endorsement.

### Garmin: personal API key, through a relay

- The user pastes their own Garmin Connect Personal API key. The app exchanges it for a 24 h token and
  reads about 12 weeks: activities, daily summaries, sleep, HRV, VO2 max and HR zones. Per-run details are
  skipped to stay under Garmin's limit of about 100 calls per window.
- Conversion and anonymisation run in the browser with the same allowlist as
  `scripts/garmin-anonymise.mjs` (moved into shared code). The result is saved in that browser and the
  app switches to "Your data", with a switch back to demo.
- The key is kept in memory only: never saved, logged or sent anywhere except through the relay to Garmin.
- Why a relay is needed: Garmin's API refuses requests made from web pages. A CORS preflight from our
  site's origin returned `403` with no `Access-Control-Allow-*` headers (checked 2026-11-22). Some server
  has to forward the calls.
  - **Locally:** Vite's dev server forwards them (`server.proxy`), free and with no account.
  - **Hosted:** a serverless function (see Vercel below).
- Known grey area: the Personal API is meant for personal use. A public relay lets any visitor use it
  with their own key. That's acceptable for a hackathon demo, but the card and README must say what
  happens with the key.

### Strava: listed, but no workaround

- The card says: "Not available: Strava's API terms don't allow AI processing of Strava data."
- Why: Strava's API Policy (effective 2026-06-01) forbids using Strava data "in connection with the …
  operation of any AI Application". That includes ingestion into a model's context, derived,
  aggregated or anonymised data, and disclosure to AI providers, and the user's consent does not override
  it (Policy 5.3, 5.4, 5.10). Sending a training summary to Gemini is exactly that. Technically a token
  would work from the browser (Strava allows CORS), but it would break the terms.

### Hosting: move the whole app to Vercel

- Vercel's free Hobby plan hosts the static Vite site **and** serverless functions (`/api/...`) with no
  card. The Garmin relay becomes `/api/garmin/...` on the same domain as the app.
- Why not Firebase Hosting: it serves static files only. A relay there needs Cloud Functions or Cloud Run,
  which require the Blaze pay-as-you-go plan with a billing account and card. Usage would most likely
  cost €0, but Google offers budget alerts, not a hard cap, and the owner doesn't want billing for
  experimentation.
- Why not both (Firebase Hosting for the app + Vercel for the relay): two deployments and cross-site
  setup for no real gain.
- What we keep: Firebase AI Logic, App Check, and later Auth and Firestore all work from any domain,
  because the browser calls them. The rules require AI Logic and App Check and encourage hosting in
  general, not Firebase Hosting specifically.
- Trade-offs:
  - The live URL changes from `pocketpacer-b4e48.web.app` to a `*.vercel.app` address; the old
    site can stay up as it is or be removed later.
  - App Check doesn't protect a Vercel function, so the relay must forward only Garmin Personal API
    paths and accept only requests from our own site.
  - Hobby is for personal, non-commercial projects, which a hackathon entry is.

## Steps

### Code (no accounts needed)
1. Data-source layer: the app reads from a switchable source (demo or imported) instead of importing
   `demo.json` directly in Today, Data and the AI step.
2. Shared Garmin conversion and anonymisation (from `scripts/garmin-anonymise.mjs`), usable in the browser
   and by the script.
3. "Connect your data" page and nav item: Demo (active by default), Garmin (key workaround), Strava
   (not available, reason shown).
4. Garmin import through `/garmin-api/...`: the Vite dev-server proxy locally, the Vercel function
   when hosted. Same app code; only the base path's backend differs.
5. Vercel setup: `vercel.json` (SPA rewrites except `/api`), `api/garmin/[...path]` relay (path
   allowlist, origin check, no storage or logging of keys or tokens).
6. Update README (deploy section, privacy of the key) and AGENTS.md (stack: hosting on Vercel).

### Project owner
- Create a Vercel account; run `! npx vercel login` once in a session.
- Add the `VITE_FIREBASE_*` values and `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` as environment variables in
  the Vercel project. **Never** add `VITE_APPCHECK_DEBUG_TOKEN` there.
- Firebase console: add the new `*.vercel.app` domain to the reCAPTCHA Enterprise key's allowed domains
  (otherwise App Check, and with it the cloud AI, fails on the new site). Later, the same goes for
  Firebase Auth's authorized domains.

### Deploy
- Each deploy is confirmed with the project owner first, since it publishes the site.

## Later (not in this plan)
- Accounts (anonymous sign-in plus optional Google, text button without logo) and Firestore, so imported
  data and check-ins follow the user across devices. Until then, imported data lives in one browser.
