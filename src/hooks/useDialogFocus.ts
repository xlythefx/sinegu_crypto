import { useEffect, useRef } from 'react'

/**
 * What an open dialog owes the page behind it (2026-12-09): the page stops
 * scrolling under it, focus moves INTO the dialog so a keyboard or screen
 * reader starts there, and when it closes focus goes back to whatever opened
 * it. Put the returned ref on the dialog panel; it is given `tabIndex={-1}`
 * by the caller so it can take focus without becoming a tab stop.
 */
export function useDialogFocus<T extends HTMLElement = HTMLDivElement>(open: boolean) {
  const ref = useRef<T>(null)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = prevOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [open])

  return ref
}
