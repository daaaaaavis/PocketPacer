# Pocket Pacer

Adjusts today's planned run to your training, sleep, weather and how you feel, using
**Firebase AI Logic hybrid inference**: Gemini Nano on-device in Chrome when available,
cloud Gemini as an opt-in fallback.

> Work in progress for the #BuildHybridAI 2026 hackathon. Full docs coming.

## How the AI runs

1. On load, the app asks Chrome whether the on-device model is `available`, `downloadable` or unavailable.
2. If it's downloadable, you can download it from the app (Chrome stores it once, shared across sites).
3. Without your consent, the app uses `InferenceMode.ONLY_ON_DEVICE`, so nothing leaves your device.
4. If on-device isn't possible, the app asks before using the cloud. If you agree, it uses
   `InferenceMode.PREFER_ON_DEVICE` (on-device first, cloud Gemini fallback). If you decline, it shows the plan without AI.
5. Every result shows whether it came from **On-device** or **Cloud**.

## Setup

Requirements: Node 22+, a Firebase project, and the Firebase CLI (`npm i -g firebase-tools`).

1. In the Firebase console:
   - Add a **Web app** and copy its config.
   - **AI Logic**: get started with the **Gemini Developer API**.
   - **App Check**: register the web app with **reCAPTCHA Enterprise** and copy the site key.
2. `cp .env.example .env.local` and fill in the values. `.env.local` is gitignored.
3. `npm install && npm run dev`
4. Open the browser console, copy the `AppCheck debug token`, and add it in
   Firebase console > App Check > Apps > **Manage debug tokens**. Paste it into
   `VITE_APPCHECK_DEBUG_TOKEN` so it stays the same across restarts.

### On-device AI (optional)

Desktop Chrome 139+ on supported hardware. Check with `await LanguageModel.availability()`
in the DevTools console. If `LanguageModel` is undefined, enable
`chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart Chrome.

## Deploy

```sh
firebase login
firebase use --add      # pick your project
npm run build && firebase deploy --only hosting
```

## License

[Apache 2.0](LICENSE)
