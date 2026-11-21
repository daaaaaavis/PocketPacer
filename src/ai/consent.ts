import { ref } from 'vue'

const STORAGE_KEY = 'pocketpacer.cloudConsent'

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'always'
  } catch {
    return false
  }
}

/** Whether the user agreed to send summarised data to cloud Gemini. */
export const cloudAllowed = ref(readStored())

export function allowCloud(remember: boolean) {
  cloudAllowed.value = true
  if (!remember) return
  try {
    localStorage.setItem(STORAGE_KEY, 'always')
  } catch {
    /* storage unavailable: consent lasts for this session only */
  }
}

export function revokeCloud() {
  cloudAllowed.value = false
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}
