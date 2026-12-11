import { fmtDateTimeUtc } from '../../../../lib/format'
import { fmtSize } from '../../../../lib/strategySizing'
import type { SizingChange } from '../../../../types/strategySizing'

/** The "what if" line's colour, the theme's teal (light and dark). */
export const WHAT_IF_COLOR = 'var(--teal)'

/** The label's hover text: who, when, and how sure the time is. */
export function changeTitle(c: SizingChange): string {
  const max = c.max_from !== c.max_to ? ` · max ${fmtSize(c.max_from)} → ${fmtSize(c.max_to)}` : ''
  const who = c.by ? ` by ${c.by}` : ''
  if (c.source === 'signal_log') {
    return `Size ${fmtSize(c.base_from)} → ${fmtSize(c.base_to)}${max}. Before the change history began: the first entry at the new size was ${fmtDateTimeUtc(c.at)} UTC${c.after ? `, the last at the old size ${fmtDateTimeUtc(c.after)} UTC` : ''}.`
  }
  return `Size ${fmtSize(c.base_from)} → ${fmtSize(c.base_to)}${max}${who}, live ${fmtDateTimeUtc(c.at)} UTC${c.applied_after_close ? ' (saved while a position was open, live when it closed)' : ''}.`
}
