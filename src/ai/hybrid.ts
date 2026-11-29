import {
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type LanguageModelCreateOptions,
} from 'firebase/ai'
import { ai } from '../lib/firebase'

/** On-device model settings. Chrome asks for an explicit output language. */
const createOptions: LanguageModelCreateOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}

export type DeviceStatus = 'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available'

/** Where a request is expected to run, shown while it loads (the answer's badge shows the actual source). */
export type AiRoute = 'device' | 'cloud'

interface ChromeLanguageModel {
  availability(options?: LanguageModelCreateOptions): Promise<Exclude<DeviceStatus, 'unsupported'>>
}

/** Ask Chrome whether Gemini Nano can run here, without triggering a download. */
export async function checkDeviceModel(): Promise<DeviceStatus> {
  const lm = (globalThis as { LanguageModel?: ChromeLanguageModel }).LanguageModel
  if (!lm?.availability) return 'unsupported'
  try {
    return await lm.availability(createOptions)
  } catch {
    return 'unavailable'
  }
}

/**
 * Hybrid model. Without cloud consent we use ONLY_ON_DEVICE, so nothing leaves
 * the device (the call throws if on-device isn't possible). With consent we use
 * PREFER_ON_DEVICE: on-device when available, cloud Gemini otherwise.
 */
export function getModel(allowCloud: boolean): GenerativeModel {
  return getGenerativeModel(ai, {
    mode: allowCloud ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: { createOptions },
  })
}

/** Download Gemini Nano. Must be called from a user gesture (e.g. a click). */
export async function downloadDeviceModel(onProgress: (fraction: number) => void): Promise<void> {
  await getModel(false).initializeDeviceModel(onProgress)
}

export interface AiResult {
  text: string
  source: InferenceSource | 'unknown'
  ms: number
}

export async function generate(prompt: string, allowCloud: boolean): Promise<AiResult> {
  const started = performance.now()
  const result = await getModel(allowCloud).generateContent(prompt)
  return {
    text: result.response.text(),
    source: result.response.inferenceSource ?? 'unknown',
    ms: Math.round(performance.now() - started),
  }
}

/** Cloud model for the fallback path (the SDK's documented hybrid default). */
const CLOUD_MODEL = 'gemini-3.5-flash-lite'

export interface StructuredRequest {
  /** System instruction: on-device as the initial system prompt, in the cloud as systemInstruction */
  system: string
  /** Plain JSON Schema, used for both paths (on-device responseConstraint, cloud responseJsonSchema) */
  schema: Record<string, unknown>
  prompt: string
}

/**
 * Structured JSON generation with the same hybrid/consent rules as `generate()`.
 * Returns the raw text; the caller parses and validates it.
 */
/** false = on-device only, true = prefer on-device with cloud fallback, 'cloud-only' = testing the cloud path */
export type CloudPolicy = boolean | 'cloud-only'

export async function generateStructured(req: StructuredRequest, allowCloud: CloudPolicy): Promise<AiResult> {
  const model = getGenerativeModel(ai, {
    mode: allowCloud === 'cloud-only'
      ? InferenceMode.ONLY_IN_CLOUD
      : allowCloud ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        ...createOptions,
        initialPrompts: [{ role: 'system', content: [{ type: 'text', value: req.system }] }],
      },
      promptOptions: { responseConstraint: req.schema },
    },
    inCloudParams: {
      model: CLOUD_MODEL,
      systemInstruction: req.system,
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: req.schema },
    },
  })
  const started = performance.now()
  const result = await model.generateContent(req.prompt)
  return {
    text: result.response.text(),
    source: result.response.inferenceSource ?? 'unknown',
    ms: Math.round(performance.now() - started),
  }
}

export { InferenceSource }
