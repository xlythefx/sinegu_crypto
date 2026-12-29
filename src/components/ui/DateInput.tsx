import { useState, type ChangeEvent, type FocusEvent, type InputHTMLAttributes } from 'react'
import { isFinishedDate } from '../../lib/dateRange'

export interface DateInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  /** 'YYYY-MM-DD', or '' for "no date". */
  value: string
  /** Called with a finished date or '', never with a year still being typed. */
  onChange: (value: string) => void
}

/**
 * The date box every filter uses. While somebody types, the box itself holds
 * what they typed and the page only hears about finished dates.
 *
 * A plain controlled `<input type="date">` could not be typed into on any page
 * that keeps its dates in the address (2026-12-29). The browser reports the
 * year digit by digit (0002, 0020, 0202), which the page read as "no date" and
 * wrote back as an empty box; and the address updates a moment after the
 * keystroke, so even a good value was first replaced by the old one. Leaving
 * the box drops an unfinished year: the box then shows what the page shows.
 */
export default function DateInput({ value, onChange, onBlur, ...rest }: DateInputProps) {
  /** What is in the box while it is being edited; null = show the page's date. */
  const [draft, setDraft] = useState<string | null>(null)

  const change = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    // Filled without focus (autofill, a script): no blur will come to end it.
    setDraft(document.activeElement === e.target ? next : null)
    if (next === '' || isFinishedDate(next)) onChange(next)
  }
  const blur = (e: FocusEvent<HTMLInputElement>) => {
    setDraft(null)
    onBlur?.(e)
  }

  return <input {...rest} type="date" value={draft ?? value} onChange={change} onBlur={blur} />
}
