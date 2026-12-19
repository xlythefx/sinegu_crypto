/** Pure formatting helpers — no React. */

/**
 * What to hand `new Date()` for a date string. A BARE date ("2026-11-04") is
 * a calendar date, so it is read as local midnight; left as it is, JavaScript
 * reads it as UTC midnight, which is the evening of the 3rd anywhere west of
 * UTC — the invoice page said "Due by November 3" beside a document saying
 * "Nov 4". Anything carrying a time is returned untouched.
 */
export function formatDateInput(dateString: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateString) ? `${dateString}T00:00:00` : dateString
}

/** "2025-03-14T09:21:00Z" → "March 14, 2025" (falls back to the raw string). */
export function formatDate(dateString?: string | null): string {
  if (!dateString) return '—'
  const date = new Date(formatDateInput(dateString))
  if (Number.isNaN(date.getTime())) return dateString
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/** "12,822.73" */
export function fmtNum(n: number, dp = 2): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  })
}

/**
 * Thousands-grouped quantity, "1,000.000" style — comma thousands, dot decimal.
 * Trailing zeros beyond `minDp` are trimmed up to `maxDp` (so 0.000001 keeps its
 * precision while 1000 reads as "1,000.000"). Defaults to a fixed 3 decimals.
 */
export function fmtQty(n: number, minDp = 3, maxDp = 6): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: minDp,
    maximumFractionDigits: Math.max(minDp, maxDp),
  })
}

/**
 * A crypto amount as the API sends it ("3.000000") → "3.00". Trailing zeros
 * go, but never below 2 decimals, and a significant digit is NEVER dropped
 * ("3.123400" → "3.1234"): under amount matching the figure shown is the
 * figure the customer must send, so it may be shortened, never rounded.
 */
export function fmtCryptoAmount(amount: string): string {
  const m = /^(-?\d+)(?:\.(\d*))?$/.exec(amount.trim())
  if (!m) return amount
  const frac = (m[2] ?? '').replace(/0+$/, '').padEnd(2, '0')
  return `${m[1]}.${frac}`
}

/** "$12,822.73" (absolute value). */
export function fmtMoney(n: number, dp = 2): string {
  return `$${fmtNum(Math.abs(n), dp)}`
}

/**
 * A coin PRICE: to the cent from $100 up, up to four decimals from $1, and
 * four significant digits under $1. `fmtMoney` is for amounts of money; used
 * on a price it printed an entry of 0.1712 and an exit of 0.1698 both as
 * "$0.17".
 */
export function fmtPrice(n: number): string {
  const abs = Math.abs(n)
  if (abs === 0) return '$0.00'
  if (abs >= 100) return `$${fmtNum(abs, 2)}`
  if (abs >= 1) {
    return `$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`
  }
  return `$${abs.toLocaleString('en-US', { minimumSignificantDigits: 2, maximumSignificantDigits: 4 })}`
}

/** "+1,842.10" / "−112.40" (typographic minus, matching the design). */
export function fmtSigned(n: number, dp = 2): string {
  const sign = n < 0 ? '−' : '+'
  return `${sign}${fmtNum(Math.abs(n), dp)}`
}

/** "+$1,842.10" / "−$112.40" */
export function fmtSignedMoney(n: number, dp = 2): string {
  const sign = n < 0 ? '−' : '+'
  return `${sign}$${fmtNum(Math.abs(n), dp)}`
}

/** "+15.9%" of the given base ("—" when the base is not positive). */
export function fmtPctOf(n: number, base: number, dp = 1): string {
  if (base <= 0) return '—'
  const pct = (n / base) * 100
  const sign = pct < 0 ? '−' : '+'
  return `${sign}${Math.abs(pct).toFixed(dp)}%`
}

/** "+17.7%" / "−6.4%" from an already-computed percentage. */
export function fmtSignedPct(pct: number, dp = 1): string {
  const sign = pct < 0 ? '−' : '+'
  return `${sign}${Math.abs(pct).toFixed(dp)}%`
}

/** "Jul 12, 2026" from an ISO date or datetime (falls back to the raw string). */
export function fmtMediumDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** "Jul 21" from "2026-07-21". */
export function fmtShortDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

/** "Jul '26" from "2026-07-21" (or "2026-07"). */
export function fmtShortMonth(iso: string): string {
  const date = new Date(`${iso.slice(0, 7)}-01T00:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return `${date.toLocaleDateString('en-US', { month: 'short' })} '${iso.slice(2, 4)}`
}

/** "July 2026" from "2026-07-21" (or "2026-07"). */
export function fmtLongMonth(iso: string): string {
  const date = new Date(`${iso.slice(0, 7)}-01T00:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

/**
 * Previous calendar month as 'YYYY-MM' — the period invoices bill for.
 * Sets the day to 1 before stepping back so the 31st cannot skip a month.
 */
export function prevMonth(): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/**
 * "Jul 21, 02:30 PM" from a MySQL datetime, in the READER's timezone.
 *
 * The API runs on `'timezone' => 'UTC'`, so every datetime it stores and returns
 * is UTC. A bare "2026-09-09 04:30:22" has no zone designator, though, and the
 * Date constructor reads a zoneless datetime as LOCAL — so the UTC digits were
 * being printed unchanged and labelled as the reader's own time. A trade the
 * exchange app showed at 11:30 read as 04:30 here, seven hours adrift, which
 * looked like the two systems disagreeing about which trade this even was.
 *
 * Appending the 'Z' is what converts rather than relabels. Only when the string
 * carries no zone of its own: an ISO timestamp that already ends in 'Z' or
 * carries a ±hh:mm offset is correct as it stands, and stamping a second zone
 * onto it would break the ones that are right.
 */
export function fmtDateTime(dt: string): string {
  const date = parseUtc(dt)
  if (!date) return dt
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    // Only when it is not this year: "Dec 28, 04:15 PM" read in January said
    // nothing about being last December's.
    ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' as const } : {}),
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * fmtDateTime in UTC: "Oct 31, 04:15 PM". For lists filtered by DAY, which
 * the API cuts in UTC: in the reader's zone a trade closed at 16:15 UTC on
 * Oct 31 reads "Nov 1" in Manila, yet sits in an Oct 1–31 view. The caller
 * says "UTC" once (a column header), not on every row.
 */
export function fmtDateTimeUtc(dt: string): string {
  const date = parseUtc(dt)
  if (!date) return dt
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getUTCFullYear() !== new Date().getUTCFullYear() ? { year: 'numeric' as const } : {}),
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  })
}

/** fmtDateTime with the year: "Sep 9, 2026, 11:30 AM" in the reader's zone. */
export function fmtDateTimeYear(dt: string): string {
  const date = parseUtc(dt)
  if (!date) return dt
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * "Oct 24, 10:15:01 PM" in the reader's zone — fmtDateTime with seconds, for
 * timings that are compared second by second (TradingView's alert log).
 */
export function fmtDateTimeSeconds(dt: string): string {
  const date = parseUtc(dt)
  if (!date) return dt
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

/**
 * "02:15:09.204 PM" in the reader's zone — for arrival times compared to the
 * millisecond (two feeds sending the same signal within one second).
 */
export function fmtTimeMillis(dt: string): string {
  const date = parseUtc(dt)
  if (!date) return dt
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  })
}

/** A DB datetime with no zone designator is UTC (see fmtDateTime). */
export function parseUtc(dt: string): Date | null {
  const iso = dt.replace(' ', 'T')
  const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`
  const date = new Date(zoned)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "just now" / "4 min ago" / "3 h ago" / "2 d ago" for a timestamp (null → "never"). */
export function fmtAgo(iso: string | null, now: number = Date.now()): string {
  if (!iso) return 'never'
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return '—'
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}
