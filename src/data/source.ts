import { computed, ref } from 'vue'
import { TrainingDataSchema, demo, type DemoData } from './demo'
import { daysBetween, parseLocalDate, rebaseToToday } from './rebase'

/**
 * The active training data: the bundled demo (default) or the user's own import.
 *
 * Imports are validated with the same schema as the demo and saved in this browser only
 * (localStorage); nothing is uploaded. Views read `activeData.value` once at setup, and the app
 * re-mounts the current page when the source changes (see `dataKey` in App.vue).
 */

export type SourceKind = 'demo' | 'imported'

export interface ImportedData {
  data: DemoData
  /** Where it came from, shown in the UI, e.g. "Garmin" */
  label: string
  importedAt: string // ISO time
}

const IMPORT_KEY = 'pocketpacer.importedData.v1'
const KIND_KEY = 'pocketpacer.dataSource.v1'

function readImported(): ImportedData | null {
  try {
    const raw = localStorage.getItem(IMPORT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const data = TrainingDataSchema.safeParse(parsed?.data)
    if (!data.success || typeof parsed.label !== 'string' || typeof parsed.importedAt !== 'string') return null
    return { data: data.data, label: parsed.label, importedAt: parsed.importedAt }
  } catch {
    return null
  }
}

function readKind(): SourceKind {
  try {
    return localStorage.getItem(KIND_KEY) === 'imported' ? 'imported' : 'demo'
  } catch {
    return 'demo'
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
    return true
  } catch {
    return false // private window or storage full: works for this session only
  }
}

export const imported = ref<ImportedData | null>(readImported())
export const sourceKind = ref<SourceKind>(readKind() === 'imported' && imported.value ? 'imported' : 'demo')

export const activeData = computed<DemoData>(() =>
  sourceKind.value === 'imported' && imported.value ? rebaseToToday(imported.value.data) : demo,
)

/** Changes whenever the data the app shows changes; used to re-mount the current page */
export const dataKey = computed(() => `${sourceKind.value}:${imported.value?.importedAt ?? ''}`)

export const sourceInfo = computed(() => {
  if (sourceKind.value !== 'imported' || !imported.value) return { kind: 'demo' as const, label: 'Demo data' }
  const { label, importedAt, data } = imported.value
  const ageDays = data.anchorDate ? daysBetween(parseLocalDate(data.anchorDate), new Date()) : 0
  return { kind: 'imported' as const, label: `Your data (${label})`, importedAt, ageDays }
})

/**
 * Save an import and switch to it. Throws if the data doesn't match the schema.
 * Returns false when it couldn't be stored in the browser (then it lasts for this session only).
 */
export function saveImport(data: unknown, label: string): boolean {
  const valid = TrainingDataSchema.parse(data)
  const entry: ImportedData = { data: valid, label, importedAt: new Date().toISOString() }
  const stored = write(IMPORT_KEY, JSON.stringify(entry))
  imported.value = entry
  setSource('imported')
  return stored
}

export function setSource(kind: SourceKind) {
  if (kind === 'imported' && !imported.value) return
  sourceKind.value = kind
  write(KIND_KEY, kind)
}

export function removeImport() {
  write(IMPORT_KEY, null)
  imported.value = null
  setSource('demo')
}
