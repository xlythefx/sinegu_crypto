import { describe, expect, it } from 'vitest'
import { calculateBillingStats, emptyInvoicesText, feeShareLabel, invoiceLabel, mapApiInvoice, movedNote, type ApiInvoice } from './billing'

const row = (over: Partial<ApiInvoice> = {}): ApiInvoice => ({
  id: '1',
  exchange: 'binance',
  formatted_id: 'INV-2026-0001',
  account_name: 'Main',
  month_year: '2026-11',
  month_label: 'November 2026',
  invoice_date: '2026-12-01',
  due_date: '2026-12-04',
  paid_date: null,
  status: 'pending',
  is_overdue: false,
  state: 'outstanding',
  chargeable: true,
  below_mark: false,
  realized_rate: 20,
  unrealized_rate: null,
  period_return_pct: 4.68,
  total_fee: 100,
  currency: 'USD',
  performance_gain: 50,
  current_balance: 1500,
  hwm_before: 1000,
  hwm_after: 1500,
  realized_pnl: 500,
  unrealized_pnl: 0,
  fee_realized: 100,
  fee_unrealized: 0,
  is_first_invoice: false,
  reference_label: 'Previous HWM',
  reference_value: 1000,
  ...over,
})

describe('an invoice says where it stands once, from the API', () => {
  it('reads the state the API sends', () => {
    expect(mapApiInvoice(row()).state).toBe('outstanding')
    expect(mapApiInvoice(row({ state: 'overdue', is_overdue: true })).state).toBe('overdue')
    expect(mapApiInvoice(row({ state: 'paid', status: 'paid' })).state).toBe('paid')
  })

  it('never calls a $0 month paid', () => {
    // Stored `paid` by the API, but nothing was paid and nothing is owed.
    const noFee = mapApiInvoice(row({ state: 'no_fee', status: 'paid', total_fee: 0, fee_realized: 0, realized_pnl: -40 }))
    expect(noFee.state).toBe('noFee')
  })

  it('works the state out itself for an API that does not send one', () => {
    const old = row({ status: 'paid', total_fee: 0 })
    delete old.state
    expect(mapApiInvoice(old).state).toBe('noFee')
  })
})

describe('the rate printed is the rate charged', () => {
  it('keeps a customer on 17.5% at 17.5%, not 18%', () => {
    const inv = mapApiInvoice(row({ realized_rate: 17.5, fee_realized: 87.5, total_fee: 87.5 }))
    expect(inv.realizedRate).toBe(17.5)
    expect(feeShareLabel(inv, 'realized')).toBe('17.5% of +$500.00')
  })

  it('says a profitable month under the mark is under the mark', () => {
    // It used to read "0% of +$500.00" and then "No profit was made".
    const inv = mapApiInvoice(
      row({ state: 'no_fee', status: 'paid', total_fee: 0, fee_realized: 0, chargeable: false, below_mark: true, realized_rate: null }),
    )
    expect(inv.belowMark).toBe(true)
    expect(feeShareLabel(inv, 'realized')).toBe('+$500.00, below your high-water mark')
  })

  it('quotes no rate on a loss', () => {
    const inv = mapApiInvoice(
      row({ state: 'no_fee', status: 'paid', total_fee: 0, fee_realized: 0, realized_pnl: -35, chargeable: false, realized_rate: null }),
    )
    expect(feeShareLabel(inv, 'realized')).toBe('−$35.00')
  })

  it('carries the month return the API stored, or none', () => {
    expect(mapApiInvoice(row()).periodReturnPct).toBe(4.68)
    const old = row()
    delete old.period_return_pct
    expect(mapApiInvoice(old).periodReturnPct).toBeNull()
  })
})

describe('billing totals count payments, not $0 months', () => {
  const invoices = [
    mapApiInvoice(row({ id: '3', state: 'outstanding', total_fee: 40, month_label: 'November 2026', invoice_date: '2026-12-01' })),
    mapApiInvoice(row({ id: '2', state: 'paid', status: 'paid', total_fee: 60, paid_date: '2026-11-03', month_label: 'October 2026', invoice_date: '2026-11-01' })),
    // A $0 month stored `paid`, made AFTER the real payment.
    mapApiInvoice(row({ id: '1', state: 'no_fee', status: 'paid', total_fee: 0, fee_realized: 0, paid_date: '2026-11-20', month_label: 'September 2026', invoice_date: '2026-10-01' })),
  ]

  it('counts one payment made and its amount', () => {
    const stats = calculateBillingStats(invoices)
    expect(stats.totalPaymentsMade).toBe(1)
    expect(stats.totalAmountPaid).toBe(60)
    // Not the $0 row, though it carries the later date.
    expect(stats.lastFeePaid).toBe(60)
    expect(stats.lastPaidMonth).toBe('October 2026')
  })

  it('counts what is still owed', () => {
    const stats = calculateBillingStats(invoices)
    expect(stats.outstandingCount).toBe(1)
    expect(stats.outstandingAmount).toBe(40)
  })
})

describe('"below the mark" is about closed profit', () => {
  it('does not blame the mark for a month that lost on closed trades (older API, no flag sent)', () => {
    // A closed loss with a bigger open gain: no fee, but not because of the mark.
    const old = row({ status: 'paid', total_fee: 0, fee_realized: 0, realized_pnl: -50, unrealized_pnl: 120 })
    delete old.state
    delete old.below_mark
    expect(mapApiInvoice(old).belowMark).toBe(false)
  })

  it('still says so for closed profit that was not charged', () => {
    const old = row({ status: 'paid', total_fee: 0, fee_realized: 0, realized_pnl: 64 })
    delete old.state
    delete old.below_mark
    expect(mapApiInvoice(old).belowMark).toBe(true)
  })
})

describe('open profit left out of the high-water mark', () => {
  it('reads the amount the API set aside', () => {
    expect(mapApiInvoice(row({ open_profit_set_aside: 200 })).openProfitSetAside).toBe(200)
  })

  it('is null for an older invoice, where it counted', () => {
    expect(mapApiInvoice(row()).openProfitSetAside).toBeNull()
    expect(mapApiInvoice(row({ open_profit_set_aside: null })).openProfitSetAside).toBeNull()
  })
})

describe('a fee too small to bill moves to the next bill', () => {
  const moved = (over: Partial<ApiInvoice> = {}) =>
    mapApiInvoice(row({ state: 'no_fee', status: 'paid', total_fee: 0, fee_realized: 1.6, realized_pnl: 8, carried_in: 2, carried_out: 3.6, ...over }))

  it('is labelled as moved, never as a month with no fee or a payment', () => {
    expect(invoiceLabel(moved())).toBe('Moved to next bill')
    expect(invoiceLabel(mapApiInvoice(row({ state: 'no_fee', status: 'paid', total_fee: 0, fee_realized: 0 })))).toBe('No fee')
    expect(invoiceLabel(mapApiInvoice(row({ carried_in: 2 })))).toBe('Outstanding')
  })

  it('says what moved', () => {
    expect(movedNote(moved())).toBe('$3.60 is too small to bill on its own, so it moves to your next bill. Nothing to pay now.')
    expect(movedNote(mapApiInvoice(row()))).toBeNull()
  })

  it('says an amount keeps waiting when the month itself had no fee', () => {
    expect(movedNote(moved({ fee_realized: 0, realized_pnl: -50, carried_out: 2 }))).toBe(
      'No new fee this month. $2.00 of small fees from earlier months moves to your next bill.',
    )
  })

  it('says a typed fee leaves the waiting amount out', () => {
    const typed = mapApiInvoice(row({ fee_source: 'manual', total_fee: 3, fee_realized: 0, carried_in: null, carried_out: 2 }))
    expect(invoiceLabel(typed)).toBe('Outstanding')
    expect(movedNote(typed)).toBe('$2.00 of small fees from earlier months is not in this amount. It moves to your next bill.')
  })

  it('reads an API that does not send it as nothing moved', () => {
    const inv = mapApiInvoice(row())
    expect([inv.carriedIn, inv.carriedOut, inv.minimumBill]).toEqual([0, 0, null])
  })
})

describe('an empty invoice list never says more than it knows (2026-12-29)', () => {
  const owed = mapApiInvoice(row({ exchange: 'binance', state: 'outstanding' }))
  const late = mapApiInvoice(row({ exchange: 'binance', state: 'overdue', is_overdue: true }))
  const paid = mapApiInvoice(row({ exchange: 'binance', status: 'paid', state: 'paid' }))

  it('does not say all is paid while another exchange has a bill due', () => {
    const t = emptyInvoicesText('outstanding', 'mexc', [owed, paid])
    expect(t.title).toBe('Nothing to pay on MEXC')
    expect(t.text).toBe('You still have 1 unpaid invoice on Binance.')
    expect(t.allClear).toBe(false)
    expect(t.showAll).toBe(true)
  })

  it('counts them, overdue ones included', () => {
    expect(emptyInvoicesText('outstanding', 'mexc', [owed, late]).text).toBe('You still have 2 unpaid invoices on Binance.')
  })

  it('says all is paid when it is, with or without an exchange picked', () => {
    expect(emptyInvoicesText('outstanding', 'all', [paid])).toMatchObject({ title: 'No outstanding invoices', text: 'All your billing periods have been paid.', allClear: true, showAll: false })
    expect(emptyInvoicesText('outstanding', 'binance', [paid]).text).toBe('All your billing periods have been paid.')
  })

  it('keeps the first-invoice sentence for an account with none', () => {
    expect(emptyInvoicesText('outstanding', 'all', []).text).toContain('You have no invoices yet')
    expect(emptyInvoicesText('outstanding', 'mexc', []).text).toContain('You have no invoices yet')
  })

  it('does not say nothing was ever paid when the history is on another exchange', () => {
    const t = emptyInvoicesText('history', 'mexc', [paid])
    expect(t.title).toBe('No history on MEXC')
    expect(t.text).toBe('Your past invoices are on Binance.')
    expect(t.showAll).toBe(true)
    expect(emptyInvoicesText('history', 'all', [owed]).text).toBe("You haven't paid any billing periods yet.")
    expect(emptyInvoicesText('history', 'mexc', [owed])).toMatchObject({ text: "You haven't paid any billing periods yet.", showAll: false })
  })
})
