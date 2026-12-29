import { fmtMediumDate } from '../../lib/format'
import { datesReversed, orderedDates } from '../../lib/dateRange'

interface DateOrderNoteProps {
  /** The two boxes exactly as typed ('YYYY-MM-DD' or ''). */
  from: string
  to: string
  className?: string
}

/**
 * Says what the page shows while its From date is later than its To date: the
 * days between the two, whichever box each one is in (`orderedDates`). Goes
 * under the boxes, which keep what was typed: swapping them under the
 * reader's fingers would break a date that is only half typed.
 */
export default function DateOrderNote({ from, to, className = '' }: DateOrderNoteProps) {
  if (!datesReversed(from, to)) return null
  const days = orderedDates(from, to)
  return (
    <p role="status" className={`text-[11.5px] leading-normal text-muted ${className}`}>
      From is later than To, so this shows {fmtMediumDate(days.from)} – {fmtMediumDate(days.to)}.
    </p>
  )
}
