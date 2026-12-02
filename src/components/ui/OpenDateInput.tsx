import type { InputHTMLAttributes } from 'react'

interface OpenDateInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  /** 'YYYY-MM-DD', or '' for "no date picked". */
  value: string
  onChange: (value: string) => void
  /** What an empty box MEANS, e.g. "From the start" / "Up to today". */
  emptyLabel: string
  /** Classes for the wrapper (width, min-width). */
  wrapperClassName?: string
}

/**
 * A date box that says what "empty" means. Safari (Mac, iPad) draws an empty
 * `<input type="date">` with TODAY's date in grey, so an unset filter read as
 * "today only" (Dima, 2026-12-02); Chrome draws "mm/dd/yyyy", which says
 * nothing either. While the box is empty and not focused the browser's own
 * text is hidden and `emptyLabel` shows instead; focusing it hands the box
 * back to the browser's editor, and a picked date shows as usual.
 */
export default function OpenDateInput({
  value,
  onChange,
  emptyLabel,
  wrapperClassName = '',
  className = '',
  ...rest
}: OpenDateInputProps) {
  const empty = value === ''
  return (
    <span className={`relative flex min-w-0 ${wrapperClassName}`}>
      <input
        {...rest}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`peer w-full ${className} ${
          empty
            ? 'text-transparent! focus:text-text! [&:not(:focus)::-webkit-datetime-edit]:opacity-0'
            : ''
        }`}
      />
      {empty && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 right-9 flex items-center truncate font-mono text-[13px] text-faint peer-focus:hidden"
        >
          {emptyLabel}
        </span>
      )}
    </span>
  )
}
