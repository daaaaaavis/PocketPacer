import { ref, watch } from 'vue'
export const tones = ['Calm and supportive', 'Neutral', 'Strict', 'Rude and explicit'] as const
export type Tone = typeof tones[number]
let saved: string | null = null
try { saved = localStorage.getItem('pocketpacer.aiTone') } catch { /* optional */ }
export const aiTone = ref<Tone>(tones.find(t => t === saved) ?? 'Neutral')
watch(aiTone, value => { try { localStorage.setItem('pocketpacer.aiTone', value) } catch { /* optional */ } }, { flush: 'sync' })
