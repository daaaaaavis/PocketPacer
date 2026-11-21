import { initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { getAI, GoogleAIBackend } from 'firebase/ai'

// Read each variable as `import.meta.env.X` (never alias `import.meta.env`):
// Vite then inlines only the values used, so dev-only values stay out of prod builds.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const missing = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key)
if (missing.length) {
  throw new Error(
    `Missing Firebase config: ${missing.join(', ')}. Copy .env.example to .env.local and fill it in.`,
  )
}

export const firebaseApp = initializeApp(firebaseConfig)

// App Check is enforced for Firebase AI Logic. In local dev we use a debug
// token (must be set before initializeAppCheck); production uses reCAPTCHA Enterprise.
if (import.meta.env.DEV) {
  globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || true
}

export const appCheck = initializeAppCheck(firebaseApp, {
  provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || 'dev-placeholder'),
  isTokenAutoRefreshEnabled: true,
})

// Gemini Developer API backend (no-cost tier). Cloud is only used as fallback.
export const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() })
