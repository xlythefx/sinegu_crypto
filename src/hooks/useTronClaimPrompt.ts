import { useCallback, useEffect, useRef, useState } from 'react'
import { useInterval } from './useInterval'
import { getTronIntentStatus } from '../services/payments'
import type { TronClaimPrompt } from '../types/payments'

/** How often the invoice page re-asks while the invoice is unpaid. */
const RECHECK_MS = 30000

/**
 * Whether a HELD crypto payment could be this invoice's — read when the
 * invoice page opens and every 30 seconds after (while the tab is visible),
 * so a customer who closed the pay sheet, or whose withdrawal cleared after
 * their timer ran out, is still asked for the transaction ID without
 * reloading. It was read once only, so a payment landing a minute later was
 * never asked about. The pay sheet polls the same answer while it is open.
 *
 * `onPaid` fires when a check finds the invoice settled meanwhile.
 *
 * Silent on failure: the prompt is a convenience, and the payment is never
 * lost without it (an admin can always place it).
 */
export function useTronClaimPrompt(
  invoiceId: string | undefined,
  enabled: boolean,
  onPaid?: () => void,
) {
  const [prompt, setPrompt] = useState<TronClaimPrompt | null>(null)
  // Read at call time, so a caller may pass a fresh closure on every render.
  const onPaidRef = useRef(onPaid)
  onPaidRef.current = onPaid

  const refresh = useCallback(() => {
    if (!invoiceId || !enabled) {
      setPrompt(null)
      return () => {}
    }
    let cancelled = false
    getTronIntentStatus(invoiceId)
      .then((s) => {
        if (cancelled) return
        setPrompt(s.invoiceStatus === 'paid' ? null : s.claim)
        if (s.invoiceStatus === 'paid') onPaidRef.current?.()
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [invoiceId, enabled])

  useEffect(() => refresh(), [refresh])
  useInterval(() => void refresh(), invoiceId && enabled ? RECHECK_MS : null)

  return { prompt, setPrompt, refresh }
}
