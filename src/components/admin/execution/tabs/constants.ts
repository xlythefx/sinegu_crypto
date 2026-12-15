import type { SlipBasis } from '../../../../lib/executionFills'
import type { ExecutionRole } from '../../../../types/execution'

/** Words and colours shared by the tabs that work from every fill (2026-12-15). */

/** The yardstick in words, for a sentence: "than the alert". */
export const BASIS_WORDS: Record<SlipBasis, string> = {
  signal: 'the alert',
  arrival: 'the market when the alert arrived',
}

/** Not red or green: on this page those mean worse and better. */
export const ROLE_COLOR: Record<ExecutionRole, string> = {
  master: 'var(--accent)',
  submaster: '#e879f9',
  customer: '#627eea',
  staff: '#8b94a3',
}

export const ROLE_LABEL: Record<ExecutionRole, string> = {
  master: 'Master',
  submaster: 'Sub-master',
  customer: 'Customer',
  staff: 'Staff',
}

/** "1 in 10", "half", "3 in 4" — a share as people say it. */
export function shareWords(share: number): string {
  if (share >= 0.995) return 'all'
  if (share <= 0.005) return 'none'
  if (Math.abs(share - 0.5) < 0.03) return 'half'
  const pct = Math.round(share * 100)
  return `${pct}%`
}
