export interface ChartSeries {
  name: string
  values: (number | null)[]
  kind: 'bar' | 'line'
  /** CSS colour for the mark (never used for text) */
  color: string
  /** Draw a dot on every non-null point (sparse series) */
  dots?: boolean
  /** Draw a continuous line across missing points (sparse series) */
  connectNulls?: boolean
}

/** Shaded range, e.g. a personal baseline */
export interface ChartBand {
  name: string
  low: (number | null)[]
  high: (number | null)[]
  color: string
}

/** Horizontal reference line, e.g. sleep need */
export interface ChartReference {
  name: string
  value: number
}

export interface TableView {
  columns: string[]
  rows: string[][]
}

export const CHART_COLORS = {
  accent: '#c8f55a', // brand accent, the primary series
  muted: '#71717a', // zinc-500: de-emphasised series (e.g. single nights behind an average)
  reference: '#a1a1aa', // zinc-400: reference lines
} as const
