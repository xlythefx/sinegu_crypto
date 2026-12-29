// Sample answers for the screenshot skill. EVERY name, email and amount here
// is invented — this repo is public, and a screenshot must never depend on
// (or show) a real customer. Add an entry when a page you capture reports an
// "unanswered" endpoint in the gallery.
//
// answer(method, path, url) → a JSON body, `null` for 204, or undefined when
// there is no sample (the page then gets a 404 and the gallery lists it).

export const ADMIN_USER = {
  uni_id: 'sample-admin', name: 'Sample Admin', email: 'admin@example.test', status: 'active',
  type: 'admin', email_verified: true, has_exchange_account: false, has_password: true,
}

export const TRADER_USER = {
  ...ADMIN_USER, uni_id: 'sample-trader', name: 'Sample Trader', email: 'trader@example.test', type: 'user',
  has_exchange_account: true,
}

// ---------------------------------------------------------------- invoices
function invoice(id, name, month, fee, paid = null) {
  const [y, m] = month.split('-').map(Number)
  const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const due = new Date(Date.UTC(y, m, 4)).toISOString().slice(0, 10)
  return {
    id: String(id), user_id: `u-${name}`, exchange: 'binance', formatted_id: `INV-${y}-${String(id).padStart(4, '0')}`,
    account_name: 'Main', month_year: month, month_label: label, invoice_date: `${due.slice(0, 8)}01`, due_date: due,
    paid_date: paid, status: 'paid', is_overdue: false, total_fee: fee, fee_source: 'pnl', currency: 'USD',
    performance_gain: fee * 5, current_balance: 2000, hwm_before: 1800, hwm_after: 1900, realized_pnl: fee * 5,
    unrealized_pnl: 0, fee_realized: fee, fee_unrealized: 0, deposit_amount: 0, capital_flow: 0,
    performance_equity: 1900, realized_pnl_gross: fee * 5, exchange_fees: 0, is_first_invoice: false,
    reference_label: 'High-water mark', reference_value: 1800,
    user_name: name, user_email: `${name.split(' ')[0].toLowerCase()}@example.test`,
    payment_provider: paid && fee > 0 ? ['tron', 'stripe', 'manual'][id % 3] : null,
  }
}
const INVOICES = [
  invoice(15, 'Daniel Moreau', '2026-10', 24.04, '2026-11-10'),
  invoice(16, 'Liam Becker', '2026-10', 0), invoice(17, 'Sofia Ramos', '2026-10', 0),
  invoice(18, 'Noah Klein', '2026-10', 0), invoice(19, 'Emma Duarte', '2026-10', 0),
  invoice(10, 'Daniel Moreau', '2026-09', 35.03, '2026-10-02'), invoice(11, 'Liam Becker', '2026-09', 12.4, '2026-10-03'),
  invoice(12, 'Sofia Ramos', '2026-09', 2.44, '2026-10-02'), invoice(13, 'Noah Klein', '2026-09', 5.12, '2026-10-04'),
  invoice(14, 'Emma Duarte', '2026-09', 3.0, '2026-10-02'), invoice(6, 'Daniel Moreau', '2026-08', 3.5, '2026-09-30'),
  invoice(7, 'Liam Becker', '2026-08', 1.28, '2026-09-03'), invoice(8, 'Sofia Ramos', '2026-08', 0.88, '2026-09-02'),
  // A trade was still open when the bill was made: its profit is left out of the high-point test.
  { ...invoice(40, 'Sofia Ramos', '2026-12', 20), status: 'pending', current_balance: 1300, unrealized_pnl: 200, open_profit_set_aside: 200,
    hwm_before: 1000, performance_equity: 1100, hwm_after: 1100, performance_gain: 100, realized_pnl: 100, realized_pnl_gross: 108, exchange_fees: 8, reference_value: 1000 },
  // A fee too small to bill moved on, and the next month's bill carries it.
  { ...invoice(41, 'Noah Klein', '2026-11', 0), state: 'no_fee', realized_rate: 20, fee_realized: 3.2, realized_pnl: 16, realized_pnl_gross: 18, exchange_fees: 2, carried_out: 3.2, minimum_bill: 10 },
  { ...invoice(42, 'Noah Klein', '2026-12', 21.2), state: 'outstanding', status: 'pending', realized_rate: 20, fee_realized: 18, realized_pnl: 90, realized_pnl_gross: 97, exchange_fees: 7, carried_in: 3.2, minimum_bill: 10 },
  // One overdue, so Outstanding and "Mark paid" have something to show.
  { ...invoice(31, 'Liam Becker', '2026-10', 12.4), status: 'pending', is_overdue: true, paid_date: null, payment_provider: null },
]
const charged = INVOICES.filter((i) => i.total_fee > 0)
const unpaid = charged.filter((i) => i.status !== 'paid')
const INVOICES_BODY = {
  success: true,
  invoices: INVOICES,
  summary: {
    total_collected: Math.round(charged.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total_fee, 0) * 100) / 100,
    count_total: INVOICES.length, count_paid: charged.length - unpaid.length, count_pending: unpaid.length,
    count_no_fee: INVOICES.length - charged.length,
    outstanding_amount: Math.round(unpaid.reduce((s, i) => s + i.total_fee, 0) * 100) / 100,
  },
}

// ---------------------------------------------------------------- crypto transfers
const WALLET = 'T9yD14Nj9j7xAB4dbGeiX9h8unkKLxmGkn' // a test-fixture address, not ours
function transfer(id, units, daysAgo, invoiceId) {
  const ts = Date.now() - daysAgo * 86400000
  const hash = `${String(id).repeat(8)}abcdef`.padEnd(64, '0')
  return {
    id, network: 'mainnet', tx_hash: hash, explorer_url: `https://tronscan.org/#/transaction/${hash}`,
    from_address: 'T9yD14Nj9j7xAB4dbGeiX9h8unkKsN8FyA', to_address: WALLET, contract_address: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    contract_trusted: true, token_symbol_reported: 'USDT', amount: (units / 1e6).toFixed(6), amount_usd: units / 1e6,
    value_raw: String(units), block_timestamp: ts, seen_at: new Date(ts).toISOString(), confirmed: true,
    status: 'settled', reject_reason: null, intent_id: id, invoice_id: invoiceId, settled_by: 'watcher',
    settled_at: new Date(ts + 60000).toISOString(), note: null, attributable: false,
    attribution_blocked_reason: 'Already settled.', suggestions: [], candidate_invoice_ids: [], claims: [], disputed: false,
  }
}
const TRANSFERS_BODY = {
  success: true,
  networks: [{
    name: 'mainnet', configured: true, address: WALLET, address_valid: true, contract_valid: true,
    label: 'TRC-20 (TRON)', last_scan_at: new Date(Date.now() - 40000).toISOString(), scan_stale: false,
    budget_exhausted_at: null, last_transfer_at: new Date(Date.now() - 2 * 86400000).toISOString(),
  }],
  counts: { all: 3, unmatched: 0, settled: 3, ignored: 0, rejected: 0, disputed: 0 },
  transfers: [transfer(5, 35030000, 9, 10), transfer(4, 3000000, 9.2, 14), transfer(3, 3500000, 11, 6)],
}

// ---------------------------------------------------------------- overview
const OVERVIEW_BODY = {
  success: true,
  attention: {
    blocked_keys: [], blocked_keys_count: 0, pending_users: [], pending_users_count: 0,
    overdue_invoices: { count: 0, amount: 0 }, unpaid_invoices: { count: 0, amount: 0 }, unmatched_transfers: 0,
    recent_payments: {
      count: 2, amount: 27.54, days: 7,
      latest: [
        { invoice_id: 15, uni_id: 'u-daniel', name: 'Daniel Moreau', exchange: 'binance', month_year: '2026-10', amount: 24.04, provider: 'stripe', paid_at: new Date(Date.now() - 5 * 3600000).toISOString() },
        { invoice_id: 21, uni_id: 'u-liam', name: 'Liam Becker', exchange: 'binance', month_year: '2026-10', amount: 3.5, provider: 'tron', paid_at: new Date(Date.now() - 4 * 86400000).toISOString() },
      ],
    },
    disputed_payments: 0, killed_assets: [],
    // High-risk alerts (invented): one feed breach, one engine outage.
    risk_alerts: [
      {
        id: 7, kind: 'feed_breach', label: 'Wrong accounts traded',
        title: 'A customer account filled a sub-master signal (BUY LTCUSDT on Binance)',
        lines: [
          'Carla Customer · Main — role user, belongs to the main feed.',
          'Only sub-master accounts should trade the sub-master feed. Check the account and close the stray position if it should not be there.',
        ],
        exchange: 'binance', trade_log_id: 9001, occurrences: 1,
        first_seen_at: new Date(Date.now() - 40 * 60000).toISOString(),
        last_seen_at: new Date(Date.now() - 40 * 60000).toISOString(), emailed: true,
      },
      {
        id: 6, kind: 'engine_down', label: 'Bot engine not answering',
        title: 'The trading engine did not answer its health check',
        lines: ['No signal can be traded while it is down.', 'Restart it from Bot Engine and check its log.'],
        exchange: null, trade_log_id: null, occurrences: 3,
        first_seen_at: new Date(Date.now() - 3 * 3600000).toISOString(),
        last_seen_at: new Date(Date.now() - 2 * 3600000).toISOString(), emailed: true,
      },
    ],
    signals_today: { signals: 6, with_problems: 0, filled: 30, skipped: 2, failed: 0, reasons: { 'maxed sizing': 2 } },
    paused_for_payment: 0,
    outside_closes: {
      count: 1,
      latest: [{ id: 1, exchange: 'binance', uni_id: 'u-noah', account_name: 'Main', demo: false, symbol: 'LTCUSDT', side: 'short', realized_pnl: -4.2, closed_at: new Date(Date.now() - 86400000).toISOString() }],
    },
  },
  headline: {
    master_balance: 12456.2, master_today_pnl: 41.2, master_today_trades: 2,
    active_traders_today: 5, customers_live: 6, collected_this_month: 27.54,
  },
}

// ---------------------------------------------------------------- visitors
function visitorSeries() {
  const visitors = { 16: 2, 15: 5, 14: 3, 12: 41, 11: 6, 9: 18, 8: 7, 7: 17, 5: 12, 4: 33, 3: 16 }
  const signups = { 25: 3, 18: 1, 4: 1 }
  const out = []
  for (let back = 29; back >= 0; back--) {
    const day = new Date(Date.now() - back * 86400000).toISOString().slice(0, 10)
    const v = visitors[back] ?? 0
    out.push({ start: day, visitors: v, views: Math.round(v * 1.6), signups: signups[back] ?? 0 })
  }
  return out
}
function visitorSummary(_user, _path, query) {
  const from = query?.get('from') ?? ''
  if (from && from === query?.get('to')) return visitorDay(from)
  const series = visitorSeries()
  const total = series.reduce((s, b) => s + b.visitors, 0)
  return {
    success: true, range: { from: series[0].start, to: series.at(-1).start },
    since: new Date(Date.now() - 16 * 86400000).toISOString().slice(0, 10), ip_days: 90,
    totals: { visitors: total, views: Math.round(total * 1.6), signups: 5, signup_rate: 3.1, live_now: 1 },
    bucket: 'day', series,
    funnel: [
      { key: 'visited', count: total }, { key: 'opened_signup', count: 22 }, { key: 'signed_up', count: 5 },
      { key: 'verified', count: 4 }, { key: 'approved', count: 3 }, { key: 'connected', count: 2 },
    ],
    pages: [{ path: '/', views: 180, visitors: 120 }, { path: '/auth', views: 60, visitors: 40 }],
    sources: [{ label: 'Direct', direct: true, hosts: [], visitors: 90 }, { label: 't.me', direct: false, hosts: ['t.me'], visitors: 40 }],
    referral_codes: [], campaigns: [], heard_about: [],
    countries: [{ value: 'TH', visitors: 60 }, { value: 'PH', visitors: 35 }, { value: 'IL', visitors: 25 }],
    devices: [{ value: 'mobile', visitors: 80 }, { value: 'desktop', visitors: 40 }],
    browsers: [{ value: 'Chrome', visitors: 90 }, { value: 'Safari', visitors: 30 }],
    systems: [{ value: 'Android', visitors: 60 }, { value: 'iOS', visitors: 30 }, { value: 'Windows', visitors: 30 }],
    filtered: { bot: 3, foreign: 5, unknown_page: 0, team: 16, flood: 0, repeat: 5, suspicious: 0 },
  }
}
/** One clicked day (from = to): a smaller, different mix, so the narrowing shows. */
function visitorDay(day) {
  const v = visitorSeries().find((b) => b.start === day)?.visitors || 12
  return {
    success: true, range: { from: day, to: day }, since: day, ip_days: 90,
    totals: { visitors: v, views: Math.round(v * 1.8), signups: 1, signup_rate: r2((1 / v) * 100), live_now: 0 },
    bucket: 'day', series: [{ start: day, visitors: v, views: Math.round(v * 1.8), signups: 1 }],
    funnel: [
      { key: 'visited', count: v }, { key: 'opened_signup', count: 4 }, { key: 'signed_up', count: 1 },
      { key: 'verified', count: 1 }, { key: 'approved', count: 1 }, { key: 'connected', count: 0 },
    ],
    pages: [
      { path: '/', views: Math.round(v * 1.1), visitors: v }, { path: '/binance-offer', views: 9, visitors: 7 },
      { path: '/auth', views: 6, visitors: 4 }, { path: '/docs/binance', views: 5, visitors: 3 },
    ],
    sources: [
      { label: 't.me', direct: false, hosts: ['t.me'], visitors: Math.ceil(v * 0.6) },
      { label: 'Direct', direct: true, hosts: [], visitors: Math.floor(v * 0.4) },
    ],
    referral_codes: [], campaigns: [], heard_about: [{ slug: 'telegram', label: 'Telegram', count: 1 }],
    countries: [{ value: 'IL', visitors: Math.ceil(v * 0.5) }, { value: 'TH', visitors: Math.floor(v * 0.5) }],
    devices: [{ value: 'mobile', visitors: Math.ceil(v * 0.7) }, { value: 'desktop', visitors: Math.floor(v * 0.3) }],
    browsers: [{ value: 'Chrome', visitors: v }], systems: [{ value: 'Android', visitors: Math.ceil(v * 0.7) }, { value: 'Windows', visitors: Math.floor(v * 0.3) }],
    filtered: { bot: 1, foreign: 0, unknown_page: 0, team: 2, flood: 0, repeat: 1, suspicious: 0 },
  }
}
const VISITOR_LOG_BODY = {
  success: true, range: { from: '2026-10-01', to: '2026-10-31' }, rows: [],
  pagination: { total: 0, limit: 25, offset: 0 }, options: { pages: [], countries: [] }, ip_detail: null,
}

// ---------------------------------------------------------------- Admin Dashboard → Customers
function customerInsights() {
  const monday = new Date()
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
  const counts = [0, 0, 1, 0, 5, 3, 1, 3, 1, 0, 1, 0]
  const signups_weekly = counts.map((n, i) => ({
    week: new Date(monday.getTime() - (11 - i) * 7 * 86400000).toISOString().slice(0, 10), signups: n,
  }))
  const today = new Date().toISOString().slice(0, 10)
  const firstOfMonth = `${today.slice(0, 8)}01`
  const lastMonthEnd = new Date(Date.parse(`${firstOfMonth}T00:00:00Z`) - 86400000).toISOString().slice(0, 10)
  const row = (uni_id, name, pnl, pct, trades, feeShare = 0.18) => {
    const fees = r2(Math.abs(pnl) * feeShare + trades * 0.4)
    return { uni_id, name, pnl, pnl_gross: r2(pnl + fees), fees, pct, trades }
  }
  return {
    success: true, min_deposit: 1000,
    funnel: [
      { key: 'signed_up', count: 14 }, { key: 'approved', count: 12 }, { key: 'connected', count: 7 },
      { key: 'funded', count: 6 }, { key: 'traded_7d', count: 5 },
    ],
    active: { today: 4, d7: 5, d30: 6 },
    status: { pending: 1, active: 11, suspended: 2 },
    stopped_30d: { disconnected: 1, disabled: 1, key_blocked: 1 },
    signups_weekly,
    by_exchange: [
      { exchange: 'binance', live: 6, demo: 1, capital: 21430.5 },
      { exchange: 'mexc', live: 1, demo: 1, capital: 1210 },
      { exchange: 'bybit', live: 0, demo: 0, capital: 0 },
    ],
    top_capital: [
      { uni_id: 'u-daniel', name: 'Daniel Moreau', value: 9820.4 }, { uni_id: 'u-noah', name: 'Noah Klein', value: 5410.1 },
      { uni_id: 'u-sofia', name: 'Sofia Ramos', value: 2050.2 }, { uni_id: 'u-liam', name: 'Liam Becker', value: 1030.8 },
      { uni_id: 'u-emma', name: 'Emma Duarte', value: 990.5 },
    ],
    profit: {
      this_month: {
        from: firstOfMonth, to: today,
        master: row('m', 'Master', 182.4, 1.42, 9),
        customers: [
          row('u-sofia', 'Sofia Ramos', 31.2, 1.55, 9), row('u-noah', 'Noah Klein', 72.6, 1.38, 9),
          row('u-daniel', 'Daniel Moreau', 120.5, 1.27, 8), row('u-liam', 'Liam Becker', -2.4, -0.23, 6),
        ],
      },
      last_month: {
        from: `${lastMonthEnd.slice(0, 8)}01`, to: lastMonthEnd,
        master: row('m', 'Master', -610.3, -4.8, 31),
        customers: [
          row('u-sofia', 'Sofia Ramos', -0.9, -0.05, 30), row('u-liam', 'Liam Becker', -46.1, -4.6, 31),
          row('u-noah', 'Noah Klein', -262.4, -4.9, 31), row('u-daniel', 'Daniel Moreau', -511.7, -5.1, 24),
        ],
      },
    },
    most_missed_7d: [
      { uni_id: 'u-emma', name: 'Emma Duarte', missed: 12, top_reason: 'deposit below minimum' },
      { uni_id: 'u-liam', name: 'Liam Becker', missed: 4, top_reason: 'api key blocked' },
    ],
  }
}

// ---------------------------------------------------------------- one user's admin profile
// /admin/users/u-daniel — an invented customer: $2,000 in before August, $1,000
// more mid-September, three months of closes, one invoice per month worked
// out from those closes (20% of the month's profit after exchange fees).
export const SAMPLE_USER_ID = 'u-daniel'
const ISO = (d) => d.toISOString().slice(0, 10)
const r2 = (n) => Math.round(n * 100) / 100

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SYMBOLS = [['LTCUSDT', 0.6], ['RENDERUSDT', 0.25], ['SOLUSDT', 0.15]]
const STRATEGIES = ['VWMA Reversion', 'ANN Strategy V3 (QL)', 'ICT Asia (QL)']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function buildProfile() {
  const rand = seeded(7)
  const flows = { '2026-07-28': 2000, '2026-09-15': 1000 }
  const days = []
  let balance = 0
  const capital = {}
  const closing = {}
  for (let d = new Date(Date.UTC(2026, 6, 28)); d <= new Date(Date.UTC(2026, 9, 31)); d.setUTCDate(d.getUTCDate() + 1)) {
    const day = ISO(d)
    if (flows[day]) balance += flows[day]
    const trades = d.getUTCMonth() >= 7 && rand() < 0.55 ? 1 + Math.floor(rand() * 3) : 0
    if (!trades && !flows[day]) continue
    capital[day] = r2(balance)
    if (trades) {
      const gross = r2((rand() - 0.36) * 70)
      const fee = r2(0.6 * trades + rand() * 1.2)
      const net = r2(gross - fee)
      days.push({ day, trades, gross, fee, net, start: balance, wins: gross > 0 ? trades : 0 })
      balance += net
    }
    closing[day] = r2(balance)
  }

  const sum = (rows, k) => r2(rows.reduce((s, x) => s + x[k], 0))
  const monthly = ['2026-08', '2026-09', '2026-10'].map((month) => {
    const rows = days.filter((x) => x.day.startsWith(month))
    const trades = rows.reduce((s, x) => s + x.trades, 0)
    return { month, pnl: sum(rows, 'gross'), pnl_net: sum(rows, 'net'), fees: sum(rows, 'fee'), trades, win_rate: r2((rows.reduce((s, x) => s + x.wins, 0) / trades) * 100) }
  })
  const gross = sum(days, 'gross')
  const net = sum(days, 'net')
  const fees = sum(days, 'fee')
  const trades = days.reduce((s, x) => s + x.trades, 0)
  const winDays = days.filter((x) => x.gross > 0)
  const lossDays = days.filter((x) => x.gross <= 0)
  const unrealized = 12.4
  const byGross = [...days].sort((a, b) => b.gross - a.gross)
  const dow = Object.fromEntries(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => [w, { pnl: 0, pnl_net: 0, trades: 0 }]))
  for (const x of days) {
    const w = dow[WEEKDAYS[new Date(`${x.day}T00:00:00Z`).getUTCDay()]]
    w.pnl = r2(w.pnl + x.gross); w.pnl_net = r2(w.pnl_net + x.net); w.trades += x.trades
  }

  const analytics = {
    baseline: 3000, current_capital: r2(balance + unrealized), total_unrealized: unrealized,
    total_realized: gross, total_realized_net: net,
    fees: { total: fees, trades_with_fee: trades, trades_without_fee: 0, since: '2026-09-11' },
    total_return_abs: r2(gross + unrealized), total_return_abs_net: r2(net + unrealized),
    filters: { filtered: false, available_symbols: SYMBOLS.map(([s]) => s), available_strategies: [...STRATEGIES].sort() },
    trading_days: days.length,
    avg_daily_pnl: r2(gross / days.length), avg_daily_pnl_net: r2(net / days.length),
    best_day: { date: byGross[0].day, pnl: byGross[0].gross, pnl_net: byGross[0].net },
    worst_day: { date: byGross.at(-1).day, pnl: byGross.at(-1).gross, pnl_net: byGross.at(-1).net },
    daily_pnl: Object.fromEntries(days.map((x) => [x.day, x.gross])),
    daily_pnl_net: Object.fromEntries(days.map((x) => [x.day, x.net])),
    daily_capital: capital, daily_balance: closing, daily_unrecorded_fees: {}, daily_flows: flows,
    daily_returns: Object.fromEntries(days.map((x) => [x.day, {
      start_balance: r2(x.start), pnl: x.net, pnl_gross: x.gross,
      pct: r2((x.net / x.start) * 100), pct_gross: r2((x.gross / x.start) * 100), trades: x.trades,
    }])),
    initial_deposit: 0, day_of_week: dow, monthly,
    by_symbol: SYMBOLS.map(([symbol, share]) => ({
      symbol, trades: Math.round(trades * share), realized_pnl: r2(gross * share), realized_pnl_net: r2(net * share), fees: r2(fees * share),
    })),
    // Each sample day belongs to one strategy, so the rows add up to the page.
    by_strategy: STRATEGIES.map((strategy, i) => {
      const rows = days.filter((_, n) => n % STRATEGIES.length === i)
      const n = rows.reduce((t, x) => t + x.trades, 0)
      const won = rows.filter((x) => x.net > 0)
      const lost = rows.filter((x) => x.net < 0)
      const pcts = rows.map((x) => r2((x.net / x.start) * 100))
      let run = 0, peak = 0, dd = 0
      for (const v of pcts) { run += v; peak = Math.max(peak, run); dd = Math.max(dd, peak - run) }
      const ret = r2(pcts.reduce((t, v) => t + v, 0))
      return {
        strategy, trades: n, realized_pnl: sum(rows, 'gross'), realized_pnl_net: sum(rows, 'net'), fees: sum(rows, 'fee'),
        return_pct: r2(rows.reduce((t, x) => t + (x.gross / x.start) * 100, 0)), return_pct_net: ret, unmeasured_days: 0,
        max_drawdown_pct: r2(dd), max_drawdown_pct_net: r2(dd),
        win_rate: r2((rows.filter((x) => x.gross > 0).reduce((t, x) => t + x.trades, 0) / n) * 100),
        win_rate_net: r2((won.reduce((t, x) => t + x.trades, 0) / n) * 100),
        profit_factor: (() => { const w = rows.filter((x) => x.gross > 0), l = rows.filter((x) => x.gross < 0); return l.length ? r2(sum(w, 'gross') / Math.abs(sum(l, 'gross'))) : null })(), profit_factor_net: lost.length ? r2(sum(won, 'net') / Math.abs(sum(lost, 'net'))) : null,
        first_close: `${rows[0].day} 10:00:00`, last_close: `${rows.at(-1).day} 10:00:00`,
        days: rows.map((x) => ({ date: x.day, pct: r2((x.net / x.start) * 100), pct_gross: r2((x.gross / x.start) * 100), pnl: x.net, pnl_gross: x.gross })),
      }
    }).sort((x, y) => y.realized_pnl_net - x.realized_pnl_net),
    by_exchange: [{ exchange: 'binance', accounts: 1, balance: r2(balance), unrealized }],
    flows: {
      deposits: 3000, withdrawals: 0, net_flow: 3000, count: 2,
      recent: [
        { type: 'deposit', amount: 1000, currency: 'USDT', in_totals: true, date: '2026-09-15' },
        { type: 'deposit', amount: 2000, currency: 'USDT', in_totals: true, date: '2026-07-28' },
      ],
    },
    quality: {
      wins: winDays.reduce((s, x) => s + x.trades, 0), losses: lossDays.reduce((s, x) => s + x.trades, 0),
      win_rate: r2((winDays.reduce((s, x) => s + x.trades, 0) / trades) * 100),
      profit_factor: r2(sum(winDays, 'gross') / Math.abs(sum(lossDays, 'gross'))),
      avg_win: r2(sum(winDays, 'gross') / winDays.length), avg_loss: r2(sum(lossDays, 'gross') / lossDays.length),
      largest_win: byGross[0].gross, largest_loss: byGross.at(-1).gross, expectancy: r2(gross / trades),
    },
    risk: { max_drawdown_abs: 84.2, max_drawdown_pct: -3.1, best_streak: 5, worst_streak: 3, sharpe: 1.42, sortino: 2.05, volatility: 14.8, risk_score: 64 },
    // The same figures after exchange fees (a fee can turn a small win into a loss).
    quality_net: (() => {
      const w = days.filter((x) => x.net > 0)
      const l = days.filter((x) => x.net <= 0)
      const byNet = [...days].sort((a, b) => b.net - a.net)
      return {
        wins: w.reduce((s, x) => s + x.trades, 0), losses: l.reduce((s, x) => s + x.trades, 0),
        win_rate: r2((w.reduce((s, x) => s + x.trades, 0) / trades) * 100),
        profit_factor: r2(sum(w, 'net') / Math.abs(sum(l, 'net'))),
        avg_win: r2(sum(w, 'net') / w.length), avg_loss: r2(sum(l, 'net') / l.length),
        largest_win: byNet[0].net, largest_loss: byNet.at(-1).net, expectancy: r2(net / trades),
      }
    })(),
    risk_net: { max_drawdown_abs: 91.6, max_drawdown_pct: -3.4, best_streak: 4, worst_streak: 3, sharpe: 1.21, sortino: 1.74, volatility: 14.9, risk_score: 58 },
  }

  // One invoice per month, worked out the way InvoiceService does it.
  let hwm = 2000
  const paidOn = { '2026-08': '2026-09-02', '2026-09': '2026-10-03', '2026-10': '2026-11-10' }
  const invoices = monthly.map((m, i) => {
    const [y, mo] = m.month.split('-').map(Number)
    const flow = m.month === '2026-09' ? 1000 : 0
    const end = closing[Object.keys(closing).filter((d) => d.startsWith(m.month)).at(-1)]
    const performanceEquity = r2(end - flow)
    const fee = performanceEquity > hwm && m.pnl_net > 0 ? r2(m.pnl_net * 0.2) : 0
    const row = {
      ...invoice(20 + i, 'Daniel Moreau', m.month, fee, paidOn[m.month]),
      user_id: SAMPLE_USER_ID, current_balance: end, hwm_before: hwm, capital_flow: flow, deposit_amount: flow,
      performance_equity: performanceEquity, performance_gain: r2(performanceEquity - hwm),
      realized_pnl: m.pnl_net, realized_pnl_gross: m.pnl, exchange_fees: m.fees, fee_realized: fee,
      is_first_invoice: i === 0, reference_value: hwm,
      invoice_date: ISO(new Date(Date.UTC(y, mo, 1))),
    }
    hwm = r2(Math.max(hwm, performanceEquity) + flow)
    row.hwm_after = hwm
    return row
  })

  const dailyPnl = Object.fromEntries(days.map((x, i) => [x.day, {
    total: x.net, total_gross: x.gross, start_balance: r2(x.start), pct: r2((x.net / x.start) * 100),
    pct_gross: r2((x.gross / x.start) * 100), fees: x.fee, wins: x.gross > 0 ? 1 : 0, losses: x.gross > 0 ? 0 : 1,
    trades: [{
      id: 900 + i, symbol: 'LTCUSDT', position_side: x.gross > 0 ? 'LONG' : 'SHORT', position_amt: 14,
      realized_pnl: x.net, exchange_fee: x.fee, fee_source: 'actual', exit_price: 92.4, side: 'SELL',
      strategy: 'ABCD-v1', closed_at: `${x.day} 14:30:00`,
    }],
  }]))

  const detail = {
    uni_id: SAMPLE_USER_ID, name: 'Daniel Moreau', email: 'daniel@example.test', status: 'active', type: 'user',
    realized_percentage: 20, unrealized_percentage: 6, affiliate_percentage: 0, user_profile: null, user_banner: null,
    created_at: '2026-07-20T09:12:00Z', last_activity: '2026-11-10T08:40:00Z', referrals_count: 0, delete_blockers: ['Has invoices'],
    accounts: [{
      id: 11, name: 'Main', exchange: 'binance', api_key: 'abc123…wxyz', demo: false, enabled: true,
      balance: r2(balance), unrealized_pnl: unrealized, currency_type: 'USDT', deleted_at: null,
      realized_pnl: net, initial_deposit: 0, hwm,
      key_status: 'ok', key_error_reason: null, key_blocked_at: null,
      trading: { state: 'trading', label: 'Trading', invoice_id: null, since: null },
    }],
    standing: {
      trading: { state: 'trading', label: 'Trading', exchange: 'binance', invoice_id: null, since: null },
      key_problem: false, owes: { amount: 0, count: 0, overdue: false },
      last_payment: { invoice_id: 22, amount: invoices[2].total_fee, paid_at: '2026-11-10T08:43:50Z', kind: 'card', label: 'Stripe' },
      pnl_month: 41.25,
    },
    referred_by: { uni_id: 'u-liam', name: 'Liam Becker' },
    contacts: { telegram: 'daniel_trades', discord: 'danielm', discord_linked: true },
  }

  const summary = {
    exchange: 'all', accounts: 1, balance: r2(balance), unrealized_pnl: unrealized, realized_pnl: net,
    total_pnl: r2(net + unrealized), equity: r2(balance + unrealized), net_deposits: 3000, hwm,
    returns: {
      daily: { pct: 0.42, pct_gross: 0.47 }, weekly: { pct: 1.18, pct_gross: 1.31 },
      monthly: { pct: 2.64, pct_gross: 2.9 }, all: { pct: r2((net / 3000) * 100), pct_gross: r2((gross / 3000) * 100) },
    },
    metrics: {
      total_trades: trades, wins: analytics.quality.wins, losses: analytics.quality.losses,
      win_rate: analytics.quality.win_rate, profit_factor: analytics.quality.profit_factor,
      max_win_streak_days: 5, max_loss_streak_days: 3,
    },
    capital_flow: {
      deposits: 3000, deposit_count: 2, withdrawals: 0, withdrawal_count: 0, net_flow: 3000, initial_deposit: 0, capital: 3000,
      transfers: [
        { id: 2, exchange: 'binance', type: 'deposit', amount: 1000, currency: 'USDT', at: '2026-09-15T06:00:00Z' },
        { id: 1, exchange: 'binance', type: 'deposit', amount: 2000, currency: 'USDT', at: '2026-07-28T06:00:00Z' },
      ],
    },
    commissions: {
      this_month: 0, all_time: r2(invoices.reduce((s, x) => s + x.total_fee, 0)),
      all_time_paid: r2(invoices.reduce((s, x) => s + x.total_fee, 0)),
      month_estimate: 8.25,
      month_estimate_note: 'If the month ended now: 20% of the profit after fees, only if the account is above its high-water mark.',
      last_invoice: { id: 22, month_year: '2026-10', total_fee: invoices[2].total_fee, status: 'paid', paid_at: '2026-11-10T08:43:50Z', kind: 'card' },
    },
  }

  // Every close behind the figures, one row per trade (the day's figures
  // split evenly), newest first — the Positions tab and "Trades in this view".
  const pick = seeded(11)
  const PRICES = { LTCUSDT: 92.4, RENDERUSDT: 7.12, SOLUSDT: 151.3 }
  const pastTrades = []
  let tradeId = 5000
  for (const x of days) {
    for (let k = 0; k < x.trades; k++) {
      const r = pick()
      const symbol = r < 0.6 ? 'LTCUSDT' : r < 0.85 ? 'RENDERUSDT' : 'SOLUSDT'
      const long = pick() < 0.6
      const price = PRICES[symbol]
      pastTrades.push({
        id: tradeId++, exchange: 'binance', account_id: 11, account_name: 'Main', account_balance: r2(balance),
        symbol, price, entry_price: r2(price * (long ? 0.99 : 1.01)),
        realized_pnl: r2(x.net / x.trades), exchange_fee: r2(x.fee / x.trades), fee_source: 'actual',
        position_side: long ? 'LONG' : 'SHORT', side: long ? 'SELL' : 'BUY',
        strategy: symbol === 'SOLUSDT' ? STRATEGIES[2] : tradeId % 3 === 0 ? STRATEGIES[1] : STRATEGIES[0],
        closed_at: `${x.day} ${String(6 + k * 5).padStart(2, '0')}:15:00`, position_amt: symbol === 'LTCUSDT' ? 14 : 120,
        close_source: 'bot', pct: null, pct_gross: null, streak: null, broker: 'Binance',
      })
    }
  }
  pastTrades.reverse()
  const positions = {
    positions: [{
      id: 70, exchange: 'binance', account_id: 11, account_name: 'Main', account_balance: r2(balance),
      symbol: 'LTCUSDT', position_side: 'LONG', position_amt: 14, price: 93.1, entry_price: 92.2,
      unrealized_pnl: r2(unrealized - 3.1), broker: 'Binance', strategy: STRATEGIES[0],
    }, {
      id: 71, exchange: 'binance', account_id: 11, account_name: 'Main', account_balance: r2(balance),
      symbol: 'COTIUSDT', position_side: 'LONG', position_amt: 1200, price: 0.0866, entry_price: 0.084,
      unrealized_pnl: 3.1, broker: 'Binance', strategy: STRATEGIES[2],
    }],
    trades: pastTrades,
  }

  // The first screen: the same closes by strategy and coin, and what is open.
  // (A sample: each % is the profit over the $3,000 put in, not the day walk.)
  const pctOf = (v) => r2((v / 3000) * 100)
  const tally = (rows) => {
    const netSum = r2(rows.reduce((a, t) => a + t.realized_pnl, 0))
    const feeSum = r2(rows.reduce((a, t) => a + t.exchange_fee, 0))
    const wins = rows.filter((t) => t.realized_pnl > 0).length
    const losses = rows.filter((t) => t.realized_pnl < 0).length
    const closes = rows.map((t) => t.closed_at).sort()
    const rate = wins + losses > 0 ? r2((wins / (wins + losses)) * 100) : null
    return {
      trades: rows.length, realized_pnl: r2(netSum + feeSum), realized_pnl_net: netSum, fees: feeSum,
      return_pct: rows.length ? pctOf(netSum + feeSum) : null, return_pct_net: rows.length ? pctOf(netSum) : null,
      unmeasured_days: 0, win_rate: rate, win_rate_net: rate, wins, losses,
      first_close: closes[0] ?? null, last_close: closes[closes.length - 1] ?? null,
    }
  }
  const heldOn = (strategy, symbol) => {
    const rows = positions.positions.filter((x) => x.strategy === strategy && x.symbol === symbol)
    return rows.length
      ? { count: rows.length, sides: [...new Set(rows.map((x) => x.position_side))], unrealized_pnl: r2(rows.reduce((a, x) => a + x.unrealized_pnl, 0)) }
      : null
  }
  const boardRows = STRATEGIES.map((strategy) => {
    const mine = pastTrades.filter((t) => t.strategy === strategy)
    const symbols = [...new Set([...mine.map((t) => t.symbol), ...positions.positions.filter((x) => x.strategy === strategy).map((x) => x.symbol)])]
    const coins = symbols.map((symbol) => {
      const { wins: _w, losses: _l, ...c } = tally(mine.filter((t) => t.symbol === symbol))
      return { coin: symbol, symbol, ...c, open: heldOn(strategy, symbol) }
    })
    const { wins: _w, losses: _l, ...t } = tally(mine)
    const held = coins.filter((c) => c.open)
    return {
      strategy, ...t, profit_factor: 1.6, profit_factor_net: 1.4, first_close_ever: t.first_close, coins,
      open: held.reduce((a, c) => a + c.open.count, 0), open_unrealized_pnl: r2(held.reduce((a, c) => a + c.open.unrealized_pnl, 0)),
    }
  })
  // A strategy that started this week: three closes on one coin.
  const soon = (d, h) => new Date(Date.now() - d * 86400000 - h * 3600000).toISOString().slice(0, 19).replace('T', ' ')
  const fresh = {
    trades: 3, realized_pnl: 14.9, realized_pnl_net: 11.1, fees: 3.8, return_pct: 0.5, return_pct_net: 0.37, unmeasured_days: 0,
    win_rate: 100, win_rate_net: 100, first_close: soon(5, 3), last_close: soon(1, 2),
  }
  boardRows.push({
    strategy: 'ATR Reversion V1 (QL)', ...fresh, profit_factor: null, profit_factor_net: null, first_close_ever: fresh.first_close,
    coins: [{ coin: 'AAVEUSDT', symbol: 'AAVEUSDT', ...fresh, open: null }], open: 0, open_unrealized_pnl: 0,
  })
  const all = tally(pastTrades)
  const scoreboard = {
    exchange: 'all', from: null, to: null, accounts: 1,
    totals: {
      trades: all.trades + fresh.trades, wins: all.wins + 3, wins_net: all.wins + 3, losses: all.losses, losses_net: all.losses,
      win_rate: r2(((all.wins + 3) / (all.wins + 3 + all.losses)) * 100), win_rate_net: r2(((all.wins + 3) / (all.wins + 3 + all.losses)) * 100),
      profit_factor: 1.6, profit_factor_net: 1.4,
      realized_pnl: r2(all.realized_pnl + fresh.realized_pnl), realized_pnl_net: r2(all.realized_pnl_net + fresh.realized_pnl_net),
      fees: r2(all.fees + fresh.fees), return_pct: pctOf(all.realized_pnl + fresh.realized_pnl),
      return_pct_net: pctOf(all.realized_pnl_net + fresh.realized_pnl_net), unmeasured_days: 0,
      first_close: all.first_close, last_close: fresh.last_close,
    },
    strategies: boardRows,
    untraded_coins: ['EGLDUSDT', 'IOTXUSDT'],
    open_positions: positions.positions.map((x) => ({
      id: x.id, exchange: x.exchange, account_id: x.account_id, account_name: x.account_name, coin: x.symbol, symbol: x.symbol,
      side: x.position_side, position_amt: x.position_amt, entry_price: x.entry_price, price: x.price,
      unrealized_pnl: x.unrealized_pnl, strategy: x.strategy,
    })),
    open: { count: positions.positions.length, unrealized_pnl: unrealized },
  }

  return { analytics, invoices, dailyPnl, detail, summary, positions, scoreboard }
}
const PROFILE = buildProfile()

// Which of the sample user's coins take no new trade: the Trading Assets
// sample, plus the coins only this page lists (all trading).
const tradingCoin = { trading: true, state: 'trading', only_feeds: null, killed_reason: null, venues: [{ exchange: 'binance', state: 'trading' }] }
const USER_COIN_TRADING = {
  feed: 'main', venues: ['binance'], engine_venues: ['binance'],
  get coins() {
    return { ...COIN_TRADING_STATUS.coins, COTIUSDT: tradingCoin, AAVEUSDT: tradingCoin, EGLDUSDT: tradingCoin, IOTXUSDT: tradingCoin }
  },
}

/** /admin/users/{id}[/part] — every part of the profile page. */
function userProfile(path) {
  const part = path.split('/')[4] ?? ''
  switch (part) {
    case '': return { success: true, user: PROFILE.detail }
    case 'summary': return { success: true, summary: PROFILE.summary }
    case 'daily-pnl': return { success: true, days: PROFILE.dailyPnl }
    case 'analytics': return { success: true, analytics: PROFILE.analytics }
    case 'invoices': return { success: true, invoices: PROFILE.invoices }
    case 'positions': return { success: true, ...PROFILE.positions }
    case 'scoreboard': return { success: true, scoreboard: { ...PROFILE.scoreboard, trading: USER_COIN_TRADING } }
    case 'timeline': return { success: true, events: sampleTimeline() }
    case 'signals': return { success: true, ...sampleSignals() }
    default: return undefined
  }
}

// ---------------------------------------------------------------- one invoice's page
// /admin/invoices/{id}: the invoice + its customer + how it was paid. Invented
// references only (a made-up Stripe session id and tx hash).
function samplePayment(inv) {
  if (inv.status !== 'paid' || inv.total_fee <= 0) return null
  const base = { paid_amount: inv.total_fee, paid_at: `${inv.paid_date}T08:43:50Z`, network: null, explorer_url: null, received: null }
  const n = Number(inv.id)
  if (n % 3 === 0) {
    const hash = `${String(n).repeat(6)}c0ffee`.padEnd(64, 'a').slice(0, 64)
    return {
      ...base, provider: 'tron', kind: 'crypto', label: 'USDT (TRC-20)', test: false, reference: hash, network: 'mainnet',
      explorer_url: `https://tronscan.org/#/transaction/${hash}`,
      received: { amount: (inv.total_fee - 0.02).toFixed(6), asset: 'USDT' },
    }
  }
  if (n % 3 === 1) return { ...base, provider: 'stripe', kind: 'card', label: 'Card (Stripe)', test: false, reference: `cs_live_a1SAMPLE${n}xYzSampleSessionId0000` }
  return {
    ...base, provider: 'manual', kind: 'manual', label: 'Bank transfer (marked paid by an admin)', test: false, reference: null,
    manual_method: 'bank_transfer', note: 'Wise transfer from the customer, ref 4471', marked_by: { uni_id: 'sample-admin', name: 'Sample Admin' },
  }
}

// ---------------------------------------------------------------- the customer's timeline + signals
const ago = (days, h = 10) => new Date(Date.now() - days * 86400000 - h * 3600000).toISOString()
function sampleTimeline() {
  const e = (at, kind, tone, title, detail = null, by = null, invoice_id = null, note_id = null) => ({ at, kind, tone, title, detail, by, invoice_id, note_id })
  return [
    e(ago(0, 1), 'customer', 'info', 'Opened card payment (Stripe) for invoice #22', 'IP 203.0.113.24'),
    e(ago(0, 1.5), 'signin', 'neutral', 'Signed in (email + password)', 'Chrome 141 · Windows · desktop · PH · 203.0.113.24'),
    e(ago(0, 2), 'note', 'note', 'Note', 'Asked about raising his deposit to $5,000 next month.', 'Sample Admin', null, 3),
    e(ago(1, 4), 'customer', 'neutral', 'Rechecked their Binance account (balance and key)', 'IP 203.0.113.24'),
    e(ago(2, 6), 'customer', 'neutral', 'Updated their contact details (Telegram, WhatsApp)', 'IP 203.0.113.24'),
    e(ago(2, 6.2), 'signin', 'neutral', 'Signed in (email + password)', 'Safari 18 · iOS 18 · mobile · PH · 198.51.100.7'),
    e(ago(5, 3), 'customer', 'neutral', 'Changed their password', 'IP 198.51.100.7'),
    e('2026-11-10T08:43:50Z', 'payment', 'good', 'Paid the October 2026 invoice: $34.70', 'Card (Stripe)', null, 22),
    e('2026-11-01T09:00:00Z', 'invoice', 'info', 'October 2026 invoice issued: $34.70', 'Due Nov 4, 2026', null, 22),
    e('2026-10-21T07:12:00Z', 'admin', 'neutral', 'Changed the fees: realized 25% → 20%', null, 'Sample Admin'),
    e('2026-10-03T11:20:00Z', 'payment', 'good', 'Paid the September 2026 invoice: $6.96', 'USDT (TRC-20)', null, 21),
    e('2026-09-02T15:05:00Z', 'payment', 'good', 'Paid the August 2026 invoice: $28.11', 'Bank transfer (marked paid by an admin) · "Wise transfer from the customer, ref 4471"', 'Sample Admin', 20),
    e('2026-08-03T13:40:00Z', 'trade', 'good', 'First closed trade', 'On Binance'),
    e('2026-07-28T06:10:00Z', 'account', 'good', 'Connected the Binance account "Main"'),
    e('2026-07-21T04:00:00Z', 'admin', 'good', 'Approved Daniel Moreau', null, 'Sample Admin'),
    e('2026-07-20T09:12:00Z', 'signup', 'info', 'Signed up', 'daniel@example.test'),
  ]
}
function sampleSignals() {
  const row = (i, action, ticker, status, reason) => ({
    log_id: 900 - i, at: ago(i * 0.6, 3), exchange: 'binance', feed: 'main', action, ticker,
    strategy: ticker === 'SOLUSDT' ? STRATEGIES[2] : STRATEGIES[0], account: 'Main', status, reason,
  })
  const normal = (key, label) => ({ key, label, severity: 'normal' })
  return {
    signals: [
      row(0, 'EXIT_LONG', 'LTCUSDT', 'filled', null),
      row(1, 'BUY', 'LTCUSDT', 'filled', null),
      row(2, 'BUY', 'LTCUSDT', 'skipped', normal('maxed', 'Stack already full')),
      row(3, 'SELL', 'RENDERUSDT', 'filled', null),
      row(4, 'EXIT_SHORT', 'RENDERUSDT', 'filled', null),
      row(5, 'SELL', 'SOLUSDT', 'skipped', normal('main_full', 'Main account already full')),
    ],
    last_7_days: { filled: 14, skipped: 3, failed: 0 },
  }
}

// ---------------------------------------------------------------- User Management list
function sampleUser(name, trading, extra = {}) {
  const first = name.split(' ')[0].toLowerCase()
  return {
    uni_id: `u-${first}`, name, email: `${first}@example.test`, status: 'active', type: 'user', email_verified: true,
    realized_percentage: 20, unrealized_percentage: 6, created_at: '2026-08-02T10:00:00Z', last_activity: ago(2),
    accounts: [{
      id: first.length, name: 'Main', exchange: 'binance', api_key: 'abcd •••• wxyz', demo: false,
      enabled: trading.state !== 'paused_unpaid', balance: 2400, unrealized_pnl: 3.1, currency_type: 'USDT',
      key_status: trading.state === 'key_blocked' ? 'blocked' : 'ok', key_blocked_at: null, deleted_at: null,
    }],
    trading, key_problem: trading.state === 'key_blocked', owes: { amount: 0, count: 0, overdue: false }, last_payment: null, pnl_month: 0,
    ...extra,
  }
}
const T = (state, label, invoice_id = null) => ({ state, label, exchange: 'binance', invoice_id, since: null })
const pay = (invoice_id, amount, paid_at, kind, label) => ({ invoice_id, amount, paid_at, kind, label })
const USERS_BODY = {
  success: true,
  users: [
    sampleUser('Daniel Moreau', T('trading', 'Trading'), { last_payment: pay(22, 34.7, '2026-11-10T08:43:50Z', 'card', 'Stripe'), pnl_month: 41.25 }),
    sampleUser('Liam Becker', T('paused_unpaid', 'Paused · unpaid invoice', 31), {
      owes: { amount: 12.4, count: 1, overdue: true }, last_payment: pay(11, 12.4, '2026-10-03T11:20:00Z', 'crypto', 'USDT'), pnl_month: -6.1,
    }),
    sampleUser('Sofia Ramos', T('key_blocked', 'Key blocked'), { last_payment: pay(12, 2.44, '2026-10-02T09:00:00Z', 'manual', 'Bank transfer') }),
    sampleUser('Noah Klein', T('trading', 'Trading'), {
      owes: { amount: 5.12, count: 1, overdue: false }, last_payment: pay(13, 5.12, '2026-10-04T09:00:00Z', 'card', 'Stripe'), pnl_month: 18.9,
    }),
    sampleUser('Emma Duarte', T('below_min', 'Below the $1,000 minimum deposit')),
    { ...sampleUser('Lucas Petit', T('no_exchange', 'No exchange')), accounts: [], last_activity: null },
    // Staff (the Staff tab, ?group=staff): an invented sub-master and tester.
    { ...sampleUser('Mira Second', T('trading', 'Trading')), type: 'submaster' },
    { ...sampleUser('Theo Tester', T('trading', 'Trading')), type: 'tester' },
  ],
}

function invoiceView(path) {
  const id = path.split('/')[3]
  const inv = [...INVOICES, ...PROFILE.invoices].find((i) => i.id === id)
  if (!inv) return undefined
  return { success: true, invoice: { ...inv, payment: samplePayment(inv) } }
}

// ---------------------------------------------------------------- Creatives (v2: videos, styles, context)
// Sample clips are public CC0 test videos (MDN), never a Higgsfield file.
const SAMPLE_CLIP_A = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
const SAMPLE_CLIP_B = 'https://interactive-examples.mdn.mozilla.net/media/examples/friday.mp4'
const soon = (days) => new Date(Date.now() + days * 86400000).toISOString()

const CREATIVE_BUDGET = {
  month: new Date().toISOString().slice(0, 7), cap_usd: 100, spent_usd: 18.42, reserved_usd: 1.32, remaining_usd: 81.58,
  generations: 23, ai_usd: 2.1, ai_calls: 31,
  by_person: [{ uni_id: 'sample-admin', name: 'Sample Admin', spent_usd: 18.42, generations: 23, ai_calls: 31 }],
  updated_by_name: 'Sample Admin', updated_at: ago(9),
}

const CREATIVES_META = {
  success: true, configured: true, ai: { configured: true, model: 'claude-opus-5-5', weekly_recap: true },
  retention_days: 7, max_references: 8, budget: CREATIVE_BUDGET, can_edit_budget: true,
  models: [
    { key: 'soul-image', label: 'Soul v2 image', kind: 'image', description: 'A still image.', uses_references: false, needs_source: false, price_hint: 'about $0.004', params: [] },
    { key: 'kling-animate', label: 'Kling 2.5 Turbo Pro', kind: 'video', description: 'Animates one still.', uses_references: false, needs_source: true, price_hint: 'about $0.26 for 5 s', params: [] },
    { key: 'seedance-text-video', label: 'Seedance 2.5 text-to-video', kind: 'video', description: 'A clip with its own sound, no character pictures.', uses_references: false, requires_character: false, needs_source: false, price_hint: 'about $1.32 for 5 s', params: [] },
  ],
}

function sampleGeneration(id, url, daysLeft, label = 'Kling 2.5 Turbo Pro') {
  return {
    id, plan_id: null, plan_title: null, kind: 'video', model: 'kling-animate', model_label: label,
    prompt: 'Slow push-in on a glowing trading screen in a dark room, neon reflections', params: { duration: 5 },
    used_character: false, status: 'completed', error: null,
    outputs: [{ type: 'video', url, download_path: `/api/creatives/generations/${id}/download/0?signature=sample` }],
    estimated_usd: 0.27, charged_usd: 0.27, expires_at: soon(daysLeft), completed_at: ago(1), created_at: ago(1), created_by_name: 'Sample Admin',
  }
}

const STEP = (label, model_label, usd, status, generation = null) => ({ label, model: 'kling-animate', model_label, usd, status, generation, error: null })

const VIDEO_JOB = {
  id: 41, title: 'Week 46 recap — 2 scenes', status: 'running', plan_id: null, plan_title: null, estimated_usd: 1.6,
  steps: [
    STEP('Hook — the still', 'Soul v2 image', 0.004, 'completed'),
    STEP('Hook — the clip', 'Kling 2.5 Turbo Pro', 0.26, 'completed', sampleGeneration(301, SAMPLE_CLIP_A, 6)),
    STEP('The city at night', 'Seedance 2.5 text-to-video', 1.32, 'running', { ...sampleGeneration(303, SAMPLE_CLIP_B, 7), status: 'in_progress', outputs: [], charged_usd: 1.32 }),
  ],
  approved_by_name: 'Sample Admin', created_at: ago(0, 0.2), expires_at: null, video_id: 1, editor_path: '/admin/creatives/editor/1',
}

function sampleScene(id, position, extra) {
  return {
    id, position, kind: 'clip', label: 'Scene', prompt: null, engine: 'kling', engine_label: 'Kling · silent', with_character: false,
    seconds: 5, template: null, generation: null, output_index: 0, agent_job_id: 41, step_index: null,
    trim_in_ms: null, trim_out_ms: null, duration_ms: 5000, status: 'ready', error: null, ...extra,
  }
}

function sampleVideo() {
  return {
    id: 1, title: 'Week 46 recap', plan_id: null, plan_title: null, style: { id: 2, slug: 'pixel-arcade', name: 'Pixel arcade' },
    platform: 'tiktok', aspect: '9:16', max_seconds: 30, fps: 30, status: 'draft', exported_at: null, exported_by_name: null,
    export_seconds: null, export_bytes: null, created_by_name: 'Sample Admin', updated_by_name: 'Sample Admin',
    created_at: ago(1), updated_at: ago(0, 0.1), duration_ms: 19000,
    timeline: {
      version: 1, caption_style: 'pixel',
      captions: [
        { id: 'cap1', text: 'This week: +3.1%', start_ms: 0, end_ms: 2600, style: 'hook', position: 'top' },
        { id: 'cap2', text: '12 trades, LTC on top', start_ms: 5200, end_ms: 9000, style: 'body', position: 'bottom' },
        { id: 'cap3', text: 'Past performance does not guarantee future results.', start_ms: 16000, end_ms: 19000, style: 'disclaimer', position: 'bottom' },
      ],
      look: { pixel_size: 0, scanlines: true },
      music: { source: 'chiptune', preset: 'arcade-upbeat', seed: 4242, volume: 0.6, fade_out_ms: 1500 },
      voiceover: null,
      sfx: [{ id: 'sfx1', sound: 'coin', at_ms: 1200, volume: 0.8 }, { id: 'sfx2', sound: 'levelup', at_ms: 10200, volume: 0.8 }],
      clip_audio_volume: 1, ducking: { enabled: true, music_under_voice: 0.25 },
    },
    scenes: [
      sampleScene(11, 1, { label: 'Hook — trading screen', prompt: 'Slow push-in on a glowing trading screen', generation: sampleGeneration(301, SAMPLE_CLIP_A, 6), step_index: 1 }),
      sampleScene(12, 2, { kind: 'template', label: 'High score', engine: null, engine_label: null, agent_job_id: null, seconds: 4, duration_ms: 4000, template: { key: 'pixel-scoreboard', title: 'HIGH SCORE', value: '+3.1%', subtitle: 'THIS WEEK · 12 TRADES' } }),
      sampleScene(13, 3, { label: 'The city at night', engine: 'seedance', engine_label: 'Seedance · with sound', prompt: 'Neon city at night, 8-bit chiptune music', status: 'generating', step_index: 2, progress: { started_at: ago(0, 0.035), step: 1, steps: 1, step_label: 'Clip', waiting: false, typical_seconds: 180 } }),
      sampleScene(14, 4, { label: 'Pixel waves goodbye', with_character: true, prompt: 'Pixel waves at the camera', generation: sampleGeneration(302, SAMPLE_CLIP_B, 0.6), trim_out_ms: 4000, duration_ms: 4000 }),
    ],
    jobs: [VIDEO_JOB],
  }
}

const SAMPLE_STYLES = [
  ['data-recap', 'Data recap', 'Clean charts and numbers, stat cards, calm confident b-roll.', 'tiktok', '9:16', 'none', 'kling', 'bold', 'clean', 'none', false],
  ['pixel-arcade', 'Pixel arcade', '8-bit arcade world, HIGH SCORE card for the week’s %, chiptune and coin sounds.', 'tiktok', '9:16', 'cameo', 'seedance', 'pixel', 'pixel', 'arcade-upbeat', true],
  ['pixel-storytime', 'Pixel storytime', 'Pixel tells a tiny story in 3–4 scenes.', 'tiktok', '9:16', 'lead', 'seedance', 'bold', 'pixel', 'arcade-chill', false],
  ['cinematic-broll', 'Cinematic b-roll', 'Moody city and market b-roll, slow camera moves, one strong line per scene.', 'x', '16:9', 'cameo', 'seedance', 'clean', 'clean', 'none', false],
  ['fast-cut', 'Fast cut', '5-second scenes, punchy captions, music-driven.', 'tiktok', '9:16', 'none', 'kling', 'bold', 'clean', 'arcade-boss', false],
].map(([slug, name, summary, default_platform, default_aspect, pixel_default, default_engine, caption_style, template_family, music_default, pixel_look], i) => ({
  id: i + 1, slug, name, summary, markdown: `## Look\n- ${summary}\n\n## Scenes\n- Open with a hook in the first two seconds.`,
  default_platform, default_aspect, pixel_default, default_engine, caption_style, template_family, music_default, pixel_look,
  enabled: i !== 4, sort: i, updated_by_name: i === 1 ? 'Sample Admin' : null, updated_at: ago(2),
}))

const PLAYBOOK_MD = '# Purpose\nShort videos that show what the bot did, honestly.\n\n## Anatomy\n- A hook in the first 2 seconds\n- 3–6 scenes, 30 seconds at most\n- Numbers go on template cards, never inside a generated clip\n- End with the disclaimer card when a % is cited\n\n## Pixel is a guest\n- Off by default; a cameo is one scene\n\n## Engines\n- Kling: silent and cheaper — the music carries it\n- Seedance: comes with its own sound'

const CREATIVE_CONTEXT = {
  success: true,
  context: {
    system: 'You are the Pixel Alpha content agent.\n\nTwo kinds of figures: query_data is for understanding; only get_week_results figures go into anything posted.\nFollow the PLAYBOOK and the chosen STYLE. Pixel is off by default.',
    tools: [
      { name: 'ask_choices', description: 'Ask a question with buttons. The turn ends after it.', input_schema: { type: 'object', properties: { question: { type: 'string' } } } },
      { name: 'get_week_results', description: 'The public results for a window, per exchange and coin.', input_schema: { type: 'object', properties: { days: { type: 'integer' } } } },
      { name: 'create_video', description: 'Create a video project and its scenes.', input_schema: { type: 'object', properties: { title: { type: 'string' } } } },
    ],
    playbook: { version: 3, markdown: PLAYBOOK_MD },
    brief: { version: 5, markdown: '# Who we are\nPixel Alpha runs a trading bot. Plain, friendly, never hype.' },
    memory: { version: 2, text: '- TikTok hooks with a number do best.\n- Keep captions to six words.' },
    styles: SAMPLE_STYLES.filter((s) => s.enabled).map(({ slug, name, summary }) => ({ slug, name, summary })),
    context_block: '[Context]\n{"today":"2026-11-12","mode":"generate","styles":[{"slug":"pixel-arcade","name":"Pixel arcade"}],"videos_in_progress":[{"id":1,"title":"Week 46 recap","scenes_ready":2,"scenes_total":4}]}\n\nPLAYBOOK (version 3, in full)\n…',
  },
}

const VIDEO_LIST = {
  success: true,
  videos: [
    { id: 1, title: 'Week 46 recap', platform: 'tiktok', aspect: '9:16', style_name: 'Pixel arcade', status: 'draft', scenes_total: 4, scenes_ready: 3, scenes_generating: 1, duration_ms: 19000, created_by_name: 'Sample Admin', updated_at: ago(0, 0.1) },
    { id: 2, title: 'How the bot trades', platform: 'x', aspect: '16:9', style_name: 'Cinematic b-roll', status: 'exported', scenes_total: 5, scenes_ready: 5, scenes_generating: 0, duration_ms: 27500, created_by_name: 'Sample Admin', updated_at: ago(3) },
    { id: 3, title: 'LTC spotlight', platform: 'tiktok', aspect: '9:16', style_name: null, status: 'draft', scenes_total: 0, scenes_ready: 0, scenes_generating: 0, duration_ms: 0, created_by_name: 'Sample Admin', updated_at: ago(5) },
  ],
}

const AUDIO_LIST = {
  success: true,
  audio: [
    { id: 1, kind: 'music', label: 'Upbeat synth loop', mime: 'audio/mpeg', bytes: 2_400_000, duration_ms: 31000, url: '/api/creatives/audio/1/file?signature=sample', created_by_name: 'Sample Admin', created_at: ago(4) },
    { id: 2, kind: 'voiceover', label: 'Week 46 voiceover', mime: 'audio/webm', bytes: 380_000, duration_ms: 14200, url: '/api/creatives/audio/2/file?signature=sample', created_by_name: 'Sample Admin', created_at: ago(1) },
  ],
}

const AGENT_SESSION = () => ({
  success: true,
  session: { id: 'sample-session', mode: 'generate', started_by: 'Sample Admin' },
  answering: null,
  budget: CREATIVE_BUDGET,
  jobs: [VIDEO_JOB],
  messages: [
    { id: 1, kind: 'user', text: 'Make a 20-second video of this week’s results', mode: 'generate', created_at: ago(0, 0.5) },
    { id: 2, kind: 'activity', activity: { tool: 'get_week_results', label: 'Read the public results', ok: true }, created_at: ago(0, 0.5) },
    { id: 3, kind: 'choices', choices: { question: 'Which platform is it for?', options: [{ label: 'TikTok', value: 'TikTok' }, { label: 'X', value: 'X' }], allow_other: false }, created_at: ago(0, 0.5) },
    { id: 4, kind: 'user', text: 'TikTok', mode: 'generate', author: 'Sample Marketer', created_at: ago(0, 0.45) },
    { id: 5, kind: 'choices', choices: { question: 'Which style?', options: [{ label: 'Pixel arcade', value: 'pixel-arcade' }, { label: 'Data recap', value: 'data-recap' }, { label: 'Fast cut', value: 'fast-cut' }], allow_other: true }, created_at: ago(0, 0.4) },
    { id: 6, kind: 'user', text: 'pixel-arcade', mode: 'generate', created_at: ago(0, 0.35) },
    { id: 7, kind: 'assistant', text: 'Here is the plan — four scenes, 19 seconds, Pixel in the last one only.', created_at: ago(0, 0.3) },
    { id: 8, kind: 'video', video_id: 1, text: 'Week 46 recap', created_at: ago(0, 0.3) },
    { id: 9, kind: 'job', job_id: 41, created_at: ago(0, 0.3) },
  ],
})

// The editor's own chat (Creatives v2.1): GET /agent/session?video_id=1.
const EDITOR_STORYBOARD = {
  title: 'Week 46 recap — tighter cut', video_id: 1, platform: 'tiktok', aspect: '9:16', style: 'pixel-arcade',
  total_seconds: 15, est_total_usd: 1.92,
  notes: 'Four scenes in 15 seconds: each one under 5 s keeps TikTok viewers watching. Only scene 3 needs its own sound, so it is the only Seedance scene; the stat card is free.',
  scenes: [
    { n: 1, kind: 'clip', label: 'Hook — trading screen', seconds: 3, generated_seconds: 5, engine: 'kling', engine_label: 'Kling · silent', with_pixel: false, shows: 'Slow push-in on a glowing trading screen, neon reflections.', why: 'A hook under 3 s: TikTok decides in the first seconds. Kling is silent and cheap; the chiptune carries it.', est_usd: 0.27 },
    { n: 2, kind: 'template', label: 'High score', seconds: 4, generated_seconds: 4, engine: 'none', engine_label: 'Template card · free', with_pixel: false, shows: 'HIGH SCORE card with this week’s figure and the trade count.', why: 'The exact figure goes on a card, never inside a generated clip.', est_usd: 0 },
    { n: 3, kind: 'clip', label: 'The city at night', seconds: 5, generated_seconds: 5, engine: 'seedance', engine_label: 'Seedance · with sound', with_pixel: false, shows: 'Neon pixel city at night, coins flying past, 8-bit chiptune and arcade sounds.', why: 'The one scene with its own sound: Seedance makes the arcade effects. 5 s is enough; longer drags.', est_usd: 1.32 },
    { n: 4, kind: 'clip', label: 'Pixel waves goodbye', seconds: 3, generated_seconds: 5, engine: 'kling', engine_label: 'Kling · silent', with_pixel: true, shows: 'Pixel waves at the camera from an arcade cabinet.', why: 'Pixel as a one-scene cameo at the end, as the style asks.', est_usd: 0.33 },
  ],
}

const EDITOR_SESSION = () => ({
  success: true,
  session: { id: 'sample-editor-session', mode: 'generate', video_id: 1, started_by: 'Sample Marketer' },
  answering: null,
  budget: CREATIVE_BUDGET,
  jobs: [VIDEO_JOB],
  messages: [
    { id: 21, kind: 'user', text: 'Make scene 3 more exciting, and are the lengths right for TikTok?', mode: 'generate', created_at: ago(0, 0.4) },
    {
      id: 22, kind: 'assistant', created_at: ago(0, 0.4),
      thinking: 'The person picked scene 3 and asks about lengths. On TikTok people swipe in the first seconds, so the hook should be **under 3 s** and no scene should run long.\n\n- Scene 1 is 5 s: trim it to 3 s (Kling makes 5 s; we trim).\n- Scene 3 is the only one that needs its own sound, so keep it on Seedance.\n- Pixel stays a cameo in the last scene.\n\nShow the storyboard first, then ask before building.',
      text: 'Here is how I would rework it. Shorter scenes keep TikTok viewers watching. Have a look before I build anything:',
    },
    { id: 23, kind: 'activity', activity: { tool: 'show_storyboard', label: 'Showed a storyboard: 4 scenes, about $1.92', ok: true }, created_at: ago(0, 0.4) },
    { id: 24, kind: 'storyboard', storyboard: EDITOR_STORYBOARD, created_at: ago(0, 0.4) },
    { id: 25, kind: 'choices', choices: { question: 'Build it?', options: [{ label: 'Yes, build it', value: 'Yes, build it' }, { label: 'Change something', value: 'I want to change something first' }], allow_other: false }, created_at: ago(0, 0.4) },
    { id: 26, kind: 'user', text: 'Yes, build it', mode: 'generate', author: 'Sample Admin', created_at: ago(0, 0.3) },
    {
      id: 27, kind: 'assistant', created_at: ago(0, 0.3),
      thinking: 'Approved. Only scene 3 changes, so one add_scenes call with replace_scene_id; trim scene 1 for free with edit_video.',
      text: 'Scene 1 is trimmed to 3 s (free), and scene 3 is being remade. It lands in its slot when it is ready.',
    },
    { id: 28, kind: 'activity', activity: { tool: 'edit_video', label: 'Edited the video', ok: true }, created_at: ago(0, 0.3) },
    { id: 29, kind: 'activity', activity: { tool: 'add_scenes', label: 'Re-planned scene 3 of Week 46 recap', ok: true }, created_at: ago(0, 0.3) },
    { id: 30, kind: 'job', job_id: 41, created_at: ago(0, 0.3) },
  ],
})


// Admin → Trading Assets editor (SAMPLE figures): one Binance coin, its
// Binance check and the position-limit check (POST, answered in answer()).
const SAMPLE_ASSET = {
  asset_id: 11, ticker: 'SANTOSUSDT', type: 'Cryptocurrency', broker: 'Binance', side: 'ALL', asset_image: null,
  max_increments: 1200, base_size: 400, leverage: 10, enabled: true, streak_sizing_enabled: false, streak_sizes: [],
  kill_switch_losses: 4, killed_at: null, killed_reason: null, kill_switch_armed_at: ago(3),
  created_at: ago(16), updated_at: ago(0, 0.5), pending_sizing: null,
}
/** GET /admin/assets/trading-status — which sample coins take no new trade (lib/coinTrading). */
const venueStates = (state) => [{ exchange: 'binance', state }]
const COIN_TRADING_STATUS = {
  success: true, feed: 'main', venues: ['binance'], engine_venues: ['binance'],
  coins: {
    LTCUSDT: { trading: true, state: 'trading', only_feeds: null, killed_reason: null, venues: venueStates('trading') },
    RENDERUSDT: { trading: false, state: 'off', only_feeds: null, killed_reason: null, venues: venueStates('off') },
    SANTOSUSDT: { trading: true, state: 'trading', only_feeds: ['submaster'], killed_reason: null, venues: venueStates('trading') },
    ATOMUSDT: {
      trading: false, state: 'killed', only_feeds: null,
      killed_reason: 'The master lost 4 trades in a row on ATOMUSDT.', venues: venueStates('killed'),
    },
    // SOLUSDT is absent: not on Trading Assets, so "Not set up".
  },
  rows: [],
}
const BINANCE_CHECK = {
  success: true, ticker: 'SANTOSUSDT', symbol: 'SANTOSUSDT',
  binance: { listed: true, status: 'TRADING', price: 0.38, step_size: '1', min_qty: 1, min_notional: 5 },
  binance_error: null,
  accounts: { count: 6, smallest_balance: 1020, smallest_name: 'Sample Customer F', demo_only: false },
  leverage: { value: 25, source: 'coin' }, min_deposit: 1000, checked_at: new Date().toISOString(),
}
const limitRow = (name, balance, isMaster = false) => {
  const entry = balance < 1000 ? 400 : Math.floor((400 * balance) / 1000 / 40) * 40
  const full = entry * 3
  return {
    name, is_master: isMaster, balance, entry_qty: entry, entry_usd: +(entry * 0.38).toFixed(2), full_qty: full,
    full_usd: +(full * 0.38).toFixed(2), over: full * 0.38 > 10000, used_pct: +((full * 0.38) / 100).toFixed(1),
  }
}
const POSITION_LIMIT = {
  success: true, exchange: 'binance', ticker: 'SANTOSUSDT', mark_price: 0.38, leverage: 10, leverage_assumed: false,
  max_leverage: 10, cap_usd: 10000, leverage_allowed: true,
  brackets: [
    { leverage: 10, floor_usd: 0, cap_usd: 10000 }, { leverage: 5, floor_usd: 10000, cap_usd: 60000 },
    { leverage: 4, floor_usd: 60000, cap_usd: 70000 },
  ],
  entries: 3,
  accounts: [
    limitRow('Sample Master', 17028, true), limitRow('Sample Customer A', 10146), limitRow('Sample Customer B', 6213),
    limitRow('Sample Customer C', 2027), limitRow('Sample Customer D', 1026), limitRow('Sample Customer F', 1020),
  ],
  over_count: 0, safe_balance: 21929.82, price_headroom_pct: 29,
}
const ASSET_GET = {
  '/admin/assets/binance-check': BINANCE_CHECK,
  '/admin/assets/history': { success: true, changes: [], has_more: false },
  '/admin/assets/trading-status': COIN_TRADING_STATUS,
  '/admin/assets': {
    success: true,
    assets: [
      SAMPLE_ASSET,
      // One switched off by hand, one stopped by the kill switch: both show "Not trading".
      { ...SAMPLE_ASSET, asset_id: 12, ticker: 'RENDERUSDT', enabled: false, kill_switch_losses: null },
      {
        ...SAMPLE_ASSET, asset_id: 13, ticker: 'ATOMUSDT', enabled: false, killed_at: ago(1),
        killed_reason: 'The master lost 4 trades in a row on ATOMUSDT.',
      },
      // No logo uploaded: they show the built-in coin logo (lib/coinLogos).
      { ...SAMPLE_ASSET, asset_id: 14, ticker: 'BNBUSDT', base_size: 0.05, max_increments: 0.15 },
      { ...SAMPLE_ASSET, asset_id: 15, ticker: 'BTCUSDT', base_size: 0.002, max_increments: 0.006 },
      // The same coin on other exchanges: LTC's logo is uploaded only on MEXC,
      // and Bybit's LTC/RENDER rows have none, yet all show the same logo.
      { ...SAMPLE_ASSET, asset_id: 16, ticker: 'LTCUSDT', broker: 'MEXC', side: 'LONG', base_size: 5, max_increments: 15, enabled: false, kill_switch_losses: null, asset_image: '/litecoin-logo.jpg' },
      { ...SAMPLE_ASSET, asset_id: 17, ticker: 'LTCUSDT', broker: 'Bybit', side: 'LONG', base_size: 0.5, max_increments: 1.5, enabled: false, kill_switch_losses: null },
      { ...SAMPLE_ASSET, asset_id: 18, ticker: 'RENDERUSDT', broker: 'Bybit', side: 'LONG', base_size: 5, max_increments: 15, enabled: false, kill_switch_losses: null },
    ],
  },
}

// Every attempt at the sample video's scenes (Creatives history, 2026-11-17).
const VIDEO_HISTORY = () => {
  const a = (id, scene_id, scene_position, scene_label, role, model_label, status, startedH, seconds, usd, by, error = null) => ({
    id, job_id: Number(id.split(':')[0]), job_title: 'Week 46 recap', step_index: Number(id.split(':')[1]), scene_id, scene_label, scene_position,
    role, model: 'x', model_label, status, error, started_at: ago(0, startedH), ended_at: seconds === null ? null : ago(0, startedH - seconds / 3600),
    seconds, usd, started_by: by, approved_by: by, generation_id: status === 'skipped' ? null : 300 + Number(id.split(':')[1]),
  })
  return [
    a('42:0', 13, 2, 'The city at night', 'Clip', 'Video from text, with sound (Seedance 2.5)', 'running', 0.035, null, 1.32, 'Sample Admin'),
    a('41:5', 14, 3, 'Pixel waves goodbye', 'Animation', 'Animate an image (Kling 2.5 Turbo)', 'made', 0.6, 131, 0.26, 'Sample Marketer'),
    a('41:4', 14, 3, 'Pixel waves goodbye', 'Still image', 'Character image (with references)', 'made', 0.64, 38, 0.07, 'Sample Marketer'),
    a('41:2', 13, 2, 'The city at night', 'Clip', 'Video from text, with sound (Seedance 2.5)', 'failed', 0.7, 412, 0, 'Sample Marketer', 'Higgsfield could not make this. Nothing was charged.'),
    a('41:1', 11, 0, 'Hook — trading screen', 'Animation', 'Animate an image (Kling 2.5 Turbo)', 'made', 0.68, 148, 0.26, 'Sample Marketer'),
    a('41:0', 11, 0, 'Hook — trading screen', 'Still image', 'Image from text (Soul)', 'made', 0.7, 22, 0.004, 'Sample Marketer'),
  ]
}

const TEAM_CHATS = () => [
  { id: 'sample-session', video_id: null, started_by: 'Sample Admin', people: ['Sample Admin', 'Sample Marketer'], messages: 3, last_text: 'TikTok', last_author: 'Sample Marketer', answering: null, created_at: ago(0, 0.6), updated_at: ago(0, 0.3) },
  { id: 'sample-older', video_id: null, started_by: 'Sample Marketer', people: ['Sample Marketer'], messages: 5, last_text: 'Write three hooks for the Friday recap, under six words each.', last_author: 'Sample Marketer', answering: null, created_at: ago(2), updated_at: ago(2, 4) },
  { id: 'sample-grok-q', video_id: null, started_by: 'Sample Admin', people: ['Sample Admin'], messages: 1, last_text: 'Which style worked best last week?', last_author: 'Sample Admin', answering: 'Sample Admin', created_at: ago(0, 0.1), updated_at: ago(0, 0.05) },
]

const CREATIVE_GET = {
  '/admin/creatives': CREATIVES_META,
  '/admin/creatives/budget': { success: true, budget: CREATIVE_BUDGET },
  '/admin/creatives/agent/session': (_user, _path, query) => (query?.get('video_id') ? EDITOR_SESSION() : AGENT_SESSION()),
  '/admin/creatives/agent/context': CREATIVE_CONTEXT,
  '/admin/creatives/playbook': { success: true, playbook: { markdown: PLAYBOOK_MD, updated_by_name: 'Sample Admin', updated_at: ago(2) } },
  '/admin/creatives/brief': { success: true, brief: { markdown: '# Who we are\nPixel Alpha runs a trading bot.', updated_by_name: null, updated_at: null } },
  '/admin/creatives/styles': { success: true, styles: SAMPLE_STYLES },
  '/admin/creatives/videos': VIDEO_LIST,
  '/admin/creatives/videos/': () => ({ success: true, video: sampleVideo() }),
  '/admin/creatives/videos/1/history': () => ({ success: true, history: VIDEO_HISTORY() }),
  '/admin/creatives/agent/sessions': () => ({ success: true, sessions: TEAM_CHATS() }),
  '/admin/creatives/audio': AUDIO_LIST,
  '/admin/creatives/memory': { success: true, memories: [] },
  '/admin/creatives/plans': { success: true, plans: [] },
  '/admin/creatives/generations': () => ({ success: true, generations: [sampleGeneration(301, SAMPLE_CLIP_A, 6), sampleGeneration(302, SAMPLE_CLIP_B, 0.6)], has_more: false }),
  '/admin/creatives/character': { success: true, character: { id: 1, name: 'Pixel', look: null, style_prompt: null, rules: null, refs: [], updated_by_name: null, updated_at: null } },
}

// Admin → AI Access: one key that may create in Creatives and see Telegram usernames, one that only reads.
const AI_ACCESS = () => {
  const key = (id, name, can_create, extra = {}) => ({
    id, name, prefix: `pxa_${id}a9c`, state: 'active', created_by_name: 'Sample Admin', created_at: ago(9), expires_at: ago(-81),
    last_used_at: ago(0, 0.3), last_used_ip: '203.0.113.10', revoked_at: null, revoked_by_name: null,
    can_create, can_create_changed_by_name: can_create ? 'Sample Admin' : null, can_create_changed_at: can_create ? ago(0, 2) : null,
    can_see_contacts: can_create, can_see_contacts_changed_by_name: can_create ? 'Sample Admin' : null,
    can_see_contacts_changed_at: can_create ? ago(0, 1) : null, ...extra,
  })
  const tool = (name, title) => ({ name, title, description: `${title}, as the admin pages show it.` })
  return {
    success: true,
    keys: [key(2, 'Boss’s Grok', true), key(1, 'Analyst laptop', false, { last_used_at: ago(3) })],
    connector: { server_url: 'https://pixel-alpha.com/api/mcp', type: 'Remote HTTPS', header_name: 'X-Api-Key' },
    expiry_days: [30, 90, 180, 365], default_expiry_days: 90, max_active_keys: 5,
    tools: [tool('guide', 'Read me first'), tool('closed_trades', 'Closed trades and P&L'), tool('creative_plans', 'Marketing content plan'), tool('creative_generations', 'Images and clips generated'), tool('creative_budget', 'Creatives budget this month')],
    create: {
      tools: [tool('price_generation', 'Price an image or clip (free)'), tool('start_generation', 'Start a priced image or clip (spends)'), tool('save_plan_idea', 'Save a post idea (free)')],
      max_per_generation_usd: 1, max_per_key_day_usd: 20, label: 'Grok',
      spent: [{ key_id: 2, today_usd: 0.334, month_usd: 2.71, generations: 9 }],
    },
  }
}

// ---------------------------------------------------------------- Signal Log + Webhooks (feeds)
const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString()
const logDetail = (account, user, extra = {}) => ({
  account, uni_id: `u-${user.split(' ')[0].toLowerCase()}`, user_name: user, status: 'filled', reason: null, error: null,
  retryable: null, quantity: 3.4, fill_price: 98.42, closed_quantity: null, sizing: null,
  reason_key: 'filled', reason_label: 'Filled', severity: 'normal', is_master: false, match: true, ...extra,
})
const signalLog = (id, feed, minutes, details, extra = {}) => ({
  kind: 'signal', id, exchange: 'binance', feed, action: 'BUY', side: 'LONG', type: 'entry', ticker: 'LTCUSDT',
  success: true, price: 98.4, strategy: 'ABCD-v1', leverage: 25, category: 'signal',
  target_count: details.length, filled: details.filter((d) => d.status === 'filled').length, failed: 0, skipped: 0,
  details, ts: minsAgo(minutes), master: null, problems: 0, normal_skips: 0, retries: [], delivery: null, breach: null, ...extra,
})
const TRADE_LOGS_BODY = () => ({
  success: true,
  logs: [
    signalLog(9001, 'submaster', 40, [logDetail('Main', 'Mira Second'), logDetail('Main', 'Carla Customer')], {
      breach: [{ uni_id: 'u-carla', owner: 'Carla Customer', role: 'user', account: 'Main', expected_feed: 'main' }],
    }),
    signalLog(9000, 'main', 75, [
      logDetail('Main', 'Daniel Moreau', { is_master: true, order_ms: 182.4, queued_ms: 640 }),
      logDetail('Main', 'Noah Klein', { order_ms: 391.1, queued_ms: 640, confirmed_late: true, late_error: 'Read timed out.' }),
    ], {
      master: 'filled',
      // Sample timing: when it fired, reached us, the answer, and when the orders left.
      delivery: {
        sent_at: minsAgo(75.02), received_at: minsAgo(75), transit_ms: 1200, ack_ms: 1.4, slow: false,
        first_order_ms: 182.4, last_order_ms: 391.1, queued_ms: 640,
      },
      // Sample prices: the alert, Binance on arrival, each account's fill (invented).
      execution: {
        signal_price: 98.4,
        arrival: { bid: 98.42, ask: 98.44, mid: 98.43, spread_bps: 2.03, quote_ms: 38 },
        move_before_bps: 3.0,
        master: { account: 'Main', price: 98.45, slip_signal_bps: 5.1, slip_arrival_bps: 2.0, first_fill_ms: 190 },
        fills: 2, first_fill_ms: 190, last_fill_ms: 420, slip_signal_bps: 6.3, customers_gap_bps: 2.0,
        accounts: {
          'u-daniel': { price: 98.45, first_fill_ms: 190, slip_signal_bps: 5.1, slip_arrival_bps: 2.0, gap_master_bps: null, place: 1 },
          'u-noah': { price: 98.47, first_fill_ms: 420, slip_signal_bps: 7.1, slip_arrival_bps: 4.1, gap_master_bps: 2.0, place: 2 },
        },
      },
    }),
    signalLog(8999, 'test', 120, [logDetail('Testnet', 'Theo Tester', { quantity: 1 })]),
  ],
  summary: { signals: 3, clean_signals: 3, filled: 5, failed: 0, skipped: 0, problem_accounts: 0, normal_skips: 0, outside_closes: 0 },
  pagination: { limit: 25, offset: 0, total: 3 },
  filters: { tickers: ['LTCUSDT'], exchanges: ['binance'], strategies: ['ABCD-v1'], reasons: [] },
})
// Admin → Execution quality (sample only: invented fills, 30 UTC days to today).
const EXECUTION_BODY = () => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const today = new Date()
  const iso = (d) => d.toISOString().slice(0, 10)
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 29))
  const daily = []
  for (let i = 0; i < 30; i++) {
    if (i % 7 === 5) continue // a quiet day: a gap on the charts
    const first = 150 + rnd() * 90 + (i > 22 ? -40 : 0)
    daily.push({
      day: iso(new Date(from.getTime() + i * 86400000)), signals: 3 + Math.floor(rnd() * 5), fills: 14 + Math.floor(rnd() * 20),
      first_fill_ms: Math.round(first), first_fill_p90_ms: Math.round(first * 1.9), last_fill_ms: Math.round(first + 180 + rnd() * 160),
      transit_ms: Math.round(900 + rnd() * 1400), slip_signal_bps: Number((rnd() * 9 - 2.5).toFixed(1)),
      master_slip_signal_bps: Number((rnd() * 7 - 2.5).toFixed(1)), customers_gap_bps: Number((rnd() * 3.5 - 0.5).toFixed(1)),
      cost_signal_usd: Number((rnd() * 6 - 1).toFixed(2)),
    })
  }
  const coin = (c, signals, fills, notional, first, sig, move, arr, spread, gap, cost) => ({
    exchange: 'binance', coin: c, signals, fills, notional_usd: notional, first_fill_ms: first, slip_signal_bps: sig,
    move_before_bps: move, slip_arrival_bps: arr, spread_bps: spread, customers_gap_bps: gap,
    cost_signal_usd: cost, cost_arrival_usd: arr === null ? null : Number((cost * 0.4).toFixed(2)),
  })
  const worst = (id, hours, c, action, account, uni, role, place, notional, price, first, sig, arr, gap) => ({
    trade_log_id: id, at: new Date(Date.now() - hours * 3600000).toISOString(), exchange: 'binance', coin: c, action, account,
    uni_id: uni, role, place, notional_usd: notional, price, first_fill_ms: first, slip_signal_bps: sig,
    slip_arrival_bps: arr, gap_master_bps: gap, cost_signal_usd: Number(((sig / 1e4) * notional).toFixed(2)),
  })
  return {
    success: true,
    filters: { from: iso(from), to: iso(today), exchange: 'all', coin: '', type: 'all', side: 'all', scope: 'all', feed: 'all' },
    coins: ['LTCUSDT', 'RENDERUSDT', 'SANTOSUSDT', 'DEXEUSDT'],
    coverage: { signals: 131, measured: 124, with_quote: 6, first_day: '2026-10-25' },
    summary: {
      signals: 124, fills: 612, notional_usd: 1843200, first_order_ms: 38, last_order_ms: 112,
      first_fill_ms: 192, first_fill_p90_ms: 388, last_fill_ms: 446,
      transit_ms: 1310, slip_signal_bps: 3.4, slip_arrival_bps: 1.1, move_before_bps: 2.6, spread_bps: 1.9,
      customers_gap_bps: 1.2, cost_signal_usd: 626.69, cost_arrival_usd: 18.42, fills_with_quote: 31,
    },
    // The Overview tab's extra figures (sample only).
    groups: [
      { role: 'master', accounts: 1, signals: 124, fills: 124, notional_usd: 690000, first_fill_ms: 151, slip_signal_bps: 2.9,
        slip_arrival_bps: 0.7, cost_signal_usd: 200.1, cost_arrival_usd: 4.8, fills_with_quote: 6, gap_master_bps: null, gap_fills: 0, cost_gap_usd: null },
      { role: 'submaster', accounts: 1, signals: 38, fills: 38, notional_usd: 96000, first_fill_ms: 118, slip_signal_bps: null,
        slip_arrival_bps: 1.3, cost_signal_usd: null, cost_arrival_usd: 3.1, fills_with_quote: 9, gap_master_bps: null, gap_fills: 0, cost_gap_usd: null },
      { role: 'customer', accounts: 5, signals: 120, fills: 488, notional_usd: 1153000, first_fill_ms: 214, slip_signal_bps: 3.7,
        slip_arrival_bps: 1.2, cost_signal_usd: 426.6, cost_arrival_usd: 13.6, fills_with_quote: 25, gap_master_bps: 1.2, gap_fills: 480, cost_gap_usd: 92.8 },
    ],
    split: {
      signals: 6, fills: 31, notional_usd: 92400, total_bps: 3.7, before_bps: 2.6, ours_bps: 1.1,
      total_usd: 34.19, before_usd: 24.02, ours_usd: 10.17,
    },
    speed_buckets: [
      { label: 'Under 100 ms', from_ms: 0, to_ms: 100, fills: 41 },
      { label: '100–200 ms', from_ms: 100, to_ms: 200, fills: 268 },
      { label: '200–300 ms', from_ms: 200, to_ms: 300, fills: 171 },
      { label: '300–500 ms', from_ms: 300, to_ms: 500, fills: 98 },
      { label: '0.5–1 s', from_ms: 500, to_ms: 1000, fills: 27 },
      { label: '1–2 s', from_ms: 1000, to_ms: 2000, fills: 6 },
      { label: '2 s and more', from_ms: 2000, to_ms: null, fills: 1 },
    ],
    daily,
    weekly: (() => {
      const out = []
      const monday = new Date(from.getTime() - ((from.getUTCDay() + 6) % 7) * 86400000)
      const sample = [[3.9, 121.4], [4.6, 168.2], [2.8, 96.7], [3.1, 139.9], [2.2, 100.5]]
      for (let w = 0; w < 5; w++) {
        const start = new Date(monday.getTime() + w * 7 * 86400000)
        const end = new Date(start.getTime() + 6 * 86400000)
        const [bps, usd] = sample[w]
        out.push({
          week: iso(start), from: iso(start < from ? from : start), to: iso(end > today ? today : end),
          signals: 22 + w * 3, fills: 108 + w * 11, notional_usd: 330000 + w * 21000, first_fill_ms: 210 - w * 6,
          last_fill_ms: 470 - w * 9, slip_signal_bps: bps, slip_arrival_bps: w === 4 ? 1.1 : null,
          customers_gap_bps: Number((1.6 - w * 0.2).toFixed(1)), cost_signal_usd: usd, cost_arrival_usd: w === 4 ? 10.17 : null,
        })
      }
      return out
    })(),
    by_account: [
      { uni_id: 'u-daniel', name: 'Master', role: 'master', exchanges: ['binance'], signals: 124, fills: 124, notional_usd: 690000,
        first_fill_ms: 151, place: 1, slip_signal_bps: 2.9, slip_arrival_bps: 0.7, gap_master_bps: null, gap_fills: 0, cost_signal_usd: 200.1, cost_gap_usd: null },
      { uni_id: 'u-kai', name: 'Kai L.', role: 'submaster', exchanges: ['binance'], signals: 38, fills: 38, notional_usd: 96000,
        first_fill_ms: 118, place: 1, slip_signal_bps: null, slip_arrival_bps: 1.3, gap_master_bps: null, gap_fills: 0, cost_signal_usd: null, cost_gap_usd: null },
      { uni_id: 'u-noah', name: 'Noah K.', role: 'customer', exchanges: ['binance'], signals: 120, fills: 120, notional_usd: 410000,
        first_fill_ms: 172, place: 2, slip_signal_bps: 3.3, slip_arrival_bps: 0.9, gap_master_bps: 0.4, gap_fills: 118, cost_signal_usd: 135.3, cost_gap_usd: 16.4 },
      { uni_id: 'u-carla', name: 'Carla M.', role: 'customer', exchanges: ['binance'], signals: 118, fills: 118, notional_usd: 290000,
        first_fill_ms: 236, place: 3.5, slip_signal_bps: 4.6, slip_arrival_bps: 1.7, gap_master_bps: 1.9, gap_fills: 116, cost_signal_usd: 133.4, cost_gap_usd: 55.1 },
      { uni_id: 'u-ivan', name: 'Ivan P.', role: 'customer', exchanges: ['binance'], signals: 117, fills: 117, notional_usd: 250000,
        first_fill_ms: 251, place: 4, slip_signal_bps: 4.1, slip_arrival_bps: 1.4, gap_master_bps: 1.2, gap_fills: 115, cost_signal_usd: 102.5, cost_gap_usd: 30.0 },
      { uni_id: 'u-sofia', name: 'Sofia R.', role: 'customer', exchanges: ['binance'], signals: 115, fills: 115, notional_usd: 160000,
        first_fill_ms: 262, place: 5, slip_signal_bps: 2.6, slip_arrival_bps: 0.5, gap_master_bps: -0.6, gap_fills: 113, cost_signal_usd: 41.6, cost_gap_usd: -9.6 },
      { uni_id: 'u-ben', name: 'Ben T.', role: 'customer', exchanges: ['binance'], signals: 18, fills: 18, notional_usd: 43000,
        first_fill_ms: 288, place: 6, slip_signal_bps: 3.2, slip_arrival_bps: null, gap_master_bps: 0.2, gap_fills: 18, cost_signal_usd: 13.8, cost_gap_usd: 0.9 },
    ],
    by_coin: [
      coin('SANTOSUSDT', 38, 190, 402300, 214, 6.8, 4.9, 1.6, 4.1, 2.3, 273.56),
      coin('RENDERUSDT', 31, 154, 488900, 201, 3.9, 2.8, 1.2, 2.2, 1.1, 190.67),
      coin('LTCUSDT', 44, 218, 861000, 178, 1.6, 1.4, 0.3, 1.2, 0.6, 137.76),
      coin('DEXEUSDT', 11, 50, 91000, 236, 2.7, null, null, null, 1.9, 24.57),
    ],
    by_place: [
      { place: 1, label: '1st', fills: 124, first_fill_ms: 151, slip_signal_bps: 2.9, slip_arrival_bps: 0.7, customers_gap_bps: null },
      { place: 2, label: '2nd', fills: 121, first_fill_ms: 166, slip_signal_bps: 3.1, slip_arrival_bps: 0.9, customers_gap_bps: 0.4 },
      { place: 3, label: '3rd', fills: 118, first_fill_ms: 212, slip_signal_bps: 3.6, slip_arrival_bps: 1.2, customers_gap_bps: 1.1 },
      { place: 4, label: '4th', fills: 117, first_fill_ms: 251, slip_signal_bps: 4.0, slip_arrival_bps: 1.4, customers_gap_bps: 1.4 },
      { place: 5, label: '5th', fills: 114, first_fill_ms: 262, slip_signal_bps: 4.3, slip_arrival_bps: 1.6, customers_gap_bps: 1.8 },
      { place: 6, label: '6th and later', fills: 18, first_fill_ms: 288, slip_signal_bps: 4.6, slip_arrival_bps: 1.9, customers_gap_bps: 2.1 },
    ],
    by_size: [
      { label: 'Under $1k', from_usd: 0, to_usd: 1000, fills: 96, notional_usd: 61000, first_fill_ms: 181, slip_signal_bps: 2.8, slip_arrival_bps: 0.8, customers_gap_bps: 0.9 },
      { label: '$1k – $5k', from_usd: 1000, to_usd: 5000, fills: 402, notional_usd: 1012000, first_fill_ms: 190, slip_signal_bps: 3.2, slip_arrival_bps: 1.0, customers_gap_bps: 1.1 },
      { label: '$5k – $20k', from_usd: 5000, to_usd: 20000, fills: 108, notional_usd: 701000, first_fill_ms: 205, slip_signal_bps: 4.3, slip_arrival_bps: 1.7, customers_gap_bps: 1.8 },
      { label: '$20k and over', from_usd: 20000, to_usd: null, fills: 6, notional_usd: 69200, first_fill_ms: 230, slip_signal_bps: 6.1, slip_arrival_bps: null, customers_gap_bps: null },
    ],
    worst: [
      worst(9000, 30, 'SANTOSUSDT', 'EXIT_LONG', 'Main', 'u-daniel', 'master', 1, 14200, 0.4122, 176, 18.4, null, null),
      worst(8990, 52, 'RENDERUSDT', 'BUY', 'Main', 'u-noah', 'customer', 3, 6100, 1.734, 244, 21.2, 6.3, 4.4),
      worst(8984, 75, 'SANTOSUSDT', 'SELL', 'Main', 'u-carla', 'customer', 5, 3900, 0.398, 401, 24.9, null, 6.8),
    ],
    // Every fill (the Speed vs price, Heatmap, Forecast and Every fill tabs), invented.
    fills: (() => {
      const out = []
      const people = [
        ['u-house', 'Main', 'master'], ['u-noah', 'Noah R.', 'customer'], ['u-carla', 'Carla M.', 'customer'],
        ['u-ivy', 'Ivy T.', 'customer'], ['u-omar', 'Omar K.', 'customer'], ['u-sub', 'Sub-master', 'submaster'],
      ]
      const coins = [['LTCUSDT', 78, 6000], ['RENDERUSDT', 1.7, 3500], ['SANTOSUSDT', 0.4, 2200], ['DEXEUSDT', 9.5, 1800]]
      const actions = ['BUY', 'EXIT_LONG', 'SELL', 'EXIT_SHORT']
      let id = 20000
      for (let i = 0; i < 30; i++) {
        if (i % 7 === 5) continue
        const day = new Date(from.getTime() + i * 86400000)
        const signals = 3 + Math.floor(rnd() * 4)
        for (let s = 0; s < signals; s++) {
          id++
          const [coin, price, size] = coins[Math.floor(rnd() * coins.length)]
          const hour = [1, 4, 8, 13, 14, 15, 20, 22][Math.floor(rnd() * 8)]
          const at = new Date(day.getTime() + hour * 3600000 + Math.floor(rnd() * 3600) * 1000)
          const action = actions[Math.floor(rnd() * 4)]
          const sub = rnd() < 0.15
          const who = sub ? [people[5]] : people.slice(0, 5).filter((_, k) => k === 0 || rnd() < 0.8)
          const move = rnd() * 6 - 1.5 + (coin === 'SANTOSUSDT' ? 3 : 0) + (hour === 14 ? 2.5 : 0)
          who.forEach(([uni, account, role], place) => {
            const ms = Math.round(110 + place * 55 + rnd() * 140 + (rnd() < 0.05 ? 900 : 0))
            const own = (ms - 150) / 100 * 0.9 + (rnd() * 4 - 1.5)
            const sig = sub ? null : Number((move + own).toFixed(2))
            const arrival = i > 26 ? Number(own.toFixed(2)) : null
            const notional = Math.round(size * (0.6 + rnd() * 1.2) * (role === 'master' ? 1.6 : 1))
            const slip = sig ?? arrival
            out.push({
              trade_log_id: id, at: at.toISOString(), day: iso(day), hour, weekday: ((day.getUTCDay() + 6) % 7) + 1,
              exchange: 'binance', coin, action, account, uni_id: uni, role, place: place + 1, line: who.length,
              notional_usd: notional, price: Number((price * (1 + (slip ?? 0) / 1e4)).toFixed(4)), first_fill_ms: ms,
              slip_signal_bps: sig, slip_arrival_bps: arrival,
              gap_master_bps: role === 'customer' ? Number((own * 0.6 + place * 0.4).toFixed(2)) : null,
              cost_signal_usd: sig === null ? null : Number(((sig / 1e4) * notional).toFixed(2)),
              cost_arrival_usd: arrival !== null ? Number(((own / 1e4) * notional).toFixed(2)) : null,
            })
          })
        }
      }
      return out
    })(),
  }
}
const ENGINE_SETTINGS_BODY = {
  success: true,
  reachable: true,
  started_at: '2026-12-13T02:36:10Z',
  groups: [
    { id: 'venues', title: 'Exchanges and feeds', items: [
      { key: 'exchanges', label: 'Exchanges the bot trades', value: ['binance'], unit: 'list', env: 'BINANCE_ABCD_EXCHANGES' },
      { key: 'test_feed', label: 'Test feed (tester accounts)', value: true, unit: 'bool', env: 'BINANCE_ABCD_TEST_WEBHOOK_SECRET' },
      { key: 'submaster_feed', label: 'Sub-master feed', value: true, unit: 'bool', env: 'BINANCE_ABCD_SUBMASTER_WEBHOOK_SECRET' },
      { key: 'taker_fee_rates', label: 'Exchange fee per side, used for the channel’s after-fee %', value: { binance: 0.0005, mexc: 0.0002, bybit: 0.00055 }, unit: 'rate_map', env: null },
    ] },
    { id: 'trading', title: 'Trading rules', items: [
      { key: 'min_deposit', label: 'Deposit needed before an account may open trades', value: 1000, unit: 'usd', env: 'BINANCE_ABCD_MIN_DEPOSIT' },
      { key: 'default_leverage', label: 'Leverage when neither the coin nor the alert sets one', value: 25, unit: 'leverage', env: 'BINANCE_ABCD_DEFAULT_LEVERAGE' },
      { key: 'leverage_fallbacks', label: 'Lower leverage tried when Binance refuses one', value: [15, 10], unit: 'leverage_list', env: 'BINANCE_ABCD_LEVERAGE_FALLBACKS' },
      { key: 'duplicate_signal_seconds', label: 'A repeat of a signal within this is not traded', value: 30, unit: 'seconds', env: 'BINANCE_ABCD_DUPLICATE_SIGNAL_SECONDS' },
      { key: 'arrival_quote', label: 'Note Binance’s price when a signal arrives', value: true, unit: 'bool', env: 'BINANCE_ABCD_ARRIVAL_QUOTE' },
    ] },
    { id: 'speed', title: 'Speed', items: [
      { key: 'dispatch_workers', label: 'Signals handled at once', value: 16, unit: 'count', env: 'BINANCE_ABCD_DISPATCH_WORKERS' },
      { key: 'warm_connections', label: 'Keep connections to Binance open', value: true, unit: 'bool', env: 'BINANCE_ABCD_WARM_CONNECTIONS' },
      { key: 'accounts_cache_ttl', label: 'Account list kept for', value: 90, unit: 'seconds', env: 'BINANCE_ABCD_ACCOUNTS_CACHE_TTL' },
    ] },
    { id: 'pollers', title: 'Background reads', items: [
      { key: 'run_pollers', label: 'Balances, positions and closed trades are read', value: true, unit: 'bool', env: 'BINANCE_ABCD_RUN_POLLERS' },
      { key: 'past_positions_fetch_interval', label: 'Closed trades and fees every', value: 180, unit: 'seconds', env: 'BINANCE_ABCD_PAST_POSITIONS_FETCH_INTERVAL' },
    ] },
    { id: 'keys', title: 'Keys', items: [
      { key: 'admin_secret', label: 'Own key for the website’s admin calls', value: false, unit: 'set', env: 'BINANCE_ABCD_ADMIN_SECRET' },
      { key: 'engine_secret', label: 'Key to the website', value: true, unit: 'set', env: 'BINANCE_ABCD_ENGINE_SECRET' },
    ] },
  ],
  checks: [
    { level: 'warning', key: 'admin_secret', title: 'The bot’s admin calls use the TradingView key', detail: 'Give the bot its own admin key (sample check).' },
    { level: 'info', key: 'venue_off_bybit', title: 'Bybit has connected accounts but the bot does not trade it', detail: 'Its accounts are not polled or traded until it is switched back on (sample check).' },
  ],
}
const TRADE_LOG_HEALTH = () => ({
  success: true,
  health: {
    status: 'healthy', hours: 24, signals: 3, filled: 5, normal_skips: 0, problems: 0, master_missed: 0,
    last_signal_at: minsAgo(40), issues: [], issues_total: 0,
  },
})
const WEBHOOK_EXCHANGES = ['binance', 'mexc', 'bybit']
const WEBHOOK_PATH = { main: 'abcd', test: 'test', submaster: 'submaster' }
const WEBHOOK_RECEIVERS = {
  main: { binance: { live: 6, demo: 1 }, mexc: { live: 1, demo: 0 }, bybit: { live: 0, demo: 1 } },
  test: { binance: { live: 0, demo: 1 }, mexc: { live: 0, demo: 0 }, bybit: { live: 0, demo: 0 } },
  submaster: { binance: { live: 1, demo: 0 }, mexc: { live: 0, demo: 0 }, bybit: { live: 0, demo: 0 } },
}
// Admin → Services (sample only: invented times and messages, no real customer).
const svc = (key, name, state, detail, extra = {}) => ({
  key, name, state, detail, since: null, restarted_by: null, crash_restarts: null, href: null, lines: [], ...extra,
})
const SERVICES_BODY = {
  success: true,
  checked_at: new Date().toISOString(),
  on_server: true,
  summary: { status: 'warning', problems: 0, warnings: 3 },
  resources: {
    load: { one: 0.12, five: 0.08, fifteen: 0.05, cores: 2, pct: 4 },
    memory: { total_gb: 7.8, available_gb: 6.6, used_pct: 15 },
    disk: { total_gb: 101.9, free_gb: 96.8, used_pct: 5 },
    uptime_seconds: 86400 * 52 + 3600 * 11,
  },
  groups: [
    { key: 'pixel_alpha', name: 'Pixel Alpha', note: null, items: [
      svc('engine', 'Trading engine', 'ok', 'running, trading Binance, Bybit, MEXC, 6/6 data pollers, retry queue 0',
        { since: '2026-12-09T06:15:29Z', restarted_by: 'the automatic update', crash_restarts: 0, href: '/admin/engine' }),
      svc('signals', 'Trading (last 24 h)', 'ok', '41 signals, 66 orders filled, no problems · last signal 12 min ago', { href: '/admin/trade-logs' }),
      svc('signal_queue', 'Signals in progress', 'ok', 'nothing running, longest wait for a coin 640 ms', {
        href: '/admin/trade-logs', lines: ['Counts since the engine started, 9 Dec 06:15 UTC'],
      }),
      svc('scheduler', 'Scheduled jobs', 'ok', 'running (last tick 21 s ago)'),
      svc('crypto', 'Crypto payment listener (USDT, mainnet)', 'ok', 'last scan 21 s ago, 0 unmatched payments', { href: '/admin/tron-transfers' }),
      svc('cards', 'Card payments (Stripe)', 'unknown', 'last webhook 1 Dec 14:26 UTC (it only hears from Stripe when someone pays)'),
      svc('invoicing', 'Invoicing', 'ok', 'next monthly run 1 Jan 16:00 GMT+0700, 0 unpaid, 0 overdue', { href: '/admin/invoices' }),
      svc('queue', 'Background jobs', 'ok', '0 waiting, 0 failed'),
      svc('alerts', 'High-risk alerts', 'ok', 'none open', { href: '/admin?tab=overview&view=attention' }),
      svc('api_errors', 'Website + API errors (24 h)', 'warning', '10 errors in the last 24 hours', {
        lines: ['10× SQLSTATE[HY000] [2002] Connection refused (last 9 Dec 06:15 UTC)'] }),
      svc('engine_errors', 'Engine errors (24 h)', 'warning', '2 errors in the last 24 hours (an exchange refusing one call is normal; the bot retries)', {
        href: '/admin/engine', lines: ['Latest (8 Dec 15:00 UTC): [account_2] [Binance] POST /fapi/v1/leverage: 400 Client Error: Bad Request — {"code":-4300,"msg":"You can start trading with more than 20x leverage by 2026-12-11…'] }),
      svc('website', 'Website (pixel-alpha.com)', 'ok', 'answering (31 ms)'),
      svc('telegram', 'Server reports to Telegram', 'ok', 'on: a report every 4 hours, a check every 2 minutes · last check 1 min ago'),
      svc('agent', 'PC developer agent', 'unknown', 'offline (only needed for Investigate and Deploy)', { href: '/admin/error-bot' }),
    ] },
    { key: 'pixel_pay', name: 'Pixel Pay', note: 'Pixel Pay runs under its own account on this server, so its error log is not read from here.', items: [
      svc('pay_web', 'Website (pay.pixel-alpha.com)', 'ok', 'answering (72 ms)'),
      svc('pay_api', 'API + database', 'ok', 'answering (1.3 s)'),
      svc('pay_scheduler', 'Scheduled jobs (payment checks)', 'ok', 'running (last run 28 s ago)'),
      svc('pay_php', 'Its PHP worker pool', 'ok', 'running'),
    ] },
    { key: 'server', name: 'Shared server', note: 'Used by both websites.', items: [
      svc('unit:nginx', 'Web server (nginx)', 'ok', 'running', { since: '2026-12-09T06:15:29Z', restarted_by: 'the automatic update', crash_restarts: 0 }),
      svc('unit:mysql', 'Database (MySQL)', 'ok', 'running', { since: '2026-12-09T06:15:36Z', restarted_by: 'the automatic update', crash_restarts: 0 }),
      svc('unit:php8.3-fpm', 'PHP (both websites)', 'ok', 'running', { since: '2026-12-09T06:15:29Z', restarted_by: 'the automatic update', crash_restarts: 0 }),
      svc('unit:cron', 'Cron (starts both schedulers)', 'ok', 'running', { since: '2026-12-09T06:15:28Z', restarted_by: 'the automatic update', crash_restarts: 0 }),
      svc('unit:ufw', 'Firewall', 'ok', 'on', { since: '2026-10-17T18:16:40Z', crash_restarts: 0 }),
      svc('unit:certbot.timer', 'Certificate renewals', 'ok', 'on, waits for its next run', { since: '2026-10-17T18:16:42Z' }),
      svc('cert:pixel-alpha.com', 'Certificate · pixel-alpha.com', 'ok', 'valid until 8 Jan 2027 (29 days), renews itself about now'),
      svc('cert:pay.pixel-alpha.com', 'Certificate · pay.pixel-alpha.com', 'ok', 'valid until 26 Jan 2027 (47 days)'),
      svc('updates', 'Automatic security updates', 'warning', 'last ran 9 Dec 06:14 UTC: D-Bus, Linux kernel, C library', { lines: [
        'A server RESTART is needed to finish installing Linux kernel, C library, D-Bus (waiting since 9 Dec 06:15 UTC). Until then the old versions keep running. A restart stops trading for a minute or two, so pick a quiet minute between signals.',
        'Updates install themselves every day at 06:05 UTC, a quiet minute between signals, and restart the services that use them for a few seconds. Next: 10 Dec 06:05 UTC.',
      ] }),
      svc('disk', 'Disk', 'ok', '96.8 GB free (95%)'),
    ] },
  ],
}
// Admin → Error Bot (sample only: invented jobs and coins, no real customer).
const DEVBOT_BODY = {
  success: true,
  bot: { configured: true, token_set: true, chat_set: true, webhook_secret_set: true, agent_key_set: true,
    webhook_url: 'https://pixel-alpha.com/api/devbot/telegram', webhook_pending: 0, webhook_error: null },
  settings: { disabled_kinds: ['scheduled'], muted_until: null, agent_paused: false, auto_investigate: true, updated_by: 'Sample Admin', updated_at: '2026-11-23T08:10:00Z' },
  kinds: [
    { key: 'signals', label: 'Trade problems', description: 'A signal an account could not trade: an order refused, a key blocked, a stack unreadable.' },
    { key: 'coins', label: 'Missing-coin buttons', description: 'A signal for a coin that is not set up, with $5 / $10 / $15 size buttons.' },
    { key: 'risk', label: 'High-risk alerts', description: 'Kill switch, a close that failed, a house key refused, the engine not answering.' },
    { key: 'errors', label: 'Server errors', description: 'Any crash on the API: in a page request, a command or a scheduled job.' },
    { key: 'scheduled', label: 'Failed scheduled jobs', description: 'A scheduled job that ended with a failure code.' },
    { key: 'watchdog', label: 'Service down / recovered', description: 'The crypto payment listener, the scheduler, background jobs, engine pollers or disk stopping, and coming back.' },
  ],
  agent: { online: true, last_seen_at: '2026-11-23T08:59:50Z', paused: false },
  checks: [
    { key: 'engine', name: 'Trading engine', ok: true, detail: 'running, trading Binance, MEXC, Bybit, 6/6 data pollers, retry queue 0' },
    { key: 'scheduler', name: 'Scheduled jobs', ok: true, detail: 'running (last tick 12 s ago)' },
    { key: 'crypto', name: 'Crypto payment listener (USDT, mainnet)', ok: false, detail: 'last scan 14 min ago, 2 unmatched payments' },
    { key: 'cards', name: 'Card payments (Stripe)', ok: null, detail: 'last webhook 10 Nov 08:43 UTC (it only hears from Stripe when someone pays)' },
    { key: 'invoicing', name: 'Invoicing', ok: true, detail: 'next monthly run 1 Dec 16:00 +07, 0 unpaid, 0 overdue' },
    { key: 'queue', name: 'Background jobs', ok: true, detail: '0 waiting, 0 failed' },
    { key: 'alerts', name: 'High-risk alerts', ok: true, detail: 'none open' },
    { key: 'disk', name: 'Disk', ok: true, detail: '98.8 GB free (96%)' },
    { key: 'agent', name: 'PC developer agent', ok: null, detail: 'online' },
  ],
  memories: [
    { id: 2, title: 'SAMPLE coin allows at most 20× on Binance', body: 'Alerts send 25×, Binance refuses it (-4028) and the order then fails -2027. Fix: set the coin’s leverage to 20 in Trading Assets, or change "leverage" in the alert.',
      signature: 'signal:binance:main:SAMPLEUSDT:order_failed', source: 'agent', job_id: 3, updated_by: 'PC agent', created_at: '2026-11-23T07:41:10Z', updated_at: '2026-11-23T07:41:10Z' },
    { id: 1, title: 'Main account full holds everyone back', body: 'When the master already holds the full stack on a coin, no account adds, even one with room. Skip reason "main account at max". Working as intended.',
      signature: null, source: 'admin', job_id: null, updated_by: 'Sample Admin', created_at: '2026-11-22T10:00:00Z', updated_at: '2026-11-22T10:00:00Z' },
  ],
  jobs: [
    { id: 4, status: 'working', source: 'auto', kind: null, prompt: 'A server error was reported: RuntimeException: sample failure at app/Services/Sample.php:42 (GET /api/sample). Find the cause.', summary: null, links: [],
      created_at: '2026-11-23T09:00:00Z', claimed_at: '2026-11-23T09:00:05Z', finished_at: null },
    { id: 3, status: 'done', source: 'button', kind: null, prompt: 'Investigate the "Order refused by the exchange" problem on BUY SAMPLEUSDT (Binance, main feed), Signal Log row #1201.',
      summary: 'Binance refused 25× on this coin (its maximum is 20×). Nothing is wrong in the code: set the coin’s leverage to 20 in Trading Assets.', links: [],
      created_at: '2026-11-23T07:40:00Z', claimed_at: '2026-11-23T07:40:05Z', finished_at: '2026-11-23T07:41:10Z' },
    { id: 2, status: 'queued', source: 'message', kind: null, prompt: 'why did the LTC buy at 14:15 skip?', summary: null, links: [],
      created_at: '2026-11-23T08:55:00Z', claimed_at: null, finished_at: null },
    { id: 1, status: 'done', source: 'deploy', kind: 'deploy', prompt: 'Deploy the website after PR #12 was merged.', summary: 'Deployed website. Steps: backup, deploy-dash, verify.\nChecks: HEALTHY',
      links: [{ label: 'Pull request (web)', url: 'https://github.com/example/repo/pull/12' }], created_at: '2026-11-22T10:00:00Z', claimed_at: '2026-11-22T10:00:04Z', finished_at: '2026-11-22T10:03:30Z' },
  ],
  actions: [
    { id: 4, kind: 'add_asset', status: 'applied', subject: 'SAMPLEUSDT LONG', result: '✅ Added by Sample Admin: SAMPLEUSDT LONG, 160 SAMPLE per entry, 480 max, 10× — live for the next signal.', resolved_by: 'Sample Admin', occurrences: 2, created_at: '2026-11-22T04:30:00Z', resolved_at: '2026-11-22T04:31:00Z' },
    { id: 3, kind: 'deploy', status: 'open', subject: 'Fix the skip reason label', result: null, resolved_by: null, occurrences: 1, created_at: '2026-11-23T08:20:00Z', resolved_at: null },
  ],
}

const WEBHOOKS_BODY = {
  success: true,
  engine: { reachable: true, test_feed_enabled: true, submaster_feed_enabled: false },
  bases: { prod: 'https://pixel-alpha.com', local: 'http://127.0.0.1:5010' },
  secrets: { main_set: true, test_set: true, submaster_set: true },
  webhooks: ['main', 'test', 'submaster'].flatMap((feed) =>
    WEBHOOK_EXCHANGES.map((exchange) => ({
      exchange, feed, path: `/${exchange}_${WEBHOOK_PATH[feed]}_webhook`,
      venue_live: true, enabled: feed === 'submaster' ? false : true,
      receivers: WEBHOOK_RECEIVERS[feed][exchange],
    })),
  ),
}

// ---------------------------------------------------------------- router
/** Longest matching prefix wins; values may be functions (fresh dates per call). */
/** GET /admin/strategies — invented closes. Several are small price wins that a
 *  fee turns into losses, which is the case the after-fees view exists for. */
const STRATEGY_TRADES = (() => {
  const rows = []
  const plan = [
    ['VWMA-Reversion', 'SANTOSUSDT', [7.94, 12.91, 9.33, 112.16, 1.94, -7.48, -58.68, 3.71, -8.38, 15.04, 0.18]],
    ['VWMA-Reversion', 'LTCUSDT', [24.1, -11.2, 0.4, 31.8, 0.9, -5.5, 18.2]],
    ['ABCD-v1', 'LTCUSDT', [40.2, -18.4, 22.9, 0.6, -9.1, 35.7, 12.3, -4.2]],
    ['ABCD-v1', 'RENDERUSDT', [15.4, -22.8, 8.8, 0.3, 27.1]],
  ]
  let n = 0
  for (const [strategy, symbol, grosses] of plan) {
    grosses.forEach((gross, i) => {
      const fee = Math.round((0.6 + (i % 4) * 0.55) * 100) / 100
      const day = String(1 + ((n * 3 + i) % 18)).padStart(2, '0')
      // Invented owners: every third close is the master's.
      const owner = [['Master', 'master', 's-master'], ['Alex Rivera', 'user', 's-alex'], ['Mia Santos', 'user', 's-mia']][(n + i) % 3]
      // Every fourth close on MEXC (its own symbol spelling), every fifth in October.
      const mexc = i % 4 === 3
      const month = i % 5 === 4 ? '10' : '11'
      rows.push({
        strategy, symbol: mexc ? symbol.replace('USDT', '_USDT') : symbol,
        side: i % 3 === 1 ? 'SHORT' : 'LONG',
        exchange: mexc ? 'mexc' : 'binance', uni_id: owner[2],
        owner_name: owner[0], owner_role: owner[1],
        realized_pnl: Math.round((gross - fee) * 100) / 100, exchange_fee: fee,
        closed_at: `2026-${month}-${day} ${String(2 + (i % 20)).padStart(2, '0')}:15:00`, increments: 1,
        // Invented closed size in coins (unsigned, like the API).
        position_amt: [12, 8.5, 25, 4.2][(n + i) % 4],
      })
    })
    n += 1
  }
  // One invented day (20 Nov) where the customers closed with the master — the
  // day list shows the master's close first, then who followed it.
  for (const [owner, role, uni, symbol, side, at, gross, size] of [
    ['Mia Santos', 'user', 's-mia', 'LTCUSDT', 'LONG', '09:15:40', 18.4, 9.2],
    ['Master', 'master', 's-master', 'LTCUSDT', 'LONG', '09:15:05', 31.2, 15.5],
    ['Alex Rivera', 'user', 's-alex', 'LTCUSDT', 'LONG', '09:15:12', 12.9, 6.4],
    ['Alex Rivera', 'user', 's-alex', 'SANTOSUSDT', 'SHORT', '14:15:20', -3.1, 1250],
    ['Master', 'master', 's-master', 'SANTOSUSDT', 'SHORT', '14:15:02', -4.8, 2100],
  ]) {
    rows.push({
      strategy: 'VWMA-Reversion', symbol, side, exchange: 'binance', uni_id: uni,
      owner_name: owner, owner_role: role,
      realized_pnl: Math.round((gross - 0.6) * 100) / 100, exchange_fee: 0.6,
      closed_at: `2026-11-20 ${at}`, increments: 1, position_amt: size,
    })
  }
  return rows.sort((a, b) => a.closed_at.localeCompare(b.closed_at))
})()
const STRATEGIES_BODY = { success: true, enabled: {}, trades: STRATEGY_TRADES }

/** GET /admin/strategy-sizing — an invented RENDER history: the size doubled
 *  for two days (before the change history, so from the Signal Log), then a
 *  raise to 75 by an invented admin. Invented closes and figures throughout. */
const SIZING_PERIODS = [
  { from: '2026-10-04 09:00:00', to: '2026-10-12 07:45:00', base_size: 60, max_size: 180 },
  { from: '2026-10-12 07:45:00', to: '2026-10-14 09:00:00', base_size: 120, max_size: 360 },
  { from: '2026-10-14 09:00:00', to: '2026-11-15 10:00:00', base_size: 60, max_size: 180 },
  { from: '2026-11-15 10:00:00', to: null, base_size: 75, max_size: 225 },
]
const SIZING_CHANGES = [
  { at: '2026-10-12 07:45:00', base_from: 60, base_to: 120, max_from: 180, max_to: 360, source: 'signal_log', by: null, after: '2026-10-11 15:30:00' },
  { at: '2026-10-14 09:00:00', base_from: 120, base_to: 60, max_from: 360, max_to: 180, source: 'signal_log', by: null, after: '2026-10-13 05:30:00' },
  { at: '2026-11-15 10:00:00', base_from: 60, base_to: 75, max_from: 180, max_to: 225, source: 'history', by: 'Sample Admin', applied_after_close: false },
]
function sizingTrades(scope) {
  const owners = [['Master', 'master', 's-master', 1]]
  if (scope === 'all') owners.push(['Alex Rivera', 'user', 's-alex', 0.12], ['Mia Santos', 'user', 's-mia', 0.05])
  const rows = []
  let seed = 7
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  const start = Date.UTC(2026, 9, 4, 12)
  for (let i = 0; i < 70; i++) {
    const at = new Date(start + i * 0.95 * 86_400_000 + Math.floor(rand() * 8) * 3_600_000)
    const closed = at.toISOString().slice(0, 19).replace('T', ' ')
    const period = SIZING_PERIODS.reduce((hit, p, k) => (p.from <= closed ? k : hit), 0)
    const base = SIZING_PERIODS[period].base_size
    const win = rand() < 0.78
    // The doubled stretch carries one big loss, like the case it was built for.
    const pctOf = closed.startsWith('2026-10-13') ? -2.4 : win ? 0.12 + rand() * 0.35 : -(0.15 + rand() * 0.55)
    const step = !win && rand() < 0.4 ? base * (2 / 3) : base
    owners.forEach(([name, role, uni, weight], k) => {
      const pct = (pctOf * (base / 60)) * (k === 0 ? 1 : 0.9 + rand() * 0.2)
      const pnl = Math.round(pct * (k === 0 ? 120 : 30)) / 1
      rows.push({
        id: 5000 + i * 3 + k, closed_at: closed,
        opened_at: new Date(at.getTime() - 5 * 3_600_000).toISOString().slice(0, 19).replace('T', ' '),
        strategy: i % 9 === 4 ? 'ABCD-v1' : 'VWMA-Reversion', side: i % 3 === 0 ? 'LONG' : 'SHORT',
        uni_id: uni, owner_name: name, owner_role: role, increments: 1 + (i % 3),
        pnl, pnl_gross: pnl + 0.9, share: Math.round(pct * weight * 10000) / 10000,
        share_gross: Math.round((pct + 0.01) * weight * 10000) / 10000,
        base_size: base, size_used: step, size_source: 'entries',
      })
    })
  }
  return rows
}
const SIZING = (_user, _path, query) => {
  const ticker = query.get('ticker')
  if (!ticker) {
    return {
      success: true,
      // Invented coins and counts. Fields: base, max, enabled, image, feeds,
      // everyone's closes, the master's, days since the last close.
      coins: [
        ['binance', 'RENDERUSDT', 75, 225, true, '/render-logo.jpg', null, 210, 70, 0],
        ['binance', 'LTCUSDT', 1.8, 5.4, true, '/litecoin-logo.jpg', null, 160, 64, 1],
        ['binance', 'SANTOSUSDT', 400, 1200, true, null, ['submaster'], 52, 18, 2],
        ['binance', 'ATOMUSDT', 40, 120, true, null, null, 31, 11, 4],
        ['binance', 'QNTUSDT', 0.5, 1.5, true, null, ['submaster'], 22, 0, 1],
        ['binance', 'BTCUSDT', 0.005, 0.015, false, null, null, 28, 9, 40],
        ['binance', 'ETHUSDT', 0.1, 0.3, true, null, null, 0, 0, null],
        ['binance', 'ALGOUSDT', null, null, null, null, null, 19, 7, 60],
        ['bybit', 'LTCUSDT', 0.5, 1.5, true, '/litecoin-logo.jpg', null, 0, 0, null],
        ['mexc', 'LTC_USDT', 1.8, 5.4, true, '/litecoin-logo.jpg', null, 12, 4, 6],
      ].map(([exchange, ticker, base_size, max_size, enabled, asset_image, feeds, trades, master_trades, days]) => {
        const last = days === null ? null : new Date(Date.now() - days * 86_400_000 - 3_600_000).toISOString().slice(0, 19).replace('T', ' ')
        return {
          exchange, ticker, base_size, max_size, enabled, asset_image, feeds, trades, master_trades,
          last_closed_at: last, master_last_closed_at: master_trades ? last : null,
        }
      }),
    }
  }
  const scope = query.get('scope') === 'all' ? 'all' : 'master'
  return {
    success: true, exchange: 'binance', ticker: 'RENDERUSDT', scope,
    asset: { id: 7, base_size: 75, max_size: 225, enabled: true, pending: null },
    history_since: '2026-10-25 03:47:52', signal_log_since: '2026-07-29 10:00:00',
    changes: SIZING_CHANGES, periods: SIZING_PERIODS, trades: sizingTrades(scope),
  }
}

/** GET /admin/insights/vs-master — invented customers beside an invented master. */
const VS_MASTER_BODY = (() => {
  const people = [
    ['Alex Rivera', 3.42, 412.5, 21, 71, 22, 22, 0, 9, 2, 12040],
    ['Mia Santos', 2.95, 188.1, 20, 65, 21, 22, 1, 7, 4, 6380],
    ['Noah Park', 2.61, 96.4, 18, 61, 19, 22, 2, 6, 5, 3690],
    ['Lena Novak', 2.12, 1021.8, 22, 59, 22, 22, 0, 5, 6, 48200],
    ['Omar Haddad', 1.48, 31.2, 14, 57, 15, 22, 6, 4, 7, 2110],
    ['Sara Lind', 0.73, 7.9, 9, 44, 9, 16, 7, 3, 6, 1090],
    ['Tom Becker', -0.41, -12.6, 11, 36, 11, 22, 11, 2, 9, 3070],
    ['Ivy Chen', -1.86, -64.3, 8, 25, 6, 22, 16, 1, 10, 3460],
  ]
  const master = { pnl: 1284.4, pnl_gross: 1371.9, fees: 87.5, pct: 2.31, trades: 22, wins: 14, win_rate: 63.6, best_day: 1.12, worst_day: -0.84, balance: 55800 }
  return {
    success: true, from: '2026-11-01', to: '2026-11-23', exchange: null, master,
    customers: people.map(([name, pct, pnl, trades, wr, followed, closes, missed, ahead, behind, balance], i) => ({
      rank: i + 1, uni_id: `s-${i}`, name, exchanges: i === 3 ? ['binance', 'mexc'] : ['binance'],
      connected: i !== 5, balance: i === 5 ? null : balance,
      pnl, pnl_gross: Math.round(pnl * 1.07 * 100) / 100, fees: Math.round(Math.abs(pnl) * 0.07 * 100) / 100,
      pct, gap: Math.round((pct - master.pct) * 100) / 100,
      // Invented split of the gap: missed trades first, the rest on the same trades.
      gap_parts: (() => {
        const gap = Math.round((pct - master.pct) * 100) / 100
        const missedPart = Math.round(-missed * 0.12 * 100) / 100
        const extraPart = i === 6 ? -0.4 : 0
        return { same: Math.round((gap - missedPart - extraPart) * 100) / 100, missed: missedPart, extra: extraPart, before: 0 }
      })(),
      trades, wins: Math.round(trades * wr / 100), win_rate: wr,
      best_day: 1.2, worst_day: -0.9, followed, missed, master_closes: closes, extra: Math.max(0, trades - followed),
      days_ahead: ahead, days_behind: behind,
    })),
  }
})()

// The trader dashboard's Daily P&L Calendar opens on the CURRENT month, so its
// sample days are this month's (invented, like every figure here). Day 9 has a
// mid-month withdrawal before it: a smaller balance, so $ and % rank differently.
// Three invented coins, so the dashboard's coin filter has something to pick.
const SAMPLE_COINS = ['LTCUSDT', 'RENDERUSDT', 'SANTOSUSDT']
const dashCoins = (query) =>
  (query?.get('coins') ?? '').split(',').map((c) => c.replace(/[^A-Za-z0-9]/g, '').toUpperCase()).filter(Boolean)
const DASHBOARD_DAILY_PNL = (() => {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const nets = [9, 14, 52, 107, -7, 0, 41, 0, -42, -9, 7, 0, -60, 31, 23, -13, 28, 16, 10]
  let balance = 3200
  const days = {}
  for (let d = 1; d <= Math.min(now.getDate(), nets.length); d++) {
    const net = nets[d - 1]
    if (d === 9) balance -= 1400
    if (net === 0) continue
    const fee = r2(Math.abs(net) * 0.08 + 0.4)
    const day = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    days[day] = {
      total: net, total_gross: r2(net + fee), start_balance: balance,
      pct: r2((net / balance) * 100), pct_gross: r2(((net + fee) / balance) * 100), fees: fee,
      wins: net > 0 ? 1 : 0, losses: net > 0 ? 0 : 1,
      trades: [{
        id: 950 + d, symbol: SAMPLE_COINS[d % SAMPLE_COINS.length], position_side: net > 0 ? 'LONG' : 'SHORT', position_amt: 14,
        realized_pnl: net, exchange_fee: fee, fee_source: 'actual', exit_price: 92.4, side: 'SELL',
        strategy: 'ABCD-v1', closed_at: `${day} 14:30:00`,
      }],
    }
    balance = r2(balance + net)
  }
  return days
})()

// Asset Performance (invented): before-fees figures, `net` after them.
const ASSET_PERFORMANCE = (() => {
  const curve = (steps, fee) => {
    let cum = 0
    let cumNet = 0
    return steps.map((v, i) => {
      cum = r2(cum + v); cumNet = r2(cumNet + v - fee)
      return { date: `2026-10-${String(i * 3 + 1).padStart(2, '0')} 08:00:00`, cumulative: cum, cumulative_net: cumNet }
    })
  }
  const row = (ticker, steps, fee, gross, net) => {
    const series = curve(steps, fee)
    return {
      ticker, total_trades: steps.length, ...gross,
      total_pnl: series.at(-1).cumulative, total_pnl_net: series.at(-1).cumulative_net,
      fees: r2(fee * steps.length),
      net: { ...net, total_pnl: series.at(-1).cumulative_net },
      equity_series: series,
    }
  }
  return {
    success: true, exchange: 'all', balance: 3200,
    assets: [
      row('LTCUSDT', [18, -9, 24, 0.6, 31, -12, 0.4, 22, 15, -8], 1.1,
        { wins: 7, losses: 3, winrate: 70, profit_factor: 3.97, max_drawdown: 12, avg_win: 15.9, avg_loss: 9.7, largest_win: 31, largest_loss: 12, max_win_streak: 3 },
        { wins: 5, losses: 5, winrate: 50, profit_factor: 2.77, max_drawdown: 13.1, avg_win: 20.9, avg_loss: 7.6, largest_win: 29.9, largest_loss: 13.1, max_win_streak: 2 }),
      row('RENDERUSDT', [12, -18, 9, 21, -6, 0.5, 14], 0.9,
        { wins: 5, losses: 2, winrate: 71.4, profit_factor: 2.36, max_drawdown: 18, avg_win: 11.3, avg_loss: 12, largest_win: 21, largest_loss: 18, max_win_streak: 2 },
        { wins: 4, losses: 3, winrate: 57.1, profit_factor: 1.97, max_drawdown: 18.9, avg_win: 13.1, avg_loss: 8.8, largest_win: 20.1, largest_loss: 18.9, max_win_streak: 2 }),
      row('SANTOSUSDT', [4, 0.3, -7, 6, 0.2, -3], 0.6,
        { wins: 4, losses: 2, winrate: 66.7, profit_factor: 1.05, max_drawdown: 10, avg_win: 2.6, avg_loss: 5, largest_win: 6, largest_loss: 7, max_win_streak: 2 },
        { wins: 2, losses: 4, winrate: 33.3, profit_factor: 0.71, max_drawdown: 12.4, avg_win: 4.4, avg_loss: 3.1, largest_win: 5.4, largest_loss: 7.6, max_win_streak: 1 }),
    ],
  }
})()

// Admin → Monthly earnings (invented): the house accounts and three sample customers.
const MONTHLY_EARNINGS = (() => {
  // The % is the month's days' % added, like the API (sample: P&L over a
  // made-up balance stands in for the days).
  const cell = (pnl, fees, avg, trades) => ({
    pnl, pnl_gross: r2(pnl + fees), fees,
    pct: r2((pnl / avg) * 100), pct_gross: r2(((pnl + fees) / avg) * 100), trades,
  })
  const total = (months) => {
    const cells = Object.values(months)
    const sum = (k) => r2(cells.reduce((a, c) => a + c[k], 0))
    return {
      pnl: sum('pnl'), pnl_gross: sum('pnl_gross'), fees: sum('fees'),
      pct: sum('pct'), pct_gross: sum('pct_gross'),
      trades: cells.reduce((a, c) => a + c.trades, 0),
    }
  }
  const row = (uni_id, name, role, months, connected = true) => ({
    uni_id, name, role, exchanges: ['binance'], connected, months, total: total(months),
  })
  const rows = [
    row('m1', 'Sample Master', 'master', {
      '2026-08': cell(-410.2, 38.1, 9950, 44), '2026-09': cell(1520.4, 61.3, 10270, 52),
      '2026-10': cell(-96.5, 70.2, 13180, 58), '2026-11': cell(268.3, 88.6, 15690, 37),
    }),
    row('s1', 'Sample Sub-master', 'submaster', { '2026-11': cell(9.1, 6.8, 1060, 13) }),
    row('c1', 'Lena Fischer', 'customer', {
      '2026-09': cell(88.4, 11.2, 5460, 30), '2026-10': cell(-21.7, 14.9, 5520, 33), '2026-11': cell(24.1, 12.0, 5355, 37),
    }),
    row('c2', 'Marco Rossi', 'customer', {
      '2026-09': cell(160.2, 22.4, 4110, 30), '2026-10': cell(-240.6, 31.8, 12850, 33), '2026-11': cell(58.9, 21.6, 7180, 36),
    }),
    row('c3', 'Priya Nair', 'customer', { '2026-10': cell(12.3, 5.1, 1120, 20), '2026-11': cell(3.9, 4.4, 975, 37) }, false),
  ]
  const months = ['2026-08', '2026-09', '2026-10', '2026-11']
  const money = (cells) => ({
    pnl: r2(cells.reduce((a, c) => a + c.pnl, 0)), pnl_gross: r2(cells.reduce((a, c) => a + c.pnl_gross, 0)),
    fees: r2(cells.reduce((a, c) => a + c.fees, 0)), trades: cells.reduce((a, c) => a + c.trades, 0),
  })
  const customers = rows.filter((r) => r.role === 'customer')
  return {
    success: true, exchange: null, months, rows,
    customers_total: {
      months: Object.fromEntries(months.map((m) => [m, money(customers.map((r) => r.months[m]).filter(Boolean))])),
      total: money(customers.map((r) => r.total)),
    },
  }
})()

// The trader dashboard's summary, built from the same sample days.
/** The calendar under the coin filter: only the picked coins' days. */
function dashboardDailyPnl(query) {
  const coins = dashCoins(query)
  if (coins.length === 0) return DASHBOARD_DAILY_PNL
  return Object.fromEntries(Object.entries(DASHBOARD_DAILY_PNL).filter(([, d]) => coins.includes(d.trades[0].symbol)))
}

function dashboardSummary(query) {
  const coins = dashCoins(query)
  const every = Object.entries(DASHBOARD_DAILY_PNL).sort(([a], [b]) => a.localeCompare(b))
  const days = every.filter(([, d]) => coins.length === 0 || coins.includes(d.trades[0].symbol))
  const coinList = SAMPLE_COINS.map((key) => {
    const mine = every.filter(([, d]) => d.trades[0].symbol === key)
    return {
      key, symbol: key, trades: mine.length, open: key === 'LTCUSDT',
      pnl: r2(mine.reduce((t, [, d]) => t + d.total, 0)), pnl_gross: r2(mine.reduce((t, [, d]) => t + d.total_gross, 0)),
    }
  }).sort((a, b) => b.trades - a.trades)
  const filtered = coins.length > 0
  const net = r2(days.reduce((s, [, d]) => s + d.total, 0))
  const gross = r2(days.reduce((s, [, d]) => s + d.total_gross, 0))
  const fees = r2(gross - net)
  const lastEvery = every.at(-1)?.[1]
  const last = days.at(-1)?.[1]
  const balance = lastEvery ? r2(lastEvery.start_balance + lastEvery.total) : 3200
  let cum = 0
  let cumNet = 0
  const curve = days.map(([date, d]) => {
    cum = r2(cum + d.total_gross); cumNet = r2(cumNet + d.total)
    return { date, cum, cum_net: cumNet }
  })
  const wins = days.filter(([, d]) => d.total_gross > 0).length
  const winsNet = days.filter(([, d]) => d.total > 0).length
  const winRate = days.length ? r2((wins / days.length) * 100) : 0
  const winRateNet = days.length ? r2((winsNet / days.length) * 100) : 0
  const series = (id, rows = days) => {
    let c = 0
    let cn = 0
    const pts = rows.map(([date, d]) => {
      c = r2(c + d.total_gross); cn = r2(cn + d.total)
      return { date, cum: c, cum_net: cn }
    })
    return {
      id, total: c, total_net: cn, fees: r2(c - cn), trades: rows.length,
      win_rate: winRate, win_rate_net: winRateNet, profit_factor: 2.1, profit_factor_net: 1.8, curve: pts,
    }
  }
  const byAsset = SAMPLE_COINS.map((k) => series(k, days.filter(([, d]) => d.trades[0].symbol === k)))
    .filter((a) => a.trades > 0).sort((a, b) => b.total - a.total)
    // The strategy of the coin's latest trade; one long name, to see it cut.
    .map((a) => ({ ...a, strategy: a.id === 'SANTOSUSDT' ? 'VWMA Reversion - QuantLab (Submaster)' : 'VWMA-Reversion' }))
  let coinCum = 0
  let coinCumGross = 0
  const coinCurve = days.map(([date, d]) => {
    coinCum = r2(coinCum + d.total); coinCumGross = r2(coinCumGross + d.total_gross)
    return { date, equity: coinCum, equity_gross: coinCumGross }
  })
  const pnl = { daily: last?.total_gross ?? 0, weekly: r2(gross / 3), monthly: gross }
  const pnlNet = { daily: last?.total ?? 0, weekly: r2(net / 3), monthly: net }
  const unrealized = coins.length === 0 || coins.includes('LTCUSDT') ? 12.4 : 0
  return {
    exchange: 'all', exchanges: ['binance'], accounts: 1, demo_accounts: 0,
    equity: r2(balance + 12.4), balance, realized_pnl: net, realized_pnl_gross: gross, unrealized_pnl: unrealized,
    total_pnl: r2(net + unrealized), total_pnl_gross: r2(gross + unrealized),
    coins, coin_list: coinList,
    fees: { total: fees, trades_with_fee: days.length, trades_without_fee: 0, since: '2026-09-11' },
    net_deposits: 1800,
    returns: {
      daily: { pct: 0.42, pct_gross: 0.47 }, weekly: { pct: 1.18, pct_gross: 1.31 },
      monthly: { pct: r2((net / 3200) * 100), pct_gross: r2((gross / 3200) * 100) },
      all: { pct: r2((net / 3200) * 100), pct_gross: r2((gross / 3200) * 100) },
    },
    equity_curve: filtered
      ? [{ date: days[0] ? ISO(new Date(new Date(days[0][0]).getTime() - 86400000)) : ISO(new Date()), equity: 0, equity_gross: 0 }, ...coinCurve]
      : days.map(([date, d]) => ({ date, equity: r2(d.start_balance + d.total), equity_gross: r2(d.start_balance + d.total_gross) })),
    metrics: {
      net_pnl: net, gross_pnl: gross, fees,
      win_rate: winRate, win_rate_net: winRateNet,
      profit_factor: 2.1, profit_factor_net: 1.8,
      expectancy: days.length ? r2(gross / days.length) : 0, expectancy_net: days.length ? r2(net / days.length) : 0,
      avg_rr: 1.6, avg_rr_net: 1.4, max_drawdown: -3.4, max_drawdown_net: -3.9,
      sharpe: 1.8, sharpe_net: 1.5, trades: days.length,
    },
    daily_pnl: Object.fromEntries(days.map(([k, d]) => [k, d.total])),
    daily_pnl_gross: Object.fromEntries(days.map(([k, d]) => [k, d.total_gross])),
    by_asset: byAsset, by_strategy: [series('ABCD-v1')],
    // "Fee this month so far" (2026-12-19): the running estimate, 20% of the
    // month's after-fee profit (the sample account is above its mark).
    hwm: balance,
    commissions: {
      total: r2(Math.max(0, pnlNet.monthly) * 0.2),
      month: ISO(new Date()).slice(0, 7),
      rows: [{ exchange: 'Binance', amount: r2(Math.max(0, pnlNet.monthly) * 0.2) }],
      estimate: true,
      note: 'If the month ended now: 20% of the profit after fees, only if the account is above its high-water mark.',
    },
    pnl_breakdown: pnl, pnl_breakdown_net: pnlNet,
    pnl_breakdown_fees: { daily: r2(pnl.daily - pnlNet.daily), weekly: r2(pnl.weekly - pnlNet.weekly), monthly: fees },
  }
}

// ---------------------------------------------------------------- Admin → Activity / Notifications
function activityPage() {
  const who = (uni_id, name, type = 'user') => ({ uni_id, name, type })
  const row = (i, source, area, title, subject, extra = {}) => ({
    key: `${source}:${900 - i}`, source, at: ago(i * 0.07, 0), action: 'x', area, title,
    detail: null, ip: null, country: null, subject, actor: null, ...extra,
  })
  const daniel = who('u-daniel', 'Daniel Moreau')
  const lena = who('s-2', 'Lena Fischer')
  const tom = who('s-6', 'Tom Becker')
  const admin = { uni_id: 'a-1', name: 'Sample Admin' }
  const items = [
    row(0, 'customer', 'billing', 'Opened card payment (Stripe) for invoice #22', daniel, { ip: '203.0.113.24' }),
    row(1, 'signin', 'signin', 'Signed in (email + password)', daniel, { detail: 'Chrome 141 · Windows · desktop', country: 'PH', ip: '203.0.113.24' }),
    row(2, 'admin', 'billing', 'Marked invoice #19 paid: bank transfer', lena, { actor: admin }),
    row(3, 'customer', 'exchange', 'Connected a Binance account "Lena main" (live)', lena, { ip: '198.51.100.40' }),
    row(4, 'customer', 'account', 'Updated their contact details (Telegram, WhatsApp)', lena, { ip: '198.51.100.40' }),
    row(5, 'signin', 'signin', 'Signed up (Discord)', who('s-9', 'Marco Silva'), { detail: 'Safari 18 · iOS 18 · mobile', country: 'BR', ip: '192.0.2.77' }),
    row(6, 'admin', 'account', 'Notification "New sign-up": on, to dima@example.test, team@example.test', null, { actor: admin }),
    row(7, 'customer', 'exchange', 'Rechecked their Binance account (balance and key)', tom, { ip: '192.0.2.15' }),
    row(8, 'customer', 'account', 'Changed their password', tom, { ip: '192.0.2.15' }),
    row(9, 'admin', 'account', 'Approved the account', who('s-9', 'Marco Silva'), { actor: admin }),
    row(10, 'customer', 'billing', 'Opened the USDT payment for invoice #18', who('s-4', 'Priya Nair'), { ip: '203.0.113.90' }),
    row(11, 'signin', 'signin', 'Signed in (email + password)', who('a-1', 'Sample Admin', 'admin'), { detail: 'Edge 141 · Windows · desktop', country: 'TH', ip: '203.0.113.5' }),
  ]
  return { success: true, items, total: 312, page: 1, per_page: 50 }
}
const notice = (slug, group, title, when, recipients, extra = {}) => ({
  slug, group, title, when, critical: false, enabled: true, uses_default: true, recipients,
  default_recipients: recipients, default_source: 'MAIL_ADMIN_ADDRESS', updated_at: null, updated_by: null, ...extra,
})
const TEAM = ['support@example.test', 'dima@example.test', 'christian@example.test']
const NOTIFICATIONS_BODY = {
  success: true,
  delivers: true,
  notices: [
    notice('team-new-registration', 'Customers', 'New sign-up', 'A new person confirms their email address and is waiting for approval.', TEAM),
    notice('team-exchange-connected', 'Customers', 'A customer connected an exchange', 'A customer connects (or reconnects) a Binance, Bybit or MEXC account, live or demo. Staff accounts are not announced.',
      ['dima@example.test'], { uses_default: false, updated_at: ago(0, 1), updated_by: 'Sample Admin' }),
    notice('team-invoice-paid', 'Billing', 'Invoice paid', "A customer's invoice is paid: by card, USDT, or marked paid by an admin.", TEAM),
    notice('team-payment-disputed', 'Billing', 'Disputed crypto payment', 'A second customer claims a USDT payment that is already on another invoice.', TEAM),
    notice('team-kill-switch', 'Trading', 'Kill switch switched a coin off', 'The master lost the set number of trades in a row on a coin, so the coin was turned off for everyone.', TEAM),
    notice('trade-failure-summary', 'Trading', 'Hourly summary of trades that need a look', 'Every hour, only when an order was refused, an entry was shrunk or skipped, or a signal was rejected.',
      [], { enabled: false, uses_default: false, default_recipients: ['christian@example.test'], default_source: 'TRADE_ALERT_EMAILS', updated_at: ago(1), updated_by: 'Sample Admin' }),
    notice('trade-exit-stuck', 'Trading', 'A close failed: positions may still be open', 'At once, when the exchange refuses a close or the bot gives up retrying one.',
      ['christian@example.test'], { critical: true, default_source: 'TRADE_ALERT_EMAILS' }),
    notice('risk-alert', 'Trading', 'High-risk alert', "At once: a trade reached the wrong accounts, a close failed for good, the kill switch tripped, the master's key was refused, or the bot engine stopped answering.",
      ['christian@example.test'], { critical: true, default_source: 'TRADE_ALERT_EMAILS' }),
  ],
}

// ---------------------------------------------------------------- public (home page)
// Invented, like everything here: a made-up track record, book and quotes.
function sampleTrackRecord() {
  const series = []
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  let total = 0
  const day0 = Date.UTC(2026, 5, 1)
  for (let d = 0; d < 170; d += 1) {
    if (rand() < 0.35) continue
    const pct = Math.round((rand() - 0.42) * 2.4 * 100) / 100
    total += pct
    series.push({
      date: new Date(day0 + d * 864e5).toISOString().slice(0, 10),
      // The days ADDED, like the API since 2026-12-01.
      pct, cumulative: Math.round(total * 100) / 100,
      trades: 1 + Math.floor(rand() * 3), assets: [{ symbol: 'LTCUSDT', pct, trades: 1 }],
    })
  }
  const pcts = series.map((p) => p.pct)
  const wins = pcts.filter((p) => p > 0)
  const losses = pcts.filter((p) => p < 0)
  const mean = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null)
  const closedAt = (daysAgo, h) => new Date(Date.now() - daysAgo * 864e5).toISOString().slice(0, 11) + `${String(h).padStart(2, '0')}:14:00Z`
  return {
    success: true, available: true, exchange: 'all', exchanges: ['binance'], symbols: [], excluded_symbols: ['ALGOUSDT', 'BTCUSDT'], timezone: 'UTC', method: 'daily_added',
    stats: {
      total_pnl_pct: Math.round(total * 100) / 100,
      win_rate: Math.round((wins.length / pcts.length) * 1000) / 10, trades: series.reduce((a, p) => a + p.trades, 0),
      avg_daily_pct: mean(pcts), avg_win_pct: mean(wins), avg_loss_pct: mean(losses), trading_days: pcts.length,
      winning_days: wins.length, losing_days: losses.length,
      first_trade_at: series[0].date, last_trade_at: series[series.length - 1].date,
    },
    series,
    recent_closes: [
      { closed_at: closedAt(0, 9), date: '', symbol: 'LTCUSDT', side: 'LONG', exchange: 'binance', pct: 1.184, trades: 2 },
      { closed_at: closedAt(1, 15), date: '', symbol: 'RENDERUSDT', side: 'SHORT', exchange: 'binance', pct: -0.412, trades: 1 },
      { closed_at: closedAt(2, 6), date: '', symbol: 'LTCUSDT', side: 'SHORT', exchange: 'binance', pct: 0.736, trades: 3 },
      { closed_at: closedAt(3, 20), date: '', symbol: 'SANTOSUSDT', side: 'LONG', exchange: 'binance', pct: 2.051, trades: 3 },
      { closed_at: closedAt(5, 11), date: '', symbol: 'LTCUSDT', side: 'LONG', exchange: 'binance', pct: -0.958, trades: 1 },
    ],
  }
}
const SAMPLE_TRACK_RECORD = sampleTrackRecord()

function sampleOrderBook() {
  const mid = 96120.5
  const bids = Array.from({ length: 100 }, (_, i) => [Math.round((mid - 0.1 - i * 0.4) * 10) / 10, Math.round((0.2 + ((i * 37) % 23) / 10) * 1000) / 1000])
  const asks = Array.from({ length: 100 }, (_, i) => [Math.round((mid + 0.1 + i * 0.4) * 10) / 10, Math.round((0.2 + ((i * 29) % 19) / 10) * 1000) / 1000])
  return { success: true, available: true, symbol: 'BTCUSDT', label: 'BTC-PERP', bids, asks, price: mid, change_pct: 1.42, quote_volume: 1.84e10, book_at: new Date().toISOString(), updated_at: new Date().toISOString() }
}

const SAMPLE_MARKET_TICKER = {
  success: true, available: true, updated_at: new Date().toISOString(),
  quotes: [
    { symbol: 'BTCUSDT', label: 'BTC/USDT', price: 96120.5, change_pct: 1.42 },
    { symbol: 'ETHUSDT', label: 'ETH/USDT', price: 3412.18, change_pct: -0.66 },
    { symbol: 'LTCUSDT', label: 'LTC/USDT', price: 104.37, change_pct: 2.1 },
  ],
  funding: { symbol: 'LTCUSDT', label: 'LTC/USDT', rate_pct: 0.01, next_at: new Date(Date.now() + 3 * 36e5).toISOString() },
}

// Admin → Dashboard → Open positions (invented people and figures). One
// customer is paused for an unpaid invoice: their row is still closable.
const openPosition = (id, uni_id, owner_name, account_name, extra = {}) => ({
  id, exchange: 'binance', uni_id, account_id: id, account_name, owner_name,
  owner_type: 'user', feed: 'main', demo: false, key_blocked: false,
  symbol: 'LTCUSDT', side: 'LONG', size: 42, entry_price: 101.37, mark_price: 104.12,
  unrealized_pnl: 115.5, updated_at: new Date(Date.now() - 90e3).toISOString(),
  closable: true, blocked_reason: null, ...extra,
})
const OPEN_POSITIONS_BODY = {
  success: true,
  positions: [
    openPosition(1, 'm-1', 'House Master', 'master', { owner_type: 'master', size: 140, unrealized_pnl: 385 }),
    openPosition(2, 's-2', 'Lena Fischer', 'Lena main'),
    openPosition(3, 's-3', 'Marco Silva', 'Marco futures', { paused_unpaid: true, size: 28, unrealized_pnl: 77 }),
    openPosition(4, 's-4', 'Aiko Tanaka', 'Aiko', { size: 56, unrealized_pnl: 154 }),
  ],
  master_exchanges: ['binance'],
  accounts: [
    { exchange: 'binance', uni_id: 's-2', owner_name: 'Lena Fischer', account_name: 'Lena main', demo: false, feed: 'main' },
    { exchange: 'binance', uni_id: 's-4', owner_name: 'Aiko Tanaka', account_name: 'Aiko', demo: false, feed: 'main' },
  ],
  refresh: { last_at: new Date(Date.now() - 300e3).toISOString(), cooldown_seconds: 30, retry_after: 0 },
}

// Admin → Overview → Platform, Money and System tabs, and the Bot Engine
// page. Invented figures, sized like the rest of this file's sample book.
const msAgo = (ms) => new Date(Date.now() - ms).toISOString()
const MIN = 60000
const HOUR = 3600000
const DAY = 86400000

const UNDER_MANAGEMENT = {
  customers: 33911.0, customer_accounts: 8, master: 12456.2, deposits_30d: 6000, withdrawals_30d: 1200,
}

function platformInsights(user, path, query) {
  const scope = query.get('scope') || 'all'
  const win = (net, fees, trades) => ({ net, gross: r2(net + fees), fees, trades })
  return {
    success: true, scope,
    under_management: {
      ...UNDER_MANAGEMENT, balance: 46367.2, unrealized: 84.3, equity: 46451.5,
      by_exchange: [
        { exchange: 'binance', accounts: 7, balance: 45157.2 },
        { exchange: 'mexc', accounts: 1, balance: 1210 },
      ],
    },
    pnl: {
      today: win(41.2, 3.1, 4), d7: win(212.4, 18.6, 22), month: win(318.9, 27.4, 31), all: win(4120.6, 402.3, 640),
    },
    win_rate: 61.4, accounts_live: 9, owners: 7, traders_today: 5,
  }
}

const MONEY_BODY = {
  success: true,
  monthly: [
    { month: '2026-07', invoiced: 96.4, collected: 96.4, outstanding: 0, count: 4 },
    { month: '2026-08', invoiced: 182.1, collected: 182.1, outstanding: 0, count: 5 },
    { month: '2026-09', invoiced: 141.7, collected: 130.2, outstanding: 11.5, count: 6 },
    { month: '2026-10', invoiced: 58.3, collected: 27.54, outstanding: 30.76, count: 6 },
    { month: '2026-11', invoiced: 74.9, collected: 0, outstanding: 74.9, count: 6 },
  ],
  totals: { invoiced: 553.4, collected: 436.24, outstanding: 117.16 },
  avg_days_to_pay: 2.4,
  on_time_share: 88,
  overdue: [
    { id: 31, uni_id: 'u-emma', name: 'Emma Duarte', exchange: 'binance', month: '2026-10', amount: 11.5, due_date: '2026-11-04', days_late: 35 },
  ],
  under_management: UNDER_MANAGEMENT,
  transfers: { unmatched: 1, ignored: 2, settled: 14 },
  forecast: {
    month: new Date().toISOString().slice(0, 7), as_of: msAgo(10 * MIN), total: 63.78, realized_pnl: 318.9, billable_accounts: 3,
    accounts: [
      { uni_id: 'u-daniel', name: 'Daniel Moreau', account: 'Main', exchange: 'binance', realized_pnl: 120.4, rate: 20, hwm: 3200, equity: 3348.83, fee: 24.08, status: 'billable' },
      { uni_id: 'u-noah', name: 'Noah Klein', account: 'Main', exchange: 'binance', realized_pnl: 110.2, rate: 20, hwm: 5300, equity: 5410.1, fee: 22.04, status: 'billable' },
      { uni_id: 'u-sofia', name: 'Sofia Ramos', account: 'Main', exchange: 'binance', realized_pnl: 88.3, rate: 20, hwm: 1960, equity: 2050.2, fee: 17.66, status: 'billable' },
      { uni_id: 'u-liam', name: 'Liam Becker', account: 'Main', exchange: 'binance', realized_pnl: 6.1, rate: 20, hwm: 1100, equity: 1030.8, fee: 0, status: 'below_hwm' },
      { uni_id: 'u-emma', name: 'Emma Duarte', account: 'Main', exchange: 'binance', realized_pnl: -6.1, rate: 20, hwm: 1000, equity: 990.5, fee: 0, status: 'no_profit' },
    ],
    not_supported: [{ exchange: 'mexc', accounts: 1 }],
  },
}

const SYSTEM_BODY = {
  success: true,
  venues: [
    { exchange: 'binance', last_signal_at: msAgo(14 * MIN), last_close_synced_at: msAgo(2 * MIN), last_key_check_at: msAgo(4 * MIN), signals_today: 6, failed_today: 0, keys_blocked_today: 1, errors_today: [] },
    { exchange: 'mexc', last_signal_at: msAgo(3 * HOUR), last_close_synced_at: msAgo(3 * MIN), last_key_check_at: msAgo(5 * MIN), signals_today: 2, failed_today: 1, keys_blocked_today: 0, errors_today: [{ message: 'Order refused: size below the minimum', count: 1 }] },
    { exchange: 'bybit', last_signal_at: msAgo(2 * DAY), last_close_synced_at: msAgo(4 * MIN), last_key_check_at: msAgo(6 * MIN), signals_today: 0, failed_today: 0, keys_blocked_today: 0, errors_today: [] },
  ],
  payment_watcher: [
    { name: 'mainnet', label: 'USDT (TRON)', configured: true, last_scan_at: msAgo(40000), scan_stale: false },
  ],
}

const ENGINE_STATUS = {
  success: true,
  engine: {
    service: 'sinegualerts-engine', available: true, state: 'active', active_since: 'Sat 2026-12-06 02:38:08 UTC', message: null,
    health: {
      accounts_cache_age: 41, assets_cache_age: 38,
      exchanges: { binance: { accounts_cache_age: 41, assets_cache_age: 38 }, mexc: { accounts_cache_age: 52, assets_cache_age: 49 }, bybit: { accounts_cache_age: 60, assets_cache_age: 57 } },
      metrics: { received: 48, rejected: 1, jobs_dispatched: 47, jobs_done: 47, accounts_traded: 212, accounts_failed: 2, accounts_skipped: 31 },
      pollers: ['balances', 'positions', 'past_positions', 'transfers'],
      rate_limited_until: null,
    },
  },
}

// ---------------------------------------------------------------- the trader's own invoices
// /invoices and /invoices/{id} as a CUSTOMER sees them (2026-12-19): one owed,
// one paid, one month with no fee because the account was under its
// high-water mark, one losing month. Invented figures.
const dayFromNow = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
function traderInvoice(over) {
  return {
    id: '1', exchange: 'binance', formatted_id: 'INV-2026-0001', account_name: 'Main',
    month_year: '2026-11', month_label: 'November 2026', invoice_date: '2026-12-01', due_date: dayFromNow(3),
    paid_date: null, payment_provider: null, status: 'pending', is_overdue: false, state: 'outstanding',
    chargeable: true, below_mark: false, realized_rate: 20, unrealized_rate: null,
    total_fee: 41.6, fee_source: 'pnl', currency: 'USD', performance_gain: 10.4, period_return_pct: 9.76,
    current_balance: 2208, hwm_before: 2000, hwm_after: 2208, realized_pnl: 208, unrealized_pnl: 0,
    fee_realized: 41.6, fee_unrealized: 0, deposit_amount: 2000, capital_flow: 0, performance_equity: 2208,
    realized_pnl_gross: 231.4, exchange_fees: 23.4, is_first_invoice: false,
    reference_label: 'Previous HWM', reference_value: 2000,
    carried_in: null, carried_out: null, minimum_bill: 10,
    ...over,
  }
}
const TRADER_INVOICES = [
  // December: its own fee plus November's small one. November: too small to bill, moved on.
  traderInvoice({
    id: '6', formatted_id: 'INV-2026-0006', month_year: '2026-12', month_label: 'December 2026', invoice_date: '2027-01-01', due_date: '2027-01-04',
    total_fee: 21.2, fee_realized: 18, carried_in: 3.2, realized_pnl: 90, realized_pnl_gross: 97, exchange_fees: 7,
    current_balance: 2314, hwm_before: 2224, hwm_after: 2314, performance_equity: 2314, period_return_pct: 4.05, reference_value: 2224,
  }),
  traderInvoice({
    id: '5', formatted_id: 'INV-2026-0005', status: 'paid', state: 'no_fee', chargeable: false, paid_date: '2026-12-01', due_date: '2026-12-04',
    total_fee: 0, fee_realized: 3.2, carried_out: 3.2, realized_pnl: 16, realized_pnl_gross: 18, exchange_fees: 2,
    current_balance: 2224, hwm_before: 2208, hwm_after: 2224, performance_equity: 2224, period_return_pct: 0.72, reference_value: 2208,
  }),
  traderInvoice({
    id: '2', formatted_id: 'INV-2026-0002', month_year: '2026-10', month_label: 'October 2026',
    invoice_date: '2026-11-01', due_date: '2026-11-04', paid_date: '2026-11-03', payment_provider: 'tron',
    status: 'paid', state: 'paid', total_fee: 26, fee_realized: 26, realized_pnl: 130, period_return_pct: 6.5,
    current_balance: 2130, hwm_before: 2000, hwm_after: 2130, performance_equity: 2130,
    realized_pnl_gross: 146, exchange_fees: 16,
  }),
  traderInvoice({
    id: '3', formatted_id: 'INV-2026-0003', month_year: '2026-09', month_label: 'September 2026',
    invoice_date: '2026-10-01', due_date: '2026-10-04', paid_date: '2026-10-01', status: 'paid', state: 'no_fee',
    chargeable: false, below_mark: true, realized_rate: null, total_fee: 0, fee_realized: 0, realized_pnl: 64,
    period_return_pct: 3.31, current_balance: 1964, hwm_before: 2000, hwm_after: 2000, performance_equity: 1964,
    realized_pnl_gross: 71, exchange_fees: 7,
  }),
  traderInvoice({
    id: '4', formatted_id: 'INV-2026-0004', month_year: '2026-08', month_label: 'August 2026',
    invoice_date: '2026-09-01', due_date: '2026-09-04', paid_date: '2026-09-01', status: 'paid', state: 'no_fee',
    chargeable: false, below_mark: false, realized_rate: null, total_fee: 0, fee_realized: 0, realized_pnl: -100,
    period_return_pct: -5, current_balance: 1900, hwm_before: 2000, hwm_after: 2000, performance_equity: 1900,
    realized_pnl_gross: -91, exchange_fees: 9, is_first_invoice: true, reference_label: 'Initial Deposit',
  }),
]
function traderInvoices(_user, path) {
  if (path === '/invoices') return { success: true, invoices: TRADER_INVOICES }
  const one = TRADER_INVOICES.find((i) => i.id === path.split('/')[2])
  return one ? { success: true, invoice: one } : undefined
}
const PAYMENT_METHODS = {
  success: true,
  default_provider: 'tron',
  test_account: false,
  coinsbuy: { enabled: false, sandbox: false, default_cryptocurrency: 'USDT', cryptocurrencies: [] },
  stripe: { enabled: true, mode: 'live' },
  tron: { enabled: true, visible: true, network: 'mainnet', asset: 'USDT', chain_label: 'TRON (TRC-20)' },
}

const GET = {
  '/admin/open-positions': OPEN_POSITIONS_BODY,
  '/public/track-record': () => SAMPLE_TRACK_RECORD,
  '/public/order-book': () => sampleOrderBook(),
  '/public/market-ticker': SAMPLE_MARKET_TICKER,
  '/admin/activity': () => activityPage(),
  '/admin/notifications': NOTIFICATIONS_BODY,
  '/dashboard/daily-pnl': (_u, _p, query) => ({ success: true, days: dashboardDailyPnl(query) }),
  // The trader's own Performance Analytics: the same invented profile.
  '/analytics': { success: true, analytics: PROFILE.analytics },
  '/dashboard/asset-performance': ASSET_PERFORMANCE,
  '/dashboard/summary': (_u, _p, query) => ({ success: true, summary: dashboardSummary(query) }),
  '/admin/users/': (_user, path) => userProfile(path),
  '/admin/invoices/': (_user, path) => invoiceView(path),
  '/admin/affiliate/users/': { success: true, referrals: [] },
  '/admin/users': USERS_BODY,
  '/admin/strategies': STRATEGIES_BODY,
  '/admin/strategy-sizing': SIZING,
  '/admin/insights/vs-master': VS_MASTER_BODY,
  '/admin/insights/monthly-earnings': MONTHLY_EARNINGS,
  // One customer beside the master, day by day (invented daily %).
  '/admin/insights/vs-master/': {
    success: true, uni_id: 's-6', name: 'Tom Becker', from: '2026-11-01', to: '2026-11-23',
    master: [0.42, -0.31, 0.65, 0.12, -0.2, 0.55, 0.38, -0.12, 0.47, 0.35].map((pct, i) => ({
      date: `2026-11-${String(2 + i * 2).padStart(2, '0')}`, pct, pnl: pct * 500, trades: 2,
    })),
    customer: [0.4, -0.35, 0, 0.1, -0.45, 0.5, 0, -0.3, 0.2, -0.56].map((pct, i) => ({
      date: `2026-11-${String(2 + i * 2).padStart(2, '0')}`, pct, pnl: pct * 30, trades: pct === 0 ? 0 : 2,
    })),
  },
  // The trader's open positions (Positions page): none, in the sample.
  '/binance/positions': { success: true, exchange: 'all', positions: [] },
  // The trader's own closes (Strategy Analysis card + /dashboard/strategies/:key).
  '/binance/past-positions': {
    success: true,
    positions: STRATEGY_TRADES.map((t, i) => ({
      id: i + 1, symbol: t.symbol, side: i % 3 ? 'LONG' : 'SHORT', strategy: t.strategy,
      exchange: 'binance', realized_pnl: t.realized_pnl, exchange_fee: t.exchange_fee,
      fee_source: 'actual', closed_at: t.closed_at, exit_price: 1.5, position_amt: 100,
      // What the trade added to its day's % (invented: P&L over a made-up 3,000).
      pct: Math.round((Number(t.realized_pnl) / 3000) * 10000) / 100,
    })),
  },
  '/auth/me': (user) => ({ success: true, user }),
  '/admin/invoices': INVOICES_BODY,
  '/admin/tron-transfers': TRANSFERS_BODY,
  '/admin/insights/overview': OVERVIEW_BODY,
  '/admin/trade-logs/health': TRADE_LOG_HEALTH,
  '/admin/trade-logs': TRADE_LOGS_BODY,
  '/admin/execution': EXECUTION_BODY,
  '/admin/webhooks': WEBHOOKS_BODY,
  '/admin/devbot': DEVBOT_BODY,
  '/admin/services': SERVICES_BODY,
  '/admin/risk-alerts': {
    success: true,
    alerts: [{
      id: 5, kind: 'key_refused', label: 'House key refused', title: 'The master’s Binance key was refused',
      lines: ['Fixed by allow-listing the server IP again.'], exchange: 'binance', trade_log_id: null, occurrences: 2,
      first_seen_at: '2026-11-15T08:00:00Z', last_seen_at: '2026-11-15T08:20:00Z', emailed: true,
      resolved_at: '2026-11-15T09:05:00Z', resolved_by: 'Sample Admin', resolve_note: 'IP added back on Binance.',
    }],
  },
  '/admin/visitors/summary': visitorSummary,
  '/admin/insights/customers': customerInsights,
  '/admin/insights/platform/daily-pnl': () => ({ success: true, days: PROFILE.dailyPnl }),
  '/admin/insights/platform': platformInsights,
  '/admin/insights/money': MONEY_BODY,
  '/admin/insights/system': SYSTEM_BODY,
  '/admin/engine/status': ENGINE_STATUS,
  '/admin/engine/settings': ENGINE_SETTINGS_BODY,
  '/admin/engine/logs': { success: true, available: true, lines: [
    'Dec 09 07:15:02 engine: signal BUY LTCUSDT received (binance, main feed)',
    'Dec 09 07:15:02 engine: 6 accounts filled, 1 skipped (stack full)',
    'Dec 09 07:16:10 engine: past-positions poll done (7 accounts)',
  ] },
  '/admin/engine/key-issues': { success: true, grace_days: 3, server_ip: '203.0.113.10', accounts: [] },
  '/admin/visitors/log': VISITOR_LOG_BODY,
  // A customer from before Telegram + WhatsApp were required (2026-11-16):
  // the dashboard reminder shows, the connect page is locked.
  '/user/contacts': {
    success: true,
    contacts: { telegram: null, discord: null, whatsapp: null },
    missing: ['telegram', 'whatsapp'],
    connect_locked: true,
  },
  '/exchange/accounts': { success: true, accounts: [], server_ip: null },
  // The Referrals page as a REFERRER sees it (2026-12-19): first names, joined,
  // active or not, and the referrer's own commission. Invented people.
  '/referrals': {
    success: true,
    code: 'SAMPLE10',
    referral_id: 1,
    affiliate_percentage: 10,
    community: { community_name: 'Sample Traders', bio: 'A sample community.', profile_banner: null, profile_image: null },
    stats: {
      total_referrals: 3, active_referrals: 1, lifetime_earnings: 46.2,
      last_payout_at: ago(12), pending_payout: 18.4, projected_commission: 7.5,
    },
    referrals: [
      {
        member_id: 31, name: 'Maria', referred_at: ago(80), status: 'active',
        last_earnings_month: '2026-11', your_fee: 18.4, payment_release_status: 'partial',
        commission: [{ exchange: 'binance', paid_commission: 64.6, released_commission: 46.2, unreleased_commission: 18.4 }],
      },
      {
        member_id: 32, name: 'Jonas', referred_at: ago(41), status: 'inactive',
        last_earnings_month: null, your_fee: null, payment_release_status: 'n_a', commission: [],
      },
      {
        member_id: 33, name: 'Aiko', referred_at: ago(3), status: 'new',
        last_earnings_month: null, your_fee: null, payment_release_status: 'n_a', commission: [],
      },
    ],
  },
  '/referrals/payouts': { success: true, payouts: [] },
  '/invoices': traderInvoices,
  '/payments/methods': PAYMENT_METHODS,
  '/payments/tron/intent/': { success: true, intent: null, invoice_status: 'pending', transfer: null, claim: null },
  '/payout-methods': { success: true, wallets: [], bank_accounts: [] },
  '/assets': { success: true, assets: [] },
  // The trader's own coins (dashboard coin cards): RENDER paused, SANTOS not
  // on this account (sub-master only, worded for the customer).
  '/assets/trading-status': {
    success: true, venues: ['binance'],
    coins: {
      LTCUSDT: { trading: true, state: 'trading', venues: venueStates('trading') },
      RENDERUSDT: { trading: false, state: 'off', venues: venueStates('off') },
      SANTOSUSDT: { trading: false, state: 'feed_only', venues: venueStates('feed_only') },
    },
  },
  '/auth/discord/config': { success: true, configured: false, enabled: false, authorize_url: null },
  '/admin/ai-access/log': { success: true, entries: [], has_more: false, last_24h: { calls: 14, questions: 3, errors: 0 } },
  '/admin/ai-access': () => AI_ACCESS(),
  ...CREATIVE_GET,
  ...ASSET_GET,
}

export function answer(method, path, user, query = new URLSearchParams()) {
  if (path.startsWith('/public/visits')) return null
  if (method === 'POST' && path === '/admin/assets/position-limit') return POSITION_LIMIT
  if (method !== 'GET') return undefined
  const key = Object.keys(GET).filter((k) => path.startsWith(k)).sort((a, b) => b.length - a.length)[0]
  if (!key) return undefined
  const value = GET[key]
  return typeof value === 'function' ? value(user, path, query) : value
}

/** What the skill captures when it is given no route. */
export const DEFAULT_ROUTES = [
  '/admin?view=attention',
  '/admin/invoices',
  '/admin/tron-transfers',
  '/admin/visitors',
]
