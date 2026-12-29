/**
 * Billing & Invoices — types, the API→view mapper, and stat helpers.
 * No React here. Live data comes from `services/billing.ts`; the shapes below
 * mirror what `sinegutrade-api` returns from `/invoices`.
 */

import { venueLabel } from '../components/exchanges/meta'
import type { ExchangeKind } from '../types/exchanges'
import { fmtMoney, fmtSignedMoney } from './format'
import { INVOICE_STATE_LABEL, invoiceState, type InvoiceState } from './invoiceStatus'

export type InvoiceStatus = 'pending' | 'paid'

/** 'pnl' = the fee math; 'manual' = an admin typed the fee (no realized/unrealized split). */
export type InvoiceFeeSource = 'pnl' | 'manual'

/** Fallback fee shares when a period has no profit to derive the rate from. */
export const REALIZED_FEE_PERCENT = 20
// 0 since 2026-11-26 (20% flat): older invoices carry their own rate in the row.
export const UNREALIZED_FEE_PERCENT = 0

/** View model the billing UI renders. */
export interface Invoice {
  id: string
  exchange: ExchangeKind
  formattedId: string
  accountName: string
  /** e.g. "June 2026" */
  monthLabel: string
  /** 'YYYY-MM' — the billing month, for matching an invoice to a month's trades. */
  monthYear: string
  invoiceDate: string
  dueDate: string
  paidDate: string | null
  status: InvoiceStatus
  isOverdue: boolean
  /**
   * Where the invoice stands, the ONE answer every screen shows: `noFee` (a
   * $0 month — stored `paid`, but nothing was paid and nothing is owed),
   * `paid`, `overdue`, `outstanding`. The API's; worked out here only for an
   * API older than 2026-12-19.
   */
  state: InvoiceState
  /** A month that made money and was not charged: it is under the high-water mark. */
  belowMark: boolean
  totalFee: number
  feeSource: InvoiceFeeSource
  currency: 'USD'
  /**
   * DEPRECATED — the month's profit over the high-water mark, a second way
   * of computing a return. Screens show {@link periodReturnPct} instead.
   */
  performanceGain: number
  /**
   * The month's return as every other page computes it: its UTC days' %
   * added, after fees, stored on the invoice when it was made. Null = not
   * recorded (an invoice from before 2026-12-19 that was not backfilled).
   */
  periodReturnPct: number | null
  currentBalance: number
  hwmBefore: number | null
  hwmAfter: number | null
  realizedPnl: number
  unrealizedPnl: number
  feeRealized: number
  feeUnrealized: number
  /**
   * The rate each fee line was charged at, from the API's own unrounded
   * figures; null when no rate applied (nothing charged, a loss, a fee typed
   * by hand). Print it with {@link feeShareLabel}.
   */
  realizedRate: number | null
  unrealizedRate: number | null
  /** The rate as a plain number for screens that always print one (the
   *  customer's default when none applied). Prefer {@link feeShareLabel}. */
  realizedPercent: number
  unrealizedPercent: number
  depositAmount?: number
  /**
   * Net money added (+) or taken out (−) during the month. Never billed as
   * profit or counted as a loss: the high-water mark moves by the same amount
   * (2026-11-08), which is why a mark can go DOWN.
   */
  capitalFlow: number
  /**
   * The account value with the month's transfers set aside — what the
   * high-water-mark test compared with `hwmBefore`. Null on an older API.
   */
  performanceEquity: number | null
  /**
   * Profit on trades still open that the comparison left out, because it is
   * not billed (2026-12-28). Null = it counted: an older invoice, or a
   * customer whose own rate bills open profit.
   */
  openProfitSetAside: number | null
  /**
   * The month's closed trades BEFORE exchange fees, and those fees; with
   * `realizedPnl` (after fees) they read "before − fees = billed on". Null =
   * not recorded (an older API, or an account whose trades are gone).
   */
  realizedPnlGross: number | null
  exchangeFees: number | null
  /** Small fees from earlier months added to this month's own; 0 = none. */
  carriedIn: number
  /**
   * What moved on to the next bill because it was too small to send
   * (2026-12-28); 0 = nothing. Fees + carriedIn − carriedOut = totalFee.
   */
  carriedOut: number
  /** The smallest bill sent today; null = every amount is billed. */
  minimumBill: number | null
  isFirstInvoice: boolean
  referenceLabel: string
  referenceValue: number
  /** How a paid invoice was paid: stripe | tron | coinsbuy | manual; null = not paid / not recorded. */
  paymentProvider: string | null
}

/** Raw invoice row as returned by the API (`Invoice::toApiArray`). */
export interface ApiInvoice {
  id: string
  user_id?: string
  exchange: ExchangeKind
  formatted_id: string
  account_name: string
  month_year: string
  month_label: string
  invoice_date: string
  due_date: string
  paid_date: string | null
  status: InvoiceStatus
  is_overdue: boolean
  /** These six are absent from an API older than 2026-12-19. */
  state?: 'no_fee' | 'paid' | 'overdue' | 'outstanding'
  chargeable?: boolean
  below_mark?: boolean
  realized_rate?: number | null
  unrealized_rate?: number | null
  period_return_pct?: number | null
  total_fee: number
  /** Absent from an API older than 2026-09-30 — read as 'pnl'. */
  fee_source?: InvoiceFeeSource
  currency: string
  performance_gain: number
  current_balance: number
  hwm_before: number | null
  hwm_after: number | null
  realized_pnl: number
  unrealized_pnl: number
  fee_realized: number
  fee_unrealized: number
  deposit_amount?: number
  /** Absent from an API older than 2026-11-08 — read as 0. */
  capital_flow?: number
  /** These three are absent from an API older than 2026-11-10. */
  performance_equity?: number | null
  /** Absent from an API older than 2026-12-28. */
  open_profit_set_aside?: number | null
  realized_pnl_gross?: number | null
  exchange_fees?: number | null
  /** These three are absent from an API older than 2026-12-28. */
  carried_in?: number | null
  carried_out?: number | null
  minimum_bill?: number | null
  is_first_invoice: boolean
  reference_label: string
  reference_value: number
  payment_provider?: string | null
}

const API_STATE: Record<NonNullable<ApiInvoice['state']>, InvoiceState> = {
  no_fee: 'noFee',
  paid: 'paid',
  overdue: 'overdue',
  outstanding: 'outstanding',
}

/**
 * The rate for an API that does not send one (before 2026-12-19): the old
 * fee ÷ profit, kept to two decimals rather than rounded to a whole percent
 * (17.5% used to print as 18%).
 */
function legacyRate(fee: number, profit: number): number | null {
  return fee > 0 && profit > 0 ? Math.round((fee / profit) * 10000) / 100 : null
}

/** Map an API invoice row into the UI `Invoice` shape. */
export function mapApiInvoice(row: ApiInvoice): Invoice {
  const manual = row.fee_source === 'manual'
  const realizedRate =
    row.realized_rate !== undefined ? row.realized_rate : manual ? null : legacyRate(row.fee_realized, row.realized_pnl)
  const unrealizedRate =
    row.unrealized_rate !== undefined
      ? row.unrealized_rate
      : manual
        ? null
        : legacyRate(row.fee_unrealized, row.unrealized_pnl)
  const status: InvoiceStatus = row.status === 'paid' ? 'paid' : 'pending'
  return {
    id: row.id,
    exchange: row.exchange,
    formattedId: row.formatted_id,
    accountName: row.account_name,
    monthLabel: row.month_label,
    monthYear: row.month_year,
    invoiceDate: row.invoice_date,
    dueDate: row.due_date,
    paidDate: row.paid_date,
    status,
    isOverdue: row.is_overdue,
    state: row.state
      ? API_STATE[row.state]
      : invoiceState({ status, totalFee: row.total_fee, isOverdue: row.is_overdue }),
    belowMark:
      // Closed profit that went uncharged (the API's rule): a closed loss
      // with a bigger open gain is a $0 month for another reason.
      row.below_mark ?? (row.total_fee <= 0 && !manual && row.realized_pnl > 0),
    totalFee: row.total_fee,
    feeSource: row.fee_source === 'manual' ? 'manual' : 'pnl',
    currency: 'USD',
    performanceGain: row.performance_gain,
    periodReturnPct: row.period_return_pct ?? null,
    currentBalance: row.current_balance,
    hwmBefore: row.hwm_before,
    hwmAfter: row.hwm_after,
    realizedPnl: row.realized_pnl,
    unrealizedPnl: row.unrealized_pnl,
    feeRealized: row.fee_realized,
    feeUnrealized: row.fee_unrealized,
    realizedRate,
    unrealizedRate,
    realizedPercent: realizedRate ?? REALIZED_FEE_PERCENT,
    unrealizedPercent: unrealizedRate ?? UNREALIZED_FEE_PERCENT,
    depositAmount: row.deposit_amount,
    capitalFlow: row.capital_flow ?? 0,
    performanceEquity: row.performance_equity ?? null,
    openProfitSetAside: row.open_profit_set_aside ?? null,
    realizedPnlGross: row.realized_pnl_gross ?? null,
    exchangeFees: row.exchange_fees ?? null,
    carriedIn: row.carried_in ?? 0,
    carriedOut: row.carried_out ?? 0,
    minimumBill: row.minimum_bill ?? null,
    isFirstInvoice: row.is_first_invoice,
    referenceLabel: row.reference_label,
    referenceValue: row.reference_value,
    paymentProvider: row.payment_provider ?? null,
  }
}

/**
 * How the high-water mark decides a fee, in the one wording every billing
 * surface prints. The mark decides WHETHER a month is billed, never how much
 * of it: a month that ends above it is billed on its whole closed profit, the
 * part that won back an earlier loss included. So never "only the part above
 * the mark" or "never twice on the same profit" (the user, 2026-12-28).
 */
export const MARK_RULE =
  'You pay no fee until your account ends a month above it. When it does, the fee is worked out on that month’s whole closed profit, not only the part above the mark.'

/**
 * One sentence on the month's deposits / withdrawals, or null when no money
 * moved. Shared by the invoice page, the printable document and the admin
 * view so all three say the same thing.
 */
export function capitalFlowNote(inv: Invoice): string | null {
  const flow = Math.round(inv.capitalFlow * 100) / 100
  if (flow === 0) return null
  // fmtMoney prints the absolute value, so the verb carries the direction.
  const moved = flow > 0 ? `added ${fmtMoney(flow)}` : `took out ${fmtMoney(flow)}`
  return `This month you ${moved}. Money you add or take out is not profit or loss, so it was not billed — the high-water mark moved by the same amount.`
}

/**
 * What a fee line says it was worked out from: "17.5% of +$500.00" when a
 * rate applied; "+$500.00, below your high-water mark" for a month that made
 * money and was not charged; the P&L alone otherwise (a loss has no rate).
 * The page used to divide in the browser and print "0% of +$500.00".
 */
export function feeShareLabel(inv: Invoice, part: 'realized' | 'unrealized'): string {
  const pnl = part === 'realized' ? inv.realizedPnl : inv.unrealizedPnl
  const rate = part === 'realized' ? inv.realizedRate : inv.unrealizedRate
  if (rate !== null) return `${rate}% of ${fmtSignedMoney(pnl)}`
  if (inv.belowMark && pnl > 0) return `${fmtSignedMoney(pnl)}, below your high-water mark`
  return fmtSignedMoney(pnl)
}

/** The state in words. A month whose fee moved on is not a month with no fee. */
export function invoiceLabel(inv: Invoice): string {
  return inv.state === 'noFee' && inv.carriedOut > 0 ? 'Moved to next bill' : INVOICE_STATE_LABEL[inv.state]
}

/** One sentence on what moved to the next bill, or null when nothing did. */
export function movedNote(inv: Invoice): string | null {
  if (inv.carriedOut <= 0) return null
  const amount = fmtMoney(inv.carriedOut)
  if (inv.feeSource === 'manual') {
    return `${amount} of small fees from earlier months is not in this amount. It moves to your next bill.`
  }
  if (inv.feeRealized + inv.feeUnrealized <= 0) {
    return `No new fee this month. ${amount} of small fees from earlier months moves to your next bill.`
  }
  return `${amount} is too small to bill on its own, so it moves to your next bill. Nothing to pay now.`
}

/** A period earns a fee only when its total fee is positive. */
export const hasFee = (inv: Invoice): boolean => inv.totalFee > 0

/**
 * Whole days from today to an invoice's due date — negative when it is already
 * past due, `null` when the due date can't be parsed.
 */
export function daysUntilDue(inv: Invoice): number | null {
  const due = new Date(`${inv.dueDate.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(due.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((due.getTime() - today.getTime()) / 86_400_000)
}

export interface EmptyInvoices {
  title: string
  text: string
  /** Really nothing to pay anywhere: the green tick. */
  allClear: boolean
  /** The rest is on another exchange: offer the way to it. */
  showAll: boolean
}

/**
 * What an empty list on the invoices page says. With an exchange chip on, the
 * list is empty for THAT exchange only: until 2026-12-29 it still read "All
 * your billing periods have been paid." while another exchange had a bill due.
 */
export function emptyInvoicesText(
  tab: 'outstanding' | 'history',
  exchange: 'all' | ExchangeKind,
  invoices: Invoice[],
): EmptyInvoices {
  const owed = (i: Invoice) => i.state === 'outstanding' || i.state === 'overdue'
  const elsewhere = invoices.filter(
    (i) => exchange !== 'all' && i.exchange !== exchange && owed(i) === (tab === 'outstanding'),
  )
  if (elsewhere.length > 0) {
    const here = venueLabel([exchange])
    const there = venueLabel([...new Set(elsewhere.map((i) => i.exchange))])
    return tab === 'outstanding'
      ? {
          title: `Nothing to pay on ${here}`,
          text: `You still have ${elsewhere.length} unpaid invoice${elsewhere.length === 1 ? '' : 's'} on ${there}.`,
          allClear: false,
          showAll: true,
        }
      : { title: `No history on ${here}`, text: `Your past invoices are on ${there}.`, allClear: false, showAll: true }
  }
  if (tab === 'history') {
    return {
      title: 'No payment history',
      text: "You haven't paid any billing periods yet.",
      allClear: false,
      showAll: false,
    }
  }
  return {
    title: 'No outstanding invoices',
    text:
      invoices.length === 0
        ? 'You have no invoices yet. They are generated monthly from your trading profit.'
        : 'All your billing periods have been paid.',
    allClear: true,
    showAll: false,
  }
}

export interface BillingStats {
  totalPaymentsMade: number
  totalAmountPaid: number
  lastFeePaid: number
  lastPaidMonth: string | null
  outstandingAmount: number
  outstandingCount: number
  currentHWM: number | null
}

export function calculateBillingStats(invoices: Invoice[]): BillingStats {
  // By STATE, not by the stored status: a $0 month is stored `paid` and is
  // neither a payment made nor an amount owed. Counted by status, "Total
  // payments made" included them and "Last fee paid" could read $0.00.
  const paid = invoices.filter((i) => i.state === 'paid')
  const unpaid = invoices.filter((i) => i.state === 'overdue' || i.state === 'outstanding')

  const last = paid.reduce<Invoice | null>((latest, inv) => {
    const d = inv.paidDate ?? inv.invoiceDate
    const ld = latest ? (latest.paidDate ?? latest.invoiceDate) : ''
    return !latest || d > ld ? inv : latest
  }, null)

  const latestHwm = [...invoices].sort((a, b) =>
    b.invoiceDate.localeCompare(a.invoiceDate)
  )[0]

  return {
    totalPaymentsMade: paid.length,
    totalAmountPaid: paid.reduce((sum, i) => sum + i.totalFee, 0),
    lastFeePaid: last ? last.totalFee : 0,
    lastPaidMonth: last ? last.monthLabel : null,
    outstandingAmount: unpaid.reduce((sum, i) => sum + Math.max(0, i.totalFee), 0),
    outstandingCount: unpaid.length,
    currentHWM: latestHwm?.hwmAfter ?? latestHwm?.hwmBefore ?? null,
  }
}
