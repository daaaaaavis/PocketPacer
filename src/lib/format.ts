import { dayToDate } from '../data/demo'

/** 340 -> "5:40" (per km) */
export function pace(secPerKm: number | null): string {
  if (secPerKm == null) return '–'
  const s = Math.round(secPerKm)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 50.7 -> "51 min", 95 -> "1 h 35 min" */
export function minutes(min: number | null): string {
  if (min == null) return '–'
  const m = Math.round(min)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
}

/** 536 -> "8h 56m" (sleep) */
export function hoursMinutes(min: number | null): string {
  if (min == null) return '–'
  const m = Math.round(min)
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

/** Relative demo day -> "Today", "Yesterday", "Thu 19 Nov" */
export function dayLabel(day: number): string {
  if (day === 0) return 'Today'
  if (day === -1) return 'Yesterday'
  return dayToDate(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function num(n: number | null, digits = 0): string {
  return n == null ? '–' : n.toLocaleString('en-GB', { maximumFractionDigits: digits, minimumFractionDigits: digits })
}

const EFFECT_LABELS: Record<string, string> = {
  RECOVERY: 'Recovery',
  AEROBIC_BASE: 'Base',
  TEMPO: 'Tempo',
  LACTATE_THRESHOLD: 'Threshold',
  VO2MAX: 'VO2 max',
  ANAEROBIC_CAPACITY: 'Anaerobic',
  SPEED: 'Speed',
}

/** Garmin training-effect label -> short readable label */
export function effectLabel(key: string | null): string | null {
  if (!key) return null
  return EFFECT_LABELS[key] ?? key.toLowerCase().replace(/_/g, ' ')
}

/** "LONG_AND_CALM" style codes -> "Long and calm" */
export function codeLabel(key: string | null): string {
  if (!key) return '–'
  const s = key.replace(/^(POSITIVE|NEGATIVE)_/, '').toLowerCase().replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}
