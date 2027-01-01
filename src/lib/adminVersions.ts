import type { AdminChange } from '../types/adminVersions'

/**
 * Admin → Dashboard → Versions — what changed, newest first.
 *
 * Every feature or behaviour change that ships adds an entry here IN THE SAME
 * CHANGE (see CLAUDE.md, "Versions page"). Rules:
 *  - `summary` and `howItWorks` are for the owner and their employer: plain
 *    words, real examples, no endpoint or table names. Put those in
 *    `technical`, which the page folds away.
 *  - NEVER a secret — this repo is public on GitHub.
 *  - Newest first. Old entries are not rewritten except to correct them; a
 *    later change to the same feature gets its own entry.
 */
export const ADMIN_CHANGES: AdminChange[] = [
  {
    id: 'binance-timestamp-refusal-retried',
    date: '2027-01-01',
    kind: 'fixed',
    area: 'Bot engine',
    title: 'A close Binance refuses for its timing is tried again',
    summary:
      'Binance sometimes refuses an order because it reached them a few seconds late ("outside of the recvWindow"). Nothing was traded, and the same order sent again goes through. The bot treated that refusal as final, so a close could be left open until someone closed it by hand.',
    howItWorks: [
      'On 1 Jan 2027 at 05:00 UTC the sub-master’s BNB close was refused this way, and the long stayed open.',
      'Now the bot tries the close again at once, checking first that the position is still open, then hands it to the retry queue if that fails too.',
      'The admin chat gets the amber “retrying” note instead of the red “manual action” one.',
      'Entries are still never sent twice: a refused entry is looked up and reported as not placed.',
    ],
    technical: [
      'binance_api._request_post marks Binance code -1021 transient (_TRANSIENT_CODES), like Bybit 10002. Pinned in tests/test_exit_recovery.py.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'calendar-daily-weekly-monthly',
    date: '2026-12-31',
    kind: 'new',
    area: 'P&L calendar',
    title: 'See any month by day, by week or as a whole',
    summary:
      'The P&L calendar has a Daily / Weekly / Monthly button. Pick a month with the arrows, then read its result in dollars and percent for each week, or for the whole month.',
    howItWorks: [
      'Daily is the calendar as before, now with the month’s total above it.',
      'Weekly shows one line per calendar row, Sunday to Saturday, counting only that month’s days. The last line is the month.',
      'Click a week to see its trades, day by day.',
      'Monthly shows the month’s result, best and worst day, average day, green and red days, and trades closed.',
      'Percentages are the days’ percentages added up. Example: weeks of +1.12%, +1.04%, −0.33%, +0.33% and −0.56% make a month of +1.60%.',
      'It follows the exchange, the coin filter and the After fees / Before fees switch, and your choice is remembered on the device.',
      'The P&L Breakdown card now says Today, Last 7 days and This month, because its week can start in the month before.',
      'The admin calendars now open on the same month as the P&L days (UTC). In Thailand they used to open on an empty new month for the first 7 hours of the 1st.',
    ],
    technical: [
      'lib/calendarPeriods sums the cells the calendar already draws (no new request); components/ui/CalendarPeriods and hooks/useCalendarView are shared by DailyPnlCalendar and AdminPnlCalendar.',
    ],
    links: [{ label: 'Dashboard', href: '/dashboard' }],
  },
  {
    id: 'type-dates-forecast-wording-zero-trades',
    date: '2026-12-29',
    kind: 'fixed',
    area: 'Filters',
    title: 'Dates can be typed by hand on every page with From and To boxes',
    summary:
      'Typing a date with the keyboard used to empty the box halfway through the year, so only the calendar worked. Typing now works everywhere. The fee forecast explains the fee the way the Terms do, and the Grok assistant no longer counts a trade that closed at exactly $0 as a loss. Nothing about trading or billing changed.',
    howItWorks: [
      'Type 12 26 2026 in a From box: the date stays, and the page changes once it is complete. While the year is half typed, the page keeps showing what it showed before.',
      'If you leave the box with the year unfinished, it goes back to the date the page is using.',
      'This covers Performance Analytics, a user’s page, a strategy’s page, the Signal Log, Visitors, Activity, Execution quality, Customers vs Master and the Sizing tab.',
      'Fee forecast (Dashboard → Money): no fee until the account is above its high-water mark. Once it is, the fee is on the month’s whole closed profit. The old line could be read as a fee on the part above the mark only.',
      'Grok: 2 wins, 1 loss and 1 trade at exactly $0 is a 66.7% win rate, as on the website. Before, Grok said 50%.',
    ],
    technical: [
      'Site: components/ui/DateInput keeps the typed text while the box has focus and reports only finished dates (lib/dateRange isFinishedDate); used by OpenDateInput, filters/DateRangeFilter and StrategyDetail. FutureInvoiceCard wording. API: TradeTools rows carry `result` (win / loss / even / pending, judged on the stored figure) and totals carry `even` and `pending`. Test: AiAccessTest.',
    ],
    links: [
      { label: 'Performance Analytics', href: '/dashboard/analytics' },
      { label: 'Signal Log', href: '/admin/trade-logs' },
    ],
  },
  {
    id: 'waiting-trades-date-order-wording',
    date: '2026-12-29',
    kind: 'fixed',
    area: 'Customer dashboard',
    title: 'Win rates skip trades still waiting for a result, and dates work in either order',
    summary:
      'A trade that closed a moment ago no longer pulls the win rate down while its result is on the way. Picking a From date later than the To date no longer empties the page. Two sentences were reworded. Nothing about trading or billing changed.',
    howItWorks: [
      'Example: 2 wins, 1 loss and 1 trade still waiting is now a 66.7% win rate, shown as “2W / 1L / 1 pending”. Before, it was 50%. This covers Performance Analytics, Asset Performance, Customers vs Master, a user’s page, Trading Positions and the Sizing tab.',
      'In the admin’s trade lists, such a trade says “Result pending” instead of $0.00.',
      'Dates: From 28 December and To 25 December now shows 25 to 28 December, and a line under the boxes says so. It works the same on Performance Analytics, a strategy’s page and the admin pages with From and To boxes.',
      'Dashboard: trades with no strategy name are called “Untagged”, as on the other pages. They were called “Manual” there.',
      'Dashboard: the High-Water Mark card now says what the Terms say. No fee until the account ends a month above its best level, then the fee is on that month’s whole closed profit. The old line, “Fees apply only on new highs”, could be read as a fee on the part above the mark only.',
      'Positions: the coin panel now says the balance is always the whole account.',
    ],
    technical: [
      'API: AnalyticsController::quality (new `pending`) and monthly, DashboardController::assetStats, MasterComparison, AdminInsights::tradeStats and AdminUserController::summary divide by closes with a result; admin trade rows carry result_pending; by_strategy groups by StrategyBreakdown::key. Site: lib/dateRange orderedDates / datesReversed, ui/DateOrderNote, analyticsFigures.settledTrades, MARK_RULE on HighWaterMarkCard. Tests: PendingResultTest, dateRange / adminPositionsStats / strategySizing / analyticsFigures tests.',
    ],
    links: [
      { label: 'Performance Analytics', href: '/dashboard/analytics' },
      { label: 'Trading Positions', href: '/admin/positions' },
    ],
  },
  {
    id: 'customer-pages-twelve-fixes',
    date: '2026-12-29',
    kind: 'fixed',
    area: 'Customer dashboard',
    title: 'Customer pages: 12 fixes to filters and figures',
    summary:
      'Filters on the customer’s pages now do what they say, and a trade that just closed no longer looks like a $0 loss. Nothing about trading or billing changed.',
    howItWorks: [
      'Positions: the strategy filter now covers open trades too, not only closed ones. There is one exchange choice instead of two that could cancel each other out. The tab, strategy and exchange stay after a reload.',
      'Dashboard: the “1W” chart now covers 7 days, the same 7 as “Weekly P&L”. It covered 8.',
      'A strategy’s page: a trade whose result has not arrived yet says “Result pending” and does not count in the win rate. Before, it showed +$0.00 and pulled the win rate down for a few minutes. Cheap coins show their real exit price, for example $0.00512 instead of $0.01.',
      'Performance Analytics: “Details” on a strategy keeps the coin and dates you picked. “Unrealized P&L by Exchange” lists only the exchange you picked, not the others at $0.',
      'Invoices: with an exchange picked that has no bill, the page no longer says everything is paid when another exchange still has one. It names that bill and has a “Show all exchanges” button.',
      'Asset Performance: changing the exchange no longer leaves a hidden coin filter on.',
      'The exchange buttons at the top are gone from Invoices, Referrals, Settings and Connect an exchange, where they did nothing.',
      'When you switch exchange, the old figures fade and say “Updating…” until the new ones arrive.',
    ],
    technical: [
      'API: GET /binance/positions rows carry strategy (openStrategyTags); UserStatsService::tradeRatios drops NULL P&L. Site: lib/equityRange, lib/strategyStats isPending, lib/billing emptyInvoicesText, lib/tradeScope strategyPageQuery, useApiData.stale + ui/Refreshing, useDashboardCoins.clearWith. The pending rule also applies to the admin’s strategy pages. Tests: DashboardExchangeFilterTest, equityRange / strategyStats / positionFilterStats / billing / tradeScope tests.',
    ],
    links: [{ label: 'Positions', href: '/dashboard/positions' }],
  },
  {
    id: 'bills-by-hand-old-months',
    date: '2026-12-29',
    kind: 'improved',
    area: 'Billing',
    title: 'Bills made by hand: 3 days to pay for an old month, and disconnected accounts can be billed',
    summary:
      'A bill you make by hand for an old month now gives the customer 3 days to pay. You can also bill an account that was disconnected.',
    howItWorks: [
      'Example: on 29 December you bill October from its profit. It is due on 1 January. Before, it was already past due, and the account was paused the same night.',
      'A bill for the month that just ended is still due on the 4th. Making a bill again that the customer already owes does not give them extra days.',
      'Admin → Sandbox → Invoice Testing now lists disconnected Binance accounts, marked “disconnected”. You can bill one from its profit or at a fee you type.',
      'If that bill goes past due, the customer cannot connect an exchange account again until it is paid. The reminder emails say this instead of “trading is paused”.',
      'The customer gets no email when you make a bill by hand, so tell them yourself.',
    ],
    technical: [
      'InvoiceService::generateForAccount uses manualDueDate for a new or $0 row and keeps an owed row’s due_date. generate (by account_id) and manual resolve the account withTrashed; generate by uni_id stays connected only. PaymentReminder has a disconnected variant. lib/billableAccounts.ts. Tests: InvoiceByHandTest, billableAccounts.test.ts.',
    ],
    links: [
      { label: 'Invoice Testing', href: '/admin/sandbox' },
      { label: 'Invoice History', href: '/admin/invoices' },
    ],
  },
  {
    id: 'terms-risk-fee-wording',
    date: '2026-12-29',
    kind: 'fixed',
    area: 'Billing',
    title: 'Terms and Risk Disclosure now describe the fee the way we bill it',
    summary:
      'Both pages suggested we charge only on the profit above the account’s best level so far. The bills charge on the whole month’s closed profit once the account ends the month above that level. The pages now say so.',
    howItWorks: [
      'Example, now in the Terms: the best level is $2,300, and the account goes from $2,250 to $2,500 by making $250. The fee is 20% of $250 = $50, not 20% of the $200 above the best level.',
      'A month that ends at or below the best level still costs nothing.',
      'Only the wording changed. How bills are worked out is the same as before.',
    ],
    technical: [
      'lib/terms.ts section 05, lib/riskDisclosure.ts section 06 and the /v2 pricing point. Same rule as MARK_RULE in lib/billing.ts and InvoiceService::applyHighWaterMark.',
    ],
    links: [
      { label: 'Terms', href: '/terms' },
      { label: 'Risk Disclosure', href: '/risk' },
    ],
  },
  {
    id: 'small-bills-ten-dollars',
    date: '2026-12-28',
    kind: 'improved',
    area: 'Billing',
    title: 'The smallest bill is now $10',
    summary:
      'Dima confirmed the small-bill rule and raised it from $5 to $10. A fee under $10 is not sent: it waits and is added to the customer’s next bill.',
    howItWorks: [
      'Example: January’s fee is $4 and February’s is $9. January sends nothing, and February’s bill is $13.',
      'No bill was made under the $5 version, so nothing already sent changes. The first bills with the $10 rule are made on 1 January.',
      'The FAQ has a new answer, “What if my fee is very small?”, and the Terms (section 5) state the rule.',
    ],
    technical: [
      'config payments.min_invoice_usd default 5 → 10 (env BILLING_MIN_INVOICE, 0 = off). lib/faq.ts and lib/terms.ts type the amount; the invoice pages read minimum_bill. Tests: InvoiceMinimumTest.',
    ],
    links: [
      { label: 'Invoice History', href: '/admin/invoices' },
      { label: 'FAQ', href: '/faq' },
      { label: 'Terms', href: '/terms' },
    ],
  },
  {
    id: 'customer-strategy-coin-click',
    date: '2026-12-28',
    kind: 'improved',
    area: 'Performance Analytics',
    title: 'Customers: clicking a coin on a strategy’s page shows only that coin',
    summary:
      'On a customer’s own strategy page, clicking a coin used to hide it. Now it shows only that coin, the same way the admin strategy cards work.',
    howItWorks: [
      'Click LTC and every figure, chart and trade on the page is about LTC. Click SOL too and it shows both.',
      '“Show all” goes back to every coin.',
      'A coin traded on two exchanges is now one row in the coin table. Before, LTC from Binance and LTC from MEXC were two rows.',
      'The Win / Loss ring now matches its numbers. Before, 4 wins and 4 losses showed a quarter green instead of half.',
    ],
    technical: [
      'pages/StrategyDetail.tsx keeps the picked coins; lib/strategyStats coinsLeftOut is the one rule, shared with strategyCardStats. lib/strategyDetail groups byAsset by coinKey. Frontend only.',
    ],
    links: [{ label: 'Performance Analytics', href: '/dashboard/analytics' }],
  },
  {
    id: 'user-page-closed-by',
    date: '2026-12-28',
    kind: 'fixed',
    area: 'User Management',
    title: 'A user’s Trades tab: the numbers follow “Closed by”',
    summary:
      'Picking “Outside the bot” or “By the bot” changed the list but not the numbers around it. Now the count and the profit boxes match the list.',
    howItWorks: [
      'Example: a user has 40 closed trades and closed 2 of them by hand. Pick “Outside the bot” and the page says 2 closed positions, with the profit of those 2.',
      'The choice shows with the other active filters, where you can remove it, and it stays in the link you copy.',
      'On Overview, the profit chart now says that it does not follow the period picked at the top.',
      'A note in Analytics sent you to a “Positions tab” that is now called “Trades”.',
    ],
    technical: [
      'UserPositionsTab: ?closedby=, passed to UserTradesCard (controlled; the Analytics list keeps its own). Frontend only.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'reconnect-keeps-switched-off',
    date: '2026-12-28',
    kind: 'fixed',
    area: 'Exchange accounts',
    title: 'A customer we switched off can no longer switch themselves back on by reconnecting',
    summary:
      'If the team switched an account off, the customer could disconnect it and connect it again, and it came back trading. Now it stays off until one of us switches it on.',
    howItWorks: [
      'It works for the same key and for a new key on the same exchange.',
      'The customer sees that our team has switched trading off, with the support email and Telegram.',
      'The “connected an exchange” email to the team then says “trading is still OFF”.',
      'To let them trade again: Admin → API Keys → the account → switch it on.',
      'Nothing changes for a customer who was only paused for an unpaid bill and has paid it.',
    ],
    technical: [
      '{x}_accounts.switched_off_at, set and cleared by AdminApiKeyController::update, read by ExchangeAccountController::store over every row the owner has on that exchange. Tests: ReconnectKeepsSwitchOffTest.',
    ],
    links: [{ label: 'API Keys', href: '/admin/api-keys' }],
  },
  {
    id: 'user-page-filter-fixes',
    date: '2026-12-28',
    kind: 'fixed',
    area: 'User Management',
    title: 'Filters on a user’s page: 11 fixes',
    summary:
      'Some filters on a user’s page came back after being cleared, got lost, or left old numbers on screen. We tried every filter on the page and fixed the 11 problems we found.',
    howItWorks: [
      'Coins and strategies: a filter you clear stays cleared. After “Clear all” in Analytics, clicking a coin shows that coin. Before, it could hide it.',
      'The same coin on two exchanges is listed once. Picking LTC shows the LTC trades from Binance and MEXC together.',
      'The exchange you pick stays picked when you reload, come back from an invoice, or open Analytics. The P&L card only follows it where you can see it.',
      'If you switch to an exchange that never traded the coin you picked, that coin is let go, so you no longer get an empty list.',
      'Trades: picking dates opens the closed trades, and the three profit boxes add up the trades in the list. Example: RENDER in the last 7 days shows only what RENDER made in those days.',
      'Refresh now updates every tab, and the period you picked on Overview is still there when you come back from “Open in Analytics”.',
      'Billing: a month with nothing to pay says “No fee” instead of “Paid”.',
    ],
    technical: [
      'AdminUserDetail: exchange pill in ?venue= (shared with AnalyticsView), lib/userScoreboard exchangeInView; `version` passed to every tab\'s fetcher. lib/tradeScope compares by coinKey. lib/userTradesView: coinCounts, userTradesTotals, carriedStrategy. AnalyticsView clears back to include mode (also on /dashboard/analytics). UserInvoicesTab reads Invoice.state. Frontend only.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'small-bills-move-on',
    date: '2026-12-28',
    kind: 'new',
    area: 'Billing',
    title: 'Bills under $5 move to the next month',
    summary:
      'Very small bills cost almost as much to collect as they bring in. A fee under $5 is no longer sent on its own: it waits and is added to the customer’s next bill.',
    howItWorks: [
      'Example: November’s fee is $3.20. No bill to pay, no reminder and no pause. December’s fee is $18.00, so December’s bill is $21.20.',
      'If the next month is small too, the amounts keep adding up until together they reach $5.',
      'The customer sees it: the month reads “Moved to next bill”, and the next bill has a line “Small fees from earlier months”.',
      'A fee an admin types by hand is always sent as typed, whatever its size.',
      'It can be switched off with one setting on the server. Amounts already waiting then join the next bill, so nothing is lost.',
    ],
    technical: [
      'config payments.min_invoice_usd (env BILLING_MIN_INVOICE, default 5, 0 = off, then config:cache). InvoiceService::withMinimum; invoices.carried_in / carried_out. The pages read the amount from the API (minimum_bill). Tests: InvoiceMinimumTest.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'paid-but-still-off',
    date: '2026-12-28',
    kind: 'improved',
    area: 'Billing',
    title: 'An account the team switched off stays off after a payment, and we are told',
    summary:
      'Paying an invoice used to switch trading back on even when a person on the team had switched the account off for another reason. Now it stays off, and the team gets a reminder that the customer has paid.',
    howItWorks: [
      'Switched off by the billing system for an unpaid bill: paying turns it back on, as before.',
      'Switched off by one of us: paying does not turn it on. The team email says “Paid, but trading is still OFF”, and the admin Telegram group gets the same reminder.',
      'The customer’s receipt also says trading is still off, and gives the support email and Telegram.',
      'To switch it back on: Admin → API Keys → the account → enable.',
    ],
    technical: [
      'invoices.paused_account = false when an admin flips the switch; InvoiceService::settle re-enables only a billing pause and hands the pause to any debt left (passPauseOn). Tests: InvoicePaidStillOffTest.',
    ],
    links: [{ label: 'API Keys', href: '/admin/api-keys' }],
  },
  {
    id: 'card-refund-dispute-alerts',
    date: '2026-12-28',
    kind: 'new',
    area: 'Billing',
    title: 'We are told when a card payment is refunded or disputed',
    summary:
      'If a card payment was sent back, or a customer asked their bank to take it back, nothing here noticed and the invoice stayed “Paid”. Now the team is alerted.',
    howItWorks: [
      'Twice an hour the system asks Stripe for new refunds and disputes on our invoices.',
      'Each one is told once: an email to the billing team, a message in the admin Telegram group, and a red line in Needs attention until someone marks it resolved.',
      'The invoice itself is not changed. A person decides what to do. A dispute has a deadline in Stripe, so answer it there.',
    ],
    technical: [
      'payments:check-reversals (:12, :42) → Billing\\CardReversals; RiskAlert payment_reversed; it and payment_problem use the critical notice team-payment-problem. Tests: CardReversalsTest.',
    ],
    links: [{ label: 'Notifications', href: '/admin/notifications' }],
  },
  {
    id: 'strategy-cards-show-only',
    date: '2026-12-28',
    kind: 'improved',
    area: 'Strategies',
    title: 'Click a coin on a strategy card to see only that coin',
    summary:
      'The coins on each strategy card used to work the other way round: a click removed the coin. Now a click shows only that coin. The card also stays where it is, instead of jumping to another place on the page.',
    howItWorks: [
      'Example: VWMA-Reversion trades 8 coins. Click LTC/USDT and every figure and the curve on that card show LTC only. Click RENDER/USDT as well and it shows the two together.',
      'Click a coin again to remove it, or “Show all” to go back to every coin. With nothing picked, every coin counts.',
      'The cards are ordered by each strategy’s full result, so picking coins never moves a card.',
      'Also fixed: a card could turn invisible after its Active / Paused switch was used, until the page was reloaded.',
    ],
    technical: [
      'strategyCardStats in lib/strategyStats.ts measures the picked coins and ranks on all of them; tests in strategyStats.test.ts. StrategyCard’s paused dimming moved from className to an inline style, because a className change wiped the aos-animate class.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'user-page-scoreboard',
    date: '2026-12-28',
    kind: 'improved',
    area: 'User Management',
    title: 'A user’s page opens on each strategy and coin’s results',
    summary:
      'Opening a user now shows, on the first screen, how each strategy and each coin did on their account and what is open right now. Before, that was two tabs deep, and a coin whose first trade was still open showed under no strategy at all.',
    howItWorks: [
      'The top of the page is six numbers: balance now, profit, return, trades, win rate and open positions. A switch beside the tabs picks 7 days, 30 days, this month or all time for the profit, return, trades and win rate. Balance and open positions are always “now”.',
      'Under them is one line per strategy, with its trades, profit after exchange fees, return, win rate, last trade and what it holds open. Click a line to see its coins. Example: “ICT Asia” opens to EGLD, IOTX and COTI, and a coin that has only an open trade reads “No closed trade yet”.',
      'A strategy whose first closed trade is under 14 days old carries a green “New” tag. Coins the account can trade but never has are listed under the table as “Set up, no trade yet”.',
      'Open positions now say which strategy opened them, here and on the Trades tab. Each signal in the list names its strategy too.',
      'The tabs are regrouped into five: Overview, Trades, Analytics, Billing and Activity. Billing holds the fee this month, the invoices, the fee percentages and the referrals. Activity holds the signals, the timeline and the sign-up info. Old links still open the right place.',
      'The cover picture at the top is gone. The figures are the same ones Performance Analytics shows for the same dates, so the two pages always agree.',
    ],
    technical: [
      'GET /admin/users/{uniId}/scoreboard?exchange=&from=&to= (staff group) → Admin\\UserScoreboard. Analytics\\StrategyBreakdown::rows is the one strategy computation, shared with analytics.by_strategy; with coins it runs ReturnCalculator per strategy + coin, so coins add up to their strategy and strategies to the total (each day to 2 dp).',
      'Open positions take their strategy from the open_strategies entry tag (UserStatsService::openStrategyTags); a strategy or coin with only an open position gets a zero row. A read-only collaborator’s payload has no open positions.',
      'Website: UserOverviewTab (UserScoreStrip, UserStrategyBoard, UserOpenPositionsCard), UserBillingTab, UserActivityTab; lib/userScoreboard.ts holds the period, sort, “New” rule and resolveUserTab (positions → trades, invoices → billing, timeline / signup → activity). ?period=7d|30d|month|all, UTC days. The exchange pill shows only for a user with accounts on more than one exchange.',
      'Tests: AdminUserScoreboardTest; the scoreboard also joined OneReturnTest and CollaboratorRoleTest.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'fee-sentence-corrected',
    date: '2026-12-28',
    kind: 'fixed',
    area: 'Billing',
    title: 'The billing pages now describe the fee exactly as it is charged',
    summary:
      'The billing page, the invoice and a few other pages said “you never pay twice on the same profit”. That is not always true, so the sentence is replaced with the real rule. What customers pay does not change.',
    howItWorks: [
      'The rule: no fee until the account ends a month above its best level so far. When it does, the fee is worked out on that month’s whole closed profit.',
      'Example: the best level is $2,300. April loses $50 and ends at $2,250, so there is no fee. May makes $250 and ends at $2,500, so May’s bill is 20% of $250 = $50.',
      'The FAQ already explained it this way. The “your invoice is ready” email now says “Profit on closed trades, after exchange fees” instead of “New profit above your previous high”.',
    ],
    technical: [
      'One constant, MARK_RULE in lib/billing.ts, feeds the billing sidebar, stat card, invoice page, printed invoice and pay sheet. Also InvoiceWorkings, /v2, /trading-bot and the invoice-issued email.',
    ],
    links: [{ label: 'FAQ: fees and billing', href: '/faq' }],
  },
  {
    id: 'open-profit-out-of-the-mark',
    date: '2026-12-28',
    kind: 'fixed',
    area: 'Billing',
    title: 'Profit on open trades no longer raises the level a customer must beat',
    summary:
      'We do not bill profit on a trade that is still open, but that profit still raised the level the account has to beat before the next fee. So when the trade closed a month later, its profit could go unbilled. Now it is left out until the trade closes.',
    howItWorks: [
      'Example: an account starts at $1,000. In November it closes $100 of profit and has another $200 on a trade still open. November’s bill is $20 (20% of the $100), and the level to beat becomes $1,100, not $1,300.',
      'In December that trade closes with its $200. The account is above $1,100, so December’s bill is $40. Before this change it would have been $0.',
      'It works both ways: open profit cannot push an account over its level either. A loss on an open trade still counts, as before.',
      'The invoice page shows it as its own line, “Profit on trades still open, left out”. Invoices already made do not change.',
    ],
    technical: [
      'InvoiceService::applyHighWaterMark takes max(0, unrealized) off the equity when the person’s unrealized rate is 0 (openProfitSetAside); stored as invoices.open_profit_set_aside, NULL = it counted. A rate above 0 keeps the old rule. generateManual uses the person’s own open rate, and the dashboard marks use the same helper. Tests: InvoiceOpenProfitTest.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'pause-ends-with-the-debt',
    date: '2026-12-28',
    kind: 'fixed',
    area: 'Billing',
    title: 'A paused customer trades again when their overdue invoice is cleared',
    summary:
      'Paying an overdue invoice switched a customer’s trading back on, but deleting it, setting it to $0 or replacing it with a new one did not. The customer stayed switched off, and the bot also stopped closing trades they had open.',
    howItWorks: [
      'Now any of those also ends the pause, as long as nothing else on that account is overdue. When you delete it or set it to $0, the customer’s Timeline also says that trading was switched back on.',
      'Example: a customer is paused over a $12 invoice and you agree to waive it. Delete it, or set it to $0, and their bot starts again.',
      'An account the team had already switched off by hand before the pause stays off.',
      'Also fixed: if a customer pays at the very moment the monthly pause is running, the payment now always counts and they are not paused.',
    ],
    technical: [
      'InvoiceService::releasePause, called by the admin update / delete / generate / manual paths and the sandbox wipe; invoices.paused_account records whether the pause switched the account off (NULL = before this change). OverdueEnforcer re-reads each invoice under a row lock before marking it overdue. Tests: InvoicePauseReleaseTest.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'payment-amount-safety',
    date: '2026-12-28',
    kind: 'fixed',
    area: 'Payments',
    title: 'Payments that do not fit an invoice now reach the team',
    summary:
      'Two gaps when an invoice’s fee is changed after the customer opened the payment page: a USDT payment of the old amount could mark the new, bigger bill as paid, and a card payment of the old amount was taken without anyone being told.',
    howItWorks: [
      'USDT: a payment of the old amount no longer pays the changed invoice. It waits on Crypto Transfers for someone to place, with the invoice named beside it. Example: $12.34 sent for a bill that is now $90.',
      'Card: when a card is charged but the invoice cannot use the money (the fee changed, it was already paid, or it was deleted), a red alert appears on the Overview, with an email and a message in the admin group. It names the customer and the amounts, and says to refund it or place it.',
      'If the amount still covers the new fee, the payment goes through as usual. Test cards never raise an alert.',
    ],
    technical: [
      'TronWatcher::match compares the received amount with the invoice’s current fee band, else supersedes the intent and stores amount_mismatch. StripeWebhookController raises RiskAlert payment_problem (livemode only, once per checkout session). Tests: TronWatcherTest, StripeWebhookTest.',
    ],
    links: [
      { label: 'Crypto Transfers', href: '/admin/tron-transfers' },
      { label: 'Needs attention', href: '/admin?view=attention' },
    ],
  },
  {
    id: 'dashboard-coin-strategy',
    date: '2026-12-27',
    kind: 'new',
    area: 'Customer dashboard',
    title: 'Each coin card names the strategy that trades it',
    summary:
      'To find out which strategy trades a coin, people had to open the Positions page and read the list of closed trades. The coin cards on the dashboard now say it under the coin’s name.',
    howItWorks: [
      'It is automatic: the card shows the strategy of that coin’s latest trade. If a trade is open now, it is the one that opened it; if not, it is the last closed trade.',
      'Example: RENDER’s last trade was made by VWMA-Reversion, so its card says VWMA-Reversion. When another strategy trades RENDER, the card changes by itself.',
      'It names who traded the coin last, so a strategy that was switched off since still shows until another one trades the coin. A coin with no strategy on record shows no name.',
    ],
    technical: [
      'GET /dashboard/summary `by_asset[].strategy` from UserStatsService::latestStrategies: the open_strategies tag of a position open on the same account + coin + side, else the newest pastposition with a strategy. Shown by components/dashboard/AssetStrip.tsx. Tests: DashboardCoinStrategyTest.',
    ],
    links: [{ label: 'Dashboard', href: '/dashboard' }],
  },
  {
    id: 'customer-coins-trading-first',
    date: '2026-12-23',
    kind: 'improved',
    area: 'Customer dashboard',
    title: 'Coins the bot still trades come first; the others are grayed out',
    summary:
      'On a customer’s dashboard the coin cards at the bottom used to mix coins the bot trades with ones it no longer opens trades on. The coins still trading now lead the row, and the rest are grayed out after them.',
    howItWorks: [
      'Example: a customer has LTC (trading), RENDER (paused) and SANTOS (not on their account). LTC shows first in full colour; RENDER and SANTOS follow, faded, with their “Not trading” tag.',
      'Inside each group the coin with the biggest profit comes first, using the same “after fees / before fees” choice as the rest of the page.',
      'Hovering a grayed card brings its colour back so the figures are easy to read. Clicking it still shows only that coin, as before.',
    ],
    technical: [
      'components/dashboard/AssetStrip.tsx: cards with a known coinVerdict().trading === false sort after the others, each group by shownTotal descending (the basis of the fee switch), and get opacity-55 + grayscale, cleared on hover / focus. No status loaded = no graying.',
    ],
  },
  {
    id: 'coin-logos-every-exchange',
    date: '2026-12-22',
    kind: 'fixed',
    area: 'Trading assets',
    title: 'Coin logos show on every exchange, plus ATOM, BNB and BTC',
    summary:
      'A coin’s logo was saved per exchange, so LTC and RENDER on Bybit showed a plain letter while the same coins on MEXC had their logo. Each coin now has one logo that every exchange uses, and ATOM, BNB and Bitcoin have theirs.',
    howItWorks: [
      'Trading Assets → the Bybit section: LTC/USDT and RENDER/USDT now show the Litecoin and Render logos, the same as on MEXC.',
      'A coin with no logo of its own uses the built-in one: LTC, RENDER, ATOM, BNB and BTC today. A logo uploaded on the asset page still wins.',
      'The same logos show in the manual-trade coin picker and on the tradable coins list.',
    ],
    technical: [
      'lib/coinLogos.ts coinLogo(ticker, asset_image): asset_image first, else the public/ file by base coin. AssetLogo falls back to it when the own image fails too. New files public/atom-logo.png, bnb-logo.png, bitcoin-logo.png (256px).',
    ],
    links: [{ label: 'Trading Assets', href: '/admin/assets' }],
  },
  {
    id: 'customer-coin-not-trading',
    date: '2026-12-22',
    kind: 'new',
    area: 'Customer dashboard',
    title: 'Customers now see which of their coins the bot is not trading',
    summary:
      'A customer whose coin was paused, or moved to the sub-master only, just stopped getting trades on it and could think the bot was broken. Their own dashboard now says so on the coin’s card, in plain words.',
    howItWorks: [
      'Dashboard → the coin cards at the bottom: a coin that takes no new trade for this customer carries a red label. Example: RENDER switched off reads "Not trading · Paused"; a coin set to the sub-master only reads "Not trading · Not on your account". Hovering explains it: "The bot has paused this coin: it opens no new trades on it for now. A trade already open on it still closes as normal."',
      'The other labels: "No longer traded" (a coin the bot has dropped; past results stay as they are) and "Exchange paused" (the bot is not trading that exchange at all).',
      'It is worked out for that customer and follows the exchange pills at the top. The customer never sees "kill switch", "sub-master" or anything about another account: a kill-switch stop reads as "Paused".',
      'Also fixed: on the Strategies page, the screenshot tool used to catch the coin row half-faded. Only the tool was affected, never the real page.',
    ],
    technical: [
      'API GET /assets/trading-status?exchange= (signed-in trader, own uni_id only; a uni_id in the query is ignored) → CoinTradingStatus::forTrader: {venues, coins: {KEY: {trading, state, venues}}}, killed folded into off; no feed, only_feeds, killed_reason, rows or engine_venues (CoinTradingStatusTest asserts it). FE: services/assets getMyCoinTrading, lib/coinTrading customerNotTradingInfo / normalizeMyCoinTrading, NotTradingTag `customer`, AssetStrip `trading` (cards are flex columns so the bar stays at the bottom). Screenshots harness: CSS animations run at 0 s + screenshot animations: disabled.',
    ],
    links: [{ label: 'Customer dashboard', href: '/dashboard' }],
  },
  {
    id: 'submaster-atr-reversion-v1-aave',
    date: '2026-12-22',
    kind: 'new',
    area: 'Strategies',
    title: 'The sub-master trades ATR Reversion V1 on AAVE',
    summary:
      'QuantLab sends a fourth strategy to the sub-master account (real money): ATR Reversion V1 on AAVE, with the settings that held up best in testing. Its trades show on their own card, "ATR Reversion V1 (QL)", with their own on/off switch. The master and the customers do not trade AAVE.',
    howItWorks: [
      'It buys AAVE when the price has dropped well below its average for the day (no shorts), and adds up to 3 times if it keeps dropping. Everything closes at the latest when the day ends (00:00 UTC).',
      'Each entry is about $100 of AAVE per $1,000 in the account, at 5x leverage, so about $20 of margin. A full position of 3 entries is about $300 of AAVE and $60 of margin. Fees are about $0.12 per entry, there and back.',
      'Example: QuantLab buys AAVE at $91. The sub-master (about $960) opens 1.1 AAVE ($100, $20 of margin), and the trade shows under "ATR Reversion V1 (QL)" on Strategies.',
      'Note: these settings lost a little ($8.67 per $100 after fees) in the final test over the last year, which was not used to pick them. It runs on the owner’s decision and is to be reviewed after about a month.',
    ],
    technical: [
      'Engine: hooks.SUBMASTER_STRATEGIES maps "atr-reversion-v1-quantlab" (QuantLab alias "ATR Reversion V1 - QuantLab") to "ATR Reversion V1 (QL)". Test in tests/test_submaster_feed.py.',
      'Asset #24: Binance AAVEUSDT, side LONG, base 1.1, max 3.3 (3 entries), leverage 5, feeds ["submaster"].',
      'QuantLab: rule "ATR Reversion V1 AAVEUSDT.P 15m - Pixel Alpha Sub-master" (vwap_deviation: deviation_atr 1.75, trend_ema 400, rsi_long_below 30, rsi_length 5, long only, pyramiding 3; Binance futures prices; 5x) posting to /binance_submaster_webhook with the sub-master secret reused from the VWMA rules. Study: quantlab docs/research/12222026-aave-atr-reversion-v1-plateau.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }, { label: 'Trading assets', href: '/admin/assets' }],
  },
  {
    id: 'user-analytics-by-strategy',
    date: '2026-12-22',
    kind: 'new',
    area: 'User Management',
    title: 'Each strategy’s results on a person’s Performance Analytics',
    summary:
      'A person’s Performance Analytics had no way to compare their strategies. On the sub-master, VWMA, ANN V3 and ICT Asia all landed in one total. A new "Strategies" section lists each strategy with its own return, profit, win rate, profit factor, drawdown and fees.',
    howItWorks: [
      'User Management → a person → Performance Analytics → Strategies. One row per strategy, on the "Profit shown" basis (after fees by default; before fees on hover or with the switch).',
      'The returns add up to the Total Return at the top. Example: VWMA +7.06%, ICT Asia +3.30% and ANN V3 +3.00% make the page’s +13.36%.',
      '"Show only this strategy" narrows the whole page (every card and tab) to that strategy; press it again to clear. "Strategy page" opens the strategy’s own page showing only this person’s trades, with the same dates and exchange, and Back returns to the profile.',
      'A strategy picked on the Positions tab is carried over when you open Performance Analytics.',
    ],
    technical: [
      'API: GET /admin/users/{uniId}/analytics (and the trader\'s /analytics) carry by_strategy: per strategyKey over the trades in view; return_pct(_net) = ReturnCalculator::period over days() with keep = chips + dates + that strategy (the same figure as its chip); max_drawdown_pct(_net), win_rate / profit_factor (UserStatsService::tradeRatios), days[] for the sparkline. Test: OneReturnTest::test_each_strategy_reads_the_same_as_its_chip.',
      'Website: StrategyBreakdownCard, AnalyticsView sub-page "strategies" (admin subpages only; the trader page keeps StrategyAnalysisCard). Link = /admin/strategies/:key?owner=u:<uni_id>&exchange&date=custom&from&to&coins; AdminStrategyDetail honours state.back / backLabel. UserAnalyticsTab adopts ?strategy= (the Positions tab key) as strats once.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'submaster-ict-asia',
    date: '2026-12-21',
    kind: 'new',
    area: 'Strategies',
    title: 'The sub-master trades ICT Asia on EGLD, IOTX and COTI; the master now trades only RENDER',
    summary:
      'QuantLab sends a third strategy to the sub-master account (real money): ICT Asia, on the three coins where it has been winning on Binance at Nexa (EGLD, IOTX and COTI). Its trades show on their own card, "ICT Asia (QL)", with their own on/off switch. The same day the master and the customers who follow it were set to trade RENDER only, and every other Binance coin now goes to the sub-master alone.',
    howItWorks: [
      'ICT Asia buys only (no shorts), at most one trade a day per coin, on weekdays. Each entry uses about $5 of margin at 20x on a $1,000 account (about $100 of coin), and it never adds to a position.',
      'Example: QuantLab buys EGLD for ICT Asia. The sub-master opens 40 EGLD (about $100), and the trade shows on Strategies under "ICT Asia (QL)", not under VWMA or ANN.',
      'The master and customers trade RENDER only for now. A master signal for any other coin is refused and shows as such in the Signal Log. Bybit and MEXC coins are switched off.',
      'Switching the ICT Asia card off stops new ICT trades only. Closing is never blocked.',
    ],
    technical: [
      'Engine: hooks.SUBMASTER_STRATEGIES maps "ict-asia-quantlab" (QuantLab alias "ICT Asia - QuantLab") to "ICT Asia (QL)". Test in tests/test_submaster_feed.py.',
      'Assets: Binance EGLDUSDT 40, IOTXUSDT 35000, COTIUSDT 17400 (base = max, one entry), side LONG, leverage 20, feeds ["submaster"]. ATOM, LTC, BTC, ETH, BNB, ASR and RUNE set to feeds ["submaster"] (RUNE back on); Bybit and MEXC rows disabled.',
      'QuantLab: 3 rules "ICT Asia Sandbox {SYM}USDT.P 15m - Pixel Alpha Sub-master" (asia_range_breakout_sandbox, default params = long only, weekends off, Binance futures prices, 20x) posting to /binance_submaster_webhook with the sub-master secret reused from the VWMA rules. Test EXIT_LONG = Signal Log 2343.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }, { label: 'Trading assets', href: '/admin/assets' }],
  },
  {
    id: 'coin-not-trading-tag',
    date: '2026-12-21',
    kind: 'new',
    area: 'Trading assets',
    title: 'A "Not trading" label on coins that take no new trades',
    summary:
      'A switched-off coin used to look much like a live one: a faded card and a small "Off" by its switch. Now a red "Not trading" label says so, with the reason, on Trading Assets, on a customer’s Performance Analytics and on the Strategies pages.',
    howItWorks: [
      'Trading Assets: every coin card that cannot open a trade carries "Not trading · Switched off", "Not trading · Kill switch" or "Not trading · Exchange paused" at the top. Example: RENDER switched off on Binance reads "Not trading · Switched off".',
      'User Management → a customer → Performance Analytics: a red box at the top lists their coins that will take no new trade, and why. Example: "RENDER/USDT · Switched off" and "SANTOS/USDT · Not for this account" (SANTOS is set to the sub-master only, so this customer’s signals on it are refused). The coin filter chips and the coin list on the Coins page carry the same mark. It is worked out for that person: their exchanges and the signals they follow.',
      'When the bot is not trading for the customer at all (account switched off, unpaid invoice, key refused, deposit below the minimum), a banner says so above everything else, with the same reason User Management shows.',
      'Strategies (the list and each strategy’s page): coins that cannot trade carry a red mark in the coin picker, and a "Right now" line under it names them. A coin traded by some accounts only reads "Sub-master only" in amber.',
      '"Not trading" means no NEW trades. Past trades still count in every figure, and an open position still closes, except on an exchange the bot is switched off for entirely.',
    ],
    technical: [
      'API GET /admin/assets/trading-status?uni_id=&exchange= (staff group) → App\\Services\\Assets\\CoinTradingStatus: per coin key and venue, first gate that stops an entry: not_added → venue_off (EngineCache::tradedExchanges, unknown = not judged) → killed / off → feed_only (WebhookPaths::feedForRole of the named user). A coin trades when any venue in view does. Venues = the user’s connected exchanges (or `exchange`). Test CoinTradingStatusTest. FE: lib/coinTrading (wording; assetRowTrading mirrors rowState for the Trading Assets cards from the page’s own engine venues), components/ui/NotTradingTag, analytics/CoinsNotTradingStrip, ChipOption.flag, PositionDistributionCard coinStatus, UserAnalyticsTab (status by ?venue= + CustomerStatus banner), StrategyFilterBar.',
    ],
  },
  {
    id: 'audit-phone-and-wording',
    date: '2026-12-19',
    kind: 'improved',
    area: 'Customer dashboard',
    title: 'Phone layout and wording fixes on the customer pages',
    summary:
      'The last part of the customer dashboard audit: things that looked wrong on a phone, colours that disagreed, and sentences that were not true.',
    howItWorks: [
      'A coin is now one colour everywhere on the dashboard: the chart, the coin cards and the coin filter. Before, the same coin could be gold on the chart and blue on its card, and two coins could share a colour.',
      'On a phone: the "no positions" message is no longer cut off; the floating "Coins" button no longer covers the last card; the Change Password card and the Referrals totals are readable; the exchange buttons at the top scroll instead of pushing the page sideways; "Edit Banner" is visible without a mouse.',
      'The menu’s icons show their names when you move through it with the keyboard, and the phone menu closes with Escape or when you tap the page you are already on.',
      'A paid invoice says how it was paid (card or crypto). A trade closed in an earlier year shows the year.',
      'Wording corrected: the keys step said keys are "never shown back to you" although the API key can be viewed (only the secret is never shown again); the Settings card "Danger Zone · Irreversible actions" only held Sign out and is now "Session"; the billing help no longer says the high-water mark is set when you pay.',
      'A new customer with no Telegram or WhatsApp yet used to get two pop-ups at once with opposite advice ("connect an exchange" and "add your contacts first"). The contacts one now comes first.',
    ],
    technical: [
      'lib/chart coinColorMap (by coinKey, order-independent) used by Dashboard → EquityByGroupCard / AssetStrip / CoinFilterCloud; strategies use distinctSeriesColors. CoinFilterSpacer at the end of Dashboard and Positions. Empty-state cells are sticky-left and capped to the viewport. shellClasses FILTER scrolls; RAIL opens on focus-within; DashboardShell closes the drawer on Escape and on a link tap. PasswordChangeCard header wraps; AffiliateKpiStrip labels wrap; ProfileHeaderCard overlay shows under (hover: none). fmtDateTime / fmtDateTimeUtc add the year when it is not the current one. PaidViaBadge on the trader invoice (card / crypto only). OnboardingGate asks getContactStatus before its connect pop-up.',
    ],
  },
  {
    id: 'audit-dashboard-numbers',
    date: '2026-12-19',
    kind: 'fixed',
    area: 'Customer dashboard',
    title: 'Dashboard, Positions and strategy figures that disagreed now match',
    summary:
      'From the audit of the customer dashboard: figures that did not agree with each other, or with what really happened. The biggest one: "Est. Commissions · This month" read $0.00 for every customer, always, because it added up invoices for a month that has no invoice until it ends. It is now "Fee this month so far": what the invoice would be if the month ended today.',
    howItWorks: [
      'Fee this month so far. Example: a customer is up $208 in December, above their previous best. The card reads $41.60 (20%), with a line "An estimate: the invoice is made on the 1st". The same figure the admin profile shows. Staff and the master read "Not billed".',
      'High-water mark. It compared one account’s mark with the balance of ALL accounts added together, and it also picked up test invoices. Each account now stands at its own mark or balance, whichever is higher, and they are added.',
      'Weekly P&L was eight days (today and seven before). It is seven. This moves the Weekly figure for a customer who had a trade exactly seven days back.',
      'The equity chart’s date labels were one day late in Manila ("Dec 15" over a point whose pop-up said "Dec 14"), and "since start" left out the first trading day. Both fixed.',
      'A calendar day’s pop-up now follows the "Profit shown" switch, shows each trade’s share of the day’s %, and prints close times in UTC like the day itself. A trade the exchange has not reported a result for yet reads "Result pending", not a green "+$0.00".',
      'Positions: win rate, profit factor and expectancy are now after fees, like the trades listed under them (it read "Winrate 60%" above "4W / 6L"). The "Increments" column, which printed 1 for every position, is gone. Coin prices keep their decimals (0.1712 and 0.1698 no longer both read "$0.17").',
      'Strategy pages: a trade that closed at exactly $0 no longer counts as a win, so a strategy’s win rate matches Performance Analytics. This applies to the admin Strategies pages too, where win rates can read slightly lower than before. The customer’s strategy page now follows the exchange selected at the top and the dates picked on Analytics, and its filters stay on screen when a filter leaves no trades.',
      'One coin traded on two exchanges (LTCUSDT on Binance, LTC_USDT on MEXC) is one coin everywhere: one line on the dashboard chart, one card on Asset Performance, one filter chip on Analytics.',
    ],
    technical: [
      'App\\Services\\Billing\\MonthFeeEstimate (InvoiceService::computeForAccount for the running month), used by DashboardController::summary (`commissions {total, month, rows, estimate, note}`) and AdminUserController::billingNow. UserStatsService: HWM = Σ per account max(latest hwm_after, balance + unrealized), SBXINV- rows excluded; weekly window subDays(6) in summary and periodReturns; `equity_open`; calendarDays `wins_gross` / `losses_gross`, null realized_pnl stays null; by_asset grouped by coinKey; DashboardController::assetPerformance and AnalyticsController chips by coinKey. FE: CommissionsCard; EquityHeroCard utcDate labels + equityOpen base; DayTradesModal `basis`; lib/positionFilterStats afterFeeMetrics; lib/strategyStats + strategyDetail win = pnl > 0; StrategyDetail (useExchangeFilter, ?since/?until, filters outside the has-trades branch); lib/format fmtPrice + formatDateInput. Tests: DashboardAuditFixesTest, and vitest positionFilterStats / strategyStats / format / pnlCalendar.',
    ],
  },
  {
    id: 'audit-invoice-wording',
    date: '2026-12-19',
    kind: 'fixed',
    area: 'Billing',
    title: 'Invoices: a $0 month is "No fee", and the percent matches Analytics',
    summary:
      'From the audit. A customer’s invoice used to work several things out in the browser, each its own way. A month with no fee read "Paid". An invoice read "Overdue" from midnight on its due date, hours before anything was paused. A profitable month under the high-water mark read "0% of +$500.00" and then "No profit was made". And "Performance Gain" was profit divided by the high-water mark, which never matched the same month on Performance Analytics. The server now says each of these once, and every screen shows that.',
    howItWorks: [
      'Example: September made +$64 but the account was still under its previous best of $2,000. The invoice reads "No fee · $0.00 · Nothing to pay for September 2026", and under the breakdown: "This month made a profit, but the account is still below its high-water mark, so no fee is charged."',
      'The list’s cards count payments only: "Total payments made" no longer includes $0 months, and "Last fee paid" can no longer read $0.00. $0 months stay in History, marked "No fee".',
      '"Return this month" replaces "Performance Gain", on the invoice page, the printable invoice, the payment window and the admin’s invoice page. It is the month’s daily % added up, after fees, saved on the invoice when it is made, so a printed invoice never changes. Invoices made before today show a dash until the one-off fill is run.',
      'A customer on a special rate sees that rate exactly (17.5%, not 18%). An invoice is "Overdue" only from the day after its due date, the same rule the pause uses.',
      'The printable invoice’s total is the amount charged (it could be one cent off when two fee lines were each rounded). Dates no longer show one day early for a customer in the Americas.',
    ],
    technical: [
      'Invoice::toApiArray adds `state` (no_fee|paid|overdue|outstanding), `chargeable`, `below_mark`, `realized_rate`, `unrealized_rate`, `period_return_pct`; `is_overdue` = status overdue/failed or due_date < today (was due_date->isPast()). Migration 2026_12_19_000001 adds invoices.period_return_pct; App\\Services\\Billing\\InvoiceMonthReturn (ReturnCalculator::days → period for the one account and UTC month) is written by InvoiceService::generateForAccount / generateManual; `php artisan invoices:backfill-month-return [--dry-run]` fills older rows (never rewrites a filled one, keeps updated_at). `performance_gain` is still sent, deprecated. FE: lib/billing (state, belowMark, realizedRate, feeShareLabel, stats by state), InvoiceDetail, InvoiceCard, Invoices, InvoiceDocumentModal (total = invoice.totalFee), PaymentMethodModal, AdminInvoiceFacts. Tests: InvoiceAuditFixesTest, src/lib/billing.test.ts.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'audit-broken-buttons',
    date: '2026-12-19',
    kind: 'fixed',
    area: 'Customer dashboard',
    title: 'Buttons and steps that did not work properly',
    summary:
      'From the audit of the customer dashboard: a set of steps that failed without saying why, or lost what the customer had done. The connect-exchange page now shows its error. The payment window no longer says "Payments are not configured" while it is still loading. Picking a coin or an exchange no longer throws the calendar back to the current month. Copy buttons only say "Copied" when the text really was copied.',
    howItWorks: [
      'Connect an exchange: reuse an account name and press Connect. You are sent back to the keys step WITH the message ("An account with this name already exists"). Before, the message was erased on the way.',
      '"I’ve fixed it — recheck" on a refused API key now answers inside the pop-up: it closes when the key works, says the exchange still refuses it, or says to wait a minute.',
      'Payment window: it shows "Loading the ways you can pay…", and a "Try again" button if that fails. If a payment arrives after the timer runs out, the window (and the invoice page) now notice within 30 seconds and ask for the transaction ID. The countdown stays right after you come back from your exchange app.',
      'Trading dashboard: the calendar shows that it is loading or failed, with "Try again", instead of an empty month. Changing the exchange or a coin keeps the calendar month and the chart’s range. The "Dashboard" menu link no longer shows every coin while a coin is still picked.',
      'Smaller ones: the profile picture picker keeps your picture while it uploads; a mistyped address under /dashboard goes to the dashboard; the "new version" pop-up no longer reloads the page when you press Enter while typing; a double click on Disconnect no longer shows a false error.',
    ],
    technical: [
      'ConnectExchange sets the step directly (goTo() cleared submitError). KeyBlockedModal.onRecheck returns RecheckResult; ExchangeAccountCard and KeyBlockedGate answer it. Exchanges drops its refreshed-row patches on rename / disconnect; confirmDisabled on disconnect. EditImageDialog resets on [open] only; uploadProfileImage goes through apiFetch. PaymentMethodModal methodsState loading|ready|failed + retry. TronPayPanel: deadline-based countdown, SLOW_POLL_MS after expiry; useTronClaimPrompt re-asks every 30 s and calls onPaid; TronQrModal Escape in the capture phase. Dashboard keys its block on the scope the API echoes and owns calendar month / hero range / group tab; DailyPnlCalendar loading + error + currentUtcMonth; useDashboardCoins reads the saved pick on every render. /dashboard exact + redirect for /dashboard/*. lib/clipboard copyText. ConfirmModal focusCancel (NewVersionPrompt). DiscordStart catches a failed config call.',
    ],
  },
  {
    id: 'audit-referrals-privacy',
    date: '2026-12-19',
    kind: 'fixed',
    area: 'Referrals',
    title: 'A referrer no longer sees the referred person’s profit, fee rates or unpaid bills',
    summary:
      'From the audit of the customer dashboard. A customer who referred someone could open that person on the Referrals page and read their full name, their profit and loss in dollars, their fee rates, and whether their invoice was unpaid. A referrer now sees a first name, the date they joined, whether they are trading, and the commission the referrer earns from them. Admins still see everything on Admin → Referrals.',
    howItWorks: [
      'Example: Rhea referred Maria Santos. Rhea’s list now shows "Maria · Active · Your commission $18.40 (Nov 2026) · Partially released · Joined Sep 29". The eye button opens "Your commission from Maria": per exchange, what was earned, released and still to release.',
      'A referred person who is not trading reads "Not active". The reason (an unpaid invoice, for example) is that person’s own business and is not shown. "New account" still means they have not connected an exchange yet.',
      'Nothing about the commission itself changed: the same amounts, the same release steps.',
    ],
    technical: [
      'ReferralService::memberForReferrer builds the user surface of membersFor(): member_id (the tracking row id), first name, referred_at, status new|active|inactive, last_earnings_month, your_fee, payment_release_status, commission[] {exchange, paid/released/unreleased}. Dropped for that surface: user_uni_id, surname, realized/unrealized P&L, both fee rates, fee, payment_status, paid_fee, pending_fee, pending_commission, has_overdue. POST /referrals/members/remove takes member_id (the old referred_user_uni_id is accepted for one release). Pinned by ReferralMemberPrivacyTest (exact key list). The aggregate "projected commission" stat is unchanged.',
    ],
    links: [{ label: 'Referrals (admin)', href: '/admin/referrals' }],
  },
  {
    id: 'audit-txid-claim-held',
    date: '2026-12-19',
    kind: 'fixed',
    area: 'Crypto payments',
    title: 'A transaction ID no longer pays an invoice the payment was never matched to',
    summary:
      'From the audit. A USDT payment that arrived without the customer opening the payment window is not matched to any invoice, and nobody is asked about it. Until now, any customer owing a similar amount could look the payment up on the public explorer, send its transaction ID, and have it pay their own invoice. Such a claim is now kept for a person to check: nothing is paid, the team gets one email, and it appears on Admin → Crypto Transfers under "Claims to check".',
    howItWorks: [
      'Example: a 31.32 USDT payment arrives and no invoice is waiting for it. Customer A owes about 31 and sends its transaction ID. A is told "We have your transaction ID. Our team will check it". Their invoice stays unpaid. The team opens Crypto Transfers, asks A for the withdrawal record, then either matches the payment to A’s invoice (the usual "match by hand") or presses "Close claim".',
      'Nothing changed for the normal cases. A payment made from the payment window still confirms by itself. When two customers wait for the same amount, or a payment arrives after the timer, the customer who is asked still confirms it with their transaction ID at once.',
      'The cost, accepted: an honest customer who paid without using the payment window now waits for someone on the team instead of being confirmed at once.',
    ],
    technical: [
      'TronPaymentClaims::claim: an UNMATCHED transfer whose candidate_invoice_ids does not hold the invoice → hold(): tron_payment_claims.outcome = held, 202 CLAIM_HELD, settles nothing; promptFor answers state under_review. Team email team-payment-claim-held (TeamNotices + EmailCatalogue, once per claim). Admin: GET /admin/tron-transfers?status=claimed, counts.claimed, row.held; attribute and ignore close the held claims (closeHeld); the resolve endpoint also closes one. Overview attention.held_claims (hidden from collaborators). TronPaymentClaimsTest.',
    ],
    links: [{ label: 'Crypto Transfers', href: '/admin/tron-transfers?status=claimed' }],
  },
  {
    id: 'audit-account-limits',
    date: '2026-12-19',
    kind: 'fixed',
    area: 'Security',
    title: 'Limits on repeated attempts, and a password to connect Discord',
    summary:
      'From the audit. Once signed in, nothing limited how often a request could be repeated, so someone holding a stolen session could guess the account’s password quickly, flood the team’s inbox by connecting and disconnecting an exchange, or ask for verification emails about 1,400 times a day. Each of these now has a limit. Connecting Discord, which adds a way to sign in, now asks for the account password. The audit also found that all of a person’s limits shared one counter, so a customer waiting on the payment window could be refused on an unrelated button, and a visitor coming from the home page could be refused at "Continue with Discord". Each limit now counts by itself.',
    howItWorks: [
      'Password: 5 wrong tries a minute and 20 an hour per account, on change-password, on the email change and on connecting Discord. Connecting an exchange: 6 a minute, 20 a day. Other changes: 60 a minute. A person using the site normally never meets these.',
      'Code emails (verify your email, reset your password): still one a minute, and now at most 5 an hour and 10 a day per account and per inbox. Past that the page says to try again in about an hour.',
      'Names: a name is letters, numbers, spaces and . \' - , up to 100 characters. The email with the verification code greets with the first name only, so a made-up "name" can no longer put a sentence or a link into an email we send.',
      'Payout wallets: the address is now checked as a real TRON address (a one-letter typo is refused), and up to 10 wallets and 10 bank accounts can be saved.',
    ],
    technical: [
      'AppServiceProvider::configureTraderLimiting: named limiters trader-password, exchange-connect, profile-image, trader-write, keyed on the user. Every numeric throttle in routes/api.php now carries a prefix (throttle:N,M,prefix): unprefixed ones share ONE counter per user (or per IP for guests). MailSendCap (verify / reset / email-change sends; 429 SEND_LIMIT). PersonName::rules + greeting(). ProfileController: email-taken checked after the password; image stored before the old one is deleted under a row lock. PayoutMethodController: TronAddress::isValid, TRC20 only, MAX_PER_TYPE 10 (422 PAYOUT_LIMIT). DiscordAuthController: link needs current_password; link-with-password capped 5/min per account (429 TOO_MANY_ATTEMPTS); an unverified Discord email cannot reach an existing account’s password step (409 DISCORD_EMAIL_UNVERIFIED). Position rows no longer carry api_key. Public track record: filters reduced to coins the master traded before they reach the cache key. Invoice::account() resolves by the invoice’s venue. Two referral writes joined the activity log. Tests: TraderRateLimitTest, MailSendCapTest, DiscordAuthTest, PublicTrackRecordTest.',
    ],
  },
  {
    id: 'user-analytics-subpages',
    date: '2026-12-15',
    kind: 'improved',
    area: 'User Management',
    title: 'A customer’s Performance Analytics now has sub-pages',
    summary:
      'The Performance Analytics tab on a customer’s profile was one long page of about fourteen cards, with the profit repeated on four of them. It now opens on six key figures (profit, return, trades, win rate, max drawdown, exchange fees) and six short sub-pages: Summary, Returns, Risk, Coins, Money and Trades. No figure changed, only where each one sits.',
    howItWorks: [
      'Example: open a customer, then Performance Analytics. The filters are folded into one line ("Showing: All exchanges · All time · Every coin"); "Edit filters" opens them. Under it, the six figures, then the sub-page tabs.',
      'Summary: the profit chart and the average, best and worst day. Returns: month by month with each month’s bill, and the weekdays. Risk: drawdown, Sharpe, win/loss figures. Coins: profit per coin and open positions. Money: deposits, withdrawals and the exchange fees. Trades: every closed trade in the view.',
      'Filters apply to every sub-page, and the sub-page is in the address, so a shared link or the Back button opens the same view. On a phone the tabs scroll sideways.',
    ],
    technical: [
      'AnalyticsView takes `subpages` (set only by UserAnalyticsTab): the same card elements, placed per `?view=summary|returns|risk|coins|money|trades` (useUrlFilters), re-keyed on the view for the fadeup reveal. New AnalyticsFiguresStrip; AnalyticsFilterPanel `foldable` (localStorage pixel-alpha.analytics-filters); AnalyticsKpis `hideTotal`. The trader’s /dashboard/analytics is unchanged.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'coin-filter-cards-and-positions',
    date: '2026-12-15',
    kind: 'improved',
    area: 'Trading dashboard',
    title: 'Pick a coin from its card, and keep the pick on Positions',
    summary:
      'Two quicker ways into the coin filter. The coin cards at the bottom of the Trading Dashboard can now be clicked: a click shows only that coin, a second click takes it back out. And the Positions page has the same floating "Coins" panel, sharing the dashboard’s pick, so a customer who looks at LTC on the dashboard and opens Positions still sees LTC only.',
    howItWorks: [
      'Example: on the dashboard, click the "RENDER/USDT" card. The whole page narrows to RENDER and the card is marked "Shown". Open Positions from the menu: the open and closed trades, the P&L cards and the analytics show RENDER only, with "Showing RENDER ×" above them.',
      'On Positions the old "All Tickers" dropdown is gone: the panel replaces it, and several coins can be picked at once. "Clear" or "Every coin" resets it on both pages.',
      'The pick is remembered for the browser tab only. A new tab, or a link without coins in it, starts on every coin.',
    ],
    technical: [
      'AssetStrip cards are buttons when given onPick (PnlBreakdown hoverOnly inside them). useDashboardCoins keeps the last pick in sessionStorage (pixel-alpha.coins): a page opened without ?coins= restores it on the first render and writes it into its URL. Positions filters its loaded rows by coinKey(ticker) (client-side, as before) and mounts CoinFilterCloud with its own note; PositionFilters lost the ticker select. CoinChips is the shared "Showing … ×" row.',
    ],
    links: [
      { label: 'Trading dashboard', href: '/dashboard' },
      { label: 'Positions', href: '/dashboard/positions' },
    ],
  },
  {
    id: 'dashboard-coin-filter',
    date: '2026-12-15',
    kind: 'new',
    area: 'Trading dashboard',
    title: 'Filter the trading dashboard by coin',
    summary:
      'A customer can now look at one coin, or a few, on their Trading Dashboard. A "Coins" tab floats on the right edge of the screen (a "Coins" button at the bottom on a phone). Pick LTC and every trade figure on the page follows: the P&L, the % beside it, win rate, profit factor, drawdown, the curve, the per-coin cards, the P&L breakdown and the calendar. The account balance, the high-water mark and the commissions stay the whole account’s and say "Whole account", because money cannot be split per coin.',
    howItWorks: [
      'Example: the top card turns from "Account equity $1,978.40" into "LTC · P&L +$33.00", with the account equity still written underneath. The curve shows LTC’s profit to date, starting at $0.',
      'The % is still measured the usual way: each LTC trade over the balance the account held that day, so LTC’s % plus the other coins’ % add up to the whole account’s.',
      'Several coins can be picked at once. "Every coin" (or the ✕ on the chips above the card) goes back to the full view. The pick is kept in the page address, so a reload or a shared link shows the same coins.',
    ],
    technical: [
      'GET /dashboard/summary and /dashboard/daily-pnl take coins= (comma list or coins[]; LTC_USDT = LTCUSDT, UserStatsService::coinKey). Trades are narrowed before every figure; ReturnCalculator::days gets the filter as $keep so the money still walks every trade; unrealized comes from the open positions on those coins; the curve is coinPnlCurve (P&L from $0). The payload adds coins + coin_list (never narrowed by the pick).',
      'Frontend: components/dashboard/CoinFilterCloud (right-edge tab + glass panel; bottom sheet under 900px), hooks/useDashboardCoins (?coins=), lib/dashboardCoins. Tests: DashboardCoinFilterTest, lib/dashboardCoins.test.ts.',
    ],
    links: [{ label: 'Trading dashboard', href: '/dashboard' }],
  },
  {
    id: 'execution-our-own-part-first-look',
    date: '2026-12-15',
    kind: 'improved',
    area: 'Execution quality',
    title: '"Our own part" warns when it covers too few fills, with a one-tap switch',
    summary:
      'The market price when an alert arrives has only been recorded since 13 Dec 2026, so for now "Our own part" can measure only a small slice of a 30-day view. When it covers less than a quarter of the fills, Speed vs price, Heatmap and Forecast show an amber note saying so, and a button that switches to "Against the alert", which measures far more of them.',
    howItWorks: [
      'Example: "Last 30 days" with "Our own part": "Only 8% of the fills here (100 of 1,277) can be measured against the market when the alert arrived … Read these figures as a first look, not the period. “Against the alert” measures 857 of them." The button "Use “Against the alert”" changes every tab at once.',
      'It disappears by itself as the record grows: once a quarter of the fills in view have the arrival price, the note goes back to a plain grey line.',
    ],
    technical: [
      'lib/executionFills thinBasis() (arrival share < THIN_SHARE 0.25 and the alert basis measures more); MeasuredNote turns amber with the switch (onBasis). The Forecast\'s own "only N days" warning steps aside while it shows. Tests in lib/executionFills.test.ts.',
    ],
    links: [{ label: 'Speed vs price, our own part', href: '/admin/execution?view=speed&vs=arrival' }],
  },
  {
    id: 'execution-filters-coin-list-measured-days',
    date: '2026-12-15',
    kind: 'fixed',
    area: 'Execution quality',
    title: 'Execution quality: the coin list keeps every coin, and "Our own part" says what it can measure',
    summary:
      'Two filter problems fixed. Picking a coin left only that coin in the Coin list, so the next coin could not be picked without going back to "Every coin" first; the list now always shows every coin traded in those dates. And "Our own part" can only measure fills from 13 Dec 2026 (when the bot started noting the market price on arrival), but the Forecast and "About per month" spread those few days over the whole 30 days, so they read several times too small. They now count from 13 Dec, and each tab says how many fills it could measure.',
    howItWorks: [
      'Coin list: pick LTC, then open the list again: every coin is still there. Choosing "Master" or "Customers" lists only the coins on the main signals; "Sub-master" only its own.',
      'Example: "Last 30 days", "Our own part". The note reads "100 of 1,277 fills in this view can be measured against the market when the alert arrived … Totals per day and per month count from Dec 13, 2026." Before, the forecast treated the 27 days before 13 Dec as days that cost $0.',
      'The same note appears on "Against the alert" when the sub-master is in view: its alerts carry no price, so its fills before 13 Dec cannot be measured either.',
    ],
    technical: [
      'API: ExecutionQuality::coinList (dates + exchange, feed from scope; never the coin, type or side filter). Cache key execution-quality:v5. Test: test_the_coin_list_stays_whole_when_a_coin_side_or_type_is_picked.',
      'Website: lib/executionFills measurable() + measuredFrom() (start at the first measurable fill only when fills before it could not be measured). ForecastTab and SpeedTab count days from it; MeasuredNote (tabs/parts.tsx) on Speed, Heatmap and Forecast. Every filter click was checked to send the right query and keep ?view / ?vs.',
    ],
    links: [
      { label: 'Speed vs price', href: '/admin/execution?view=speed&vs=arrival' },
      { label: 'Forecast', href: '/admin/execution?view=forecast&vs=arrival' },
    ],
  },
  {
    id: 'execution-faster-slider-range',
    date: '2026-12-15',
    kind: 'fixed',
    area: 'Execution quality',
    title: 'The "What if orders filled faster?" slider now always answers, with a range',
    summary:
      'On Speed vs price, moving the slider used to change nothing whenever the data showed no clear link between speed and price: every figure stayed at $0, so it looked broken. It now always shows what the trend line says, plus the range the data allows. A plus means money saved, a minus that being faster would have cost.',
    howItWorks: [
      'Example: 100 fills, no clear link. At 100 ms the card reads "−$0.12, likely −$0.90 to +$0.65"; at 300 ms "−$0.36, likely −$2.70 to +$1.95". The range runs through $0, so the honest reading is "could be nothing", and the figures stay grey.',
      'When the link IS clear (slower fills got worse prices), the saving is shown in green and its range stays above $0.',
      '"About per month" moves the same way, scaled from the days in view.',
    ],
    technical: [
      'lib/executionFills.ts fasterSaving: adds low/high = (slope ± 2 SE) × Σ(ms cut × notional). SpeedTab FasterCard shows signed figures always; green only when clear and saving > 0, grey when not clear. Tests in lib/executionFills.test.ts.',
    ],
    links: [{ label: 'Speed vs price', href: '/admin/execution?view=speed' }],
  },
  {
    id: 'execution-lab-tabs',
    date: '2026-12-15',
    kind: 'new',
    area: 'Execution quality',
    title: 'Execution quality: a cost forecast, speed against price, a heatmap and every fill page by page',
    summary:
      'Execution quality has four new tabs that make order speed and price easier to understand. Forecast says what price differences are likely to cost over the next week, month or quarter, as a range. Speed vs price shows whether slower fills get worse prices, and what being faster would save. Heatmap shows which coins and hours of the day cost the most. Every fill lists each account\'s fill, 25 to 100 per page, searchable and downloadable. The filters are simpler: one "Who" choice, and the whole panel folds into one line.',
    howItWorks: [
      'Forecast (a "Monte Carlo" simulation): it takes the days in view, picks 30 of them at random and adds them up, 4,000 times. The middle answer is the most likely cost; 9 in 10 answers fall in the shaded band. Example: "$925 most likely over the next 30 days; $752 – $1,083 in 9 out of 10 futures". Type an amount to see the chance of reaching it, and move "Volume" to see what it costs if twice as much is traded.',
      'Speed vs price: each dot is one fill, across = how fast it filled, up = how much worse than the alert. The line is the trend; it is dashed when it could be chance. The slider asks "what if every order filled 100 ms sooner?" and answers in dollars, only when the link is clear. Click a dot to open its signal.',
      'How spread out the prices are: a bar chart of every fill with three marks, e.g. "Typical fill 0.04% worse; 1 in 10 more than 0.09% worse; 1 in 100 more than 0.15%". An average hides the bad fills; this shows them.',
      'Heatmap: coins (or days of the week) against the UTC hour the alert arrived. Red = worse, green = better, deeper = more; colour by %, dollars or number of fills. It names the costliest slot, e.g. "LTC at 14:00 UTC, $121 on 22 fills". Click a coin\'s name to show only that coin on the whole page.',
      'Every fill: one row per account per signal, newest first; search by account, coin or role, sort by cost, speed or size, and download the list as a spreadsheet. On a phone each fill is a card.',
      '"Against the alert" or "Our own part" (the price when the alert reached us) switches every new tab at once.',
      'Filters: "Accounts" and "Signals" became one "Who" choice: Everyone, Master + customers, Master, Customers or Sub-master. The panel folds into one line, e.g. "Every exchange · Every coin · Entries + exits · Long + short · Everyone · Last 30 days"; "Edit filters" opens it, and the page remembers which you prefer.',
    ],
    technical: [
      'API: ExecutionQuality payload `fills` (every (signal, account) record, oldest first, hour/weekday UTC). Cache key execution-quality:v4. Test: ExecutionQualityTest::test_every_fill_is_listed_for_the_charts_oldest_first.',
      'Website: tabs ?view=speed|heatmap|forecast|fills (components/admin/execution/tabs/), basis ?vs=arrival. Math in lib/executionFills.ts (OLS fit on fills ≤ 5 s, middle 98 %, clear = |slope| ≥ 2 SE and ≥ 30 fills; distribution; heatmap) and lib/executionForecast.ts (seeded bootstrap of daily dollars, 4,000 runs). lib/paginate.ts + components/ui/Pagination.tsx (reusable). FilterPanel `fold` prop. "Who" maps to the existing scope + feed URL keys, so old links still open. Tests: lib/executionFills.test.ts.',
    ],
    links: [
      { label: 'Forecast', href: '/admin/execution?view=forecast' },
      { label: 'Speed vs price', href: '/admin/execution?view=speed' },
    ],
  },
  {
    id: 'execution-submaster-groups',
    date: '2026-12-13',
    kind: 'improved',
    area: 'Execution quality',
    title: 'Order speed and price now count the sub-master, side by side with the master and customers',
    summary:
      'Execution quality and the Monday note now include the sub-master\'s trades by default, and show three groups next to each other: the master, the sub-master and the customers. The Monday note also says so when a week is clearly worse or slower than usual. And the tables on the Details tab no longer cut off their last column on a laptop screen.',
    howItWorks: [
      'A new card, "Master, sub-master and customers", shows for each group how much worse than its alerts it filled (in % and dollars), our own part after the alert arrived, and how fast it filled. Customers also show the gap to the master on the same signals.',
      'The sub-master trades its own signals, alone. So it has no "against the master" figure, and it is left out of "place in line" and "the last account filled", which only make sense when several accounts trade one signal.',
      'The sub-master\'s alerts come from QuantLab and carry no price, so "worse than the alert" cannot be worked out for it. It is measured against Binance\'s price when each alert arrived instead, which the bot has noted since 13 Dec 2026, e.g. "its alerts carry no price; vs the market on arrival 0.01% worse".',
      'Filters: "Signals" now defaults to All (main and sub-master); Main or Sub-master shows one alone. "Accounts" gained a Sub-master choice.',
      'The Monday note adds one line per group, e.g. "Master: 0.03% worse · $200 lost", "Sub-master (its own signals): its alerts carry no price; vs the market on arrival 0.01% worse", "Customers: 0.04% worse · $427 lost; 0.01% worse than the master".',
      'Bad week: compared with the 4 weeks before. The note opens with "⚠️ Worse than usual" when prices were at least 0.03% worse AND 1.5 times the usual, or "⚠️ Slower than usual" when a typical account filled at least 0.15 s slower AND 1.5 times slower. Otherwise it ends with "A normal week (the 4 weeks before: …)". With fewer than 20 fills in those 4 weeks it judges nothing.',
    ],
    technical: [
      'API: ExecutionQuality feed default all (TradeLog::REPORTED_FEEDS), scope submaster, payload `groups` (master / submaster / customer, staff when present), records carry `line` (accounts on the signal): by_place and last_fill_ms read line ≥ 2. Cache key execution-quality:v3. ExecutionWeeklyNote::verdict (USUAL_DAYS 28, USUAL_MIN_FILLS 20, WORSE_MIN_BPS 3 × WORSE_RATIO 1.5, SLOWER_MIN_MS 150 × SLOWER_RATIO 1.5). Tests: ExecutionQualityTest.',
      'Website: overview/GroupsCard.tsx, AccountsCard (sub-master box), getExecution copies `groups`, Details: place / size tables stack below 1600 px, costliest fills fold place and price into their cells.',
    ],
    links: [{ label: 'Execution quality', href: '/admin/execution' }],
  },
  {
    id: 'execution-weekly-note',
    date: '2026-12-13',
    kind: 'new',
    area: 'Execution quality',
    title: 'A weekly note on order speed and price in the admin Telegram group',
    summary:
      'Every Monday morning the admin Telegram group gets a short note on the week before: how fast accounts filled, how much worse than the alerts the prices were and what that cost in dollars, how much of it happened before the alert even reached us, customers against the master, and the costliest coin. Nobody has to open the page to know whether it was a normal week.',
    howItWorks: [
      'Example: "📊 Order speed and price — 7 Dec – 13 Dec 2026 · 34 signals · 96 fills · $41,200 traded · Speed: the first account filled in 0.19 s, the last in 0.45 s · Price vs the alert: 0.12% worse · $140 lost · before the alert reached us: 0.08% worse · our own part: 0.04% worse · Customers vs the master: 0.02% worse · Costliest coin: SANTOS, $62 · The week before: 0.15% worse · $171 lost". A link at the end opens the Execution quality page on that week.',
      'It covers Monday to Sunday (UTC) and is sent Mondays at 9:19 in the morning, Manila time. A week with no trades sends nothing.',
      'The "before the alert reached us" line only exists for trades from 13 December on, when the bot started noting Binance\'s price on arrival.',
      'It goes to the private admin group only, never the public channel.',
    ],
    technical: [
      'API: php artisan execution:weekly-note [--from= --to= --dry-run] (App\\Console\\Commands\\ExecutionWeeklyNote), scheduled mondays 09:19 Asia/Manila (= 01:19 UTC Monday). Reads ExecutionQuality::report for the last whole Mon–Sun UTC week (and the week before for the comparison line) and sends through EngineCache::teamReport → engine POST /admin/team-report (_send_private, 📊). Test: ExecutionQualityTest.',
    ],
    links: [{ label: 'Execution quality', href: '/admin/execution' }],
  },
  {
    id: 'execution-quality-overview',
    date: '2026-12-13',
    kind: 'new',
    area: 'Execution quality',
    title: 'Execution quality opens on an Overview that explains it in pictures',
    summary:
      'Admin → Execution quality now opens on an "Overview" tab that tells the story in plain sentences and charts: what happens between TradingView firing an alert and the last account filling, where the price difference comes from, how it moved week by week, whether accounts later in line fill worse, which coins cost most, and how each customer did against the master. The full tables are still there under "Details".',
    howItWorks: [
      '"In short" sums it up in four lines, e.g. "The first account filled 0.19 s after a signal reached us", "Fills were 0.15% worse than the alert\'s price, about $522", "Most of that was before the alert reached us", "Customers were about the same as the master".',
      '"From alert to fill": one coloured bar from the moment the alert fired to the last fill, with how long each stretch took. Most of the wait is usually before the alert reaches us.',
      '"Where the price difference comes from": the total split into what the market moved before the alert arrived (not ours to fix) and our own part after it arrived. Starts 13 December, when the bot began noting Binance\'s price on arrival.',
      'Then: dollars lost per week, the price by place in line (1st, 2nd, 3rd to fill…), the costliest coins, and each customer against the master (who is worse, by how much, and what it cost them).',
      'A "How to read this" card works one example through: alert $100.00, market on arrival $100.03, fill $100.06 = 0.06% worse, or 60 cents per $1,000 traded.',
      'Same filters as before. Full admins only, read only.',
    ],
    technical: [
      'Website: AdminExecution ?view=overview|details (overview default), components/admin/execution/overview/ (JourneyCard, PriceSplitCard, WeeklyCard, PlaceCard, CoinCostCard, AccountsCard, Columns), helpers in lib/execution.ts. API: ExecutionQuality::report adds split {total/before/ours bps + usd}, speed_buckets, weekly (Mon–Sun UTC), by_account (master first, gap vs master), summary first_order_ms / last_order_ms; cache key execution-quality:v2.',
    ],
    links: [{ label: 'Execution quality', href: '/admin/execution' }],
  },
  {
    id: 'execution-quality-page',
    date: '2026-12-13',
    kind: 'new',
    area: 'Execution quality',
    title: 'A page showing how fast orders fill, and at what price',
    summary:
      'Admin → Execution quality shows, day by day and coin by coin, how long the bot takes to get every account filled after a signal arrives, and how the price it got compares with the price in the alert, with Binance\'s price at the moment the alert reached us, and with the master\'s own fill. It also adds up what that difference cost in dollars.',
    howItWorks: [
      'Prices are compared in "bp" (basis points): 1 bp is 0.01%, so on a $1,000 order 1 bp is 10 cents. A plus means worse for us: paid more on a buy, got less on a sale.',
      'Example: an alert says "buy LTC at $98.40". By the time it reaches us Binance\'s price is $98.43 (+3.0 bp, the market moved while the alert was on its way, which we cannot speed up). The master fills at $98.45: +5.1 bp against the alert, but only +2.0 bp of that is ours. A customer filling at $98.47 is 2.0 bp worse than the master.',
      'The six figures at the top: how fast the first account fills, how long until the last one has, the price against the alert (and its cost), how far the market moved before the alert reached us, our own part against the market on arrival, and customers against the master.',
      'Two charts follow the days: order speed, and the price against the alert (red bars above the line = worse, green below = better, a pink dot for the master).',
      'Below them: each coin (costliest first), whether accounts later in the queue fill worse, whether bigger orders fill worse, and the costliest single fills, each with a link to its signal on the Signal Log.',
      'Filters: exchange, coin, entries or exits, long or short, everyone / master / customers, main or sub-master signals, and dates (up to 92 days).',
      'It reads Binance\'s own fill receipts, real-money accounts only, so a signal shows up a few minutes after it traded. Receipts go back to 25 October.',
      'From this update the bot also notes Binance\'s price the moment each signal arrives (a free public price, read beside the orders and never in their way). That is what "the market on arrival" is measured from, so that column starts filling from today.',
      'Full admins only. Nothing on the page changes anything.',
    ],
    technical: [
      'API: GET /admin/execution (admin group) → App\\Services\\Admin\\ExecutionQuality::report (cached 300 s). Fills = exchange_fee_receipts kind fill, matched to trade_logs by exchange + uni_id + coin key + order side within [received_at − 2 s, received_at + 120 s] (owningSignal: the latest signal received ≤ fill time). Real money only (demo 0, not sandbox, not SBXINV-), retries left out, test feed never. Index exchange_fee_receipts(exchange, kind, charged_at).',
      'Engine: arrival_quote — public GET /fapi/v1/ticker/bookTicker on its own 4-thread pool, started after the duplicate check, never on the order path, skipped during rate-limit backoff, Binance only. The trade-logs POST waits for it (future.add_done_callback → account pool). trade_logs.arrival_bid / arrival_ask / arrival_quote_ms (migration 2026_12_13_000001). BINANCE_ABCD_ARRIVAL_QUOTE (default on).',
      'Website: pages/admin/AdminExecution.tsx, components/admin/execution/, lib/execution.ts. Tests: ExecutionQualityTest, test_arrival_quote.py, lib/execution.test.ts.',
    ],
    links: [{ label: 'Execution quality', href: '/admin/execution' }],
  },
  {
    id: 'signal-log-price-block',
    date: '2026-12-13',
    kind: 'new',
    area: 'Signal Log',
    title: 'Each signal shows the price it got, against the alert and the master',
    summary:
      'Open a signal on the Signal Log and a new "Price" box sits under "Delivery": the price in the alert, Binance\'s price when it reached us, and what the master bought or sold at, with how far each was from the alert. Every account below it says what it filled at, whether it was 1st, 2nd or 3rd to fill, and how it did against the master.',
    howItWorks: [
      'Example: "Signal $98.40 → Market on arrival $98.43 · +3.0 bp → Master bought $98.45 · +5.1 bp", then "2 accounts filled, the first 190 ms after the signal reached us, the last after 420 ms".',
      'A customer\'s row reads like "Binance fill $98.47 · #2 to fill · after 420 ms · +7.1 bp vs signal · 2.0 bp worse than the master".',
      'The box appears a few minutes after the trade, once Binance\'s fill receipts are in. "Market on arrival" only exists for signals from today on.',
      'An "Execution quality" link opens the new page on that coin.',
    ],
    technical: [
      'API: AdminTradeLogController index/show add `execution` per row from ExecutionQuality::forSignalLog (best-effort: a failure logs and leaves it null, the log still loads). Website: tradeLogs/ExecutionProof.tsx + AccountFillLine in TradeLogCard.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'bot-engine-settings-card',
    date: '2026-12-13',
    kind: 'new',
    area: 'Bot Engine',
    title: 'See what the bot is running with, and where it disagrees with the website',
    summary:
      'Admin → Bot Engine has a new "Settings" card listing what the bot is actually running with right now, read from the bot itself: which exchanges it trades, the minimum deposit, leverage, how often it reads balances and trades, recap times, and whether each key is set. Above the list it warns where the bot and the website disagree.',
    howItWorks: [
      'Examples of a warning: the website lets customers connect an exchange the bot is not trading; the bot\'s minimum deposit is $1,000 while the website shows $500; the bot\'s exchange fee differs from the one the website uses to estimate trade fees; a key is missing.',
      'Keys and passwords are never shown, only "Set" or "Not set". "Show .env names" reveals which setting each line comes from, for whoever changes it.',
      'Read only. A setting is changed in the bot\'s settings file and takes effect after a restart; the card says when the bot last started.',
      'If the bot does not answer, the card says so instead of showing old values.',
    ],
    technical: [
      'Engine: GET /admin/settings (X-Admin-Secret) → settings_view.settings(): groups of {key, label, value, unit, env}; credentials as booleans only (test asserts no secret value appears). API: GET /admin/engine/settings → App\\Services\\Admin\\EngineSettings::read() (3 s timeout; reachable false when silent) + checks(): min deposit, taker fee rates, venue open/staff-only vs traded, admin secret fallback, test/sub-master feed readiness, admin chat, report timezone, retries, pollers, engine secret. An older engine missing a key raises no check. Website: engine/EngineSettingsCard.tsx, lib/engineSettings.ts.',
    ],
    links: [{ label: 'Bot Engine', href: '/admin/engine' }],
  },
  {
    id: 'signal-log-late-confirm-shown',
    date: '2026-12-13',
    kind: 'fixed',
    area: 'Signal Log',
    title: 'The "Confirmed after a slow reply" label now shows',
    summary:
      'Since 4 December the bot double-checks an entry when Binance is too slow to answer, and counts it as filled when the look-up finds it. The Signal Log was meant to mark those accounts "Confirmed after a slow reply", but the label never appeared, because the server left that mark out when it sent the page its data.',
    howItWorks: [
      'Open a signal on the Signal Log. An account whose order was only confirmed by the look-up now carries the amber "Confirmed after a slow reply" label. Hover it to see what Binance said at the time.',
      'Nothing about the trades themselves changes: these fills were always counted as fills. Only the label was missing.',
      'It works for older signals too, back to 4 December, because the mark was always stored.',
    ],
    technical: [
      'API: AdminTradeLogController::mapDetail now passes confirmed_late (bool) and late_error from the engine\'s detail; the website already read them (services/tradeLogs mapDetail → TradeLogCard). Test: AdminTradeLogTest::test_a_fill_confirmed_after_a_slow_reply_reaches_the_signal_log.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'engine-signals-survive-restart',
    date: '2026-12-13',
    kind: 'improved',
    area: 'Bot engine',
    title: 'A restart no longer loses a signal that is being traded',
    summary:
      'Restarting the bot (a deploy, an automatic server update) used to cut off any signal it was trading at that moment, and forget every retry it was waiting to make. Nobody was told. Now a restart waits for the signals in progress, and anything it still could not finish is picked up or reported when the bot starts again.',
    howItWorks: [
      'When the bot is asked to stop, it first lets the signals it already received finish, for up to 20 seconds. A normal deploy or update therefore loses nothing.',
      'If the bot stops suddenly (a crash, or a signal still running after 20 seconds), it notices at the next start. A close that was cut off less than 10 minutes earlier is run again, quietly: every account is checked first, so one that already closed is skipped and nothing closes twice. Nothing is posted to the public channel, because the first run may already have.',
      'An entry that was cut off is never run again, because some accounts may already have opened it and a second run would open them twice. The admin chat gets a message naming the signal and asking to check Admin → Open positions.',
      'Retries waiting to run (for example a close Binance did not answer) are kept across a restart and carry on. One older than 10 minutes is not run any more; it raises the usual red "manual action" alert instead.',
      'The "same signal twice" memory is kept across a restart too, so a copy arriving just after a restart is still ignored.',
      'While the bot is stopping, a brand-new signal is refused with an error instead of being accepted and then dropped.',
      'A close that is run again after a crash is itself remembered, under the time of the original signal. If the bot crashed a second time in the middle of it, the next start still finds it, and once it is older than 10 minutes it is reported instead of run again.',
      'Admin → Services has a "Signals in progress" row: how many signals are running, how many are waiting for their coin\'s turn, the longest wait, and what the last restart left over. It turns amber when a signal waited too long or a restart left one to check.',
    ],
    technical: [
      'Engine: restart_safety — journal out/inflight_signals.json (begin() on webhook accept, end() in _process_trade_job\'s finally), job_started/job_finished counters, wait_idle(). main._handle_signal blocks up to SHUTDOWN_DRAIN_SECONDS (20) on SIGTERM/SIGINT, then state_file.flush(). The systemd unit\'s default 90 s stop timeout covers it.',
      'At start: take_leftovers() then recover() on a daemon thread after notify_startup: EXIT younger than RESTART_REPLAY_SECONDS (600) → rerun_after_restart (announce=False, retries still apply); everything else → notify.notify_restart_leftovers (_send_private only).',
      'retry_queue saves out/retry_queue.json on every change (RetryJob.created_at added); restore() at start: young → due in 5 s, old → _announce_abandoned(why=...). Duplicate memory: out/recent_signals.json (wall-clock times), restore_recent_signals() at start.',
      'state_file: atomic JSON writes (tmp + os.replace) on a background writer (save_later / flush), so a signal never waits for the disk. A submit refused by a shut-down pool answers 503 and clears the journal entry.',
      'rerun_after_restart journals the re-run with the ORIGINAL accepted_at (restart_safety.begin(..., accepted_at=)), so a crash loop ages out of RESTART_REPLAY_SECONDS.',
      'Settings: BINANCE_ABCD_SHUTDOWN_DRAIN_SECONDS, BINANCE_ABCD_RESTART_REPLAY_SECONDS. /health → in_flight {accepted_not_finished, jobs_running, started_at, last_restart {at, rerun[], reported[]}}. Tests: tests/test_restart_safety.py.',
      'API: ServiceBoard::signalQueueItem (row signal_queue) reads in_flight + coin_queue from EngineCache::health(); warning on out_of_turn > 0, a reported leftover, or 3+ waiting on one coin; unknown for an older engine. Test: AdminServicesTest.',
    ],
  },
  {
    id: 'engine-one-signal-per-coin',
    date: '2026-12-13',
    kind: 'fixed',
    area: 'Bot engine',
    title: 'Two signals on the same coin no longer trade at the same time',
    summary:
      'Signals on the same coin now run one after the other, in the order they arrived. Before, two signals close together on one coin could run side by side, and both could pass the "max position size" check before either had filled, or a close could act before the entry ahead of it had finished.',
    howItWorks: [
      'Example: two "BUY LTC" signals arrive a second apart while each account already holds 2 of its 3 allowed entries. Before, both could read "2 of 3" and both buy, ending at 4 of 3. Now the second waits until the first has filled and saved its position, reads "3 of 3", and correctly adds nothing.',
      'Example: "BUY RENDER" then "close RENDER long" half a second later. The close now waits for the buy to finish, so it closes the new entry too instead of leaving it open.',
      'Other coins never wait: a LTC signal and a RENDER signal at the same moment still trade at the same time.',
      'The wait is usually under a second (one signal\'s orders). If a signal ever had to wait more than 30 seconds, it runs anyway and the log says so: a very late order is worse than the old behaviour.',
      'When a signal waited, the Signal Log says how long.',
    ],
    technical: [
      'Engine: coin_queue.turn(ticker, COIN_QUEUE_WAIT_SECONDS) — a FIFO per coin (upper-cased, any feed or venue) around the whole job in _process_trade_job: plan, fan-out, position upsert. Timeout → runs out of turn, leaves the line, counted (out_of_turn). Detail queued_ms on accounts that sent an order. /health → coin_queue.',
      'DISPATCH_WORKERS default 8 → 16, because a waiting signal holds a dispatch thread. A box .env that pins 8 keeps 8.',
      'Settings: BINANCE_ABCD_COIN_QUEUE_WAIT_SECONDS (30, 0 = off). Tests: tests/test_coin_queue.py.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'signal-log-order-times',
    date: '2026-12-13',
    kind: 'improved',
    area: 'Signal Log',
    title: 'The Signal Log shows when each order left',
    summary:
      'Open a signal on the Signal Log and the Delivery box now has an "Orders sent" step: how soon after the signal reached us the first and the last account\'s orders went to the exchange. Each account\'s row shows its own time too.',
    howItWorks: [
      'Example: "Orders sent: 182 ms – 391 ms later" means the first account\'s order left 0.18 seconds after the signal arrived, and the last one 0.39 seconds after.',
      'Each account row shows "sent +182 ms" beside the fill price. Hover it for the full sentence.',
      'If the signal had to wait for another signal on the same coin to finish first, a line under the steps says how long, and the order times include that wait.',
      'Signals from before 13 December 2026 have no order times, so the step is simply not shown for them. Neither is it for a signal where every account was skipped.',
    ],
    technical: [
      'API: SignalDelivery::present adds first_order_ms / last_order_ms (min / max of details[].order_ms) and queued_ms (max of details[].queued_ms) to the row\'s delivery block; AdminTradeLogController::mapDetail passes order_ms and queued_ms (SignalDelivery::milliseconds: ≥ 0 and < 1 h, else null).',
      'Website: lib/signalDelivery ordersLabel / queuedNote, DeliveryProof "Orders sent" step, TradeLogCard account row. Tests: API TradeLogDeliveryTest, website lib/signalDelivery.test.ts.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'engine-duplicate-signals-ignored',
    date: '2026-12-13',
    kind: 'new',
    area: 'Bot engine',
    title: 'A signal that arrives twice is traded once',
    summary:
      'If the same signal reaches the bot twice within 30 seconds, only the first one trades. Before, both copies traded, so a TradingView alert saved twice (or sent twice) opened two entries instead of one.',
    howItWorks: [
      'Example: "BUY LTC" arrives at 14:15:02 and trades. The same "BUY LTC" arrives again at 14:15:06. The second one is not traded. The Signal Log shows it as "Duplicate signal ignored", 4 seconds after the first.',
      '"The same" means the same coin, the same action (buy, sell or close), the same strategy and the same address it was sent to. A different price or leverage on the copy does not make it a new signal.',
      'A close ends the window: "BUY LTC", then "close LTC long", then "BUY LTC" again 10 seconds later all trade, because the second buy is a new position.',
      'The admin chat gets one calm note a day per coin when this happens, saying which alert to check in TradingView. It is not counted as a problem on the Signal Log\'s health banner.',
      'The manual trade console still sends several increments on purpose: each copy it sends is marked as its own signal, so all of them trade.',
    ],
    technical: [
      'Engine: routes/webhook._seen_recently on key (feed, exchange, action, ticker, strategy lowercased, sorted target_uni_ids, signal_id); window hooks.DUPLICATE_SIGNAL_SECONDS (env BINANCE_ABCD_DUPLICATE_SIGNAL_SECONDS, default 30, 0 = off), measured from the copy that traded; EXIT_LONG / EXIT_SHORT forget the BUY / SELL key. A copy answers 200 {accepted: false, duplicate: true}, writes a rejected trade_logs row (reason duplicate_signal, seconds_since_first) and notify.notify_duplicate_signal once a day per venue + feed + coin (daily_alerts; private feeds through _send_private). The memory is saved in out/recent_signals.json, so a restart keeps it (engine-signals-survive-restart). Retries and the admin close-positions path do not pass the webhook and are never checked.',
      'Optional payload field signal_id (≤ 64 chars): a sender that means identical payloads as separate trades sends a different one each time. AdminManualTradeController sends console-<uuid> per increment; webhook_tester.py sends tester-<hex> per click.',
      'API: SignalHealth rejected reason duplicate_signal → duplicate (normal). Deploy the API before the engine, or console increments after the first are ignored as copies.',
      'Tests: trading-flask tests/test_duplicate_signal.py; API AdminManualTradeTest::test_each_increment_carries_its_own_signal_id, SignalHealthTest rejected table.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'engine-faster-orders',
    date: '2026-12-13',
    kind: 'improved',
    area: 'Bot engine',
    title: 'Orders leave sooner after a signal arrives',
    summary:
      'The bot used to fetch several things after each signal arrived and before the first order could leave: the list of accounts, the list of coins, and for every account Binance\'s position limit and price for the coin. Most of that is now ready before the signal comes, and the rest is fetched once instead of once per account.',
    howItWorks: [
      'The account and coin lists are refreshed in the background every minute or so, so a signal no longer waits for them. When an admin changes a coin or a customer connects, the new list is fetched straight away, as before.',
      'Binance\'s position limit for a coin is read once for all accounts and kept for an hour (it rarely changes). Before, with signals 15 minutes apart, every account read it again right before its order.',
      'The coin\'s price for that check is taken from the signal itself, so no extra price read is needed.',
      'For the two checks made with every signal (how much each account already holds, and the win/loss streak), the bot now waits at most 3 seconds for our own server instead of 10. If the server is slower than that, the bot reads open sizes from Binance itself, and a coin with streak sizing trades at its base size for that one signal, as it already did when the server did not answer at all.',
      'If our server just failed to give the lists, the next signal uses the last good lists rather than waiting for it again.',
      'Each signal now records how long after it arrived the first and the last order left, in milliseconds, so the speed can be checked trade by trade.',
    ],
    technical: [
      'Engine: cache_warmer (daemon thread, every 5 s or at once on cache.REFRESH_WANTED, set by invalidate()) calls accounts_api / assets_api refresh_due(CACHE_REFRESH_LEAD = 30 s); TTLCache.refresh_if_due + retry_after (CACHE_RETRY_AFTER_FAILURE = 15 s) serves the last good list after a failed reload. /health → list_refresh.',
      'exchange_limit: single-flight cache per host + symbol (BRACKETS_TTL 10 min → 1 h), prefetch() once per host from _plan_exchange (_warm_limits, master\'s key first, never a blocked or exits-only key), _price() = mark read < 30 s ago, else the signal price, else a mark read.',
      '_plan_exchange runs the streaks read beside positions/check on a plan pool. Both use ENGINE_API_SIGNAL_TIMEOUT (3 s) instead of ENGINE_API_TIMEOUT (10 s).',
      'Each account detail carries order_ms (since the webhook\'s arrival; since the job start for a retry); the JSONL log and the job\'s log line carry first_order_ms / last_order_ms. Shown on the Signal Log since the same day (signal-log-order-times).',
      'Tests: trading-flask tests/test_signal_speed.py.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'engine-mexc-bybit-paused',
    date: '2026-12-13',
    kind: 'improved',
    area: 'Bot engine',
    title: 'MEXC and Bybit switched off in the bot for now',
    summary:
      'The bot now trades and reads Binance only. MEXC and Bybit had no open positions and no trades by the bot in the last 30 days, and their accounts were only filling the error logs (MEXC\'s servers failing now and then, a Bybit demo account timing out).',
    howItWorks: [
      'Nothing changes on Binance: every Binance account, coin and signal works as before.',
      'MEXC and Bybit accounts stay connected, but the bot no longer reads their balances or trades, and a signal sent to the MEXC or Bybit address is refused.',
      'The two real MEXC accounts held $0 and Bybit only had the master\'s demo (play money) account, so no one\'s money is affected.',
      'Switching them back on is a setting on the server, no new version needed.',
    ],
    technical: [
      'Engine .env on the box: BINANCE_ABCD_EXCHANGES=binance (was binance,mexc,bybit; backup in _backups/engine.env.20261213_023129). Not mirrored by the deploy script. Restarted 02:36 UTC: /health venues [binance], 4 pollers.',
      'Connecting a MEXC or Bybit account stays staff-only (EXCHANGES_STAFF_ONLY); a staff member who connects one now gets an account the engine does not trade.',
    ],
    links: [{ label: 'Services', href: '/admin/services' }],
  },
  {
    id: 'strategy-sizing-coin-picker-guide',
    date: '2026-12-12',
    kind: 'improved',
    area: 'Strategies',
    title: 'Sizing tab: a coin picker, a step-by-step guide, and clearer "what if" wording',
    summary:
      'The coin is now picked from a window with a search box, every coin\'s logo, how many closes it has, when it last traded and its size now. A "How to read this" guide walks through the chart in four short steps, each shown on the coin you have open. The teal comparison line is now called "What if every entry was size…", and the chart says where both lines end.',
    howItWorks: [
      'Click the coin at the top (or "Change"). Type "ren" to find RENDER, or pick an exchange. Coins with no closes in this view are folded at the bottom.',
      'The closes count follows "Whose trades": RENDER shows 47 for the master account and 286 for everyone. Before, the list always showed everyone\'s count (287, one too many) even while the page showed the master.',
      'Example from the guide on RENDER: the 13 Oct short was opened at size 120 and lost 2.59%. At size 60 it would have lost 1.29%. In total, +2.41% as it happened, +3.92% if every entry had been 60.',
      'Each shaded stretch of the chart now says the size it traded at ("size 120").',
    ],
    technical: [
      'GET /admin/strategy-sizing (no ticker) now returns per coin: master_trades, last_closed_at, master_last_closed_at, asset_image, feeds. Counts leave out the sub-master\'s closes before AdminInsights::SUBMASTER_STRATEGIES_SINCE, as forCoin() does.',
      'Frontend: sizing/CoinPickerModal (bottom sheet on a phone, arrow keys between tiles), SizingCoinHeader (replaces the "Size now" strip and the Coin select), SizingGuideModal (4 steps, live example from lib/strategySizing whatIfExample), rankCoins.',
    ],
    links: [{ label: 'Sizing tab', href: '/admin/strategies?tab=sizing' }],
  },
  {
    id: 'submaster-ann-v3-short-name',
    date: '2026-12-11',
    kind: 'improved',
    area: 'Strategies',
    title: 'The sub-master\'s ANN strategy is now called "ANN Strategy V3 (QL)"',
    summary:
      'The sub-master\'s second QuantLab strategy has a shorter name on the Strategies page, the Signal Log and everywhere else: "ANN Strategy V3 (QL)", where QL stands for QuantLab. This morning it went live as "ANN Strategy V3 - QuantLab (Submaster)". The trades it made under that name were renamed too, so there is still one ANN card.',
    howItWorks: [
      'Example: the RUNE short closed at 10:00 UTC today (−$3.97) and the RUNE long opened at the same minute both show under "ANN Strategy V3 (QL)". When that long closes, it closes under the same name.',
      'Nothing else changes: same coins (BTC, ETH, BNB, RUNE), same sizes, same on/off switch. VWMA keeps its own name and card.',
    ],
    technical: [
      'Engine: hooks.SUBMASTER_ANN_V3_STRATEGY = "ANN Strategy V3 (QL)"; SUBMASTER_STRATEGIES also maps the morning\'s label (strategy_key "ann-strategy-v3-quantlab-(submaster)") to it, so an old open-position tag resolves to the new name.',
      'API migration 2026_12_11_000001_rename_ann_v3_submaster_label: the sub-master\'s pastpositions + open_strategies (every venue), its trade_logs rows (feed = submaster) and a strategies pause row under the old name. down() restores the old label. GuideTools (Grok) says the new name.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-sizing-tab',
    date: '2026-12-11',
    kind: 'new',
    area: 'Strategies',
    title: 'Strategies → Sizing: see when a coin\'s size changed and what each size earned',
    summary:
      'A new Sizing tab on the Strategies page. Pick a coin and see its result over time, with a dashed line at every size change an admin made, labelled with the old and new size and the date and time. A table lists every size the coin has had, with what it made in % and $, the win rate and the result per close. A teal line shows the same trades as if every entry had been one size you pick, so you can see what a bigger or smaller size would have made. Built because the RENDER drop on 13 Oct happened while its size was doubled from 60 to 120.',
    howItWorks: [
      'Choose the coin at the top. "Master account" shows the master alone; "Everyone" adds customers and the sub-master, each account counted by how much money it holds.',
      'Pick dates (this month, last month, or your own From / To) to see what the coin made in that window, overall and per strategy.',
      '"Size before vs size now" puts the last two sizes side by side: % and $ made, closes, win rate, days live and the result per close. "Per close" is the fair comparison when one size has been live much longer than the other.',
      'The teal "what if" line: pick 60, 75, 120 or type any size. Each trade is scaled by that size ÷ the size it was really opened at. Example: a trade opened at 120 that lost 2.6% reads −1.3% at 60. Loss or win steps are left out.',
      'A trade counts under the size it was opened at, even if the size changed before it closed.',
      'Size changes before 25 Oct come from the Signal Log, which recorded the size of every entry: those are dated by the first entry at the new size, marked "≈". From 25 Oct on, the change history gives the exact time and who made it.',
      'Percentages are the same as everywhere else on the platform (each day\'s % added, after fees).',
    ],
    technical: [
      'API: GET /admin/strategy-sizing (admin group, full admins only) → StrategySizingController → App\\Services\\Admin\\StrategySizing. No ticker = the coin list (assets + coins with closes, real-money close counts). With exchange + ticker + scope=master|all: changes (asset_changes created/updated/applied with base_size or max_increments; before the first asset_changes row, inferred from trade_logs entry details sizing.base_size / max_size), periods between changes, and every close with share = ReturnCalculator day_share (dailyReturns over all of the accounts\' trades and transfers, then the coin picked out), base_size and size_used (its own filled entries in trade_logs: same uni_id + side, after the previous close; streak_size counts as used). Sub-master closes before SUBMASTER_STRATEGIES_SINCE are left out, as on the Strategies page.',
      'Website: pages/admin/AdminStrategies now has tabs (?tab=sizing, hidden for collaborators); the old body moved to components/admin/strategies/StrategyListView. Sizing: components/admin/strategies/sizing/*, hooks/useSizingFilters (URL keys coin, who, strat, range, since, until, ifsize), math in lib/strategySizing (days rounded to 2 dp then added, like ReturnCalculator::period).',
      'Tests: tests/Feature/StrategySizingTest.php, OneReturnTest (the coin\'s shares add up to the same 1.98%), src/lib/strategySizing.test.ts.',
    ],
    links: [{ label: 'Strategies → Sizing', href: '/admin/strategies?tab=sizing' }],
  },
  {
    id: 'submaster-ann-v3',
    date: '2026-12-11',
    kind: 'new',
    area: 'Strategies',
    title: 'The sub-master also trades ANN Strategy V3 on BTC, ETH, BNB and RUNE, on its own card',
    summary:
      'QuantLab now sends a second strategy to the sub-master account (real money): ANN Strategy V3 on BTC, ETH, BNB and RUNE, with the settings it runs on Nexa since 10 Dec. Until now every sub-master trade was filed under "VWMA Reversion - QuantLab (Submaster)", whatever the signal said, so ANN trades would have been mixed into VWMA\'s results. ANN trades now carry "ANN Strategy V3 - QuantLab (Submaster)" and get their own card and their own on/off switch.',
    howItWorks: [
      'Only the sub-master receives these signals. The master and customers never do.',
      'BTC, ETH and BNB take long trades only. RUNE takes both longs and shorts. Each coin uses its usual size from Trading Assets, up to 3 entries.',
      'Example: QuantLab buys BTC for ANN. The sub-master opens about 0.005 BTC (around $240 at 25x), and the trade shows on Strategies under "ANN Strategy V3 - QuantLab (Submaster)", not under VWMA.',
      'Switching the ANN card off stops new ANN trades only. VWMA keeps trading, and the other way round. Closing is never blocked.',
    ],
    technical: [
      'Engine: hooks.submaster_strategy() replaces hooks.SUBMASTER_STRATEGY in routes/webhook._handle_webhook for feed = submaster. SUBMASTER_STRATEGIES maps the alert\'s strategy (strategy_key: lower case, spaces/_/- folded) to its label: "ann-strategy-v3" → "ANN Strategy V3 - QuantLab (Submaster)". A name that already is a label is kept; anything else (VWMA-Reversion, Manual-Test, none) still gets the VWMA label. Tests in tests/test_submaster_feed.py.',
      'QuantLab (lab.nexafamily.com): 4 rules "ANN Strategy V3 {SYM}USDT.P 15m - Pixel Alpha Sub-master" (ann_v3, Binance futures prices, 25x, alias "ANN Strategy V3"), the same params as the Nexa Main rules, posting to /binance_submaster_webhook with the sub-master secret reused from the VWMA rules.',
      'API: no logic change. AdminInsights groups sub-master closes by their stored name, so the new card appears with the first ANN close. GuideTools\' sub-master text names both strategies.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'asset-who-trades-it',
    date: '2026-12-10',
    kind: 'new',
    area: 'Trading assets',
    title: 'Choose who trades each coin: DEXE and SANTOS now trade for the sub-master only',
    summary:
      'Until now a coin was either on for everyone or off for everyone. Switching DEXE off for the master and customers (after it lost $98 for the master and $112 for customers on 7–8 Dec) also stopped the sub-master, which trades DEXE on its own signals. The same had happened to SANTOS since 23 Nov. Each coin now has a "Who trades it" choice: the master & customers, the sub-master, testers, or any mix. DEXE and SANTOS are set to the sub-master only.',
    howItWorks: [
      'Open a coin in Trading Assets (Edit). Under Trading, tick who may open trades on it. All three ticked is "everyone", which is what every other coin stays on.',
      'Example: DEXE set to "Sub-master only". When the sub-master\'s signal says "sell DEXE", the sub-master opens the trade. When the master\'s signal says "sell DEXE", nobody trades it, and the admin chat says so once a day.',
      'Closing is never blocked: anyone who still holds the coin closes it on the next exit signal.',
      'The coin\'s on/off switch still comes first: a coin that is off trades for no one.',
      'The card shows "Sub-master only" under the sizes, and every change is in the coin\'s Change history.',
    ],
    technical: [
      'API: assets.feeds JSON (migration 2026_12_10_000001), NULL = every feed; Asset::normalizeFeeds (WebhookPaths::FEEDS order, all three = NULL). PUT/POST /admin/assets take `feeds` (absent = unchanged, "" = everyone, CSV or list; unknown name or an empty list = 422). GET /engine/{x}/assets carries feeds; the trader catalog GET /assets hides coins the caller\'s feed (feedForRole) cannot trade. AssetHistory records feeds; the Grok assets tool shows trades_for_feeds.',
      'Engine: assets_api._asset_feeds (missing key = every feed; unknown names dropped, so a list naming none we know allows none) and feed_allowed(); _plan_exchange rejects an ENTRY on a feed not listed with asset_feed_off (exits untouched); once a day per venue + coin like asset_disabled; notify.reject_hint line. SignalHealth: asset_feed_off → asset_other_feeds (normal).',
      'Deploy order: engine first, then API, then website. An older engine ignores the list and would trade the coin for every feed.',
    ],
    links: [{ label: 'Trading Assets', href: '/admin/assets' }],
  },
  {
    id: 'bybit-closes-recorded',
    date: '2026-12-09',
    kind: 'fixed',
    area: 'Bybit',
    title: 'Bybit closed trades are recorded again, each with its own fees',
    summary:
      'Bybit names its orders with letters and numbers (for example "fd4300ae-7847-…"), but the bot expected plain numbers. Because of that, the bot never saved a Bybit closed trade from Bybit\'s own history, and the fees it read from Bybit were never linked to an order. Its own exits were saved as order "0", so a second exit on the same coin landed on top of the first: since Bybit was switched on, the database holds exactly one Bybit closed trade. Each Bybit order id is now turned into a fixed number, the same one everywhere, so every close is saved once and its fees are matched to it. Only the master\'s Bybit DEMO account trades there today, so no real money and no customer was affected. It had to be fixed before any customer trades on Bybit.',
    howItWorks: [
      'Every 3 minutes the bot reads the Bybit account\'s closed trades and fees, as it already does on Binance and MEXC. Each close is now saved with its price and profit, and a trade opened and closed from now on gets the exact fees Bybit charged.',
      'The first read after this change picks up the last 7 days of closes on the demo account (Bybit keeps 7 days for this). Those, and any trade opened before today, show an estimated fee: the fees Bybit reported for them were stored without their order.',
      'Closes on that demo account that the bot did not make are marked "Closed outside the bot", like on Binance. Expect about a week of them under Overview → Needs attention: another program has been trading the master\'s Bybit demo key since early December.',
    ],
    technical: [
      'bybit_api.order_number(): a numeric orderId passes through; any other id becomes the first 60 bits of its SHA-256 (stable, always a positive signed bigint, never 0). Used by BybitAdapter._success (the exit row), fetch_bybit_history.closed_pnl_rows and execution_receipts, so the close row, the poller row and the fill receipts join on one order_id. The adapter keeps number → UUID (bounded, module-level) so fill_summary_once still asks Bybit by the UUID.',
      'No schema change: {x}_pastpositions.order_id and exchange_fee_receipts.order_id stay bigint. Receipts stored before this carry order_id NULL and stay unmatched; bybit_pastpositions #11 (order 0, 7 Nov) is left as it is.',
    ],
    links: [{ label: 'Trading Positions', href: '/admin/positions' }],
  },
  {
    id: 'engine-waits-for-database',
    date: '2026-12-09',
    kind: 'fixed',
    area: 'Bot engine',
    title: 'After a server restart, the bot now waits for the database before it starts',
    summary:
      'When the server restarted on 9 Dec, the trading bot started about a second before the database. For the next 12 seconds it saw no accounts at all, so a signal in that moment would have traded nobody. The bot now starts only once the database and the website\'s API are ready.',
    howItWorks: [
      'Nothing changes day to day. This only matters when the whole server restarts: the database starts first, then the API, then the bot, which finds every account straight away.',
    ],
    technical: [
      'Engine unit: After=network-online.target mysql.service php8.3-fpm.service nginx.service (ordering only, no Wants=). Written by deploy-engine. The PHP unit name carries the version: update it with a PHP upgrade.',
    ],
    links: [{ label: 'Services', href: '/admin/services' }],
  },
  {
    id: 'server-updates-quiet-minute',
    date: '2026-12-09',
    kind: 'fixed',
    area: 'Services',
    title: 'Server security updates now install at a quiet minute, never on a signal',
    summary:
      'The server installs security updates by itself every morning, and briefly restarts the database, PHP and the trading engine to use them. Until now it picked a random time between 06:00 and 07:00 UTC. On 9 Dec that random time was 06:15, exactly when trading signals arrive, and the database refused connections for about 2 seconds. No signal came in that second, but nothing stopped one from coming. Updates now install at 06:05 UTC every day. In the last 30 days no signal arrived between :05 and :09 past the hour, and every update finished within 70 seconds. The server was also restarted once, at a quiet minute, to finish the update of 9 Dec (new Linux kernel and system libraries).',
    howItWorks: [
      'Signals arrive on the quarter hour (:00, :15, :30, :45). Updates now start at 06:05 UTC and are done by about 06:06, well before the 06:15 signals.',
      'Admin → Services → Shared server → "Automatic security updates" shows the time and the next run, for example "every day at 06:05 UTC … Next: 10 Dec 06:05 UTC". If the time ever goes back to random, that row turns amber.',
      'Nothing changes for customers. The updates still install every day: only the time is fixed.',
    ],
    technical: [
      'Drop-in /etc/systemd/system/apt-daily-upgrade.timer.d/pixel-alpha.conf: OnCalendar=*-*-* 06:05:00 UTC, RandomizedDelaySec=0, AccuracySec=1s (Persistent stays). Written by `deploy_sinegualcrypto.py pin-updates`, which `provision` now runs too. apt-daily.timer (download only, no restarts) is left alone.',
      'HostProbe::updateTimer reads `systemctl show apt-daily-upgrade.timer` (TimersCalendar, RandomizedDelayUSec, NextElapseUSecRealtime); ServiceBoard::updateSchedule turns a random delay into a warning. Tests in AdminServicesTest.',
    ],
    links: [{ label: 'Services', href: '/admin/services' }],
  },
  {
    id: 'services-page',
    date: '2026-12-09',
    kind: 'new',
    area: 'Services',
    title: 'Services: one page that says whether everything on the server is running',
    summary:
      'Admin → System Resources showed sample figures, not the real server. It is now Admin → Services, which reads the real server each time it opens. It lists every service in three groups: Pixel Alpha, Pixel Pay and the server they share. For each one it says whether it is running, since when, and what went wrong in the last 24 hours. Example: on 9 Dec at 06:15 UTC an automatic security update restarted the database, PHP and the trading engine for a few seconds. The page shows each of them "restarted by the automatic update", and says a server restart is still needed to finish that update.',
    howItWorks: [
      'Open Admin → System → Services. The top line says either "Everything is running" or how many problems there are. Green means running, amber means worth a look, red means a problem, and grey means there is nothing to judge (for example card payments, which only hear from Stripe when someone pays).',
      'Four tiles show the server itself: how busy the processor is (averaged over 5 minutes), memory, disk, and how many days since the server last restarted.',
      'Pixel Alpha: the trading engine, the last 24 hours of trading (signals, orders filled, problems), scheduled jobs, the USDT payment listener, card payments, invoicing, background jobs, high-risk alerts, errors from the website and from the engine (with the latest message), the website itself and the Telegram server reports. "Open" goes to the page that shows more.',
      'Pixel Pay is checked on its own: its website, its API and database, its payment-check jobs and its PHP workers. A Pixel Pay problem is never shown as a Pixel Alpha one.',
      'Shared server: web server, database, PHP, cron, firewall, certificate renewals, how many days each certificate has left, the last automatic security update (in plain words, for example "Linux kernel, C library") and whether the server needs a restart to finish one.',
      'The page refreshes itself every 30 seconds while it is open, and the Refresh button reads again at once. It only reads: nothing on it starts or stops anything. The engine\'s restart button stays on Bot Engine.',
    ],
    technical: [
      'GET /admin/services (admin group, full admins; collaborators 403), 15 s cache, `?fresh=1` skips it. App\\Services\\Admin\\ServiceBoard builds three groups from SystemStatus (the error bot\'s /status checks), SignalHealth::health(24) and App\\Services\\System\\HostProbe.',
      'HostProbe is read-only with fixed argv: `systemctl show` (unit state, ActiveEnterTimestamp, NRestarts), `journalctl -u <engine>` for ERROR/CRITICAL lines (www-data is already in systemd-journal), /proc (loadavg, meminfo, uptime), /var/log/apt/history.log (unattended-upgrade runs), /var/run/reboot-required(.pkgs), a TLS handshake to 127.0.0.1:443 per domain for the certificate date, and HTTPS GETs to our own sites resolved to 127.0.0.1 (pay.pixel-alpha.com/api/maintenance-status for Pixel Pay\'s API + DB). No new permission on the box. Pixel Pay\'s laravel.log is owned by its own user and deliberately not read.',
      'A unit started within 4 min after the last automatic update is labelled restarted_by "the automatic update". Log lines are cut before SQL/context JSON, with e-mails and request signatures masked (HostProbe::shortMessage). Off Linux (WAMP), every box check answers unknown: `services.board.host` (SERVICE_BOARD_HOST) overrides.',
      'Website: pages/admin/AdminServices.tsx + components/admin/services/{ServiceGroupCard,ResourceMeters}; polls with usePoll(30 s). The old AdminResources page (random CPU/RAM jitter, July sample logs) is deleted; /admin/resources redirects to /admin/services. Tests: AdminServicesTest (fake probe).',
    ],
    links: [{ label: 'Services', href: '/admin/services' }],
  },
  {
    id: 'analytics-two-columns-readable-charts',
    date: '2026-12-09',
    kind: 'improved',
    area: 'Performance Analytics',
    title: 'Performance Analytics: two columns, charts with values on their axes, explanations you can tap',
    summary:
      'The Performance Analytics page has a new layout and easier charts. No figure changed. Before the change we recorded every number on the page in 20 different views (after fees, before fees, a date range, one coin, each chart tab, the Period Return window), for a customer and for the admin view of one user. After the change every one of those numbers was still the same.',
    howItWorks: [
      'On a computer the page now has two columns. The charts are on the left: performance, day of the week, monthly, deposits and withdrawals, and the strategies. The figures are on the right: Total Return, the four small tiles, the portfolio, trade quality and risk lists, the coins and the open positions. On a phone everything is one column, in that order of importance, with Total Return first.',
      'The charts now show amounts on their side. The Cumulative chart reads "$0, $500, $1k…" and the Daily chart "−$50, $0, $50" beside the line, so you no longer have to hover over a point to know its size.',
      'The day-of-week and monthly charts now draw at the real width of the screen. On a phone the monthly chart shows the last 6 months, with a "Show all 12 months" button, where before 12 small bars squeezed together and their labels overlapped.',
      'Each metric with an ⓘ (Sharpe Ratio, Max Drawdown, Recovery Factor…) explains itself when you tap it, on a phone too. Before, the explanation only appeared when a mouse rested on it.',
      'Fixes found on the way: the ⋮ period menu on the performance chart now closes when you click elsewhere or press Escape. A coin stored under two spellings (LTCUSDT and LTC_USDT) is now one line in "Position Distribution by Asset", and every coin keeps its own colour even beyond six coins. The Period Return and transfers windows now keep the page behind them still and put the keyboard inside the window. The Master Account tab no longer says its figures are "before fees" when they are after fees.',
    ],
    technical: [
      'Presentation only: no API, service, type shape, URL param, hook dependency or calculation changed. Proof: `.claude/skills/screenshots/figures.mjs --compare` on /dashboard/analytics (user) and /admin/users/u-daniel?tab=analytics (admin), 20 states each, empty diff. Axis tick labels carry `data-axis` and are excluded from that check.',
      'AnalyticsView + AnalyticsSkeleton: grid `minmax(0,1.75fr) | minmax(320px,1fr)`, columns become `display: contents` below 1100px and order the cards with `order-N`. Capturable / Dimmable / in-place updates unchanged.',
      'New: lib/chartTicks.ts (niceTicks, symmetricTicks, fmtAxisMoney, tested), hooks/useElementWidth, hooks/useDialogFocus (scroll lock + focus in/out), components/analytics/CardHeader + InfoTip (portal, tap/hover/focus-visible, aria-describedby). MetricTile gains `layout="row"` and InfoTip instead of `title=`; it is also used by admin cards, which get the same tap tips and the DESIGN.md type sizes.',
      'lib/analyticsFigures.mergeByCoin (coinKey, cents) and lib/chart.distinctSeriesColors for PositionDistributionCard. PerformanceChartCard ⋮ menu: outside mousedown + Escape, role=menu/menuitemradio. Stale "before fees" / "compounded" comments corrected in types/analytics.ts, BarReadout, MonthlyBreakdownCard, PeriodReturnModal.',
    ],
    links: [{ label: 'Performance Analytics', href: '/dashboard/analytics' }],
  },
  {
    id: 'grok-knows-the-sub-master',
    date: '2026-12-08',
    kind: 'improved',
    area: 'AI Access',
    title: 'Grok can tell the sub-master apart from the master',
    summary:
      'Grok did not know the sub-master existed. It filed the sub-master under "staff", could not pick out its QuantLab signals, and still believed QuantLab fed the testers. Grok now knows the sub-master is a second house account trading its own QuantLab signals, and can answer questions about it on its own.',
    howItWorks: [
      'Ask "how did the sub-master do on QNT this month" or "compare the master and the sub-master on LTC": Grok can now pick the sub-master’s trades alone, and each coin’s results show the master, the sub-master and the customers side by side.',
      'Ask "which QuantLab signals came in yesterday": Grok can list the sub-master’s signals on their own. Without being asked, it still counts the main TradingView signals that the master and customers follow.',
      'Its read-me-first notes now say that "VWMA-Reversion" (the master’s) and "VWMA Reversion - QuantLab (Submaster)" are two different strategies that must never be added together. They also say that comparing the two accounts means comparing two signal sources, and that the sub-master is never billed and never counts toward a coin’s kill switch.',
      'The sub-master no longer appears when Grok is asked about "staff" (admins, developers, testers).',
    ],
    technical: [
      'Ai\\Tools\\Props::WHO adds `submaster` (closed_trades, accounts, users); Props::NOT_STAFF keeps it out of who=staff. TradeTools::ownerType → "submaster"; asset_performance gains a `submaster` column. SignalTools feed enum adds `submaster` (search_signals, signal_counts). GuideTools: sub-master + strategy words, feed rewritten (QuantLab left the test feed on 13 Nov), kill switch / streak / never_billed lines. Test: AiAccessTest::test_the_sub_master_is_told_apart_from_the_master_and_staff.',
    ],
    links: [{ label: 'AI Access', href: '/admin/ai-access' }],
  },
  {
    id: 'submaster-quantlab-own-name',
    date: '2026-12-08',
    kind: 'fixed',
    area: 'Strategies',
    title: 'The sub-master’s QuantLab trades are their own strategy again: "VWMA Reversion - QuantLab (Submaster)"',
    summary:
      'Since 27 November the sub-master’s trades were counted inside the master’s "VWMA-Reversion" card, because QuantLab sends them under that same name. They now have their own card, "VWMA Reversion - QuantLab (Submaster)", and the master’s card holds the master’s trades only. The old "SubMaster-v1" card is gone from the page too.',
    howItWorks: [
      'Our server now names every signal that reaches the sub-master by itself, whatever name QuantLab puts on it. Nothing needs changing on QuantLab’s side.',
      'Example: on 3 December both accounts closed QNT at 13:15. The master’s −$45.62 stays in "VWMA-Reversion". The sub-master’s −$5.15 is now in "VWMA Reversion - QuantLab (Submaster)" instead of being added to the master’s card.',
      'Each card’s Active / Paused switch now acts on its own account only. Pausing the master’s "VWMA-Reversion" no longer stops the sub-master, and pausing the sub-master’s card stops only the sub-master’s new entries. Open positions can still close either way.',
      'The sub-master’s QuantLab history since 20 November was renamed the same way: its closed trades, its open position and its rows in the Signal Log. No profit, fee, size or date changed.',
      'The sub-master’s first few trades (19–20 November) came from TradingView, before QuantLab took over, under the name "SubMaster-v1". They are no longer shown on the Strategies page. They are not deleted: they stay in the sub-master’s own trade history and in its P&L.',
    ],
    technical: [
      'Engine: hooks.SUBMASTER_STRATEGY; routes/webhook._handle_webhook replaces `strategy` with it for feed = submaster before dispatch, so strategy_paused, the open_strategies tag, the close and trade_logs.strategy all carry it (the manual console posts through the same path). Tests in tests/test_submaster_feed.py.',
      'API migration 2026_12_07_000001_label_submaster_quantlab_trades: sub-master accounts (every venue, soft-deleted included), closes since AdminInsights::SUBMASTER_STRATEGIES_SINCE and open tags named "VWMA-Reversion" or "VWMA-Reversion - QuantLab", plus trade_logs feed = submaster since then → the label. down() restores the 27 Nov state. The 27 Nov plan (QuantLab sending "VWMA-Reversion - QuantLab") is no longer needed.',
      'AdminInsights::SUBMASTER_STRATEGIES_SINCE moved 2026-11-20 03:48 → 04:00 UTC (last TradingView close 03:50:40, first QuantLab signal 04:15), so the `all` scope no longer carries the SubMaster-v1 closes. The migration’s SINCE follows it.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies?owner=submaster' }],
  },
  {
    id: 'strategy-page-chart-fixes',
    date: '2026-12-08',
    kind: 'fixed',
    area: 'Strategies',
    title: 'Strategy pages: one chip per coin, readable charts, a fuller Concentration card',
    summary:
      'Four small faults on the Strategies pages. A coin traded on both Binance and MEXC showed up twice in a strategy card’s "Exclude tickers". Loss amounts sat on top of the day names in Seasonality. Rolling Performance printed the same date several times. The Concentration card was half empty.',
    howItWorks: [
      '"Exclude tickers": LTC/USDT is one chip now, whichever exchange traded it, and clicking it leaves out both exchanges’ LTC trades. The same goes for the trader’s own strategy page.',
      'Seasonality and the asset bar chart: a red bar’s amount now sits under the bar with room to spare, never on the day or month name. On a phone the charts are drawn bigger instead of shrinking to a thin strip.',
      'Rolling Performance: each date appears once, under the point where it starts. When every point is on the same day it says so: "All on Nov 20".',
      'Concentration: a bar split by coin at the top, then a row per coin with its profit after fees, its share, how many trades it took and how many it won, plus one line explaining the %.',
    ],
    technical: [
      'computeStrategyStats: tickers and the exclude set are coinKey (strategyDetail + pages/StrategyDetail follow); chips print displaySymbol. Test in lib/strategyStats.test.ts.',
      'SignedBars: 42 units of bottom room when any value is negative; 360-wide drawing with h-auto below 560px. RollingCard: labels positioned per point, deduped by date. ConcentrationCard reads byAsset for trades/win rate/colour. HeatmapAssetsCard: mb on the wrapped month nav.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-page-cover-filter-tabs',
    date: '2026-12-08',
    kind: 'improved',
    area: 'Strategies',
    title: 'Strategy pages: a cover picture, filters in three tabs, and a calendar to pick any dates',
    summary:
      'The Strategies page and each strategy’s own page were a long wall of filters, and the only way to pick your own dates was to type them. The filters now sit in three tabs (Coins, Side & accounts, Dates), and the Dates tab has a calendar you click: first day, then last day. Each strategy’s page also opens with a cover: its name in plain words, a picture of its trading days, and a short sentence saying what it did.',
    howItWorks: [
      'Filters: three tabs. Each tab shows what is picked under its name ("All coins", "Both sides · all accounts", "Nov 3 – Nov 20"), so you can see the whole filter without opening every tab. A small dot marks a tab with something set.',
      'Coins: one sliding row with arrows instead of several lines of buttons. "All coins" is first; tap more coins to add them, tap one again to remove it.',
      'Dates: the quick choices (All time, Last 7 days, This month…) are still there. Below them, a calendar shows two months on a computer and one on a phone. Click the first day, then the last day. Click the same day twice to see a single day. Days with trades carry a green dot (a profit day) or a red dot (a loss day), so you can see which stretch is worth checking before you pick. A line above it says what the range holds, e.g. "Nov 3 – Nov 20, 2026 · 18 days · 18 trades · +$140.34 after fees".',
      'The cover on a strategy’s page: the name written plainly ("VWMA Reversion" instead of "VWMA-Reversion"), whether it is taking new trades (Active / Paused), and a sentence such as "From Oct 5 to Nov 20 it closed 23 trades and made $174.97 after exchange fees. 14 won and 9 lost. For every $1 it lost, it made $2.61." Four tiles under it: profit after fees, win rate, trades, and how much it made per $1 it lost.',
      'The picture is drawn from the strategy’s own results: one pixel candle per trading day, green for a profit day and red for a loss day. It always shows the whole strategy; the sentence and tiles follow your filters.',
      'Long is green and Short is red everywhere you pick a side, and every closed trade in the table now carries a LONG or SHORT tag beside its coin.',
    ],
    technical: [
      'components/ui/filters/DateRangeCalendar (pure month maths in lib/rangeCalendar, tests beside it) — reusable by any list on the filter kit. Days are UTC. AutoCarousel gained auto={false}. Segmented: an unpicked green/red option shows a soft tint of its colour.',
      'StrategyFilterBar: local tab state (not in the URL); the filters themselves are unchanged and still live in the URL. Calendar dots = lib/strategyFilters dayResults (every filter except the dates, P&L after fees).',
      'components/admin/strategy-detail/StrategyCover + lib/strategyCover (seeded pixel scene, last 26 trading days, a placeholder walk under 4 days). Fixed colours, never theme tokens — it is a picture, like the P&L card.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-calendar-opens-on-filter-month',
    date: '2026-12-07',
    kind: 'fixed',
    area: 'Strategies',
    title: 'A strategy’s calendar opens on the month you filtered to',
    summary:
      'On a strategy’s page, the "Heatmaps & Asset Performance" calendar always opened on the current month. Filter the page to "Last month" and it showed an empty December, while the coins beside it showed November’s results, so it looked stuck. It now opens on the month of the latest trade in the dates you chose.',
    howItWorks: [
      'Example: on 7 December, choose "Last month". The calendar now opens on November with its green and red days, matching the coin list beside it. The arrows still step back and forward a month at a time.',
      'Changing any filter (a coin, an account, the dates) re-opens the calendar on the latest month in the new selection, instead of jumping back to the current month.',
      'The coin panel and the "Best / worst days" strip now say "whole date range". They always covered every day in the filter, not just the month the calendar shows, and nothing said so before.',
    ],
    technical: [
      'lib/strategyStats calendarOpenMonth(daily, now): the month of the latest UTC day key in stats.daily, else now’s month. HeatmapAssetsCard seeds its month state from it; Next stops at max(that month, the reader’s current month). Pinned in lib/strategyStats.test.ts.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-day-list-master-first',
    date: '2026-12-07',
    kind: 'improved',
    area: 'Strategies',
    title: 'Strategy day list: master first, a link to that day’s signals, shorter sizes',
    summary:
      'Click a day on a strategy’s calendar: the master’s trade now comes first, with the customers who closed the same coin right under it. A new link at the bottom opens that day in the Signal Log. Sizes are shorter and name the coin ("8.5 LTC" instead of "8.5000"), on the customers’ own calendar too.',
    howItWorks: [
      'Example: on 20 November the master closed LTC long at 09:15, and Alex and Mia closed it a few seconds later. The list now reads Master, Alex, Mia for LTC, then the master’s SANTOS close with the customers who closed SANTOS. Who followed the master, and with what size, is a glance. A close that matches no master trade (another coin, side or exchange) is listed after them, in time order.',
      '"See this day’s signals" opens the Signal Log on the same UTC day. That is where you see why an account did not trade (stack full, a key problem, an unpaid invoice…). Only full admins see the link, because collaborators cannot open the Signal Log.',
      'Sizes drop the padded zeros and say which coin: "15.5 LTC", "2,100 SANTOS". Customers see the same on their own P&L calendar. On a phone, a long size and its time now go on two lines instead of running off the edge.',
    ],
    technical: [
      'lib/strategyStats masterFirst(trades): master closes by time, each followed by the closes with the same exchange + coinKey + side nearest to it in time (no 15-min cap: ordering only), then the rest by time; HeatmapAssetsCard toModalDay applies it. DayTradesModal: signalsHref prop (HeatmapAssetsCard passes /admin/trade-logs?date=custom&from=D&to=D when canSeeAdmin), size via lib/assetSizing fmtCoinSize (fmtQty 0–6 dp + baseCoin); the row\'s left side is flex-1 and the size/time pieces wrap. Pinned by lib/dayTradeOrder.test.ts.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'admin-date-filters-utc',
    date: '2026-12-07',
    kind: 'fixed',
    area: 'Admin pages',
    title: 'Every admin date filter counts the same days as its figures',
    summary:
      'The date buttons ("Today", "Last 7 days", "This month"…) on the Signal Log, Visitors, Activity, Customers vs Master and a customer\'s Positions tab now count UTC days, the same days the figures on those pages are counted in. Each one is labelled "(UTC)".',
    howItWorks: [
      'Every number on these pages is filed under UTC days, but the date buttons used your own computer\'s days. In Manila before 8:00 AM the two are a day apart. Example: at 7:00 AM on 1 December in Manila it is still 30 November in UTC, so "Today" asked for 1 December and showed an empty page, and "This month" already showed December.',
      'Now "Today" means the UTC day on every page, so it shows the same trades, signals and visits as the P&L calendar and the rest of the admin. The Strategies pages already worked this way since this morning.',
      'Times inside the lists are still shown in your own time, so a trade at 7:00 AM Manila on 1 December is listed under 30 November (UTC). The "(UTC)" label on each filter is there to make that clear.',
    ],
    technical: [
      'lib/dateRange rangeFor is UTC-only (the { utc } option and the local calendar are gone; utcToday() added). Callers: useTradeLogFilters, useVisitorFilters, AdminActivity, AdminVsMaster (open "to" = utcToday, was localIsoDate), UserPositionsTab, strategyFilters. DateRangeFilter lost its utc prop. FilterGroup labels say "(UTC)". The APIs already read from/to as UTC days (MasterComparison, ActivityFeed, VisitorStats, AdminTradeLogController, tradeScope). Pinned by lib/dateRange.test.ts.',
    ],
    links: [
      { label: 'Signal Log', href: '/admin/trade-logs' },
      { label: 'Customers vs master', href: '/admin/vs-master' },
      { label: 'Visitors', href: '/admin/visitors' },
      { label: 'Activity', href: '/admin/activity' },
    ],
  },
  {
    id: 'strategy-dates-utc-trade-sizes',
    date: '2026-12-07',
    kind: 'improved',
    area: 'Strategies',
    title: 'Strategy date filter uses UTC days; trade sizes in the day list',
    summary:
      'On the Strategies pages, the date filter ("This month", "Last 7 days", a custom range…) now counts UTC days, the same days as the P&L calendar. The list that opens when you click a calendar day now also shows how big each trade was.',
    howItWorks: [
      'Before, the date filter used your own computer\'s days while the calendar used UTC days, so near midnight the two could disagree. Example: in Manila at 6:00 AM on 2 December it is still 1 December in UTC. "Today" used to mean 2 December and left out the trades the calendar showed for 1 December. Now "Today" means 1 December UTC on both.',
      'The filter is now labelled "Dates (UTC)", so it is clear which day a date means.',
      'In the day list, each trade now starts with its size and the close time, for example "10 @ Dec 1, 03:00 AM" (10 coins). This makes it easy to compare the master\'s size with a customer\'s on the same close.',
    ],
    technical: [
      'lib/dateRange rangeFor(preset, custom, now, { utc }) — UTC calendar option; DateRangeFilter takes utc (seeds Custom from the UTC window). lib/strategyFilters closedDay = utcDay and filterStrategyTrades passes utc: true; StrategyFilterBar labels "Dates (UTC)". API: AdminInsights::strategyTrades adds position_amt (abs, coins); DetailTrade.size → DayTradesModal position_amt.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-calendar-day-trades',
    date: '2026-12-07',
    kind: 'improved',
    area: 'Strategies',
    title: 'Click a day on a strategy\'s P&L calendar to see that day\'s trades',
    summary:
      'On a strategy\'s page (Admin → Strategies → open a strategy), each day on the "Daily P&L Heatmap" can now be clicked. It opens the same trade list the customers get from their own dashboard calendar: every trade closed that day, with whose account it was. The calendar also now files each trade under the right day.',
    howItWorks: [
      'Click a coloured day. The list shows the day\'s total after fees, the total before fees, the exchange fees, and each trade: coin, long or short, whose account (the master\'s is marked "Master"), the exchange when it is not Binance, the close time and the P&L after fees. A busy day is shown 5 trades at a time.',
      'Days are UTC days, like every other P&L calendar on the site, and the close times in the list are in UTC too, so a trade always sits under the day it counts toward.',
      'Fixed on the way: the calendar used to move early-morning trades to the day before. Example: in Manila, a trade closed at 3:00 AM UTC on 1 December showed under 30 November. It now shows under 1 December. The best / worst weekday row was already right and has not changed.',
      'The calendar follows the page\'s filters (coins, exchange, side, accounts, dates), so the list shows exactly the trades behind the coloured day.',
    ],
    technical: [
      'lib/strategyStats utcDay (parseUtc → UTC date); computeStrategyDetail keys daily by it and DetailTrade carries day, side, exchange, fee. HeatmapAssetsCard groups stats.trades by day and opens components/dashboard/DayTradesModal (now generic: position_amt nullable, optional name / owner_role, utcTimes).',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'transfers-to-the-cent-untagged-engine-check',
    date: '2026-12-05',
    kind: 'fixed',
    area: 'Performance Analytics',
    title: 'Transfer totals add up to the cent, "Untagged" on the Positions page, engine check moved',
    summary:
      'Three small fixes. Deposits, withdrawals and the net flow now always add up to the cent, and match the Date Range card. The customers\' Positions page says "Untagged" for a trade with no strategy, like every other screen. The automatic "is the bot engine answering?" check now runs every 5 minutes instead of every 2, so the server never starts three background jobs in the same minute.',
    howItWorks: [
      'Transfers: exchanges record amounts with more decimals than cents. Each total used to be rounded on its own, so a page could show $30,035.45 deposited and $22,157.73 withdrawn but a net flow of $7,877.71, while the Date Range card said $7,877.72. Now each transfer is rounded to the cent once, as the transfer list shows it, and every total adds those up, so all of them read $7,877.72.',
      'Positions page: a trade with no strategy said "Manual" there and "Untagged" everywhere else, and a trade with an empty strategy showed a blank line in the strategy filter. Both now say "Untagged".',
      'Engine check: it runs at :01, :06, :11 and so on. If the engine stops answering on two checks in a row, the high-risk email now goes out within 5 to 10 minutes (it was 2 to 4). The Telegram server watch and the error bot still notice a stopped engine sooner.',
    ],
    technical: [
      'UserStatsService::transferCents (round once to 2 dp, integer cents); flowsByDay sums cents; AnalyticsController deposits / withdrawals / net_flow / baseline from cents; PerformanceChartCard sums daily_flows in cents.',
      'positions/adapters toClosedTrade uses tradeScope.strategyKey.',
      'routes/console.php engine:watch 1-59/2 → 1-59/5 (still its own process: in-process it segfaulted PHP on Windows on an unreachable engine). ScheduleSpreadTest checks a whole day, ignores Schedule::call (the heartbeat boots no process) and pins engine:watch.',
    ],
  },
  {
    id: 'analytics-audit-fixes',
    date: '2026-12-05',
    kind: 'fixed',
    area: 'Performance Analytics',
    title: 'Performance Analytics: eight wrong figures corrected, and every filter now works and is remembered',
    summary:
      'We checked Performance Analytics against a copy of the live data and fixed what was wrong. Demo (play) money no longer mixes into a real account\'s figures, the risk figures use the same daily % as every other screen, trades that ended at exactly $0 are counted, and coin transfers (like BNB) are no longer read as dollars. The exchange buttons at the top of the page, the Transfers tab and Strategy Analysis now follow the filters, and the filters stay put after a reload.',
    howItWorks: [
      'Demo money: on "All", an account on an exchange\'s demo network is left out when the person also has real money. Before, a play-money balance of about $100,000 could be added to a real $10,000, so Current Capital and every % looked wrong. Pick that exchange at the top to see the demo account on its own. This applies to the dashboard, the calendar and the admin\'s view of a user too.',
      'Risk figures: Sharpe, Sortino and Volatility are now worked out from the same daily % as the calendar and Total Return. A big deposit or withdrawal no longer moves them. The dashboard\'s Sharpe uses the same formula.',
      'Recovery Factor is now closed profit divided by the biggest closed drop. It used to mix in open trades.',
      'Total Trades counts every closed trade, including ones that closed at exactly $0 (they show as "at $0" beside wins and losses).',
      'Coin transfers: a transfer of BNB or MX (for example a fee top-up) is listed in its own coin and is no longer counted as dollars in deposits, the balance or the daily %.',
      'Cumulative P&L chart now starts at $0 and shows profit since the first day, with a dashed $0 line. Before, it started at a balance that ignored later deposits, so the line was never a real balance.',
      'Date Range card: when the range ends today, the balance is the one the exchange reports. Anything the trades and transfers cannot explain (funding, small fees) shows on its own "Other changes" line, so the sum adds up.',
      'Monthly chart shows the last 12 months, so January no longer starts from an empty chart.',
      'The coin donut shows every coin, not only the top 12.',
      'The exchange buttons at the top of the page and the exchange chips in the Filters card are now one setting. Before, the top buttons changed nothing on this page.',
      'The Transfers tab and the Strategy Analysis card follow the page dates and filters. Example: with November picked, Strategy Analysis lists November\'s trades, not every trade ever.',
      'Trades with no strategy say "Untagged" everywhere (some places said "Manual").',
      'The Daily P&L chart says when it only shows the last 30 days ("Last 30 of 149 days").',
      'Every filter (dates, coins, strategies, include/exclude) is kept in the page address. A reload, Back, or a link sent to a colleague opens the same view.',
    ],
    technical: [
      'UserStatsService::displayAccounts → realMoneyFirst (demo dropped when any demo = 0 account is in scope). ReturnCalculator::ratios(daily pcts): sample sd, downside deviation, √252; AnalyticsController::risk and the dashboard summary Sharpe use it (sharpeFromCurve removed).',
      'UserStatsService::isDollarTransfer (USDT/USDC/USD/FDUSD/BUSD or blank) gates flowsByDay, baseline and flows; quality.trades / quality.even; by_symbol no longer sliced to 12.',
      'AnalyticsView: useUrlFilters keys venue, since, until, coins (","), coinMode, strats ("|"), stratMode; the trader page passes exchange/onExchangeChange from ExchangeFilterContext. StrategyAnalysisCard takes scope and fetches past positions per exchange.',
    ],
  },
  {
    id: 'entry-confirmed-after-slow-reply',
    date: '2026-12-04',
    kind: 'fixed',
    area: 'Signal Log',
    title: 'When Binance is slow to answer, the bot checks whether a trade went through before calling it failed',
    summary:
      'If Binance does not reply to a buy or sell in time, the bot now asks Binance about that exact order before deciding. A trade that did go through is recorded as a normal trade, with a "Confirmed after a slow reply" label in the Signal Log, instead of a failure. The admin chat no longer says "order not placed" when that is not known.',
    howItWorks: [
      'Example: on 3 December at 12:15 UTC, a RENDER buy for one customer got no reply from Binance within 15 seconds. The Signal Log said "failed" and the admin chat said "ENTRY REJECTED — order not placed". But the trade had gone through: an hour later the bot closed two buys on that account, the same as everyone else.',
      'Now every buy or sell gets its own reference number. If Binance does not answer, the bot waits a few seconds and asks Binance about that number (up to 3 times, about 12 seconds in all).',
      'Binance has the trade: it counts as a normal fill, with its real price, and the Signal Log shows "Confirmed after a slow reply".',
      'Binance has no such order: it stays failed, and the message says "the order was NOT placed".',
      'Binance cannot be reached even for the check: it stays failed, and the message says to look at the account on Binance, because nobody can know yet.',
      'The bot never sends the order a second time on its own. Doing that blind could open two trades from one signal.',
      'Binance only for now. MEXC and Bybit work as before.',
    ],
    technical: [
      'trading_handler.handle_entry sends newClientOrderId (pa-e-<24 hex>); on a transient failure (not a rate-limit backoff) with ORDER_LOOKUP, confirm_entry GETs /fapi/v1/order?origClientOrderId= (weight 1) ENTRY_CONFIRM_ATTEMPTS × (ENTRY_CONFIRM_SECONDS × attempt). -2013 (BinanceAPI.last_read_code) = not placed; a failed read = unknown.',
      'Landed → the webhook fill path (position upsert, open-strategies tag with entry_balance), detail confirmed_late + late_error; a partial fill records the executed qty (sizing.quantity_filled). Not landed → detail entry_check not_placed | unknown, text appended to the error. Admin alert header "ENTRY FAILED".',
    ],
  },
  {
    id: 'user-trades-utc-times',
    date: '2026-12-02',
    kind: 'fixed',
    area: 'User Management',
    title: 'A user\'s trade list shows close times in UTC, the same days the date filters use',
    summary:
      'On a user\'s Positions tab and in "Trades in this view", the close time is now shown in UTC. The date filters (like every daily figure on the site) count days in UTC, but the list showed your own time zone, so a trade could appear under one date and be filtered under another.',
    howItWorks: [
      'Example: a trade closed at 4:15 PM UTC on 31 October. In Manila that is 12:15 AM on 1 November, so the list used to say "Nov 1" while the trade sat in an "Oct 1 – Oct 31" filter. It now says "Oct 31, 04:15 PM" under the column "Closed At (UTC)".',
      'A trade with no strategy now reads "Untagged" in the list, the same word the strategy filter and Performance Analytics use (it said "Manual").',
      'The note under the list now says "matching their exchange account" on the admin page, not "your".',
      'The customers\' own Positions page is unchanged.',
    ],
    technical: [
      'lib/format fmtDateTimeUtc (timeZone UTC); admin user-detail adapters.toClosedRow uses it and strategyKey; ClosedPositionsTable takes whose ("your" | "their") and closedAtLabel, defaults unchanged for the trader page.',
    ],
  },
  {
    id: 'user-trades-and-one-date-range',
    date: '2026-12-02',
    kind: 'improved',
    area: 'User Management',
    title: 'A user\'s trades are listed under their Performance Analytics, and the page has one set of dates',
    summary:
      'On a user\'s profile, Performance Analytics now ends with "Trades in this view": the open positions and closed trades behind the figures above, following the same filters. The Positions tab gets filters too (coin, strategy, dates). And the dates in the chart\'s "Date Range" box now filter the whole page. Before, they changed only that box, so the cards below seemed to ignore them.',
    howItWorks: [
      'Example: on Performance Analytics, set the dates to 1–30 November and pick LTC under Tickers. Every card shows November\'s LTC figures, and "Trades in this view" at the bottom lists exactly those LTC trades.',
      'The "Date Range" box and the Filters box at the top show the same dates. Change either one (typing a date, "Quick ranges" or "Between transfers") and every card follows. The ✕ clears them back to all time.',
      'An empty date box now says what it means ("From the start", "Up to today"). Safari used to show today\'s date in grey there, which looked like a filter that was set when it was not.',
      'The date change is on the customers\' own Performance Analytics page as well. The trades list is admin-only.',
      'Positions tab: filter by coin, strategy and the day a trade closed. The bar at the top counts the trades shown and their profit after fees, and the filters stay in the link, so a copied link opens on the same trades.',
      'Dates and strategy narrow closed trades. Open positions follow the exchange and coin only: they have not closed yet, and get a strategy only when they do.',
      'Under Performance Analytics the list shows the accounts that are still connected, because the figures count only those. If a disconnected account traded in that view, a line says so; the Positions tab lists those trades too.',
    ],
    technical: [
      'PerformanceChartCard: from/to/onRangeChange props from AnalyticsView (no local dates; empty = first day of daily_capital/daily_flows … today; "All time" preset clears). components/ui/OpenDateInput (empty-label overlay) in both. lib/tradeScope mirrors AnalyticsController\'s filters (UTC close day, trimmed symbol, Untagged strategy). UserTradesCard shared by UserPositionsTab (useUrlFilters coin/strategy/date/from/to) and UserAnalyticsTrades (AnalyticsView renderTrades; GET /admin/users/{id}/positions once, connected accounts only). Full admins only (positions read is admin-only). Frontend only.',
    ],
  },
  {
    id: 'new-version-prompt',
    date: '2026-12-01',
    kind: 'new',
    area: 'Website',
    title: 'The site says when a new version is out, with a "Reload now" button',
    summary:
      'A browser tab left open keeps running the version of the site it opened with, so after an update it can show old figures (on 1 Dec an open tab still showed the Total Return from before the fix). Now an open tab notices the update and asks to reload.',
    howItWorks: [
      'Every 5 minutes, and each time you come back to the tab, the page checks whether the site has been updated since it was opened.',
      'If it has, a box says "A new version of Pixel Alpha is ready" with "Reload now" and "Later". "Later" hides it for 15 minutes, because reloading loses anything typed and not saved yet; it keeps coming back until the page is reloaded.',
      'It starts working from the next update after this one: a tab opened before this version does not have the check yet.',
    ],
    technical: [
      'lib/appVersion (entry bundle /assets/index-<hash>.js read off index.html), hooks/useNewVersion (fetch /index.html?v=… no-store every 5 min + on focus/visibility, production builds only, stops once seen; snooze 15 min), components/ui/NewVersionPrompt (ConfirmModal), mounted in App. index.html is already served no-cache by nginx.',
    ],
  },
  {
    id: 'max-drawdown-on-the-return',
    date: '2026-12-01',
    kind: 'improved',
    area: 'Performance',
    title: 'Max drawdown is measured on the same return as Total Return; admin calendars follow the fee switch',
    summary:
      'Every "Max drawdown %" (dashboard, Performance Analytics, Positions, Asset Performance) is now the biggest drop of the account\'s return from its high, in the same percentage points as Total Return beside it. Before, each screen divided a dollar drop by a different balance, one of them today\'s.',
    howItWorks: [
      'Example: days of +3%, −1%, −2%, +5%. The return adds up to 3%, 2%, 0%, 5%. The biggest drop from a high is 3 points (from 3% down to 0%), so Max drawdown reads 3%.',
      'Deposits and withdrawals can no longer move it, because nothing is divided by a balance.',
      'Asset Performance shows each coin\'s own drawdown on the coin\'s return. Admin → Trading Positions, which adds up everyone\'s trades, shows the drawdown in dollars only: a % of several people\'s money together describes nobody.',
      'The P&L calendars in the admin pages (a user\'s profile, the master card, the platform view) now follow the "Profit shown: After fees / Before fees" switch, like the customer\'s own calendar. Hover a day for both.',
    ],
    technical: [
      'ReturnCalculator::maxDrawdown (running sum of the days\' % / a coin\'s trade day shares, peak to trough, % points) feeds summary metrics.max_drawdown(_net) (negative), Analytics risk.max_drawdown_pct (positive, over the days in view), asset-performance max_drawdown_pct (both bases); lib/periodReturn.maxDrawdownOfPcts mirrors it for the filtered Positions cards. UserStatsService::maxDrawdownPct removed. AdminInsights strategy compare: return_pct (P&L over today\'s balance, never shown) removed. AdminPnlCalendar reads total/pct vs total_gross/pct_gross from useFeeBasis.',
    ],
    links: [{ label: 'Performance Analytics', href: '/dashboard/analytics' }],
  },
  {
    id: 'one-return-percent-everywhere',
    date: '2026-12-01',
    kind: 'improved',
    area: 'Performance',
    title: 'One return % on every screen: each day\'s % added up, in UTC days',
    summary:
      'Every return % on the platform is now worked out the same way, so the same account and month show the same number everywhere: the P&L calendar, Performance Analytics, the dashboard, Monthly earnings, Customer profit, Customers vs Master, the P&L card, the home page and the Telegram recaps. Before, the master\'s November read three different ways on three screens.',
    howItWorks: [
      'How it is worked out: each closed trade\'s profit after fees, divided by the balance the bot sized that trade on. A day\'s % is its trades added up. A week, a month or a year is its days added up.',
      'Example: a $20,000 account makes 1% (+$200). On day 10, $8,000 is withdrawn. The next trade makes 1% on the $12,000 left (+$120). The month reads +2.00% everywhere. Before, Monthly earnings said +2.18% (the average balance), the old Total Return card +2.67% (the withdrawal shrank what it divided by) and Telegram +2.01% plus Manila-day differences.',
      'Taking money out makes later trades smaller in dollars, but never changes a %.',
      'The one catch, accepted on purpose: in a month with a big deposit or withdrawal the % can point the other way from the dollars. Example: lose 1% on $20,000 (−$200), then make 1% on $12,000 (+$120): the % reads 0.00% and the dollars −$80. The dollars are always shown beside the %, and Monthly earnings explains it when you hover the %.',
      'Every day is a UTC day now, including the home page and the Telegram recaps. The recaps post at 00:15 UTC (08:15 in Manila) for the whole day that just ended: the daily every day, the weekly on Saturday (Saturday to Friday), the monthly on the 1st (the whole previous month).',
      'The home page\'s track record was recalculated this way over its whole history, so its total changed. Telegram posts already sent stay as they were.',
      'Gone, because they were a second way of measuring: the "Return on Deposit" back of the Total Return card, Monthly earnings\' average balance, and the "% of deposits" under the dashboard and Positions figures. The dashboard and Positions now show the closed trades\' return next to Realized P&L; open positions have no closed-trade %, so Unrealized and Total show dollars only. Each closed trade shows what it added to its day\'s %.',
    ],
    technical: [
      'API: App\\Services\\Returns\\ReturnCalculator (days + period) is the only place a return % is computed. Trade % = pnl_net ÷ entry_balance, else its account\'s capitalWalk start that UTC day; a day = Σ trades; several accounts = each account\'s day weighted by its balance that day (idle accounts count); period = Σ days (2 dp per day). UserStatsService::dailyReturns delegates to it (transactions now carry api_key); MonthlyEarnings, MasterComparison, AdminInsights::customerProfit, the platform calendar, PublicStatsController (UTC, cumulative = running sum, total_pnl_pct = Σ, cache key v2; roc / return_on_capital_pct removed), CreativeFacts (Σ, UTC), the dashboard/admin summaries (`returns` {daily, weekly, monthly, all}; pct_base removed), past-position lists (`pct` = the trade\'s day share) and asset performance (`return_pct`) all read it. Analytics: total_return_pct and return_on_deposit removed; daily_pct_filtered via ReturnCalculator $keep. Test: OneReturnTest reads one customer and the master off every screen.',
      'Engine: reports.py windows end on the day before the firing day, summarize adds (2 dp), the daily no longer sums the channel\'s close lines (published_closes removed), the win card curve is a running sum; schedule REPORT_TIMEZONE=UTC, daily 00:15, weekly sat 00:15, monthly 1 00:15 (mirrored by sync-engine-env). The close message divides by the trade\'s entry_balance.',
      'Website: the browser never divides — periodReturn only adds the API\'s days (no fallback, no compounded figure); TotalReturnCard replaces ReturnFlipCard; pnlCard and trackRecord add instead of chaining.',
    ],
    links: [
      { label: 'Monthly earnings', href: '/admin/monthly-earnings' },
      { label: 'Performance Analytics', href: '/dashboard/analytics' },
    ],
  },
  {
    id: 'monthly-earnings-average-balance',
    date: '2026-12-01',
    kind: 'improved',
    area: 'Customers',
    title: 'Monthly earnings: the % now always goes the same way as the profit, plus a CSV download',
    summary:
      'Each month\'s % on Monthly earnings is now the month\'s profit divided by the account\'s average balance that month. A month that lost money always shows a minus %, and the average balance is printed in the cell so anyone can check the division. A "Download CSV" button sits next to "Download Excel".',
    howItWorks: [
      'Example: an account makes +$500 on $10,000 in the first 4 days (+5%). Then $5,000 is deposited, and it loses $600 over the rest of the month on about $15,500 (−3.9%). The month lost $100, but the old %, which added up each day\'s %, read +1.1%. Now it reads −$100 ÷ about $14,500 average balance = −0.69%.',
      'The average balance takes every day of the month from the account\'s first trade or deposit, using the balance each day started with. Days with nothing in the account are left out, so withdrawing everything cannot make the % look bigger.',
      'Deposits and withdrawals are still never profit or loss: they change the average balance, not the profit.',
      'Hover a % to see the division, e.g. "−$100.00 ÷ $14,500.00 average balance = −0.69%". The Total column is the profit since the start over the average balance since the start.',
      'Only this table changed. The P&L calendar and Period Return keep their daily % (each day on that day\'s balance), so in a month when a lot of money moved they can differ from this table.',
      'The CSV has one line per user per month, before and after fees side by side, for sorting or pivot tables. The Excel file gained an "Average balance" sheet.',
    ],
    technical: [
      'MonthlyEarnings: per owner, capitalWalk start/end → dayBalances (every UTC day first → today or the last deleted_at, start of day or the carried close, ≤ 0 dropped) → avg_balance per month and overall; pct = round(pnl, 2) ÷ avg × 100. The old daily-% sum and sum() are gone. lib/csv.ts (CRLF, BOM, formula-like text prefixed with an apostrophe); earningsCsv; pctWorking for the hover.',
    ],
    links: [{ label: 'Monthly earnings', href: '/admin/monthly-earnings' }],
  },
  {
    id: 'monthly-earnings-excel',
    date: '2026-11-30',
    kind: 'improved',
    area: 'Customers',
    title: 'Monthly earnings: download the table as an Excel file',
    summary:
      'A "Download Excel" button on Monthly earnings saves the table exactly as it is on screen — the same users, exchange and after / before fees choice — as an Excel file that opens in Excel, Google Sheets or Numbers.',
    howItWorks: [
      'Three sheets: Earnings (each user\'s profit and return % per month, oldest month first, then the total), Trades (trades per month) and Notes (how each figure is worked out).',
      'Money and % cells are real numbers, green when up and red when down, so they can be added up or charted in Excel; the months where the dollars and the % point different ways are yellow, like on the page.',
      'The file is made in the browser from what the page already shows; nothing extra is asked of the server.',
    ],
    technical: [
      'lib/xlsx.ts: a dependency-free .xlsx writer (inline strings, fixed styles with coloured number formats, merges, frozen panes, column widths) in a STORED zip with CRC-32; lib/monthlyEarnings.earningsWorkbook builds the three sheets from the filtered rows on the current FeeBasis. Checked by loading the output with openpyxl (warnings as errors).',
    ],
    links: [{ label: 'Monthly earnings', href: '/admin/monthly-earnings' }],
  },
  {
    id: 'monthly-earnings-page',
    date: '2026-11-30',
    kind: 'new',
    area: 'Customers',
    title: 'Monthly earnings: every user, every month since the start',
    summary:
      'A new page, Admin → Customers → Monthly earnings, shows what every user made each month since they started trading: the master, the sub-master and every customer, one row each, with the newest month first. Each cell shows the month\'s profit in dollars, the month\'s return % and the number of trades. A total column adds the months up, and a last row adds up all customers\' dollars.',
    howItWorks: [
      'The "Profit shown" switch at the top flips every cell between after fees (the default) and before fees; hovering a dollar figure shows both and the fees.',
      'The % is the same figure as each user\'s P&L calendar: every trade\'s profit over the balance the account had when it opened, added up over the month. Deposits and withdrawals never count as profit or loss.',
      'A tinted cell is a month where the dollars and the % point different ways, because a lot of money was added or withdrawn that month. Example: a month that lost $124 can still read +0.95%, when the wins came on a smaller balance than the losses.',
      'Filter by exchange, show only customers or only the master and sub-master, or search a name. Clicking a name opens that user\'s analytics.',
      'Real-money accounts only; disconnected accounts are kept, since their history is still theirs. Only full admins can open it.',
    ],
    technical: [
      'GET /admin/insights/monthly-earnings?exchange= (admin group, cached 60 s) → App\\Services\\Admin\\MonthlyEarnings: per owner (master, submaster, customers; AdminInsights account lists) UserStatsService::dailyReturns grouped by UTC month; customers_total is dollars only. Page /admin/monthly-earnings (pages/admin/AdminMonthlyEarnings.tsx, components/admin/monthly-earnings/EarningsTable.tsx, lib/monthlyEarnings.ts). Test: AdminMonthlyEarningsTest.',
    ],
    links: [{ label: 'Monthly earnings', href: '/admin/monthly-earnings' }],
  },
  {
    id: 'trade-percent-on-entry-balance',
    date: '2026-11-30',
    kind: 'improved',
    area: 'Performance Analytics',
    title: 'Each trade\'s % is measured on the balance the account had when it opened',
    summary:
      'Until now a day\'s % was that day\'s profit over the balance the day started with. Dima asked for the balance at the moment each trade opened instead, because that is the money the bot sized the trade on. The bot now saves that balance with every trade, and the % of a trade is its profit over it. Most days nothing changes, because the two balances are almost the same; a day where money was moved while a trade was open now reads correctly.',
    howItWorks: [
      'Example: a trade opened on $17,000 makes $85, and $8,000 is withdrawn before it closes. It now counts as +0.50% (85 ÷ 17,000), not +0.93% (85 ÷ the $9,170 left that morning).',
      'A position built from 2 or 3 entries uses the average of their balances, weighted by size.',
      'Older trades got their opening balance from the signal log. Trades with no record keep the balance the day started with.',
      'It applies where one account\'s money is in view: a customer, or the master on one exchange. Views that pool several accounts (all exchanges together, the whole platform) keep the pooled balance.',
      'The P&L calendar, Total Return, Period Return, Customer profit and Customers vs Master all use it. Invoices and the public track record are not affected.',
    ],
    technical: [
      'Engine: every filled entry posts entry_balance / entry_qty / entry_first on its open-strategies tag (size-weighted average kept by the API; entry_first restarts it); every exit reads the tag and posts entry_balance with the close. API: {x}_pastpositions.entry_balance + open_strategies.entry_balance/entry_qty (migration 2026_11_30_000001); UserStatsService::dayPercents / tradeBase / singleCapital; MasterComparison shares on the same base; analytics daily_pct_filtered for chip views; positions:backfill-entry-balance from trade_logs sizing.balance.',
    ],
    links: [{ label: 'Performance Analytics', href: '/dashboard/analytics' }],
  },
  {
    id: 'orders-leave-together',
    date: '2026-11-30',
    kind: 'improved',
    area: 'Trading bot',
    title: 'Every account\'s order now reaches Binance at the same moment, the master still first',
    summary:
      'On each signal the bot sends every account\'s order at once, the master first. But it only kept two lines to Binance open, so from the third account on each order first had to open its own line. In November those customers\' orders arrived about 0.13 to 0.16 seconds after the master\'s and closed at slightly worse prices (about 0.04% to 0.06%). The bot now keeps a ready line for every account, so all orders leave together.',
    howItWorks: [
      'Every 20 seconds the bot checks in with Binance on enough lines for every account (two each, plus two spare, for when two coins signal at the same time). This uses a free "are you there" call that needs no keys and barely touches Binance\'s limits.',
      'The master stays first in line, on purpose.',
      'Some difference stays: all our accounts trade in the same market at the same moment, and the master\'s larger order moves the price first on smaller coins like SANTOS.',
    ],
    technical: [
      'trading-flask/binance_abcd/warm_pool: a daemon thread (not RUN_POLLERS-gated) fires accounts × WARM_PER_ACCOUNT + WARM_EXTRA GET /fapi/v1/ping (weight 1) per Binance host every WARM_INTERVAL_SECONDS (20), released together through a threading.Barrier so each needs its own pooled connection; skipped during rate-limit backoff; /health → warm_connections. Prod held 2 established connections to fapi.binance.com before this.',
    ],
  },
  {
    id: 'total-return-daily-percent',
    date: '2026-11-30',
    kind: 'fixed',
    area: 'Performance Analytics',
    title: 'Total Return no longer jumps after a withdrawal',
    summary:
      'The "Total Return" card divided the period\'s profit by all money ever deposited minus all money ever withdrawn. After a withdrawal that number shrinks, so the percentage shot up: the master\'s November read +5.0% while the account grew about 1.7%, and a customer who took all his money out read +594%. The card now uses the same figure as the Date Range tile, the P&L calendar and Admin → Customers "Customer profit": each day\'s profit over the balance that day started with, added up.',
    howItWorks: [
      'Example, the master in November: started with $16,879, made $282.76 after fees, and $8,000 was withdrawn on 20 Nov. Days up to 20 Nov count on about $17,000, days after on about $9,200. The card now reads +1.70% after fees (+2.35% before), the same as "Customer profit".',
      'Deposits and withdrawals are never profit or loss. A deposit counts from the day it arrives, before that day\'s trades. A withdrawal counts after that day\'s trades, because those trades were sized on the money still there.',
      'The dollar figure under it is the profit from closed trades. Open trades have their own card, "Unrealized P&L by Exchange".',
      'Over "all time", someone who moves large sums in and out can see the percentage and the dollars point different ways: per dollar the strategy made money, but more of his money was in during the losing days. The dollars under the percentage show it.',
    ],
    technical: [
      'lib/periodReturn.periodReturnOfDays over the payload\'s daily_pnl / daily_pnl_net + daily_returns / daily_capital (chip-filtered days measured on daily_capital), in AnalyticsView; ReturnFlipCard and the Portfolio "Total P&L" tile now show total_realized(_net) beside it. The API\'s total_return_pct (P&L ÷ deposits − withdrawals ever) is still sent but no longer shown.',
    ],
    links: [{ label: 'Performance Analytics', href: '/dashboard/analytics' }],
  },
  {
    id: 'customer-strategy-page-venues',
    date: '2026-11-30',
    kind: 'fixed',
    area: 'Performance Analytics',
    title: 'A customer\'s strategy page names the exchanges it really traded on',
    summary:
      'The page a customer opens from "Strategy Analysis" always said "· Binance" under the strategy name, even for trades on MEXC or Bybit. It now lists the exchanges those trades were on, for example "12 closed trades · Binance, MEXC". The admin strategy cards got the same fix on 27 Nov.',
    howItWorks: [
      'Picking a coin out with the ticker buttons updates the list, like every other figure on the page.',
    ],
    technical: [
      'lib/strategyDetail.pastPositionsToStrategyTrades now keeps each row\'s `exchange` (it was dropped, so tradeExchange defaulted every trade to binance); venueLabel moved from components/admin/StrategyCard to components/exchanges/meta and is shared by both pages.',
    ],
  },
  {
    id: 'customer-pages-after-fees-first',
    date: '2026-11-30',
    kind: 'improved',
    area: 'Dashboard',
    title: 'Customers see their profit after exchange fees first, with a switch for before fees',
    summary:
      'The trading dashboard, Performance Analytics, Asset Performance and the strategy pages now lead with profit AFTER the exchange\'s fees: the money that actually landed in the account. A "Profit shown: After fees / Before fees" switch at the top of each page flips every figure to before fees and back, and the choice is remembered on that phone or computer. Win rate, profit factor, drawdown and Sharpe follow the switch too. A trade that made $0.30 on price and paid $0.50 in fees is now a loss after fees, as it is in the Binance app.',
    howItWorks: [
      'Example, the master account in November on Binance: $376.51 before fees, $93.75 of exchange fees, $282.76 after fees. The page now opens on $282.76.',
      'Hovering any money figure still shows all three lines: before fees, exchange fees, after fees.',
      'The Daily P&L calendar follows the same switch. It already showed after fees, so it looks the same until someone flips the switch.',
      'Admin pages already led after fees and are unchanged. The admin\'s view of a customer\'s analytics now has the same switch.',
    ],
    technical: [
      'context/FeeBasisContext (FeeBasisProvider in App above the routes, localStorage pixel-alpha.fee-basis, default net) + components/ui/FeeBasisSwitch + lib/feeBasis. AnalyticsView showAfterFees → adminView (AfterFeesCard + monthly invoice table only); the basis comes from useFeeBasis.',
      'API: UserStatsService::tradeRatios(field) → dashboard metrics *_net (win_rate, profit_factor, expectancy, avg_rr, max_drawdown, sharpe) and by_asset / by_strategy win_rate_net / profit_factor_net; AnalyticsController quality_net / risk_net; /dashboard/asset-performance `net` block. FeeBasisTest covers a fee turning a win into a loss.',
      'lib/periodReturn: runningGross + periodReturnOnBasis for the Date Range tiles and the Period Return breakdown.',
    ],
    links: [
      { label: 'Trading dashboard', href: '/dashboard' },
      { label: 'Performance Analytics', href: '/dashboard/analytics' },
    ],
  },
  {
    id: 'home-steps-phone-pinned-highlight',
    date: '2026-11-27',
    kind: 'improved',
    area: 'Website',
    title: 'Home page on phones: the steps hold still while the gold moves down',
    summary:
      'On a phone, "What happens when the strategy trades" now stays in place on the screen while you scroll, and each scroll moves the gold highlight down one step, from "The strategy sends a signal" to "One invoice on the 1st". After the fifth step the page carries on. Computers keep the still, white version with step 3 in gold.',
    howItWorks: [
      'About one flick of the thumb (140 points of scrolling) moves the gold one step. The step\'s icon and title turn gold, and the dotted line behind it fills in.',
      '"Your money stays here" stays a gold badge on step 3 throughout.',
      'A phone whose screen is too short to show all five steps at once does not hold the list still; the gold then simply follows the step you are reading.',
    ],
    technical: [
      'components/landing-next/SignalFlow: on max-[960px] a track of calc(100svh + 5 × STEP_SCROLL_PX) with a sticky 100svh child centring the list; compact phone sizes (48px tiles, 16px titles, 13.5px body). hooks/useScrollStep (pinned only when the list fits innerHeight − 48) + lib/scrollStep.stepInPin / stepAtLine (restored from df9fa78 with their tests). pages/Landing root overflow-x-hidden → overflow-x-clip, or sticky never sticks.',
    ],
    links: [{ label: 'Home page', href: '/' }],
  },
  {
    id: 'home-steps-money-badge',
    date: '2026-11-27',
    kind: 'improved',
    area: 'Website',
    title: 'Home page: "Your money stays here" is a clear gold badge',
    summary:
      'In "What happens when the strategy trades", step 3 (the order lands on your exchange) carried a small gold note, "Your money stays here", that nobody noticed on a phone. It is now a gold badge, and step 3\'s icon has a gold, glowing border, on phones and computers.',
    howItWorks: [
      'The rest of the strip stays still and white, as chosen this morning. Step 3 is the only gold one, because it is where the customer\'s money is.',
    ],
    technical: [
      'components/landing-next/SignalFlow: YOURS_BADGE (pill, accent-soft fill, accent-line border, 12px mono bold); the step-3 tile border-2 border-accent + accentLine ring + accent glow; ol pt-7 → pt-10 for the taller badge on the wide layout.',
    ],
    links: [{ label: 'Home page', href: '/' }],
  },
  {
    id: 'home-nav-phone-name',
    date: '2026-11-27',
    kind: 'fixed',
    area: 'Website',
    title: 'Home page: "Pixel Alpha" is no longer cut off at the top on phones',
    summary:
      'On a phone the name next to the logo read "Pixel Alp", squeezed by the buttons beside it. On phones the top bar now has a shorter button ("Sign up" instead of "Create account") and a smaller theme switch, so the name always shows in full.',
    howItWorks: [
      'Checked at the usual phone widths (430, 390, 375 and 360 points wide). On the two smallest the light / dark switch is left out of the top bar to make room.',
    ],
    technical: [
      'components/landing-next/NavNext: brand link shrink-0; at max-[560px] text 17px, gaps 3/2, theme button 40px, CTA "Sign up"; theme button hidden at max-[380px] (was max-[420px] for the label only).',
    ],
    links: [{ label: 'Home page', href: '/' }],
  },
  {
    id: 'strategy-card-real-exchanges',
    date: '2026-11-27',
    kind: 'fixed',
    area: 'Strategies',
    title: 'Strategy cards name the exchanges they really traded on',
    summary:
      'The line under each strategy\'s name on Admin → Strategies always ended in "Binance", even for a strategy that traded on MEXC or Bybit. It now lists the exchanges its trades were actually on, for example "18 trades · 61.1% WR · PF 2.24 · Binance, MEXC".',
    howItWorks: [
      'It follows the card\'s own figures: exclude a coin that was only traded on MEXC, and MEXC drops off the line too.',
    ],
    technical: [
      'lib/strategyStats: StrategyStats.exchanges (distinct tradeExchange of the measured trades; no exchange = binance). StrategyCard labels them via EXCHANGE_META in EXCHANGE_ORDER.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'home-page-redesign-live',
    date: '2026-11-27',
    kind: 'new',
    area: 'Website',
    title: 'The new home page is live; the old one stays at /classic',
    summary:
      'pixel-alpha.com now opens on the redesigned home page: Pixel on the order book, the latest closed trades, how a signal becomes a trade, and the fee example. The previous home page is still there at pixel-alpha.com/classic.',
    howItWorks: [
      'The old preview address (/preview/landing) now simply opens the home page, so links already shared still work.',
      'Search engines are told to skip /classic, so Google only lists one home page.',
      'Admin → Visitors counts both: "Home page" and "Home page (classic)".',
    ],
    technical: [
      'App.tsx: / → pages/Landing.tsx (was LandingPreview), /classic → pages/LandingClassic.tsx (the old Landing, useNoIndex), /preview/landing → <Navigate to="/" />. hooks/useNoIndex extracted. lib/visitPages + API VisitPages::PATHS gain /classic; robots.txt disallows /classic and /preview. Tag landing-classic still marks the code before the redesign.',
    ],
    links: [
      { label: 'Home page', href: '/' },
      { label: 'Classic home page', href: '/classic' },
    ],
  },
  {
    id: 'strategy-switch-pauses-entries',
    date: '2026-11-27',
    kind: 'fixed',
    area: 'Strategies',
    title: 'Pausing a strategy now really stops its new trades',
    summary:
      'The Active / Paused switch on each strategy card in Admin → Strategies was saved and shown, but the bot never read it: a "paused" strategy kept trading. Now a paused strategy\'s entry signals are refused on every exchange and for every account, from the next signal on.',
    howItWorks: [
      'Example: pause "VWMA-Reversion - QuantLab". The next QuantLab buy for LTC is refused, and the admin chat says the strategy is paused. A QuantLab exit still closes the LTC position that was already open.',
      'It works by the strategy name each alert sends, so pausing one strategy never touches another one trading the same coin.',
      'The admin chat says it once a day per coin, like a coin that is turned off. The Signal Log lists every refused signal as "Strategy paused", which does not count as a problem in the health banner.',
      'Turning the switch back on takes effect from the next signal.',
    ],
    technical: [
      'API: GET /engine/{x}/assets carries paused_strategies (strategies.enabled = 0); PUT /admin/strategies/{key} pings EngineCache::refreshAssets. SignalHealth: rejected reason strategy_paused → strategy_off (normal).',
      'Engine: assets_api.strategy_paused (trimmed, case-insensitive); _plan_exchange rejects ENTRIES with STRATEGY_PAUSED (exits untouched); notify.reject_hint line; once a day per venue + coin + strategy via daily_alerts.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'leverage-fallback-15-10',
    date: '2026-11-27',
    kind: 'improved',
    area: 'Trading',
    title: 'A refused leverage steps down to 15×, then 10×, instead of failing the trade',
    summary:
      'When an exchange no longer allows the leverage a signal asks for, the bot now tries 15×, then 10×, and places the trade at the first one the exchange accepts. Before, it kept asking for 25× and the trade often failed. That is what happened to every SANTOS entry on 9 Nov, until someone set the coin\'s leverage by hand.',
    howItWorks: [
      'Example: a SANTOS buy asks for 25×, and Binance only allows 20× on SANTOS. The bot asks for 15×, Binance accepts, and the trade goes through at 15×. If 15× were refused too, it would try 10×.',
      'It only ever goes DOWN: a coin set to 12× tries 10× next, never 15×. It also does not step down when the exchange did not answer, was busy, or refused the API key, because a lower leverage cannot fix those.',
      'The step-down is remembered for a day, so the next signals go straight to 15×. After a day the bot asks for the full leverage again, in case the exchange raised the coin\'s limit.',
      'You are told: the admin chat gets one note per coin per day ("Leverage lowered"), the sub-master and test-feed summaries name it on the account\'s line, and the Signal Log shows "15× (25× refused)" on the account.',
      'The lasting fix is still to set the coin\'s leverage in Trading Assets, so it stops asking for more than the exchange allows.',
    ],
    technical: [
      'Engine routes/webhook._maybe_set_leverage → (applied, refusal, also_refused). Fallback ladder hooks.LEVERAGE_FALLBACKS (env BINANCE_ABCD_LEVERAGE_FALLBACKS, default "15,10"; empty = off); only values below the refused one; never after a transient / rate-limited / credential refusal (key_status.CREDENTIAL_CODES).',
      '_LEVERAGE_APPLIED caches (asked, applied, ts, refusal) for LEVERAGE_CACHE_TTL; a total refusal is never cached. exchange_limit.fit uses the applied leverage. Entry detail: leverage = applied, leverage_fallback {asked, used, refused, also_refused}; a total refusal\'s error adds "15x and 10x refused too".',
      'notify.notify_leverage_fallback (main feed, daily_alerts key leverage_fallback|venue|coin|asked|used) and _test_result_line (private feeds). API AdminTradeLogController::mapDetail → leverage_fallback; TradeLogCard pill. MEXC takes leverage on the order and Bybit already caps at the coin\'s max, so in practice this is Binance.',
    ],
    links: [
      { label: 'Trading Assets', href: '/admin/assets' },
      { label: 'Signal Log', href: '/admin/trade-logs' },
    ],
  },
  {
    id: 'strategies-quantlab-submaster',
    date: '2026-11-27',
    kind: 'new',
    area: 'Strategies',
    title: 'QuantLab\'s sub-master trades have their own strategy card',
    summary:
      'Admin → Strategies now shows the sub-master\'s trades as their own card, "VWMA-Reversion - QuantLab", beside the master\'s "VWMA-Reversion". Until now they were not on the page at all.',
    howItWorks: [
      'QuantLab sends the sub-master\'s signals with the strategy name "VWMA-Reversion - QuantLab", so its results never mix into the master\'s TradingView card.',
      'The card starts on 20 Nov 2026, when QuantLab took over the sub-master\'s signals. Its trades from before that came from TradingView and are left out.',
      'The accounts filter has a "Sub-master" choice, like Master and Customers. "Master" and "Customers" still show exactly what they did before.',
      'Only the strategy name of the sub-master\'s earlier QuantLab trades was changed: no profit, fee, size or date moved.',
    ],
    technical: [
      'AdminInsights::strategyTrades(all) adds submasterAccounts() (type submaster, demo 0) from SUBMASTER_STRATEGIES_SINCE (2026-11-20 03:48 UTC); master / customers scopes unchanged. Rows carry owner_role "submaster".',
      'Migration 2026_11_27_000001_name_quantlab_submaster_trades: sub-master {venue}_pastpositions closed since then and their open_strategies tags, "VWMA-Reversion" → "VWMA-Reversion - QuantLab"; down() reverses. trade_logs untouched (the Signal Log keeps what each alert said).',
      'Frontend: OwnerFilter "submaster" (lib/strategyFilters, useStrategyFilters), StrategyFilterBar chip. QuantLab side: the seven "Pixel Alpha Sub-master" rules\' alias (= the webhook\'s `strategy`).',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies?owner=submaster' }],
  },
  {
    id: 'landing-preview-pixel-alive-white-steps',
    date: '2026-11-27',
    kind: 'improved',
    area: 'Website',
    title: 'New home page: Pixel moves, the steps strip is still and white',
    summary:
      'On the new home page (not live yet), Pixel is no longer a still picture: sitting on the order book, he kicks his feet, looks left and right, blinks, and his antenna light flashes in time with the order book\'s LIVE square. The "What happens when the strategy trades" strip no longer has a moving gold highlight: it stays still, with every step in white. In the footer, "Privacy choices" is now gold like the other links.',
    howItWorks: [
      'Every move is one pixel at a time, like an old video game. Visitors who switched on "reduce motion" on their phone or computer see him still.',
      'He is drawn by the page itself from his saved Creatives picture: no video file and nothing generated, so he costs nothing and loads fast.',
      'The strip replaces this morning\'s version, which held still while the gold moved from step to step. That version can come back if wanted.',
    ],
    technical: [
      'components/landing-next/PixelMascot: three layers in public/assets/pixel-mascot (base with the eye glints painted out, leg-left, leg-right) plus CSS eyes and an antenna cover; keyframes pxkick / pxlook / pxeyes / pxantenna in index.css, steps(1, end), motion-safe only.',
      'SignalFlow: static, tiles border-muted text-text, body text-text/85, connectors var(--muted); useScrollStep and lib/scrollStep removed (in git history). LandingPreview back to overflow-x-hidden.',
      'Footer: the "Privacy choices" button is text-accent, matching the links that take the base `a` colour.',
    ],
  },
  {
    id: 'landing-preview-pixel-readable-pinned',
    date: '2026-11-27',
    kind: 'improved',
    area: 'Website',
    title: 'New home page: Pixel sits on the order book, easier text, the steps hold still',
    summary:
      'On the new home page (not live yet), Pixel, our robot mascot, now sits on the order book box with his legs hanging over its front. The text at the top was grey on a grey photo and hard to read. It is now lighter and the photo is darker behind it. The footer\'s small grey text was also hard to read, so it is brighter on every page that has it.',
    howItWorks: [
      'Pixel is the same character as in Admin → Creatives → Character, cut out of his saved picture. Nothing new was generated and nothing was spent.',
      'In "What happens when the strategy trades", on a computer the whole strip now stays still in the middle of the screen while you scroll. The gold highlight moves from step 1 to step 5, then the page carries on. On a phone the five steps are too tall for one screen, so they stay a list and the highlight follows as you scroll.',
      'The footer change (column titles, the line under the logo, the copyright and the risk sentence) is on every public page that uses that footer, including the current home page, the FAQ and Contact.',
    ],
    technical: [
      'HeroNext: public/assets/pixel-mascot-sitting.png placed with translateY(-PIXEL_SEAT); PixelOrderBook header pt-8 so his feet never cover it. HeroPhoto left layer var(--bg) 0–25% → transparent 75% at 0.85 (worst block behind the paragraph 3.6:1 → 8.4:1); hero paragraph and nav links text-text/80.',
      'SignalFlow: section is a 280vh track (min-width 961px) with a sticky h-screen child; useScrollStep takes trackRef and lib/scrollStep.stepInPin picks the step. LandingPreview uses overflow-x-clip, because overflow-x-hidden makes a scroll box that stops sticky.',
      'components/landing/Footer: text-faint → text-muted for the headings, blurb and bottom row.',
    ],
  },
  {
    id: 'share-preview-says-exchange',
    date: '2026-11-26',
    kind: 'fixed',
    area: 'Website',
    title: 'Link previews say "your own exchange", not "Binance or MEXC"',
    summary:
      'When someone shared a pixel-alpha.com link on Telegram, X or WhatsApp, the preview text and picture said "your own Binance or MEXC account". MEXC is closed to new customers, and more exchanges are coming, so both now just say "your own exchange account".',
    howItWorks: [
      'The picture keeps its design; only the line under the headline changed, to "Trade-only API key. Funds never leave your exchange."',
      'Apps keep old previews for a while. A link shared before today may still show the old text until the app refreshes it.',
    ],
    technical: [
      'index.html description, og:description, twitter:description; public/assets/og-card.png line redrawn; og:image / twitter:image now ?v=2, because /assets/ is served immutable for a year and Cloudflare would keep the old picture.',
    ],
  },
  {
    id: 'fee-twenty-percent-flat',
    date: '2026-11-26',
    kind: 'improved',
    area: 'Billing',
    title: 'One simple fee: 20% of closed profit, nothing on trades still open',
    summary:
      'The fee used to be 20% of the month’s closed profit plus 6% of the profit on trades still open when the bill was made on the 1st. It is now just 20% of the month’s closed profit. Trades close within about a day, so the 6% part was small and hard to explain. The invoices made on 1 December (for November) are the first under the new rule.',
    howItWorks: [
      'Example: in November a customer’s closed trades make $500, and one trade is still $300 in profit on 1 December. The old rule billed $100 + $18 = $118. The new rule bills $100.',
      'The open trade is not lost: when it closes, its profit counts in the month it closes in, like every other trade.',
      'Every customer on the old standard rates moved to 20% flat, and new sign-ups start on it. A different rate an admin sets on one person still applies to that person.',
      'The Terms and Conditions (section 5), the FAQ and the new home page say the same. Invoices already issued keep their figures.',
    ],
    technical: [
      'user_credentials.unrealized_percentage default 6 → 0; migration 2026_11_26_000002 moves rows at exactly 6 to 0 (down() restores 6 where realized > 0). UserCredential::DEFAULT_REALIZED_PERCENTAGE / DEFAULT_UNREALIZED_PERCENTAGE replace the hardcoded 20 / 6 fallbacks (InvoiceService::applyHighWaterMark, EngineInvoiceController, AdminInvoiceController, AdminUserController, AdminInsights, InvoiceNotifier). GuideTools billing_rules updated. The pay sheet shows the open-P&L line only when it was billed.',
    ],
    links: [
      { label: 'Terms and Conditions', href: '/terms' },
      { label: 'FAQ', href: '/faq' },
    ],
  },
  {
    id: 'landing-preview-scroll-and-wording',
    date: '2026-11-26',
    kind: 'improved',
    area: 'Website',
    title: 'New home page: the highlight follows the scroll, and the words say "exchange"',
    summary:
      'Four changes to the new home page (still on its preview address). In "What happens when the strategy trades", the gold highlight now moves from step to step as you scroll, and the step you are on turns gold so it is easy to follow. The API key section and "Connect your exchange" no longer say Binance only. The fee section is in plain words, without "high-water mark", and shows the one 20% fee.',
    howItWorks: [
      'On a phone, each step lights up as it reaches the middle of the screen. On a computer the five steps sit side by side, so the highlight sweeps across them as the row moves up the screen. The track behind the highlight stays gold.',
      'The fee section reads: we compare your account with its best month end so far (at first, what you deposited); if it ended the month higher, you pay 20% of the profit your closed trades made; if not, nothing.',
      'The main home page is unchanged until the new one is approved.',
    ],
    technical: [
      'landing-next/SignalFlow: hooks/useScrollStep + lib/scrollStep (stepAtLine for stacked steps, stepByTravel side by side; tested). The time-looped pixel runner on the tracks is replaced by the scroll trail. KeyPermissions: exchange-neutral copy and setting names. FeeExample: one 20% card, "best month end so far".',
    ],
    links: [{ label: 'New home page (preview)', href: '/preview/landing' }],
  },
  {
    id: 'users-filters-in-address',
    date: '2026-11-26',
    kind: 'improved',
    area: 'User Management',
    title: 'User Management remembers its filters when you go back or refresh',
    summary:
      'Opening a customer and pressing "Back to Users" used to reset the list: the search, the status, "Needs action", "Exchange" and the page were all forgotten. They are now kept in the page address, so Back, a refresh, or a link you send to a colleague opens exactly the same list.',
    howItWorks: [
      'Example: choose "Connected exchange" and search "daniel". The address becomes …/admin/users?exchange=connected&q=daniel. Open Daniel, look around his tabs, press "Back to Users": the list is still on Connected exchange, still searching "daniel".',
      'Switching between Users and Staff keeps the search and the status, and drops the customers-only rows ("Needs action", "Exchange").',
      'The search now waits until you pause typing before it filters, like the other admin lists.',
    ],
    technical: [
      'AdminUsers: useUrlFilters({group, status, action, exchange, role, q, page}) with allowed values; SearchField for q. lib/adminUsersReturn.ts remembers the list’s search in sessionStorage (router state does not survive the profile rewriting its ?tab=); AdminUserDetail’s Back and UserHeaderActions’ post-delete navigate use usersListPath(group). ?group=staff links still work.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'users-connected-exchange-filter',
    date: '2026-11-26',
    kind: 'new',
    area: 'User Management',
    title: 'Filter customers by the exchange they have connected',
    summary:
      'Dima asked for a "Connected exchange" filter. Under "Needs action" there is now an "Exchange" row: Any, Connected exchange, Binance, Bybit and MEXC, each with how many customers it holds. Example: press "Binance" to see only the customers with a Binance account still connected.',
    howItWorks: [
      '"Connected exchange" shows every customer with at least one exchange account still connected, on any exchange. Each exchange button narrows that to customers connected on that exchange.',
      'Demo (play-money) accounts count as connected; the customer’s row still marks them as demo. Disconnected accounts and the test accounts used by the invoice scenarios do not count.',
      'It works together with the other filters, e.g. "Owes money" + "Binance", and with the search box.',
    ],
    technical: [
      'pages/admin/AdminUsers.tsx: ExchangeFilter (all | connected | ExchangeKind) over AdminUser.accounts (deleted_at null and not sandbox); the chip rows share a ChipGroup component. GET /admin/users rows now carry `sandbox` per account (AdminController::users).',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'privacy-policy-stripe-ai-assistants',
    date: '2026-11-26',
    kind: 'fixed',
    area: 'Legal',
    title: 'Privacy Policy names Stripe for card payments and says what our AI assistants read',
    summary:
      'The Privacy Policy still said card payments went through Coinsbuy. They go through Stripe, and Coinsbuy has been hidden since September. It also did not mention that our team’s AI assistants (Grok, and Claude for the developers) read customer data. Both are now written down in section 05, "Who We Share It With", and the policy is dated 26 November 2026.',
    howItWorks: [
      'Card payments: Stripe receives the customer’s name, email, the invoice amount and month, and the card typed on its page. Stripe keeps the card on file at Stripe; we never see the card number.',
      'AI assistants: they can read account names, balances, trades, profit, invoices and, where we allow it, the Telegram username. Never a password, an API key, an email, an IP address or a WhatsApp number.',
      'The owner approves the wording from Admin → To be Done.',
    ],
    technical: ['lib/privacy.ts (sharing section + updatedAt). Owner to-do privacy-policy-ai-provider.'],
    links: [{ label: 'Privacy Policy', href: '/privacy' }],
  },
  {
    id: 'ai-access-last-sign-in',
    date: '2026-11-26',
    kind: 'fixed',
    area: 'AI Access',
    title: 'Grok says "last signed in", not "last active"',
    summary:
      'Grok’s list of people called the date "last active", but that date only changes when someone signs in, so Grok could tell you a customer was active when they had only signed in. It is now "last sign-in", the same as the admin pages.',
    howItWorks: ['Ask Grok "when did Juan last sign in?" — the answer is the last time Juan signed in, nothing more.'],
    technical: ['PeopleTools users: last_active → last_sign_in (from user_credentials.last_activity).'],
    links: [{ label: 'AI Access', href: '/admin/ai-access' }],
  },
  {
    id: 'ai-access-telegram-usernames',
    date: '2026-11-26',
    kind: 'new',
    area: 'AI Access',
    title: 'Grok can find the Telegram usernames of people who register, on a key you allow',
    summary:
      'Dima asked his Grok for the Telegram usernames of new sign-ups and it could not find them: AI Access hid every way of contacting a person on purpose. Each key now has a second switch, “Allow Telegram usernames”. When it is on, Grok can tell you the Telegram username each person gave when they signed up, and find someone by it. WhatsApp numbers, emails and phone numbers stay hidden from every key.',
    howItWorks: [
      'In Admin → AI Access, each active key shows “No contact details” with an “Allow Telegram usernames” button. Pressing it asks you to confirm, then the key shows who switched it on. “Switch off” takes it away again from the next question.',
      'Example: “Who signed up this week, and what are their Telegram usernames?” Grok lists each person with their username, e.g. @juan_trades, or says they gave none.',
      'You can also ask “Who is @juan_trades?” and Grok finds the person by their username.',
      'The usernames are what people typed at sign-up. Nobody checks them, so one can be mistyped. Telegram has been required at sign-up since 16 November, so some earlier customers may have none.',
      'Keys without the switch see exactly what they saw before.',
    ],
    technical: [
      'ai_access_keys.can_see_contacts (+ _changed_by_name / _changed_at); PUT /admin/ai-access/keys/{id} now takes can_create and/or can_see_contacts (422 NOTHING_TO_CHANGE, KEY_NOT_ACTIVE to switch on a revoked/expired key).',
      'PeopleTools is a KeyScopedToolset (new interface; KeyAwareToolset extends it): the users tool adds telegram_username (“@handle” | null), with_telegram and a search that matches the handle, only for that key. AiRedactor::clean($answer, AiRedactor::allowedFor($key)) keeps telegram_username for it alone; whatsapp / discord_username / email / phone are dropped for every key. Bare `telegram` keys (sign-up source counts) are untouched.',
      'GuideTools::CONTACT_INSTRUCTIONS is added to the initialize instructions for that key; the guide explains the field.',
    ],
    links: [{ label: 'AI Access', href: '/admin/ai-access' }],
  },
  {
    id: 'landing-preview-pixel-hero',
    date: '2026-11-26',
    kind: 'improved',
    area: 'Website',
    title: 'New home page preview: the Wall Street photo is back, the price card is pixel art, and it no longer says "Binance" only',
    summary:
      'The top of the new home page (still on the hidden preview address, not live for visitors) now shows the same Wall Street photo the current home page uses, turned into a pixel mosaic to suit the name Pixel Alpha. The live Bitcoin price card is redrawn as pixel art. The headline now says "your own exchange account" instead of "your own Binance account", with badges for Binance (live), Bybit and MEXC (coming soon).',
    howItWorks: [
      'The photo is the classic page’s own, shown as large square blocks and darkened so the words stay readable, in light and dark mode. It also loads far faster: 15 KB instead of 3 MB.',
      'The price card still shows Binance’s real Bitcoin futures prices, refreshed every few seconds. Only the drawing changed: blocky corners, depth shown as rows of small squares, the chart at the bottom built from stacked blocks, and a blinking square when the prices are live.',
      'The exchange badges follow the same switch as the connect page. When Bybit or MEXC opens to customers, its badge turns to "Live" by itself, and the "coming soon" lines further down the page disappear.',
      'Two lines further down no longer name Binance only: "The order lands on your exchange" and "follow them in your exchange’s app".',
    ],
    technical: [
      'components/landing-next: HeroPhoto (public/assets/hero-wallst-pixel.png, 128×72 px, 32 colours, image-rendering: pixelated; behind nav + hero in one header), PixelOrderBook (notched clip-path frame, litCells meters, Silkscreen as font-pixel), venues.ts (VENUES from EXCHANGE_META available && !staffOnly, shared with KeyPermissions). hooks/useOrderBook shared with the classic landing/OrderBook. PixelField removed. The live home page (/) is unchanged.',
    ],
    links: [{ label: 'Open the preview', href: '/preview/landing' }],
  },
  {
    id: 'paused-accounts-get-exits',
    date: '2026-11-25',
    kind: 'fixed',
    area: 'Billing',
    title: 'An account paused for an unpaid invoice still has its positions closed',
    summary:
      'When a customer’s trading is paused because an invoice is unpaid, the bot used to stop working on that account completely. It opened nothing new, which is the point of the pause, but it also ignored the exit signal for positions already open, so a customer could be left holding a position nobody would close. Now a paused account still gets its exits: no new trades until the invoice is paid, but whatever is open is closed when the strategy exits it, like everyone else’s.',
    howItWorks: [
      'Example: a customer is in an LTC long when their invoice goes unpaid on the 4th, and trading pauses. On the 6th the strategy exits LTC: the bot closes that customer’s LTC long too. A BUY signal on the 7th is not placed on their account. As soon as they pay, new trades resume by themselves.',
      'Admin → Dashboard → Open positions now marks such a position "PAUSED · UNPAID" and lets an admin close it. Before, it was greyed out as "the engine does not trade it".',
      'The Signal Log lists a refused entry as "Paused for an unpaid invoice (exits still run)". It counts as normal, so it never turns the health banner amber.',
      'The bot also keeps reading a paused account’s balance and trades again, so its closes are recorded and its next invoice uses an up-to-date balance.',
      'Only a pause for an unpaid invoice works this way. An account an admin switches off by hand, with nothing owed, is still left alone completely.',
    ],
    technical: [
      'Invoice::pausedAccountIds($exchange) = accounts billed by an unpaid-past-due invoice (not SBXINV-).',
      'GET /engine/{x}/accounts?include_paused=1 adds them with exits_only: true. Only an engine that asks sees them, so either side may deploy first.',
      'Engine: accounts_api asks; webhook._run_account skips ENTRIES with reason "paused (unpaid invoice)"; exits, pollers and admin close-positions run as usual; size_check ignores them.',
      'AdminOpenPositionsController: closable + paused_unpaid. SignalHealth: paused_unpaid (normal).',
    ],
    links: [
      { label: 'Open positions', href: '/admin?tab=positions' },
      { label: 'Signal Log', href: '/admin/trade-logs' },
    ],
  },
  {
    id: 'faq-fees-as-invoiced',
    date: '2026-11-25',
    kind: 'fixed',
    area: 'FAQ',
    title: 'FAQ: fees and billing now describe exactly what the invoices do',
    summary:
      'The FAQ’s fee answers described a simpler rule than the invoices actually follow. They said "20% of the profit, nothing else", "billed only on profit above the high-water mark" and "you never pay twice for the same gain". They now describe the invoices as they work today: 20% of the month’s closed profit plus 6% of open profit, the whole month’s closed profit once the month ends above the mark, and the 6% on open profit never credited back. Nothing about the invoices themselves changed.',
    howItWorks: [
      '"What does it cost?" now names both rates: 20% of the month’s closed profit after exchange fees, and 6% of the profit on positions still open when the bill is made on the 1st. It also says a month with no fee still shows as a $0 invoice with nothing to pay.',
      '"What is the high-water mark?" now explains how deposits and withdrawals move the mark, and that a month above the mark is billed on its whole closed profit. Example: mark $2,300, April ends at $2,250, May closes +$250 to end at $2,500 → May’s fee is $50, not $40.',
      'A new answer, "How are positions still open at month end billed?", explains the 6% on open profit. That 6% is not credited when the trade closes later (its profit is then billed at 20% if that month ends above the mark), and it is not refunded if the trade closes at a loss.',
      '"What happens if I don’t pay?" now gives the real schedule: bill on the 1st, reminders on the 2nd and 3rd, pause on the 4th. (For a few hours it said a paused account’s open positions are not closed, which was true then; the same evening the bot was changed to close them, and the answer says so.)',
      '"Does the exchange charge fees too?" now says the 20% is worked out after exchange fees, and the 6% on open profit before the fee for closing.',
      'Whether these rules should change is still the owner’s decision, under "Decide how the public pages describe the fee" in To be Done.',
    ],
    links: [
      { label: 'FAQ: fees and billing', href: '/faq' },
      { label: 'To be Done', href: '/admin/todo' },
    ],
  },
  {
    id: 'faq-card-payments-and-flagged-keys',
    date: '2026-11-25',
    kind: 'fixed',
    area: 'FAQ',
    title: 'FAQ: card payments and flagged keys answered as they work today',
    summary:
      'Two FAQ answers were out of date. "How do I pay?" still said card payments were not available, although every invoice has a "Pay with Stripe" button and customers already pay by card. "What if my key gets flagged?" said any successful check clears the flag, which is no longer true for a key that is not allowed to trade.',
    howItWorks: [
      '"How do I pay?" now names both buttons on an invoice: "Pay with crypto" (USDT on TRON) and "Pay with Stripe" (card). It says each one marks the invoice paid by itself, and that the customer gets an email when the payment arrives.',
      '"What if my key gets flagged?" now lists the three usual causes and what to do about each: the wrong IP address on the key, futures trading not allowed on the key, or a key that no longer exists. It names the button to press after the fix, says the check also asks whether the key may trade, and keeps the rule that a key still refused 3 days after it was first flagged is disconnected.',
    ],
    links: [{ label: 'FAQ', href: '/faq' }],
  },
  {
    id: 'terms-no-manual-trading',
    date: '2026-11-25',
    kind: 'improved',
    area: 'Legal',
    title: 'Terms and Conditions: no trading by hand on a connected account',
    summary:
      'The Terms and Conditions have a new section 4.3. Customers agree not to trade by hand on the exchange account they connected to Pixel Alpha: no opening or closing positions themselves, no own take-profit or stop-loss, no changing its leverage or settings. The section explains why. We record every trade on that account, not only the bot’s, so a trade made by hand counts in their profit and loss, their high-water mark and their monthly fee, like any other trade. The "Last updated" date is now 25 November 2026.',
    howItWorks: [
      'Example: a customer opens a LTC long by hand and closes it at +$100. That +$100 shows in their results and counts towards their monthly fee exactly like a bot trade. If it had closed at −$100, the loss also counts and lowers the month’s result.',
      'The section also explains the side effects. The exchange merges a hand-made trade with the bot’s position in the same coin, so the bot’s exit closes both. And closing the bot’s position by hand puts the account out of step with everyone else’s on later signals.',
      'It says Pixel Alpha is not responsible for losses or differences caused by trading by hand, and that such trades do not reduce a fee that is due. Customers who want to trade themselves are pointed to a separate exchange account or sub-account.',
      'Deposits and withdrawals are not affected: the section says they are never counted as profit or loss.',
      'The one exception is leaving: a customer may close their own positions just before they disconnect, and that close counts like any other trade.',
      'The FAQ says the same. "Can I trade manually on the same account?" now answers no, says why and points to section 4.3. "How do I stop?" used to tell customers to close their positions themselves, which the new rule would have forbidden; it now says that closing out when you stop is allowed. The Risk Disclosure already warned against trading by hand.',
    ],
    links: [{ label: 'Terms and Conditions', href: '/terms' }],
  },
  {
    id: 'signup-email-contact-and-ip',
    date: '2026-11-25',
    kind: 'improved',
    area: 'Sign-up',
    title: 'The "new sign-up" email shows how to reach the person and where they signed up from',
    summary:
      'The email the team gets when someone new registers now also shows their Telegram, their WhatsApp number, the country they signed up from, their IP address, the device they used and where they heard about us, beside the name and email it already had. Telegram and WhatsApp are links: one tap opens a chat with them. Example: "Telegram @jonathan_meyer · WhatsApp +66812345678 · Location: Thailand (TH) · IP address 203.0.113.42 · Device: Safari 18 on iOS 18 · phone · Heard about us from: YouTube, Google search".',
    howItWorks: [
      'The country, IP and device are the ones they REGISTERED with. The email itself is sent once they enter the code from their inbox, which can happen later from another network or computer, so it never shows that second place by mistake.',
      'The location is the country only. Showing the city is an open decision on Admin → To be Done.',
      '"Heard about us from" lists the boxes they ticked on the sign-up form, with their own words when they ticked "Other". It says "Did not say" when they skipped the question.',
      'Telegram and WhatsApp are exactly as the person typed them at sign-up; nobody checks them, and the email says so.',
      'If something is not on record, the email says "Not given" or "Not known" rather than leaving a blank. The email still goes out even if these details cannot be read.',
      'The same details were already on each user’s admin page, under the Sign-up info tab. Who receives the email is unchanged and still set on Admin → Notifications.',
    ],
    technical: [
      'NewRegistrationNotice gains ip / location / telegram / whatsapp / device / heardFrom (nullable). AccountMail::registrationPending reads them via signupFacts(): the first user_access_events row with event = register (never the verify request) + ContactHandles::forUser + SignupSources::forUser, in its own try so a failed read still sends the notice. AccessLog::location() turns CF-IPCountry into "Thailand (TH)" (intl Locale; "T1" = Tor; code alone without intl); DeviceInfo::describe() and SignupSources::describe() (+ LABELS, kept in step with lib/signupSources.ts) write the other two lines. Template now uses emails.partials.facts. Sample data in EmailCatalogue (documentation IP 203.0.113.42). Tests in AccountMailTest.',
    ],
  },
  {
    id: 'landing-record-hides-retired-coins',
    date: '2026-11-25',
    kind: 'improved',
    area: 'Website',
    title: 'The home page’s results leave out coins we no longer trade',
    summary:
      'Later the same day, BTC and ALGO were taken out of the home page’s results because we no longer trade them. The page now covers LTC, RENDER and SANTOS, and says so under the chart: "Covers LTC, RENDER and SANTOS. Coins we no longer trade are left out." The return on capital it shows went from +36.38% (every coin) to +44.84%, over 334 trades.',
    howItWorks: [
      'BTC (traded May to June) and ALGO (July to August) lost −8.46% between them, so leaving them out raises the published figure. That is why the page always states that retired coins are left out; the heading also changed from "See every trade, verified" to "See our trades, verified".',
      'A coin we start trading later appears on the home page by itself. Retiring another coin means adding it to the list of coins left out.',
      'The Telegram recaps still cover every coin, as before.',
    ],
    technical: [
      'GET /public/track-record?exclude_symbols=BTCUSDT,ALGOUSDT (new API param: the TRADES of those markets are dropped, P&L included, same parsing / cap / cache-key rule as symbols, echoed as excluded_symbols). LANDING_TRACK_RECORD_EXCLUDE in lib/trackRecord.ts; recordScopeNote() writes the sentence on both home pages (pinned by trackRecord.test.ts). Rollback: empty the list.',
    ],
  },
  {
    id: 'landing-record-every-coin',
    date: '2026-11-25',
    kind: 'improved',
    area: 'Website',
    title: 'The home page’s track record now covers every coin we trade',
    summary:
      'The results on the home page used to show Litecoin (LTC) trades only. No LTC trade had closed since 24 October, so the page looked a month old. It now includes every coin our account has traded: today that is RENDER, SANTOS and LTC, plus BTC and ALGO from earlier in the year. The return on capital it shows went from +40.32% (LTC only) to +36.38% (every coin) on the day of the change.',
    howItWorks: [
      'Every coin ever traded is included, not only the ones traded today. BTC (May to June) and ALGO (July to August) are no longer traded and lost −8.46% between them. Showing only today’s coins would have printed +44.84%, a better number obtained by leaving losing coins out, which a track record must not do.',
      'A coin added in future appears on the home page by itself, with nothing to change.',
      'The home page now covers the same trades as the daily, weekly and monthly recaps on the Telegram channel, which always included every coin.',
      'Results from both of our live accounts (Binance and MEXC) are included, so the note under the figures now says "From our own live accounts" instead of "on Binance".',
      'The latest-trades list on the new home page preview now shows the most recent trades on any coin (for example RENDER on 24 Nov) instead of month-old LTC trades.',
    ],
    technical: [
      'LANDING_TRACK_RECORD_SYMBOLS = [] in lib/trackRecord.ts, so GET /public/track-record is called with no ?symbols= (the pooled, unfiltered record: same cache key as the Creatives facts). Rollback: put [\'LTCUSDT\'] back. Live figures on 2026-11-25: every coin ROC 36.38% / 389 trades; LTC only 40.32% / 228; LTC+RENDER+SANTOS 44.84% / 334; BTC+ALGO −8.46% / 55.',
    ],
  },
  {
    id: 'landing-redesign-preview',
    date: '2026-11-25',
    kind: 'new',
    area: 'Website',
    title: 'A redesigned home page, ready to review on a hidden address',
    summary:
      'A new version of the home page, written to read less like a generic template. It shows the strategy’s latest closed trades near the top, uses drawings instead of slogans to show how a trade happens and how the bill works, and says plainly what happens after someone signs up. Visitors still see the current home page until it is switched over.',
    howItWorks: [
      'Latest closed trades: the last five trades our own account closed, each as a percentage after exchange fees (for example LTC/USDT, LONG, +1.18%). Losing trades are listed exactly like winning ones. No amounts are ever shown.',
      'How a trade happens: five steps from the strategy’s signal to the monthly invoice, with the customer’s own Binance account marked as the place the money stays.',
      'The API key: a drawing of the key settings on Binance (reading on, futures on, withdrawals off), showing why we can trade but never withdraw.',
      'How the bill works: a worked example. $2,000 deposited; March +$300 → $60 bill; April −$200 → $0; May +$150 but still under the March high → $0. It states the 20% and 6% rates and the 1st / 4th invoice dates.',
      'What happens after you sign up: create the account (with Telegram and WhatsApp), we approve it, connect Binance (1,000 USDT minimum), and the next signal trades.',
      'The icons are hand-drawn pixel art, to suit the name Pixel Alpha. The page works in light and dark mode and on phones.',
      'MEXC and Bybit are shown as coming soon.',
    ],
    technical: [
      'Route /preview/landing (pages/LandingPreview.tsx, noindex meta while mounted, not in lib/visitPages.ts so it is not counted); components/landing-next/*; fee example + standard rates + MIN_DEPOSIT_USDT in lib/pricing.ts (pinned by pricing.test.ts). The latest closes are `recent_closes` on GET /public/track-record: each close’s P&L after fees over the capital ITS venue’s master account started the day with (the Telegram exit message’s basis), pooled record = merge of the per-venue slices, 5 newest, a close with no P&L yet left out. Rollback tag `landing-classic` in both repos.',
    ],
    links: [{ label: 'Open the preview', href: '/preview/landing' }],
  },
  {
    id: 'landing-mexc-coming-soon',
    date: '2026-11-25',
    kind: 'fixed',
    area: 'Website',
    title: 'The home page and FAQ no longer say MEXC is open',
    summary:
      'MEXC was closed to new customers on 23 Nov, but the home page still showed it as "Live now · Futures", the "how it works" step said "Link your Binance or MEXC account", and the FAQ listed it as a supported exchange. All three now say Binance, with MEXC and Bybit coming soon.',
    howItWorks: [
      'The exchange cards on the home page now follow the same switch the connect page uses, so the next time a venue opens or closes, the home page changes with it — nobody has to remember to edit the text.',
      'Customers who already trade on MEXC are not affected: their accounts keep trading. The FAQ says so.',
    ],
    technical: [
      'components/landing/Exchanges.tsx derives `live` from EXCHANGE_META (`available && !staffOnly`) instead of a hand-kept list; HowItWorks.tsx and lib/faq.ts copy.',
    ],
  },
  {
    id: 'admin-sidebar-groups',
    date: '2026-11-25',
    kind: 'improved',
    area: 'Admin portal',
    title: 'The admin sidebar is grouped into five folders that open on hover',
    summary:
      'The admin sidebar had grown to 24 links in one long list. They now sit in five folders — Customers, Trading, Money, Marketing and System — with only Admin Dashboard and To be Done left on top. Rest the mouse on a folder and its pages slide open; on a phone, tap it.',
    howItWorks: [
      'Customers: User Management, Customers vs Master, API Keys, Activity, Affiliate. Trading: Strategies, Trading Assets, Positions, Signal Log. Money: Invoice History, Crypto Transfers. Marketing: Visitors, Creatives. System: Bot Engine, Error Bot, Webhooks, System Resources, Notifications, AI Access, Sandbox.',
      'The folder holding the page you are on is always open, so you can always see where you are. Example: on a customer’s profile, Customers stays open with User Management highlighted.',
      'Folders you open with the mouse stay open while the mouse is in the sidebar, so nothing jumps under the pointer as you move down; they fold away when you leave it. A folder you click (or tap on a phone) stays open, and this device remembers it.',
      'Nothing was removed and every page keeps its address. Activity, System Resources and Positions got their own icons (Activity and System Resources used to share one).',
      'Read-only collaborators see only their own pages, and a folder with a single page for them shows that page directly.',
    ],
    technical: [
      'components/admin/AdminSidebar.tsx (ADMIN_NAV, groups + top items), components/admin/AdminNavGroup.tsx (header + grid-rows 0fr→1fr panel, inert when shut), hooks/useNavGroups.ts (open = holds the current page | pinned in localStorage `pixel-alpha.admin-nav.open` | mouse-hovered for 120 ms, cleared on leaving the rail), types/adminNav.ts.',
    ],
  },
  {
    id: 'rate-limiter-deadlock-retry',
    date: '2026-11-25',
    kind: 'fixed',
    area: 'Website',
    title: 'The public pages no longer show an occasional error when they load',
    summary:
      'Now and then a visitor opening the website got an error instead of the price strip (or the order book, or the track record). Nothing was wrong with the data: two of the page’s requests reached the server’s visit counter at the same instant, and the database turned one of them away. The server now simply tries that step again, so the page loads normally.',
    howItWorks: [
      'Every visitor has a small counter on the server that limits how many requests they may send per minute. The landing page asks for several things at once, so those requests all touch the same counter together.',
      'When two of them collided, the database refused one and the visitor saw an error. Now that step is retried up to 3 times, a split second apart, and the request goes through.',
      'The limit itself is unchanged: the same counter guards sign-in and password reset, so a request is never let through without being counted.',
      'Found and fixed by the error bot’s PC agent (job #3), checked and released by hand.',
    ],
    technical: [
      'App\\Support\\RetryingRateLimiter (bound with extend() in AppServiceProvider, because the cache provider is deferred) re-runs each limiter call on a deadlock only (SQLSTATE 40001 / MySQL 1213 — never a 1205 lock wait timeout, which arrives after ~50 s) up to 3 times with a 5–25 ms jittered pause; only the outermost call retries, never inside an open transaction on the cache connection, and the last failure is still thrown (never fails open). Seen as a 500 on GET /api/public/market-ticker.',
    ],
  },
  {
    id: 'admin-notifications-page',
    date: '2026-11-23',
    kind: 'new',
    area: 'Notifications',
    title: 'Notifications: choose which team emails are sent, and to whom',
    summary:
      'A new page, Admin → Notifications, lists every email the team receives (new sign-up, a customer connected an exchange, invoice paid, disputed payment, kill switch, failed trades, high-risk alerts). Each one can be switched on or off and has its own list of email addresses, which an admin edits on the page — no developer needed.',
    howItWorks: [
      'Each email shows when it is sent and who gets it. Type an address and press Add; press × on an address to remove it. Changes save at once.',
      'Example: “A customer connected an exchange” can go to Dima only, while “New sign-up” keeps going to the whole team.',
      'Switching an email off asks for confirmation first. “Back to the default list” puts it back to the list the server started with.',
      'Two alerts are “Always on”: a close that failed and the high-risk alert. They cannot be switched off or left without an address, because they report a position that may still be open or a serious fault on the bot.',
      'New: the team is now emailed when a customer connects (or reconnects) an exchange account. Staff accounts are not announced.',
      '“See the email” opens a sample of that email. Every change is recorded on Admin → Activity, with who made it.',
    ],
    technical: [
      'TeamNotices::recipients(slug) is the one answer for every team notice; no notification_settings row (or recipients NULL) = the old env lists MAIL_ADMIN_ADDRESS / TRADE_ALERT_EMAILS. GET|PUT /admin/notifications[/{slug}], full admins. Critical slugs (trade-exit-stuck, risk-alert) refuse NOTICE_CRITICAL / NOTICE_NEEDS_RECIPIENT; an unreadable table falls back to the default list.',
      'team-exchange-connected is now live: ExchangeAccountController::store, customers (type user) only, best-effort.',
    ],
    links: [{ label: 'Notifications', href: '/admin/notifications' }],
  },
  {
    id: 'admin-activity-log',
    date: '2026-11-23',
    kind: 'new',
    area: 'Activity',
    title: 'Activity log: what every user did, and the same list on each customer’s Timeline',
    summary:
      'The system now records what users do themselves — changing a password or email, updating Telegram / WhatsApp, connecting, renaming, rechecking or disconnecting an exchange account, opening a payment, sending a transaction ID, payout wallets — and shows it on a new page, Admin → Activity, together with every sign-in, sign-up and admin action, newest first. Each customer’s Timeline tab shows their own slice.',
    howItWorks: [
      'Admin → Activity: one row per event with the user’s name (click it for their profile), what happened, when, and where from (device, country, IP for sign-ins). Filter by Their own actions / Sign-ins & sign-ups / Admin actions, search a name or email, and pick dates.',
      'Example: “Lena Fischer — Connected a Binance account "Lena main" (live) — IP 198.51.100.40”, followed by “Sample Admin marked invoice #19 paid”.',
      'User Management → a customer → Timeline now also shows their own actions and sign-ins, with filter buttons: Their actions, Sign-ins, Admin & notes, Billing, Exchange & trading.',
      'Only successful actions are recorded (a wrong password is not “changed their password”). Passwords, API keys and contact details are never written — only that they changed.',
      'Users’ own actions are recorded from today (23 Nov 2026); sign-ins go back to 14 Oct 2026 and admin actions to 11 Nov 2026.',
    ],
    technical: [
      'user_activity_logs, written by the `activity:<action>` route middleware (RecordUserActivity → UserActivity) after a 2xx without success:false. ActivityFeed = UNION ALL of user_activity_logs + user_access_events + admin_audit_logs; GET /admin/activity?source=&q=&from=&to=&page=, full admins. CustomerTimeline adds kinds customer + signin.',
    ],
    links: [{ label: 'Activity', href: '/admin/activity' }],
  },
  {
    id: 'mexc-closed-to-customers',
    date: '2026-11-23',
    kind: 'improved',
    area: 'Exchange accounts',
    title: 'MEXC is closed to new customer connections again (Bybit stays closed)',
    summary:
      'Customers can no longer connect a new MEXC account; the connect page shows MEXC and Bybit as “Coming soon”. Staff can still connect both. Any MEXC account already connected keeps trading and can still be renamed or disconnected.',
    howItWorks: [
      'A customer opening Exchange Accounts → Connect sees Binance only as available.',
      'Reopening MEXC later is a setting on the server plus a website update — no code change.',
    ],
    technical: ['EXCHANGES_STAFF_ONLY=mexc,bybit on the box + EXCHANGE_META.mexc.staffOnly = true.'],
    links: [],
  },
  {
    id: 'vs-master-leaderboard-why-weekly',
    date: '2026-11-23',
    kind: 'improved',
    area: 'Customers vs Master',
    title: 'Customers vs Master: P&L leaderboard, head-to-head chart, why each customer is behind, and a weekly Telegram summary',
    summary:
      'The Customers vs Master page gained a P&L leaderboard with the master pinned on top, a head-to-head chart of one customer against the master, and a split of each customer’s gap into its causes. Every Monday the admin Telegram group gets a short summary of the week.',
    howItWorks: [
      'P&L leaderboard: the master first (gold, with a crown), then every customer best first, by dollars after fees or by return %. Hover a figure for before fees.',
      'Click a customer in the leaderboard or the table: a card opens with both running returns over the period (gold = master, blue = the customer) and “Why the gap”.',
      'Why the gap splits the difference into four parts that add up to it: the same trades doing better or worse, master trades they missed, their own extra closes, and the time before they joined. Example: Tom is −2.72 pp behind; −1.32 pp is the 11 master trades he missed, −1.00 pp is the same trades doing worse, −0.40 pp his own extra closes.',
      'The table has a “Main reason” column with the biggest of those parts.',
      'Every Monday at 09:13 (Manila time) the admin Telegram group gets last week’s master return, how many customers kept up, and everyone more than 1 percentage point behind with their main reason, plus a link to the page.',
    ],
    technical: [
      'gap_parts per row in MasterComparison: each close’s share = P&L after fees ÷ its day’s start balance (the same division as the daily %); same / missed / extra / before over the pairing. GET /admin/insights/vs-master/{uniId} = both sides’ daily %.',
      'php artisan insights:vs-master-weekly [--dry-run] [--from --to], scheduled Mondays 09:13 Asia/Manila → EngineCache::teamReport → engine POST /admin/team-report (admin chat only, 📊).',
    ],
    links: [{ label: 'Customers vs Master', href: '/admin/vs-master' }],
  },
  {
    id: 'customers-vs-master-page',
    date: '2026-11-23',
    kind: 'new',
    area: 'Customers vs Master',
    title: 'New page: every customer’s return ranked beside the master’s',
    summary:
      'Admin → Customers vs Master ranks every customer by their return over the same days as the master, shows how far ahead or behind the master each one is, and how many of the master’s trades each one actually took.',
    howItWorks: [
      'Four headline tiles: the master’s return (with its profit after fees, trades and win rate), how many customers matched or beat it, the average and median gap, and the share of the master’s trades the customers followed.',
      'A ranking chart: one bar per customer, with the master’s return drawn as a gold line through them — right of the line is ahead of the master, left of it behind.',
      'A ranking table you can sort by any column: return, “vs master” (e.g. +1.10 pp means 1.1 percentage points better than the master), profit after fees (before fees on hover), trades, win rate, master trades followed (e.g. 19/22 · 3 missed), days ahead of the master, and balance. Click a name to open that customer’s analytics.',
      'Example: the master made +2.31% this month. A customer at +2.61% reads “+0.30 pp”; one who missed 6 of the master’s 22 trades and made +1.48% reads “−0.83 pp” and “16/22 · 6 missed”.',
      'Filters: exchange, dates (this month by default, last month, last 7 / 30 days, all time or your own dates), show everyone / only those ahead / only those behind / only those who missed trades, and a name search. They stay in the page link.',
      'Return is the same figure as each customer’s P&L calendar: each day’s profit after fees over the money the account started that day with, added up — so a deposit or a withdrawal does not move it. A master trade only counts against a customer who had an account on that exchange at the time.',
    ],
    technical: [
      'GET /admin/insights/vs-master?exchange=&from=&to= (admin group, cached 60 s) → App\\Services\\Admin\\MasterComparison: UserStatsService::dailyReturns per owner (customers type = user, real money, disconnected included), pairing master ↔ customer closes on exchange + coin + side within 900 s one to one, days ahead / behind on the master’s trading days. Test: AdminVsMasterTest.',
      'Page /admin/vs-master (pages/admin/AdminVsMaster.tsx, components/admin/vs-master/, lib/vsMaster.ts). Full admins only, not in collaboratorMayOpen.',
    ],
    links: [{ label: 'Customers vs Master', href: '/admin/vs-master' }],
  },
  {
    id: 'strategy-filters-side-results-list',
    date: '2026-11-23',
    kind: 'improved',
    area: 'Strategies',
    title: 'Strategies: Long / Short filter, wins or losses only, and the filter bar on the list too',
    summary:
      'The strategy filter bar gained a Long / Short choice, the trades table can show only wins or only losses, and the Strategies list page now has the same filter bar as each strategy’s page.',
    howItWorks: [
      'Side: Both, Long or Short, each with its trade count. Example: VWMA-Reversion, SANTOS, Short shows whether the short side of that coin is making or losing money.',
      'Past Positions table: All / Wins / Losses (after fees), to review only the losing trades of a coin.',
      'Strategies list: pick coins, exchange, side, accounts and dates once and every strategy card is measured on those trades. “View in-depth details” carries the same filters into that strategy’s page.',
    ],
    technical: [
      'GET /admin/strategies trades now carry side (App\\Services\\Positions\\TradeSide::closed — position_side, else the closing order inverted). URL key side=long|short in hooks/useStrategyFilters.ts; StrategyCard takes the list’s query string.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-page-filter-bar',
    date: '2026-11-23',
    kind: 'new',
    area: 'Strategies',
    title: 'Each strategy’s page can now be filtered by coin, exchange, accounts and dates',
    summary:
      'A strategy’s page (Admin → Strategies → a strategy) has a filter bar at the top, and every card on the page follows it: the totals, win rate, equity curve, win / loss, rolling, seasonality, heatmap and the trades table. Before, only the trades table could be narrowed, and to one coin.',
    howItWorks: [
      'Coins: pick one or several. Example: VWMA-Reversion with only SANTOS picked shows SANTOS’s result alone. Pick SANTOS and LTC to see the two together. Each coin shows how many trades it has under the other filters.',
      'Exchange: All, Binance, Bybit or MEXC (only the exchanges the strategy traded on). The same coin on two exchanges counts as one coin.',
      'Accounts: all accounts, the master only (the strategy’s own result), customers only, testers only, or one person picked from a list.',
      'Dates: last 7 days, last 30 days, this month, last month, or your own From and To dates.',
      'What is picked shows as small chips under the bar, each with an ✕, plus “Clear all”. The line under the strategy’s name says what the page is measuring, for example “SANTOS/USDT · Binance · master account only · Last month”.',
      'Clicking a coin in the heatmap or the asset cards narrows the whole page to that coin.',
      'The filters are kept in the page link, so Back, a refresh or a link sent to a colleague opens the same view. Old “Master only” links still work.',
    ],
    technical: [
      'Frontend only, over the trades GET /admin/strategies already returns (uni_id, owner_name, owner_role, exchange): lib/strategyFilters.ts + hooks/useStrategyFilters.ts (URL keys coins, exchange, owner = all|master|customers|testers|u:<uni_id>, date, from, to) + strategy-detail/StrategyFilterBar.tsx on the shared filter kit.',
      'Coins are keyed by letters and digits (coinKey in lib/chart.ts), so LTCUSDT and LTC_USDT are one coin, in the filter and in computeStrategyDetail’s per-asset cards. displaySymbol no longer prints “LTC_/USDT”.',
      'lib/dateRange.ts gained “This month” / “Last month” (MONTH_DATE_PRESETS, opt-in via DateRangeFilter’s presets prop); other pages keep their list. Days are the reader’s calendar days.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'positions-cards-follow-filters',
    date: '2026-11-23',
    kind: 'fixed',
    area: 'Positions',
    title: 'The Positions page’s figures now follow the coin, exchange and strategy filters',
    summary:
      'Picking a coin (for example SANTOS) on the Positions page narrowed the trade lists but left the Realized, Unrealized and Total P&L cards — and the analytics tiles under “Show Analytics” — showing the whole account. They now describe exactly the trades the lists show.',
    howItWorks: [
      'Example: with SANTOS picked, Realized P&L is the sum of the SANTOS closed trades only, Unrealized is the open SANTOS position, and Total Trades, Win rate, Profit Factor, Average win / loss and Max Drawdown are worked out from those same trades.',
      'The percentage beside each figure is still measured against the account’s deposits, so a coin’s share of the account’s profit reads at the same scale as the whole account.',
      'With no filter picked, every figure is exactly what it was before.',
    ],
    technical: [
      'Frontend only: lib/positionFilterStats.ts recomputes the summary cards from the filtered rows with UserStatsService::summary’s rules (after fees for P&L, before fees for the ratios, drawdown on UTC day totals from equity − realized).',
    ],
    links: [{ label: 'Positions', href: '/dashboard/positions' }],
  },
  {
    id: 'dev-agent-auto-investigate-memory',
    date: '2026-11-23',
    kind: 'new',
    area: 'Bot engine',
    title: 'The AI developer investigates new errors by itself and remembers what it learns',
    summary:
      'The first time a new kind of problem appears, the AI developer on the developer’s computer starts looking into it without anyone tapping a button, and the explanation arrives in Telegram. After every job it writes down what it learned, and it reads those notes before the next job, so a problem it has seen before is answered faster. The notes are on Admin → Error Bot → Memory, where they can be corrected, added to, deleted or downloaded.',
    howItWorks: [
      'Example: a new “order refused” on a coin appears. The problem message says “Your PC agent is looking into it by itself (job #12)”, and a minute later the answer follows: Binance allows at most 20× on that coin. The note “allows at most 20× on Binance” is saved, so next time it is recognised straight away.',
      'The same kind of problem is investigated by itself at most once a week, and at most 10 a day. It only reads: it never changes a setting, the code or the live site by itself.',
      'It can be switched off on Admin → Error Bot (“Investigate new errors by itself”). Pausing the AI developer stops it too.',
    ],
    technical: [
      'API: DevBotJobs::autoInvestigate (kind key 7 days, 10/UTC day, shares the Investigate button key), source `auto`; dev_bot_memories (claim → `memories`, finish → `memory` {title, body, replaces_id}); dev_bot_settings.auto_investigate; /admin/devbot/memories CRUD. PC: dev-agent prompt carries YOUR MEMORY and asks for a memory note.',
    ],
    links: [{ label: 'Admin → Error Bot', href: '/admin/error-bot' }],
  },
  {
    id: 'dev-bot-engine-errors',
    date: '2026-11-23',
    kind: 'improved',
    area: 'Bot engine',
    title: 'The trading engine’s own failures now reach the error bot too',
    summary:
      'When the trading engine itself has a hard failure — one of its data readers crashing, Binance limiting or banning our requests, or monthly billing or the daily recaps switching off — the private error bot now says so as well, with an Investigate button. Until now these only went to the admin Telegram group.',
    howItWorks: [
      'Example: if reading closed trades from Binance keeps timing out, the bot sends “Engine error · poller ‘past-positions’ failing” with Binance’s message, once an hour at most while it lasts.',
      'It can be switched off on Admin → Error Bot (“Engine errors”) without touching the admin group, which still gets every message.',
    ],
    technical: [
      'Engine: notify.notify_error also calls forward_dev_alert → POST /api/engine/binance/dev-alert in a daemon thread (BINANCE_ABCD_DEV_ALERTS, default on, off in tests). API: EngineController::devAlert → DevBotReporter::engineAlert, kind `engine` in DevBotSetting::KINDS.',
    ],
    links: [{ label: 'Admin → Error Bot', href: '/admin/error-bot' }],
  },
  {
    id: 'admin-error-bot-page',
    date: '2026-11-23',
    kind: 'new',
    area: 'Bot engine',
    title: 'Admin → Error Bot: see every service, choose what the bot sends, pause the AI developer',
    summary:
      'A new admin page for the private error bot. It shows whether each service is up (the same answer as /status in Telegram), lets you switch off each kind of message or mute everything for 1, 8 or 24 hours, pause the AI developer on the developer’s computer, send a test message, and see every job the AI developer did with its answer.',
    howItWorks: [
      'Example: during a busy hour you tap “Mute everything → 1 hour”. The bot stays quiet until then, but still answers /status and anything you ask it.',
      'Switching off “Failed scheduled jobs” stops only those messages; trade problems, server errors and the others keep arriving.',
      'Pausing the AI developer keeps new Investigate requests and deploys waiting until you switch it back on. A job that has not started can be cancelled, and a finished one can be run again (a deploy asks first, since it updates the live site).',
    ],
    technical: [
      'GET /admin/devbot, PUT /admin/devbot/settings, POST /admin/devbot/test, POST /admin/devbot/jobs/{id}/cancel|retry (full admins). dev_bot_settings (disabled_kinds, muted_until, agent_paused) read by DevBotSetting::allows() on every first-spoken send; a paused agent’s claim returns no job.',
    ],
    links: [{ label: 'Admin → Error Bot', href: '/admin/error-bot' }],
  },
  {
    id: 'dev-bot-status-and-deploy',
    date: '2026-11-23',
    kind: 'new',
    area: 'Bot engine',
    title: 'Ask the error bot whether everything is running, and deploy a merged fix from Telegram',
    summary:
      'The error bot now answers “/status” (or “is the crypto listener up?”) in a second with every service: the trading engine, the crypto payment listener, invoicing, the scheduled jobs, background jobs, alerts and disk. It also warns by itself when one of them stops and when it comes back, and reports any server error. When a fix the AI developer prepared is approved on GitHub, the bot offers to put it live.',
    howItWorks: [
      'Example: /status shows “🟢 Crypto payment listener (USDT, mainnet) — last scan 20 s ago, 0 unmatched payments” and “🟢 Invoicing — next monthly run 1 Dec 16:00”. Anything red is named in plain words.',
      'If the crypto listener stops scanning, one message says so; when it scans again, one message says it recovered. It never repeats every few minutes while something is down.',
      'After a fix is merged on GitHub, the bot says what would change (for example “the website and the trading engine”) and asks “Deploy?”, then “Yes, deploy now?”. Only then does the developer’s computer take a backup, put it live and check the site, and the bot reports the result. Typing “deploy” offers the same for the current version.',
    ],
    technical: [
      'API: App\\Services\\DevBot\\{SystemStatus, DevBotWatch}, devbot:watch (every 5 min), scheduler heartbeat, exception + ScheduledTaskFinished hooks, POST /api/devbot/agent/merged, dd:* buttons → a deploy job. PC: dev-agent/agent.py check_merges() + run_deploy() through .claude/deploy_sinegualcrypto.py, refusing unclean or diverged repos.',
    ],
  },
  {
    id: 'dev-agent-investigates',
    date: '2026-11-22',
    kind: 'new',
    area: 'Signal Log',
    title: 'The error bot can hand a problem to an AI developer, who explains it and proposes a fix',
    summary:
      'Every problem message from the error bot now has an “Investigate on my PC” button, and anything typed to the bot becomes a task too. An AI developer running on the developer’s own computer looks into it with read-only access to the live data, replies in Telegram with what went wrong, and, when the code needs fixing, prepares the change for review on GitHub.',
    howItWorks: [
      'Example: “why did the LTC buy at 14:15 skip?” typed to the bot. The bot answers “Job #3 queued”, then “working on it”, then the explanation: for instance that the main account was already full, so nothing is broken.',
      'When code really is wrong, the AI writes the fix with a test, and the bot sends a link to the proposed change on GitHub. Nothing goes live until the developer approves it there and it is deployed.',
      'It never changes the live site or the trading bot itself, and it never publishes customer names or amounts: a change that mentions one is held back.',
    ],
    technical: [
      'API: dev_bot_jobs, App\\Services\\DevBot\\DevBotJobs, /api/devbot/agent/{claim, jobs/{id}/progress, jobs/{id}/finish, private-strings} behind X-Devbot-Agent-Key (DEV_BOT_AGENT_KEY). PC: dev-agent/agent.py polls, runs Claude Code headless in git worktrees with the read-only MCP connector, pushes devbot/job-<id> and opens the pull request.',
    ],
  },
  {
    id: 'dev-error-bot',
    date: '2026-11-22',
    kind: 'new',
    area: 'Signal Log',
    title: 'Trading problems now arrive as a private Telegram message, with one-tap fixes for missing coins',
    summary:
      'A private Telegram bot (@errorpixel_bot) messages the developer directly whenever a signal runs into a real problem: an order refused, a key blocked, a coin that is not set up. Serious alerts (kill switch, a close that failed, the bot engine not answering) arrive there too. When a signal names a coin that is not set up yet, the message offers size buttons, and tapping one adds the coin straight away.',
    howItWorks: [
      'Example: a sub-master buy on ASR is refused because ASR is not set up. The bot sends: “$5 → 79 ASR (~$50 position)”, “$10 → 159 ASR (~$100 position)”, “$15 → 238 ASR (~$149 position)” and “Skip”. The dollars are the margin one entry puts up on a $1,000 account, like Binance’s Cost line.',
      'The leverage is the one the alert sends (25×), or the coin’s Binance maximum when that is lower (ASR allows 10×, so the positions are smaller). Amounts are rounded to what Binance accepts, and a size Binance would refuse is never offered.',
      'When the alert asks for more leverage than Binance allows, the message says so and shows the fix: for ASR, change "leverage": 25 to "leverage": 10 in the alert. The same note comes with any entry Binance refuses because of its leverage, saying whether the number came from the alert or from the coin’s own setting on Trading Assets.',
      'Tapping a size adds the coin on Trading Assets for the next signal: that size per entry, three entries at most. The change history names who approved it from Telegram. A second tap, or a tap after the coin was added by hand, changes nothing.',
      'Normal outcomes (stack already full, nothing to close, a coin switched off on purpose) are never sent. The same problem on the same coin is sent once an hour, not on every signal.',
      'Only the developer’s Telegram account can press the buttons. Anyone else who finds the bot is told it is private.',
    ],
    technical: [
      'API: App\\Services\\DevBot\\{DevBotTelegram, DevBotReporter, CoinSuggestion, DevBotActions}; dev_bot_actions table; POST /api/devbot/telegram (Telegram webhook, X-Telegram-Bot-Api-Secret-Token + the owner’s Telegram id); php artisan devbot:webhook. Signals are read after the engine has its answer (terminating callback); new RiskAlerts are forwarded from RiskAlerts::raise. Coins are added through App\\Services\\Assets\\AssetCreator, now shared with Trading Assets → Add. Config DEV_BOT_TOKEN / DEV_BOT_CHAT_ID / DEV_BOT_WEBHOOK_SECRET, box-local (never mirrored).',
    ],
    links: [{ label: 'Signal Log → Issues', href: '/admin/trade-logs?view=issues' }],
  },
  {
    id: 'calendar-readable-on-phones',
    date: '2026-11-20',
    kind: 'fixed',
    area: 'Trading dashboard',
    title: 'P&L calendars: the biggest days are readable, and phones no longer overlap',
    summary:
      'On the brightest green or red days, the figures were green on green (or red on red) and hard to read. They now use plain white text (dark text in the light theme). On phones, the small trade-count badge no longer sits on top of the day number, and the figures fit inside their boxes.',
    howItWorks: [
      'Example: a +$107 day, the best of the month, used to show light green text on a bright green box. It now shows white text on that box.',
      'On a phone the trade-count badge is smaller and tucked into the corner, and the admin calendar shows only the arrows beside the month so the month name stays on one line.',
    ],
    technical: [
      'lib/pnlCalendar.ts STRONG_TINT (0.5): at or above it the cell text is text-text instead of the tone colour. Below 480px both calendars use 4px cell padding and a 4px grid gap, and the badge shrinks to 12px.',
    ],
  },
  {
    id: 'dashboard-calendar-pct-switch',
    date: '2026-11-20',
    kind: 'improved',
    area: 'Trading dashboard',
    title: 'Daily P&L Calendar can show each day in % with one click',
    summary:
      'Every Daily P&L Calendar has a new $ / % switch: on the trading dashboard, on a customer’s profile and under Overview → Platform. On %, each day’s big figure is the percentage it made or lost, with the dollar amount under it. The site remembers the choice on that device, for every calendar.',
    howItWorks: [
      'Example: a day that made +$52 on a $3,231 balance shows +1.61% in % mode, with +$52 underneath.',
      'The percentage is over the balance that day STARTED with, so a later deposit or withdrawal never changes an earlier day.',
      'In % mode the colours follow the percentage too. After a withdrawal, a small-dollar day can be a big percentage day, and it is coloured as one.',
      'On a phone the cells show one decimal (+1.6%) so the figure fits. Tapping the day still shows the exact figure.',
    ],
    technical: [
      'CalendarUnitSwitch + hooks/useCalendarUnit (localStorage pixel-alpha.calendar.show-pct, shared by DailyPnlCalendar and AdminPnlCalendar) + lib/pnlCalendar.ts (cellFigures, cellTints). Reads the existing per-day pct; no API change. Below 480px wide the cell rounds the % to 1 dp.',
    ],
    links: [{ label: 'Overview → Platform', href: '/admin' }],
  },
  {
    id: 'strategies-hide-quantlab',
    date: '2026-11-20',
    kind: 'improved',
    area: 'Strategies',
    title: 'The two QuantLab strategies are hidden from the Strategies page',
    summary:
      'The Strategies page no longer shows the “ANN Strategy (Original) - QuantLab” and “VWMA Reversion - QuantLab” cards. Both were test strategies that stopped trading on Pixel Alpha on 13 Nov and now run on the Nexa test site, so the page leads with the live strategy, VWMA-Reversion.',
    howItWorks: [
      'Nothing is deleted: their trades stay in the history, and each still has its own page if opened by its link.',
      'Bringing a card back is a one-line change.',
    ],
    technical: [
      'HIDDEN_STRATEGIES in pages/admin/AdminStrategies.tsx filters the trades before grouping; GET /admin/strategies and the detail route are unchanged.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-trades-whose-and-master-only',
    date: '2026-11-19',
    kind: 'improved',
    area: 'Strategies',
    title: 'Strategy page names whose trade each row was, and can show the master alone',
    summary:
      'The trade list on a strategy’s page now has an Account column with the owner’s name, and the master’s rows carry a gold “Master” tag. A new “Master only” switch narrows the view to the master’s own trades: the switch at the top of the page changes every figure on it, and the switch on the trade list changes that list alone.',
    howItWorks: [
      'Example: on VWMA-Reversion with 616 trades from every account, pressing “Master only” at the top shows the master’s trades alone, so the total, win rate, equity curve and per-coin cards show the strategy’s own result, without customers who joined late or were sized differently.',
      'The search box on the trade list also finds an account by name.',
      'The top switch is kept in the page link, so going back or refreshing keeps the choice.',
    ],
    technical: [
      'GET /admin/strategies rows carry owner_name + owner_role (user_credentials; AdminInsights::strategyTrades). isMasterTrade() in lib/strategyStats.ts; ?owner=master on /admin/strategies/:key filters before computeStrategyDetail; TradesTable has its own All / Master only switch, hidden when the page is already master-only.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'strategy-pages-after-fees',
    date: '2026-11-19',
    kind: 'improved',
    area: 'Strategies',
    title: 'Admin strategy pages now show profit after exchange fees first',
    summary:
      'Every figure on the admin strategy pages is now what actually landed on the accounts, after Binance’s fee, which is the same number the exchange app shows. The figure before fees is still there: hover over (or tap) a figure to see before fees, the fee and after fees. Customers’ own pages are unchanged and still lead with before fees.',
    howItWorks: [
      'Example: a SANTOS close on 18 Nov made +$0.18 on price, but the fee was $2.25. The list used to show +$0.18 in green. It now shows −$2.07 in red, and the hover shows +$0.18 before fees, −$2.25 fees.',
      'This covers the strategy list, each strategy’s page (the totals, the trade list, the equity curve, the per-coin winners and losers and the “By exchange” card), and the Strategies leaderboard. A customer’s own strategy pages and the “Strategy Analysis” card on their Performance Analytics stay as they were, before fees first.',
      'On the admin pages, win rate, profit factor, drawdown and the other ratios are worked out after fees too, so a trade that only won before fees now counts as a loss. Some win rates will read lower than before. Nothing was recalculated in the data, and invoices are unchanged.',
    ],
    technical: [
      'lib/strategyStats.ts: PnlBasis net | gross (default net, the admin pages); the trader’s StrategyDetail + StrategyAnalysisCard pass gross, and EquityCurveCard takes basis. tradePnl = realized_pnl (net), tradePnlGross adds exchange_fee back, tradePnlOn picks by basis. Twins renamed cumulativeNet → cumulativeGross, totalPnlNet → totalPnlGross; DetailTrade.pnlGross, AssetStat.totalPnlGross, ExchangeSplit.totalPnlGross. Hovers use the shared PnlBreakdown.',
    ],
    links: [{ label: 'Strategies', href: '/admin/strategies' }],
  },
  {
    id: 'submaster-role-feed',
    date: '2026-11-18',
    kind: 'new',
    area: 'Users & signals',
    title: 'A sub-master account with its own signals',
    summary:
      'There is a new account type, Sub-master: a second house account that trades its OWN signals, separately from the master’s. It has its own webhook address with its own secret. Only sub-master accounts receive those signals, and a sub-master never receives the master’s TradingView signals. It sees the normal trading dashboard, not the admin portal, and is never billed.',
    howItWorks: [
      'Example: a TradingView alert posts a LTC buy to the sub-master address. Only the sub-master’s Binance account opens it. The master and every customer are untouched. The master’s usual LTC alert still trades the master and the customers, never the sub-master.',
      'Sub-master signals are reported in the private admin Telegram group under a purple “SUB-MASTER FEED” banner. Nothing is posted in the public channel or on Discord.',
      'It uses the same coin sizes as everyone, but its own win/loss run for streak sizing. The master’s full position never holds it back.',
      'The Signal Log has a “Sub-master” filter. Admin → Webhooks lists the three new addresses, and the manual trade console can send to them.',
      'A user can be moved to or from Sub-master only while they hold no open position, because a position opened by one set of signals would never receive its close from the other.',
    ],
    technical: [
      'user_credentials.type = submaster (UserCredential::SUBMASTER; not in EnsureAdmin::ROLES or the staff group). WebhookPaths::SUBMASTER + feedForRole(); /engine/{x}/accounts → feed: submaster. Engine hooks.SUBMASTER_FEED / FEED_PATHS / PRIVATE_FEEDS, BINANCE_ABCD_SUBMASTER_WEBHOOK_SECRET (= API ENGINE_SUBMASTER_WEBHOOK_SECRET, mirrored). trade_logs.feed widened to 16 chars.',
    ],
    links: [
      { label: 'Webhooks', href: '/admin/webhooks' },
      { label: 'Signal Log', href: '/admin/trade-logs?feed=submaster' },
    ],
  },
  {
    id: 'high-risk-alerts',
    date: '2026-11-18',
    kind: 'new',
    area: 'Alerts',
    title: 'High-risk alerts by email, on the Overview, and proof when a trade reaches the wrong accounts',
    summary:
      'Serious problems are now emailed at once to the high-risk list and stay in red at the top of Admin → Overview → Needs attention until someone marks them resolved. Every trade is also checked against who it was meant for. If an account outside a signal’s group gets filled, the Signal Log row shows exactly which accounts, and the alert goes to Telegram as well.',
    howItWorks: [
      'Six problems raise an alert: (1) a trade filled accounts outside its group, for example a customer filled from the sub-master’s signal; (2) a close failed for good, so a position may still be open; (3) the kill switch switched a coin off; (4) the master’s or sub-master’s exchange key was refused; (5) the bot engine stopped answering for about 4 minutes; (6) a signal was refused because the bot could not load the coin list.',
      'One problem is one alert. If it keeps happening, the alert counts it again (“seen 5 times”) and emails at most once an hour, so the inbox is not flooded.',
      'Two alerts close themselves: a key that works again, and the engine answering again. The rest stay until an admin presses “Mark resolved”, with an optional note.',
      'The check does not trust the bot. For every filled entry it looks up each account owner’s role and compares it with the signal’s group. Closes are never judged, because an open position must always be closable.',
    ],
    technical: [
      'App\\Services\\Alerts\\RiskAlerts (risk_alerts table, emailed to TRADE_ALERT_EMAILS via RiskAlertNotice, hourly re-email, engine POST /admin/risk-alert for Telegram) and FeedAudit (on POST /engine/{x}/trade-logs, entries only → trade_logs.breach). engine:watch every 2 min (ENGINE_HEALTH_WATCH, default on in production). Overview attention.risk_alerts (full admins); POST /admin/risk-alerts/{id}/resolve. The health banner and hourly summary now include the sub-master feed.',
    ],
    links: [{ label: 'Overview → Needs attention', href: '/admin?tab=overview&view=attention' }],
  },
  {
    id: 'kill-switch-price-losses',
    date: '2026-11-17',
    kind: 'improved',
    area: 'Trading assets',
    title: 'The kill switch ignores losses caused only by the exchange fee',
    summary:
      'The kill switch now counts a loss only when the master’s trade lost money on price. A trade that went the right way but ended slightly negative because of the exchange fee no longer counts as a loss, and it ends the losing run like a win.',
    howItWorks: [
      'Example: SANTOS on 13 Nov made +$1.94 on price, and the $2.29 exchange fee turned it into −$0.35. Before, that counted as a loss toward the kill switch. Now it counts as a win, because the strategy called the direction right.',
      'A real loss still counts as before: a trade that lost $8.38 on price and $13.11 after fees is one loss.',
      'Nothing else changed: only the master’s trades count, the number you set per coin is the same, and turning the coin back on starts the count again.',
    ],
    technical: [
      'KillSwitch::masterLossRun: a close is a loss when realized_pnl + COALESCE(exchange_fee, 0) < 0; a before-fees result ≥ 0 ends the run. Rows with no fee recorded are already gross. Streak sizing is unchanged (still after fees).',
    ],
    links: [{ label: 'Trading assets', href: '/admin/assets' }],
  },
  {
    id: 'grok-creatives',
    date: '2026-11-17',
    kind: 'new',
    area: 'AI Access',
    title: 'Grok can see Creatives, and make images and clips when allowed',
    summary:
      'Grok can now answer questions about Creatives: the content plan, the video projects, what was generated and what it cost, the budget, the brief and the team’s chats. On a key switched on for it, Grok can also make images and clips on Higgsfield and save post ideas. Everything it makes is labelled “Grok”.',
    howItWorks: [
      'Reading works on every key: “What’s planned for TikTok this week?”, “Which scenes of the BTC video failed and why?”, “How much of this month’s budget is left?”.',
      'Making something takes two steps. Example: “Make a still of Pixel celebrating a green day.” Grok asks Higgsfield for the price (free) and answers “about $0.004, $73 of $100 left this month. Shall I start it?” Only after you say yes does it start, and that price can be started only once.',
      'Limits: at most $1.00 for one image or clip, $20 a day per key, and never past the team’s monthly cap. Pixel’s pictures and posts may never carry a money amount or a customer’s name, even though Grok can read them.',
      'It is OFF for every key until a full admin presses “Allow creating” on that key in Admin → AI Access (confirmed first). The key shows what its Grok spent today and this month. “Switch off” returns it to reading only.',
      'What Grok makes appears in the Gallery and the Budget as “Grok”; post ideas land in the planner at the Idea stage for the team to review. Nothing is posted by itself.',
    ],
    technical: [
      'CreativeTools (8 read tools) and CreativeMakeTools (price_generation, start_generation, save_plan_idea; a KeyAwareToolset listed and run only for ai_access_keys.can_create). Quotes in cache 15 min, pulled on start. creative_generations.ai_access_key_id; PUT /admin/ai-access/keys/{id} {can_create}. Download links: signed, 24 h. The Creatives assistant’s query_data still runs only the data tools (AiTools::dataToolNames), so its tool list did not change.',
    ],
    links: [{ label: 'AI Access', href: '/admin/ai-access' }],
  },
  {
    id: 'creatives-shared-chats',
    date: '2026-11-17',
    kind: 'improved',
    area: 'Creatives',
    title: 'Creatives chats are shared by the whole team, with names on every message',
    summary:
      'Every staff member can now see and continue every chat with the Creatives assistant. Each message shows who wrote it and when, and each video has one chat for the whole team.',
    howItWorks: [
      'The new “Chats” button (Creatives top bar, and in the video editor’s chat) lists the team’s chats from the last 7 days: who started each, who wrote in it, and the latest message. Open one to read it or carry on.',
      'Each message shows its author, for example “Dima · 14:02”.',
      'In the video editor everyone lands in the same chat for that video. “New chat” starts the next one for everyone; the old one stays in the list.',
      'While the assistant is answering someone, the chat waits for that answer to finish. A teammate who types meanwhile sees “The assistant is still answering Dima in this chat. It’s yours in a moment.” This keeps two people’s requests from getting mixed up.',
      'A teammate’s new messages appear on your screen within about 10 seconds, without refreshing.',
      'When someone is making clips, everyone sees it: the editor says “Dima is generating — 2 of 3 steps done” (“You are generating” for yourself), and the video list says “Dima is generating”. Nobody is blocked; a teammate can still add or remake other scenes.',
      'Anything the assistant makes or spends is recorded under the person it was answering.',
    ],
    technical: [
      'CreativeAgent::resolveSession: any staff member may open a chat by id; the editor chat is the newest live session of the video (any user). Person messages store display.author. answeringFor(): a cache hold per session while a turn says continue (SESSION_BUSY names the person, 180 s TTL). CreativeAgentSession::actor() = the person being answered (plans, videos, job owner). GET /admin/creatives/agent/sessions. Idle poll 10 s.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'creatives-faster-generation',
    date: '2026-11-17',
    kind: 'improved',
    area: 'Creatives',
    title: 'Videos are made faster, and each scene shows how long it is taking',
    summary:
      'A scene being made now shows a live timer and how long that usually takes, so a slow scene no longer looks stuck. More scenes are made at the same time, and a video keeps moving while nobody has the editor open.',
    howItWorks: [
      'Timer: “Making the still image (1 of 2) · 1 m 40 s · usually about 3 min” on the scene, and the elapsed time on its tile in the timeline. Past 1.5 times the usual time it says it is taking longer than usual and carries on by itself. The “usually” figure comes from our own finished generations, so it appears once each model has a few.',
      'Why a Kling scene takes two waits: Higgsfield first makes a still image, then animates it. Higgsfield’s own rendering is most of the time and is outside our control.',
      'Up to 6 steps of a video now run at once (was 4), so a 6-scene Kling video starts all six stills together.',
      'With the editor closed, the server now checks Higgsfield about every 30 seconds while something is being made (was every 2 minutes), so a still’s animation starts sooner. When nothing is being made it does no extra work.',
    ],
    technical: [
      'CreativeAgentJobs::MAX_IN_FLIGHT 4 → 6. creatives:poll --for=100 --every=30 (odd minutes, runInBackground; stops as soon as nothing runs). Steps record started_at / ended_at. CreativeTimings: median submit → done per model over 60 days, ≥ 3 runs. Scene payload: progress {started_at, step, steps, step_label, waiting, typical_seconds}.',
    ],
    links: [{ label: 'Video projects', href: '/admin/creatives?panel=videos' }],
  },
  {
    id: 'creatives-scene-history',
    date: '2026-11-17',
    kind: 'new',
    area: 'Creatives',
    title: 'Video editor: a history of every attempt, and why one failed',
    summary:
      'Every attempt at a video’s scenes is now kept: when it started, how long it took, whether it was made or failed, Higgsfield’s own reason, what it cost and who started it. Regenerating a scene no longer wipes out why it failed before.',
    howItWorks: [
      'Click a scene: under it, “Attempts” lists its latest tries. Example: “Failed · Still image · Character image · Higgsfield’s moderation blocked this result. Nothing was charged · took 45 s · $0 · by Dima”, then the retry: “Made · took 2 m 05 s · $0.07 · by Christian”.',
      'The new “History” tab lists every attempt at every scene of the video, newest first, with how many failed. Click one to jump to its scene.',
      'A step that never started (because the still before it failed) says so, and costs nothing.',
    ],
    technical: [
      'GET /admin/creatives/videos/{id}/history (CreativeVideoHistory): every step of every job of the video past Go, with its generation; started_at / ended_at on steps from now on, generation times for older ones.',
    ],
    links: [{ label: 'Video projects', href: '/admin/creatives?panel=videos' }],
  },
  {
    id: 'telegram-whatsapp-required',
    date: '2026-11-16',
    kind: 'new',
    area: 'Sign-up',
    title: 'Telegram and WhatsApp are required to sign up and to connect an exchange',
    summary:
      'Every new customer now gives their Telegram username and WhatsApp number when signing up, so the team can always reach them. Customers who signed up before are reminded on their dashboard and cannot connect a new exchange until both are filled in. Exchanges they have already connected keep trading as normal.',
    howItWorks: [
      'Sign-up: the third screen ("Where can we reach you?") asks for Telegram and WhatsApp, and both must be filled before "Continue". WhatsApp has a country picker beside the number, so a customer in the Philippines picks Philippines (+63) and types 0917 123 4567 the way they write it at home; it is saved as +63 917 123 4567. Discord is still optional. The Discord sign-up asks for the same two.',
      'Existing customers without them: a pop-up on the dashboard (once per visit, "Go to Settings" or "Later") and a caution strip that stays until both are saved. Settings → "Telegram, WhatsApp & Discord" is where they fill them in.',
      'Connecting an exchange: the page says "Add your Telegram username and WhatsApp number first" with a button to Settings, instead of the wizard. Accounts already connected keep trading, and can still be renamed or disconnected.',
      'Once saved, Telegram and WhatsApp can be changed in Settings but not emptied.',
      'Staff accounts (admin, master, tester and the rest) are never locked out.',
      'Admins see the WhatsApp number on the customer’s profile and on the Sign-up info tab; clicking it opens a WhatsApp chat.',
      'Both are typed by the customer and not checked: we check that the number looks like a phone number with a country code, not that it belongs to them.',
    ],
    technical: [
      'user_contact_handles.whatsapp (E.164) — migration 2026_11_16_000001. ContactHandles::REQUIRED = telegram + whatsapp: required on POST /auth/register and /auth/discord/complete, "sometimes|required" on PUT /user/contacts. GET|PUT /user/contacts also return missing[] and connect_locked (type = user only). ExchangeAccountController::store answers 422 CONTACTS_REQUIRED. AiRedactor now drops contacts / whatsapp / phone fields by name. Frontend: lib/whatsapp (calling codes, compose/split), components/auth/WhatsAppInput, dashboard/ContactsGate, the connect page lock. Privacy Policy updated (sections 2, 3, 9).',
    ],
    links: [
      { label: 'Settings (as a customer)', href: '/dashboard/settings#contacts' },
      { label: 'User Management', href: '/admin/users' },
    ],
  },
  {
    id: 'streak-sizing-follows-master',
    date: '2026-11-13',
    kind: 'improved',
    area: 'Trading assets',
    title: 'Smaller trades after losses follow the master, not each customer',
    summary:
      'After a run of losses on a coin, the bot trades smaller. Until now each customer counted their own wins and losses, so a customer could be cut even when the master won. Now every customer follows the master’s results on that coin: if the master wins, nobody is cut. SANTOS’s smaller sizes were also changed to 200, then 150, then 100.',
    howItWorks: [
      'Example from SANTOS on 12 Nov: the master closed +$6.82. Two customers got slightly worse prices and, after exchange fees, ended at −$0.28 and −$0.11. The bot counted that as a loss for them, so on the next trade (+1.5%, the best of the week) they traded about a third of their normal size. With this change they would have traded full size, like everyone else.',
      'If the master loses several in a row, every customer is cut together, including one whose own last trade was a win.',
      'Test accounts (the QuantLab signal line) still count their own trades, because they trade different signals.',
      'On an exchange where the master has no real-money account (Bybit today), each account still counts its own trades, as before.',
      'SANTOS: normal size 400; after 1 loss 200, after 2 losses 150, after 3 or more 100 (it was 125, 70 and 50).',
      'Admin → Trading Assets → Streak Sizing now shows the master’s current run under “Right now”.',
    ],
    technical: [
      'StreakSizing::followedRuns replaces the run of every account owned by a user or the master with StreakSizing::masterRun (the master’s real-money accounts on the venue, KillSwitch::masterKeys, read as one history). GET /engine/{x}/streaks and GET /admin/assets/{id}/streaks use it and also return master_run. No engine change. Tests in StreakSizingTest.',
    ],
    links: [{ label: 'Streak Sizing Settings', href: '/admin/assets?tab=streak-sizing' }],
  },
  {
    id: 'creatives-friendly-endings',
    date: '2026-11-12',
    kind: 'improved',
    area: 'Creatives',
    title: 'Videos end with a friendly goodbye, not a risk warning',
    summary:
      'The video assistant used to close every video that showed a figure with a "Crypto trading is risky" card, and when asked to make that card friendlier it only changed the title to something vague. Videos now end on a warm sign-off that fits the story, and the assistant reads the whole video before it changes a scene.',
    howItWorks: [
      'When the assistant plans a video, the last scene is a friendly sign-off: Pixel waving, "See you next week" and the site name. It no longer adds a risk-warning card or words like "risky" or "warning" on screen. You can still ask for the disclaimer card if you want one.',
      'The post caption still ends with "Past performance does not guarantee future results." whenever the video shows a figure. That line is added automatically, as before.',
      'When you ask it to change one scene, it first reads every scene, card and caption, so the new text continues the story. Example: asked to make the last card of the RENDER weekly recap friendlier, it should write a real goodbye such as "That\'s RENDER\'s week. See you next Friday!" instead of "A friendly note from Pixel".',
      'The playbook and the style guides on the Creatives page were updated the same way. Lines the team had already rewritten were left as they were.',
    ],
    technical: [
      'CreativeAgentPrompt::SYSTEM (videos rule, editor-chat rules, hard rule 2), CreativeAiPrompt::SYSTEM rule 2, CreativeFacts brand.risk → brand.disclaimer. Migration 2026_11_12_000006 rewrites only the exact seeded lines in creative_settings.playbook_markdown and creative_styles.markdown (reversible). The caption disclaimer stays enforced in PHP (CreativeAiOutput::ensureDisclaimer). Test: CreativesFriendlyEndingTest.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'trade-failure-emails',
    date: '2026-11-12',
    kind: 'new',
    area: 'Signal Log',
    title: 'Failed trades are emailed: an hourly summary, and at once when a close fails',
    summary:
      'Problems with trades used to reach only the private Telegram group. They now also come by email, without flooding the inbox: one summary per hour, sent only when something needs a look, and an immediate email when the bot cannot close a position.',
    howItWorks: [
      'Every hour, at two minutes past, the bot looks at the hour that just ended. If any account had an order refused, an entry shrunk or skipped at Binance’s position limit, or a signal was rejected, one email lists them per signal, with the customer’s name and the exchange’s own error. A clean hour sends nothing.',
      'A failure the bot fixed by itself on a retry is shown in green as fixed, and does not trigger an email alone. Blocked API keys and similar problems that repeat on every signal are only counted, since they have their own screens.',
      'When Binance refuses a close, or the bot gives up after all its retries, an email goes out straight away: the position may still be open, and that cannot wait an hour. It names each account and links to Open positions, where it can be closed.',
      'Example: at 09:14 SANTOS SHORT, one customer’s entry was shrunk from 10,000 to 4,250 coins to fit Binance’s $10,000 limit, and another had “Margin is insufficient”. Both appear in the 10:02 email.',
    ],
    technical: [
      'TRADE_ALERT_EMAILS (comma list, box-local, empty = off). `trade-alerts:digest` hourlyAt(2) → App\\Services\\Admin\\TradeFailureDigest over trade_logs (main feed, SignalHealth classes, retries folded within 60 min), once per hour (Cache::add). Engine stuck_exits.report → POST /api/engine/{x}/alerts/exit-stuck from the two red "EXIT FAILED — MANUAL ACTION" paths (live-run rejection, retry queue give-up), exits and main feed only. Both templates in EmailCatalogue (trade-failure-summary, trade-exit-stuck).',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs?view=issues' }],
  },
  {
    id: 'engine-shrinks-to-binance-limit',
    date: '2026-11-12',
    kind: 'new',
    area: 'Trading engine',
    title: 'The bot shrinks an entry that would pass Binance’s position limit',
    summary:
      'Binance refuses any order that would make a position bigger than it allows at the coin’s leverage. Trade sizes grow with each account’s balance, so a customer who deposits enough would have had their later entries refused with nobody watching. The bot now cuts such an entry down to what fits, and skips it only when the position is already at the limit.',
    howItWorks: [
      'Before each entry on Binance, the bot checks the coin’s limit at its leverage and how much of the position is already open. If the new entry would go over, it is reduced to fit, keeping a 3% margin for price moves. If there is no room at all, the entry is skipped as “Binance position limit reached”.',
      'Example: SANTOS at 10× allows $10,000. A 25,000 USDT customer’s third entry would take the position from $8,000 to $12,000, so it is cut to about $1,700. The other accounts trade as usual.',
      'Exits are never touched: an open position can always be closed. If the limit cannot be read, the entry goes out exactly as before.',
      'Shrunk entries carry a “Shrunk to fit Binance’s limit” tag in the Signal Log and appear in the hourly trade email, so the size can be lowered on purpose.',
    ],
    technical: [
      'binance_abcd/exchange_limit.py: fit() before handle_entry in _run_account; brackets from /fapi/v1/leverageBracket cached per host+symbol 10 min (failed read 1 min), mark price 30 s; usable = cap × (1 − BINANCE_ABCD_LIMIT_SAFETY, default 0.03); shrink floored to step, skip below $6. Skip reason "exchange limit reached" → SignalHealth limit_reached (problem). Binance only; a refused leverage disables the check for that entry.',
    ],
    links: [{ label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  // ── 2026-11-12 ───────────────────────────────────────────────────────────
  {
    id: 'creatives-editor-chat',
    date: '2026-11-12',
    kind: 'new',
    area: 'Creatives',
    title: 'A chat inside the video editor that works on the scenes you pick',
    summary:
      'The video editor now has the Creatives assistant on its right side. Click a clip and the chat works on that clip; pick several and it works on those; pick none and it works on the whole video. It can improve one scene with AI, or make free changes (shorter scenes, a new order, captions, music) straight from a sentence.',
    howItWorks: [
      'Open a video project. The chat sits on the right; hide it to a slim bar with the arrow button (the editor remembers this on your computer). On a smaller screen it opens from the Chat button.',
      'Click a clip on the timeline or in the scene list to target it: it gets a gold ring and the message box shows "Scene 3 · The city at night". Ctrl (Cmd on a Mac) adds more, Shift picks a run, and dragging across the scene track picks every clip the drag crosses. Esc or "All scenes" goes back to the whole video.',
      'Each scene has "Improve with AI": it targets that scene, opens the chat and starts the sentence "Improve the visuals of scene 3: " for you to finish. The assistant rewrites that scene\'s prompt and proposes a priced job; nothing is made or spent until someone presses Go.',
      'Free changes need no Go: "make scene 1 three seconds", "move the score card first", "remove the music" are applied at once and the timeline updates.',
      'Your own unsaved edits are saved before each message, so the assistant always sees, and never overwrites, what you just changed.',
    ],
    technical: [
      'GET /admin/creatives/agent/session?video_id=N (the video\'s own session per person), POST /agent/sessions {video_id}; /agent/turn takes focus_scene_ids (≤ 12, sent with that message only). The editor flushes its autosave before a message and re-reads the video after any create_video / add_scenes / edit_video activity, or when one of its jobs moves.',
      'Selection rules are pure and unit-tested (lib/videoEditor/selection.ts). New agent tool edit_video (free edits, non-strict).',
    ],
    links: [{ label: 'Creatives → Videos', href: '/admin/creatives?panel=videos' }],
  },
  {
    id: 'creatives-storyboard',
    date: '2026-11-12',
    kind: 'new',
    area: 'Creatives',
    title: 'The assistant shows a storyboard, and its reasoning, before it builds',
    summary:
      'Before the assistant builds a video of two or more scenes it now shows a storyboard: every scene with its length, which AI makes it, whether Pixel is in it, what we will see, why, and an estimated price. Its reasoning can be read too, under "How it\'s thinking". Scenes can be any length, for example 3 seconds.',
    howItWorks: [
      'Ask for a video in Generate mode. The assistant answers with a storyboard card, for example: 4 scenes, 15 seconds, about $1.92 — "Hook, 3 s, Kling (silent), made 5 s and trimmed to 3 s, about $0.27: a hook under 3 s because TikTok decides in the first seconds".',
      'Below it, it asks "Build it?" with buttons. Only after "Yes" does it build, and the clips still wait for Go on the priced job. Storyboard prices are estimates; the job card shows the exact price.',
      'Any scene length from 2 to 15 seconds: Kling makes 5 or 10 seconds and the editor trims to the length asked; Seedance makes the length asked (4 seconds at least).',
      'Above the assistant\'s answers, "How it\'s thinking" opens a short summary of its reasoning (closed by default). It costs nothing extra.',
    ],
    technical: [
      'New non-strict tool show_storyboard (no money, a display row kind "storyboard" priced from local rates without calling Higgsfield). Assistant messages carry thinking (the summarized thinking blocks, display "summarized"). TOOLS_VERSION 3: chats open before this start fresh once.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'creatives-editor-compact',
    date: '2026-11-12',
    kind: 'improved',
    area: 'Creatives',
    title: 'A compact video editor that fits the screen',
    summary:
      'The video editor took too much room. It now fits one laptop screen (1366×768) without scrolling: one header line, the preview beside the scene list, a slimmer timeline below, and the chat on the right.',
    howItWorks: [
      'Header: back, the title, the platform, shape and style, the length, "Saved", Export MP4, and "⋯" for Delete (which still asks first).',
      'The preview sizes itself to the screen\'s height; the scene list and the Captions / Sound / Look tabs scroll on their own; the timeline rows are about half as tall. "Add scenes with AI", "From the Gallery" and "Card · free" are at the top of the Scenes tab.',
      'A running or priced job is one slim line; "Review and Go" opens the full job card with its price.',
      'Between 1024 and 1279 pixels wide the chat opens as a drawer from the right; on a tablet or phone the page stacks and the chat is a sheet from the bottom. Exporting still needs a computer.',
    ],
    links: [{ label: 'Creatives → Videos', href: '/admin/creatives?panel=videos' }],
  },
  {
    id: 'assets-binance-position-limit',
    date: '2026-11-12',
    kind: 'new',
    area: 'Trading assets',
    title: 'The coin editor shows Binance’s position limit for every account',
    summary:
      'Binance only accepts a position up to a certain size at each leverage, and refuses every entry above it. SANTOS at 10× tops out at $10,000. Because trade sizes grow with each account’s balance, a size that fits today can stop fitting once a customer deposits more. The coin editor now checks the size you are typing against that limit for every real-money account before you save.',
    howItWorks: [
      'Open a Binance coin under Trading Assets. Below the Binance check, a new "Binance position limit" card shows the most Binance accepts at the coin’s leverage, the biggest account’s full position against it, and how far the price can rise before it reaches the limit.',
      'Example: SANTOS at 400 per entry, 3 entries, 10×. The master (about 17,000 USDT) builds a full position of about $7,750, which is 78% of the $10,000 limit. The card says it is safe up to an account balance of about 21,900 USDT.',
      'If any account would go over, the card names it in red and the save confirmation warns that its later entries would be refused. If Binance does not allow the leverage at all (the 9 Nov SANTOS problem), it says so and names the highest leverage allowed.',
      '"Every account" opens the full list: each account’s balance, its full position in coins and dollars, and the share of the limit it uses.',
    ],
    technical: [
      'POST /api/admin/assets/position-limit (admin, throttle 30/min) → EngineCache::sizeCheck → engine POST /admin/size-check (X-Admin-Secret). binance_abcd/size_check.py: GET /fapi/v1/leverageBracket with the master’s key (weight 1) + public premiumIndex mark price; projects each non-demo account with the engine’s own _scale_qty / _increment_cap; cap at leverage L = max notionalCap over brackets with initialLeverage ≥ L.',
      'Read-only: nothing is stored and no order is placed. Engine 5xx is answered 503 (never 502).',
    ],
    links: [{ label: 'Trading Assets', href: '/admin/assets' }],
  },
  {
    id: 'creatives-v2-assistant-502',
    date: '2026-11-12',
    kind: 'fixed',
    area: 'Creatives',
    title: 'The Creatives assistant answers again after the video-editor release',
    summary:
      'Right after the video editor went live, every message to the Creatives assistant failed with "Request failed (502)". Anthropic refused the assistant\'s new list of abilities as too complex to check strictly, so nothing was answered and nothing was charged.',
    howItWorks: [
      'The four abilities where a mistake would cost money or show the wrong buttons (proposing a job, building a video, adding scenes, asking with buttons) are still checked strictly. The others are checked by our own server instead, which tells the assistant what to fix when an answer is malformed.',
      'When the AI or Higgsfield cannot be reached, the page now shows a clear sentence instead of "Request failed (502)".',
      'Messages sent while it was failing are answered when the person tries again; no chat had to be restarted.',
    ],
    technical: [
      'Anthropic 400 "The compiled grammar is too large" with all 20 tools strict; strict is now limited to CreativeAgentPrompt::STRICT_TOOLS (ask_choices, propose_job, create_video, add_scenes), measured live. New `php artisan creatives:check-agent-tools` (one minimal live call) because count_tokens does not compile the grammar.',
      'Creatives provider-unavailable errors are 503 instead of 502: Cloudflare replaces an origin 502 with its own error page, which hid the JSON message.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'creatives-v2-editor',
    date: '2026-11-12',
    kind: 'new',
    area: 'Creatives',
    title: 'A video editor that makes the whole marketing video, as one MP4',
    summary:
      'Creatives can now finish a video instead of only making single clips. A video project holds up to 30 seconds of scenes on a timeline. The AI makes all of its clips at once, each one lands in its place as soon as it is ready, and the team adds captions, music, a voiceover and arcade sound effects, then downloads one MP4 ready for TikTok or X.',
    howItWorks: [
      'Admin → Creatives → Videos → New project: pick the platform (X or TikTok), the shape (tall 9:16, wide 16:9 or square 1:1) and a style. The editor opens. The assistant can also start a project from the chat ("make a 20-second video of this week").',
      '"Add scenes with AI": describe up to six scenes. For each one choose Kling (silent and cheaper: about $0.27 for 5 seconds) or Seedance (comes with its own sound: about $1.32 for 5 seconds), and whether Pixel appears in it (off unless you switch it on). Nothing is spent until you press Go on the priced job; then every clip is made at the same time, about 3 to 8 minutes for a whole video.',
      'Free "template cards" are drawn in the browser and cost nothing: a title card, a HIGH SCORE board, a LEVEL UP card, a stat card and the disclaimer card, in a clean look or an 8-bit pixel look. Put exact figures on these cards rather than inside an AI clip.',
      'On the timeline: drag a scene\'s edges to trim it, move scenes left or right, add captions (with "Add the disclaimer"), pick music, record or upload a voiceover (the music dips under the voice by itself), and place arcade sounds (coin, power-up, level-up and more). The built-in chiptune makes a new melody at a click and needs no licence. An optional "Pixel look" turns the clips into 8-bit blocks with scanlines.',
      'Export MP4 makes the file in your own browser (Chrome, Edge or Safari 26+), so the server that runs the bot is never slowed down. Higgsfield deletes clips after 7 days, so export within a week of making them; the editor counts down and says which clip is gone.',
      'On a phone the editor shows the video and lets you reorder scenes; exporting needs a computer.',
    ],
    technical: [
      'Route /admin/creatives/editor/:id (lazy chunk). API: /admin/creatives/videos* (CreativeVideos), scenes/propose (prices only; Go = the existing agent-job approve, by any staff member), /exported (metadata only — no video is stored). The timeline document is client-owned JSON (captions, look, music, voiceover, sfx, clip audio volume, ducking), autosaved 1.5 s after an edit; the project is re-read every 5 s while a scene is planned or generating.',
      'Export: mediabunny over WebCodecs in a Web Worker (H.264 + AAC, 30 fps, 1080×1920 / 1920×1080 / 1080×1080, fast-start MP4); @mediabunny/aac-encoder is loaded only when the browser has no AAC encoder. Clips come from the CDN, falling back to our signed download. The soundtrack is mixed in an OfflineAudioContext on the main thread. Preview and export share the drawing code (lib/videoEditor/templates.ts, look.ts).',
      'Chiptune and sound effects are procedural and deterministic (preset + seed; lib/videoEditor/chiptune.ts, sfx.ts). Audio library: /admin/creatives/audio (15 MB each, 40 files at most, signed file links).',
    ],
    links: [{ label: 'Creatives → Videos', href: '/admin/creatives?panel=videos' }],
  },
  {
    id: 'creatives-v2-styles',
    date: '2026-11-12',
    kind: 'new',
    area: 'Creatives',
    title: 'Marketing styles, buttons in the chat, and Pixel only where he is wanted',
    summary:
      'Videos can now come out in different looks. A library of marketing styles (Data recap, Pixel arcade, Pixel storytime, Cinematic b-roll, Fast cut) tells the assistant how a video should look and sound, and a video playbook says how every video is built. Before it builds a video the assistant asks the platform, the shape and the style with buttons in the chat, then shows the scene list and asks "Build it?".',
    howItWorks: [
      'Admin → Creatives → Styles: each style has a one-line summary, its rules in plain text and the defaults a new video gets (platform, shape, how much Pixel, Kling or Seedance, the caption look, the card look, the music, the Pixel look). Anyone on the team can edit one, switch it off or add a new one.',
      '"Pixel arcade" is the 8-bit style: a pixel-art world, a HIGH SCORE card for the week\'s result, a LEVEL UP card, chiptune music and coin and power-up sounds.',
      'Pixel is now OFF by default: he appears only in the scenes a style or a plan asks for (usually one scene, or none). The rest is b-roll, charts and text.',
      'For each scene the assistant picks Kling (silent and cheaper, the music carries it) or Seedance (with its own sound, for dialogue or effects).',
      'Admin → Creatives → Playbook is the base every video follows. Admin → Creatives → Context shows exactly what the assistant reads before it answers, with a Copy button for each part.',
      'Because the assistant learned new tools, open chats were closed once and a fresh chat opened. Memory, the brief and the plans are unchanged.',
    ],
    technical: [
      'creative_styles (/admin/creatives/styles; delete refused while a video uses it), creative_settings.playbook_markdown (/admin/creatives/playbook), GET /admin/creatives/agent/context (read-only). Agent tools v2: ask_choices (a "choices" chat row; a button sends its value as the next message), get_style, create_video, add_scenes, get_video, list_videos. creative_agent_sessions.tools_version: an older chat is not resumed (notice "new_tools").',
      'Seedance text-to-video is a new Studio model ("seedance-text-video"): Seedance with sound and no character pictures.',
    ],
    links: [
      { label: 'Creatives → Styles', href: '/admin/creatives?panel=styles' },
      { label: 'Creatives → Context', href: '/admin/creatives?panel=context' },
    ],
  },
  {
    id: 'creatives-v2-data',
    date: '2026-11-12',
    kind: 'new',
    area: 'Creatives',
    title: 'The assistant can look up our trading data; posts stay public figures only',
    summary:
      'In the Creatives chat the assistant can now answer questions about our own data, the same way the Grok connector does: signals, trades, coins, customers and billing. Anything meant to be POSTED still uses only the public results (the same percentages and trade counts the Telegram recaps show), and the server refuses a plan or a video that contains a dollar amount or a customer\'s name.',
    howItWorks: [
      'Ask, for example, "how did RENDER do on Binance this week?" or "which coin traded most this month?". The chat shows a quiet "Looked up" line while it reads.',
      'Results for a post can now be asked per exchange and per coin, day by day ("last 7 days on Binance, LTC only").',
      'If the assistant tries to put a dollar figure or a customer\'s name into a plan, a caption, a scene or a card, the save is refused and it is told why. What people type by hand is not checked.',
    ],
    technical: [
      'Agent tools query_data (the AI Access toolsets, redacted, answers capped at 60 KB) and get_week_results (+ days, exchange, coin, daily). Post guard PRIVATE_IN_POST on create_plan / update_plan / create_video / add_scenes: money amounts and the names of customer accounts.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'creatives-seedance-rate',
    date: '2026-11-12',
    kind: 'fixed',
    area: 'Creatives',
    title: 'Seedance videos are priced at Higgsfield\'s current rate',
    summary:
      'A Seedance video reserved more of the monthly budget than it really cost: a 5-second clip at 720p held about $2.31 while Higgsfield charges about $1.32. It is now priced at Higgsfield\'s own current rate, so the budget is no longer used up early.',
    howItWorks: [
      'Seedance now costs about $0.26 a second at 720p and about $0.12 a second at 480p, for the character video and the new text-to-video alike. The budget still checks the price before anything is spent.',
    ],
    technical: [
      'CreativeModels: seedance-reference and seedance-text-video usd_per_second 480p 0.1177, 720p 0.2647 (Higgsfield\'s own answer of 2026-11-11, "without video input"); it was 0.2056 / 0.4622.',
    ],
    links: [{ label: 'Creatives → Budget', href: '/admin/creatives?panel=budget' }],
  },
  // ── 2026-11-11 ───────────────────────────────────────────────────────────
  {
    id: 'creatives-kling-price',
    date: '2026-11-11',
    kind: 'fixed',
    area: 'Creatives',
    title: 'Animated videos can be priced and started again',
    summary:
      'Any job that turned a still of Pixel into a video stopped at "Higgsfield did not give a price", so nothing was made. Higgsfield was working fine. It had started answering the price check for this one video model with a written rate ("$0.0525 per second of video") instead of a number, and the page only knew how to read a number.',
    howItWorks: [
      'The page now prices that video model itself from Higgsfield\'s published rate. Example: a 10-second clip is about $0.53, a 5-second one about $0.26. The monthly budget still checks the price before anything is spent.',
      'Still images and the character video were never affected.',
    ],
    technical: [
      'CreativeModels: kling-animate gains usd_per_second = 0.0525 (a single rate; fallbackUsd now takes a float or a per-resolution table). Its /estimate answers {type: description} since 2026-11-11.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'daily-pct-withdrawal-after-trades',
    date: '2026-11-11',
    kind: 'fixed',
    area: 'Performance Analytics',
    title: 'A withdrawal no longer blows up that day\'s percentage',
    summary:
      'When a customer withdrew money on a day a trade closed, the day\'s percentage was measured on what was LEFT after the withdrawal. One customer emptied about $16,000 a few hours before a losing close and that day read −47%, while the strategy lost −2%. The trade had been sized on the money still in the account, so a withdrawal now counts after that day\'s trades.',
    howItWorks: [
      'Affects only days where a withdrawal and a closed trade fall on the same day: the P&L calendar cell, Period Return on Performance Analytics, and the Customer profit card. Example: that customer\'s 22 Oct goes from −47% to about −2%, and his October from −45.7% to −0.3%.',
      'Deposits are unchanged: they still count before the day\'s trades. Dollar figures, invoices and the public track record are unchanged.',
    ],
    technical: [
      'UserStatsService::capitalWalk: max(flow, 0) before the day\'s P&L, min(flow, 0) after it. daily_returns rows are rewritten by pnl:daily-returns (every 15 min) or on the next analytics read. PublicStatsController\'s walk is untouched.',
    ],
    links: [{ label: 'Customers tab', href: '/admin?tab=customers' }],
  },
  {
    id: 'visitors-click-a-day',
    date: '2026-11-11',
    kind: 'new',
    area: 'Visitors',
    title: 'Click a day on the Visitors chart to see that day\'s pages, sources and visits',
    summary:
      'Clicking a bar on the Visitors chart now narrows the whole page to that day: the numbers, where visitors came from, which pages they opened, countries, devices and the visitor log. The chart keeps showing the whole period, so the next day is one click away.',
    howItWorks: [
      'Admin → Visitors → click any bar. A gold strip says "Showing Oct 30, 2026 only", and everything below the chart follows that day. For a long period the bars are weeks, and a click shows that week.',
      'Click the same bar again, or "Back to the whole period", to go back. The period itself (Today, Last 7 days, Last 30 days, Custom dates) is still chosen at the top of the page.',
      'The clicked day is part of the page\'s link, so a copied link opens on the same day.',
    ],
    technical: [
      'Frontend only: ?day= (and ?day_to= for a week) in useVisitorFilters, kept inside the period; the cards fetch GET /admin/visitors/summary for that day, the log takes it as from/to, and the chart keeps the period\'s summary.',
    ],
    links: [{ label: 'Visitors', href: '/admin/visitors' }],
  },
  {
    id: 'customers-signups-chart',
    date: '2026-11-11',
    kind: 'improved',
    area: 'Admin Dashboard',
    title: 'The New sign-ups chart has dates, a scale and works on a phone',
    summary:
      'The counts were right, but the chart had no dates under its bars and only showed numbers on a mouse hover. It now has a scale, a date under every other week, the current week drawn lighter ("so far"), and tapping a bar shows its exact dates, for example "Week of Sep 21 – 27: 5 sign-ups".',
    howItWorks: [
      'Admin Dashboard → Customers → New sign-ups. Weeks run Monday to Sunday (UTC); the last bar is this week so far, which is why it is usually low.',
      'Under the chart: the total for the 12 weeks and the busiest week. "Per day" opens the Visitors page, which shows sign-ups day by day.',
    ],
    links: [{ label: 'Customers tab', href: '/admin?tab=customers' }],
  },
  {
    id: 'customers-profit-ranking',
    date: '2026-11-11',
    kind: 'improved',
    area: 'Admin Dashboard',
    title: 'Customer profit: ranked by return, this month or last, with the strategy beside it',
    summary:
      '"Top customers by profit" listed dollars over the last 30 days. In a losing stretch every customer was red, so it read as a broken top list, and the biggest account always looked worst. It is now "Customer profit": every customer who traded in the month, split into "Made money" and "Lost money", ranked by percentage return, with the master account\'s result on top for comparison.',
    howItWorks: [
      'Admin Dashboard → Customers → Customer profit. Pick This month or Last month (calendar months).',
      'The percentage is the same "Period Return" the customer\'s Performance Analytics shows: each day\'s profit over the balance that day started with, added up. Example: a customer who lost $911 on a $17,000 account and then withdrew $7,000 shows about −5%, not −9% of what is left.',
      'The dollar figure under it is after exchange fees; hover it for before fees. Clicking a name opens that customer\'s Performance Analytics.',
    ],
    technical: [
      'GET /admin/insights/customers: top_pnl_30d replaced by profit {this_month, last_month} = {from, to, master, customers[{uni_id, name, pnl, pnl_gross, fees, pct, trades}]}, built per user from UserStatsService::dailyReturns over real-money accounts (demo, sandbox, SBXINV- excluded; disconnected accounts included). Pinned in AdminInsightsTest.',
    ],
    links: [{ label: 'Customers tab', href: '/admin?tab=customers' }],
  },
  {
    id: 'mark-paid-how-and-who',
    date: '2026-11-11',
    kind: 'improved',
    area: 'Billing',
    title: '"Mark paid" now says how the money came, and who marked it',
    summary:
      'An invoice marked paid by hand used to say only "Marked paid by an admin", so later nobody could tell how the customer actually paid. Now "Mark paid" asks how the money came (bank transfer, crypto to another wallet, cash or other) and for a short note, and saves the admin\'s name. Every admin action on a customer is now recorded too: approved, rejected, suspended, fee changes, deleted invoices, disconnected keys.',
    howItWorks: [
      'Click "Mark paid" on Invoice History or on an invoice\'s page. Pick how the money came and write a note, for example "Wise transfer, ref 4471". The button stays grey until both are filled in.',
      'The invoice page then shows "Bank transfer (marked paid by an admin)", who marked it and the note. The customer\'s "payment received" email names the way the money came, never the admin.',
      'Card and USDT payments still settle by themselves and never need this. A USDT payment matched by hand on Crypto Transfers also records who matched it.',
      'Admin actions are recorded from 11 Nov 2026 on. They show on each customer\'s new Timeline tab.',
    ],
    technical: [
      'PUT /admin/invoices/{id} {status: paid} requires method (bank_transfer | crypto_wallet | cash | other) and note (≥ 3 chars) unless sandbox: true. InvoiceService::settle(…, record: [paid_by, manual_method, payment_note]) writes them in the same transaction; new invoices columns paid_by / manual_method / payment_note.',
      'App\\Services\\Admin\\AdminAudit → admin_audit_logs (actor, subject, action, summary, details JSON), best-effort, written from AdminUserController (status / role / fees / create / delete), AdminController accept / reject, AdminInvoiceController (marked paid / fee changed / deleted), AdminApiKeyController (switched on/off, renamed, disconnected, purged) and Crypto Transfers attribution.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'users-list-standing',
    date: '2026-11-11',
    kind: 'new',
    area: 'User Management',
    title: 'User Management shows who is trading, who owes us, and how they last paid',
    summary:
      'The customer list used to show only whether someone could sign in and their balance. Each row now says whether the bot is trading for them and, if not, why; how much they owe; their last payment and whether it was Stripe, crypto or by hand; and their profit this month. Filters find the customers who need something.',
    howItWorks: [
      'The Trading column reads Trading, Paused (unpaid invoice), Key blocked, Below minimum (deposit under $1,000), Waiting for balance, Switched off, Demo only or No exchange. Hover it for the full sentence.',
      'Owes shows the unpaid amount, in red with "Overdue" once it is past its due date. Last payment shows the amount, a Stripe / Crypto / By hand badge and the date. This month is the closed profit after exchange fees since the 1st.',
      'The "Needs action" chips filter the list: Owes money, Key problem, Not trading (connected, but the bot is not trading for them) and Never connected (approved, but no exchange yet).',
      'Opening a row shows each exchange account with a red "Key blocked" badge when the exchange refuses its key. On a phone, the trading status and the amount owed appear under the name.',
    ],
    technical: [
      'GET /admin/users adds trading {state, label, invoice_id, since}, key_problem, owes, last_payment, pnl_month per user (full admins only; collaborators get none) and key_status / key_blocked_at per account. One service, App\\Services\\Admin\\CustomerStatus, batched (a few queries for the whole list), mirroring the engine\'s own gates: enabled, not sandbox, owner not suspended, key not blocked, deposit ≥ ENGINE_MIN_DEPOSIT.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'profile-standing',
    date: '2026-11-11',
    kind: 'improved',
    area: 'User Management',
    title: 'A customer\'s profile says why trading is off, shows key problems and the fee building up',
    summary:
      'A customer\'s profile now answers "is the bot trading for them, and if not why" at the top and on each exchange account, shows when the exchange refuses their key, and replaces the "Commission this month" tile, which always read $0.00, with the fee building up this month.',
    howItWorks: [
      'Under the name: the trading status (for example "Paused · invoice #31 unpaid" with a link to that invoice), the amount owed, who referred them, and their Telegram and Discord. "Last active" is renamed "Last sign-in", because that is what it records.',
      'Each exchange account card shows its trading status and, when the exchange refuses the key, a red box with the reason in plain words and a link to API Keys.',
      '"Fee this month so far" is what would be billed if the month ended now: for example $8.25 = 20% of this month\'s profit after fees above the high-water mark. Under it is the last invoice, for example "Last: $34.70 Oct · paid (Stripe)".',
      'A new "Last signals" card shows the bot\'s last signals on the customer\'s accounts: filled, or skipped and why (for example "Stack already full"), with a 7-day count and a link to the Signal Log.',
      'Every invoice table on the profile shows the Stripe / Crypto / By hand badge beside "Paid".',
    ],
    technical: [
      'Bug: commissions.this_month summed invoices whose month_year is the running month, which are only created once it ends, so it was always 0. Summary now adds commissions.month_estimate (InvoiceService::computeForAccount for the running month, like the Money tab forecast; customers only, live real-money Binance accounts), month_estimate_note and last_invoice.',
      'GET /admin/users/{uniId} adds standing, referred_by, contacts and per-account key_status / key_error_reason / key_blocked_at / trading. New GET /admin/users/{uniId}/signals (SignalHealth::classify over the last 600 trade_logs of the customer\'s venues). The profile tab now lives in ?tab=.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'customer-timeline-notes',
    date: '2026-11-11',
    kind: 'new',
    area: 'User Management',
    title: 'Each customer has a Timeline of everything that happened, and admin notes',
    summary:
      'A customer\'s story used to be spread over five tabs. The new Timeline tab lists it in one place, newest first: signed up, approved, connected an exchange, first trade, every invoice issued, overdue and paid (and how), key problems, fee changes and every other admin action. Admins can add notes, such as "paid October by bank, ref 4471" or "promised to top up on Friday".',
    howItWorks: [
      'Open a customer → Timeline. Each line has a date, a category (Billing, Payment, Exchange, Admin, Note…) and who did it. Click an invoice line to open that invoice.',
      'Type a note at the top and click "Save note". Every admin sees it, with your name. Deleting a note asks first, and the deletion is recorded.',
      'Admin actions are recorded from 11 Nov 2026. Invoices, exchange accounts and trades go back to the start.',
    ],
    technical: [
      'GET /admin/users/{uniId}/timeline (App\\Services\\Admin\\CustomerTimeline: admin_audit_logs + {x}_accounts + first closed trade + invoices via PaymentMethod + user_notes), POST /admin/users/{uniId}/notes, DELETE /admin/users/{uniId}/notes/{id}. Full admins only (admin route group); hidden from collaborators.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'invoice-page-paid-via',
    date: '2026-11-11',
    kind: 'improved',
    area: 'Billing',
    title: 'Each invoice opens on its own page and says how it was paid',
    summary:
      'Clicking an invoice in Invoice History used to open a pop-up. It now opens its own page, which also shows how the invoice was paid: by card through Stripe, or in crypto (USDT). A customer\'s October invoice ($24.04), for example, now reads "Paid on November 10, 2026 · Stripe".',
    howItWorks: [
      'Open Invoice History and click any invoice (or its View button). The page shows the customer, the amount, the status and, beside the paid date, a Stripe or Crypto badge.',
      'A "How it was paid" card gives the details: the method, when it was paid, the amount, and the payment\'s reference with a Copy button. For a crypto payment it also shows how much USDT actually arrived (it can be a few cents short when the customer\'s exchange takes a withdrawal fee) and a link to the transaction on TronScan. For a card payment, paste the reference into Stripe\'s search to find it there.',
      '"How this bill was worked out", the billing period, the high-water mark and the fee breakdown are all on the same page, with "Printable invoice" and "Mark paid" at the top.',
      'A customer\'s profile opens the same page from its Invoices tab and from a month\'s fee on Performance Analytics. "Back" returns to where you were: the same list filter, or the same profile tab.',
      'Each invoice has its own link (pixel-alpha.com/admin/invoices/15), so it can be sent to a colleague.',
    ],
    technical: [
      'Route /admin/invoices/:id → pages/admin/AdminInvoiceDetail.tsx; AdminInvoiceDetailModal removed (its sections are components/admin/invoices/AdminInvoiceFacts.tsx; payment is InvoicePaymentCard.tsx).',
      'GET /admin/invoices/{id} adds user_name, user_email and payment {provider, kind card|crypto|manual|unknown, label, test, reference, paid_amount, paid_at, network, explorer_url, received}. App\\Services\\Billing\\PaymentMethod is the one definition, shared with PaymentNotifier (emails + Telegram).',
      'Invoice History filters are in the URL (?status=&zero=&exchange=&q=&page=, useUrlFilters); admin user detail keeps its tab in ?tab=. Callers pass { backLabel } in router state; with none, Back goes to Invoice History.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'payment-received-notices',
    date: '2026-11-11',
    kind: 'new',
    area: 'Billing',
    title: 'Everyone hears about it when an invoice is paid',
    summary:
      'When a customer pays an invoice, the customer gets a thank-you email, the team gets an "Invoice paid" email, and the admin Telegram group gets a message. A new "Payments received" card on the Admin Overview lists the last 7 days. Built after a customer paid their October invoice ($24.04) by card on 10 Nov: it was paid correctly, but nobody was told and there was no page that showed a card payment.',
    howItWorks: [
      'Any invoice with a fee counts, however it was paid: by card, by USDT, or marked paid by an admin. Each payment is told once, the moment it lands.',
      'The customer\'s email thanks them, shows the amount, method and invoice number, and says trading is back on if it had been paused for that invoice.',
      'The team email goes to support@, Dima and Christian. The Telegram message reads, for example: "💰 Invoice paid — Sam Carter · $24.04 for October 2026 · Card (Stripe) · Invoice #15 · Binance".',
      'Admin Overview → Needs attention has a "Payments received · last 7 days" card with the total and each payment. A payment in the last 24 hours also shows as a green line on the Platform view; click it to see the list.',
      'Nothing is sent for a $0 month (no money moved) or for test runs in Admin → Sandbox. A developer\'s test payment is labelled "Test payment (not real money)" in Telegram.',
    ],
    technical: [
      'App\\Services\\Billing\\PaymentNotifier, called once by InvoiceService::settle after the commit (only when that call settled). settle() gained `notify` (false = rehearsal) and computes wasPaused (status overdue/failed and the account was disabled). Skips feeCents() = 0 and SBXINV- rows. Best-effort: nothing can throw into a settlement.',
      'EmailCatalogue: payment-received and team-invoice-paid are now live. Telegram via EngineCache::paymentReceived → engine POST /admin/payment-received → notify.notify_payment_received (_send_private, admin chat only). Needs deploy-engine before the Telegram line appears; until then the API logs the refused ping.',
      'PUT /admin/invoices/{id} takes sandbox: true (Sandbox → Invoice Testing sends it). Overview attention.recent_payments (customers only, fee > 0, 7 days, hidden from collaborators); the overview cache is forgotten on every settlement.',
    ],
    links: [
      { label: 'Admin Overview', href: '/admin?view=attention' },
      { label: 'Preview the emails', href: '/admin/sandbox/emails/payment-received' },
    ],
  },
  {
    id: 'invoice-history-outstanding-first',
    date: '2026-11-11',
    kind: 'improved',
    area: 'Billing',
    title: 'Invoice History opens on unpaid invoices and hides $0 months',
    summary:
      'Invoice History now opens on Outstanding, the invoices still waiting to be paid. Months where a customer owed nothing are labelled "No fee" instead of "Paid" and are hidden unless you ask for them. Asked by Dima: the list was mostly $0 lines.',
    howItWorks: [
      'The page opens on Outstanding. When nothing is owed it says "Nothing to collect — every invoice is paid", with a button to see the paid ones.',
      'A $0 month (a losing month, or one still under the customer\'s high point) shows a grey "No fee" badge. A "Show $0 months (4)" button brings them back into the list.',
      'The "Paid Invoices" card counts only invoices that collected money (9 today instead of 13), with "+ 4 months with no fee" under it.',
      'The $0 months are hidden, never deleted: the next month\'s bill is worked out from them. Customers still see their own $0 months on their Billing page.',
    ],
    technical: [
      'GET /admin/invoices summary: count_paid / count_pending / outstanding_amount now cover fee > 0 rows only; new count_no_fee. lib/invoiceStatus.ts (invoiceState: noFee | paid | overdue | outstanding) is shared by the page and AdminInvoiceDetailModal.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'crypto-transfers-real-money-only',
    date: '2026-11-11',
    kind: 'improved',
    area: 'Crypto Transfers',
    title: 'Crypto Transfers shows only real payments and explains itself',
    summary:
      'Crypto Transfers no longer shows test payments made with play money, except to developer accounts. The page now says what it is for, and it opens on "Needs attention" only when something real is waiting there. Two test payments from 18 August had been sitting in "Needs attention" and looked like customer money.',
    howItWorks: [
      'Only the real wallet (TRON) and its payments are shown. The test wallet (TRON Nile testnet) and its payments are visible to developer accounts only.',
      'A short explanation at the top: every USDT payment that reaches our wallet; a payment that matches an invoice pays it by itself; "Needs attention" is money that could not be matched, so give it to the right invoice or ignore it; card payments are in Invoice History.',
      'With nothing waiting, the page opens on All instead of an empty "Needs attention" list.',
      'The Admin Overview\'s "transfers need attention" count and the "claimed by two customers" warning count real payments only.',
    ],
    technical: [
      'AdminTronTransferController::visibleNetworks: developers get every configured network; everyone else gets PaymentEnvironment::tronNetworkFor(false), the network customers pay on here (mainnet on prod, Nile on a sandbox box). Rows, counts, disputes and wallet cards all follow it. AdminInsights unmatched_transfers / disputed_payments use the same network.',
    ],
    links: [{ label: 'Crypto Transfers', href: '/admin/tron-transfers' }],
  },
  {
    id: 'visitors-chart-scale',
    date: '2026-11-11',
    kind: 'improved',
    area: 'Visitors',
    title: 'The visitors chart has a scale and shows each day\'s numbers',
    summary:
      'The "Visitors per day" chart now has a scale on the left, and tapping or hovering a bar shows that day\'s visitors, page views and sign-ups under the chart, on phones too. It starts on the day visitor counting began (28 Oct), so there are no more sign-ups floating over empty days. Asked by Dima: the bars did not make sense without numbers.',
    howItWorks: [
      'The scale on the left, for example 0 / 10 / 20 / 30 / 40, with faint lines across the chart, so a short bar beside a tall one can be read at a glance.',
      'Tap or hover a bar: "Nov 5: 14 visitors · 22 page views · 1 sign-up". With nothing selected, the line names the busiest day.',
      'A period that reaches back before 28 Oct starts the chart on 28 Oct and says so. Sign-ups from before then still count in the totals at the top of the page.',
    ],
    technical: [
      'lib/visitorChart.ts: niceScale (steps of 1/2/5 × 10^n, at most four) and fromTrackingStart (drops buckets that end before summary.since). VisitorChart bars are buttons (hover / focus / tap).',
    ],
    links: [{ label: 'Visitors', href: '/admin/visitors' }],
  },
  // ── 2026-11-10 ───────────────────────────────────────────────────────────
  {
    id: 'after-fees-first-and-invoice-workings',
    date: '2026-11-10',
    kind: 'improved',
    area: 'User Management',
    title: 'Profit after fees comes first on a user\'s profile, and every bill shows how it was worked out',
    summary:
      'On a user\'s Performance Analytics, the profit AFTER exchange fees is now the main number everywhere, with the before-fees figure when you hover or tap it. Each month also shows the bill it led to, and every invoice explains step by step how it came to its amount. Asked after Dima saw +$190 for a customer\'s October and could not see how the bill was $24.04.',
    howItWorks: [
      'Open a user → Performance Analytics. The top card leads with "Profit after fees", for example +$120.18, with before fees (+$189.70) and exchange fees (−$69.52) beside it. Total Return, Avg Daily P&L, Best and Worst Day, the monthly and weekday bars and each coin\'s P&L all show after fees; hover any of them for the before-fees figure.',
      'The month-by-month table under the chart now ends with "Our fee": what that month was billed and whether it is paid, due or overdue, for example "October · +$120.18 after fees · $24.04 · Due Nov 11". Click the fee to open the invoice.',
      'Every invoice (from this table, the Invoices tab or Invoice History) starts with "How this bill was worked out": the high point the month started from; the account value when the bill was made, with that month\'s withdrawals added back (they are not losses); whether that is above the high point; the month\'s profit before fees, minus exchange fees, after fees; our 20% of it; and the new high point.',
      'Deposits & Withdrawals now lists every transfer with a "Show all" button, not only the last five. Small BNB transfers (a customer topping up BNB to pay Binance fees at a discount) show as BNB, for example "+0.0196 BNB", and are left out of the dollar totals. Before, they printed as "+$0.02" deposits.',
      'A new "Grown by Trading" tile shows what trading added: the balance now minus the money put in, for example $2,025.45 − $1,830.93 = +$194.52.',
      'The customer\'s own Performance Analytics still leads with before fees. It gets the transfer list fix and the "Grown by Trading" tile.',
    ],
    technical: [
      'invoices.realized_pnl_gross + exchange_fees (migration 2026_11_10_000010): written by InvoiceService::computeForAccount from BinancePnlSource\'s new realizedGross (SUM(realized_pnl + COALESCE(exchange_fee,0)) for the month); fees = gross − realized_pnl, so a row always reconciles. Backfilled the same way for existing invoices (gross survives fee rebases; fees derived against the row\'s own realized_pnl). Invoice::toApiArray also returns performance_equity. NULL = not recorded.',
      'InvoiceWorkings (components/billing) restates the row; invoices made before 2026-11-08 (performance_equity = the plain balance) are told the old way, without the "added back" lines. Rendered in AdminInvoiceDetailModal.',
      'AnalyticsView showAfterFees now flips AnalyticsKpis / ReturnFlipCard / MonthlyBreakdownCard / DayOfWeekCard / PositionDistributionCard to the *_net figures (after-fees % = net ÷ the API\'s own denominator; best/worst day picked on daily_pnl_net). UserAnalyticsTab feeds it the user\'s invoices (not for collaborators, whose invoice read is 403). The equity curve, win rate, drawdown and Sharpe cards stay before fees and say so.',
      'GET /analytics flows: every transfer (≤ 200) with currency + in_totals; deposits / withdrawals / net_flow count dollar currencies only (baseline unchanged, so no other figure moves).',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'user-profile-after-fees-invoices',
    date: '2026-11-10',
    kind: 'improved',
    area: 'User Management',
    title: 'A user\'s profit after exchange fees, and their invoices, on their profile',
    summary:
      'On a user\'s profile (User Management → open a user), Performance Analytics now prints the profit AFTER exchange fees on the page instead of only when you hover a number, and a new Invoices tab lists every invoice with the profit it billed on. Asked by Dima: filtering a user to October showed $190 before Binance fees, with no visible after-fees figure.',
    howItWorks: [
      'Performance Analytics → pick the dates (for example Oct 1 to Oct 31). A new "Profit after exchange fees" card at the top shows three figures for the closed trades in those dates, for example: before fees +$190.00, exchange fees −$40.00, after fees +$150.00.',
      'Avg Daily P&L, Best Day and Worst Day each carry an "After fees" line under the before-fees figure.',
      'Monthly Performance Breakdown lists every month with trades below the chart: trades, before fees, exchange fees, after fees.',
      'The new Invoices tab: what this user has been billed, paid and still owes, then each invoice with its month, exchange, the closed profit it billed on, our fee, status, due and paid dates. "View" opens the invoice details and the printable copy. Marking paid or deleting stays on Invoice History.',
      'Admins only. The customer\'s own Performance Analytics page is unchanged (before fees stays the main number, with after fees on hover), and collaborators do not see the Invoices tab.',
    ],
    technical: [
      'No API change: AnalyticsView takes showAfterFees (set only by AdminUserDetail) and reads total_realized / total_realized_net, best_day / worst_day / avg_daily_pnl *_net and monthly[].pnl_net, all already in GET /admin/users/{uniId}/analytics and scoped by its date and chip filters. Fees are derived as before − after, so each row reconciles.',
      'Invoices tab = UserInvoicesTab over GET /admin/users/{uniId}/invoices (follows the exchange pill), reusing AdminInvoiceDetailModal and InvoiceDocumentModal. Figures are the invoice snapshot, never recomputed.',
    ],
    links: [{ label: 'User Management', href: '/admin/users' }],
  },
  {
    id: 'creatives-agent-chat',
    date: '2026-11-10',
    kind: 'new',
    area: 'Creatives',
    title: 'Talk to the Creatives agent: Ask mode and Generate mode',
    summary:
      'Creatives is now mostly a chat. The marketing team talks to an AI agent that knows the brand, the mascot Pixel, the planner and this week\'s public results. In Ask mode it discusses, brainstorms and gives feedback without spending anything. In Generate mode it writes plans and makes pictures and marketing videos, but nothing paid starts until someone presses Go on a card that shows the total price. Plans, gallery, Pixel, the brand brief, memory and budget are panels you open only when you need them.',
    howItWorks: [
      'Ask mode, for example: "What should we post this week?" or "Is this hook strong enough?". It reads everything but cannot change plans or spend money.',
      'Generate mode, for example: "Make this week\'s recap video". The agent writes the plan and then shows one card: "1 picture of Pixel and a 10-second video, about $0.67. Go?". One click runs it; the picture and then the video appear in the chat with a Download button. A video takes a few minutes, and the card fills in by itself.',
      'The Brief panel is the team\'s brand document: who we talk to, tone of voice, do\'s and don\'ts, and ready-made video recipes (Weekly recap, Meet Pixel, How the bot works in 20 seconds). The agent follows it in every message. Edit it any time.',
      'The Memory panel holds short notes the agent keeps for the whole team, such as "TikTok captions work best under 150 characters". It saves one when you ask ("remember that…"). You can edit or delete any note.',
      'Only the current chat is kept. "New chat" starts fresh, and decisions stay safe in Memory, the Brief and the plans.',
      'Each chat message costs a few cents and counts against the same $100 monthly cap as everything else in Creatives. The marketing team (collaborators) can use both modes.',
    ],
    technical: [
      'Client-stepped tool-use loop: POST /admin/creatives/agent/turn makes at most one Claude call per request (Cloudflare\'s 100 s), and the client repeats while status is "continue" (cap 8 calls per user message). claude-opus-5-5 via the Anthropic PHP SDK; append-only history with assistant blocks stored exactly; an identical tool list in both modes, with Ask enforced server-side.',
      'Paid work only via propose_job → POST /agent/jobs/{id}/approve (budget checked, 60-min expiry). Steps run through CreativeGenerator, and a from_step source lets a Kling step animate an earlier step\'s image. Jobs advance in creatives:poll.',
      'Tables creative_agent_sessions/_messages/_jobs and creative_memories, plus brief_markdown on creative_settings (migration 2026_11_10_000004). Sessions older than 7 days are pruned daily. Every model call is recorded as an AI call of kind "agent". Tests: CreativesAgentTest.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'creatives-ai-writer',
    date: '2026-11-10',
    kind: 'new',
    area: 'Creatives',
    title: 'The AI writes the post for you',
    summary:
      'Type a short idea, such as "bot recap this week", and Claude (Anthropic\'s AI) writes the whole post: the title, the hook, a scene-by-scene script, the caption, the hashtags and the description the Studio uses to make the video with Pixel. It can also suggest ideas for the week, and every Saturday it drafts a weekly recap by itself. Everything it writes is a draft for the team to check.',
    howItWorks: [
      'Planner → New plan (or open a plan) → "Write it for me": type the idea, pick X or TikTok, and press Write. It takes up to half a minute. If the plan already has text, it asks before replacing it.',
      'For results posts it uses only the bot\'s public figures: the same percentages, trade counts and coins the Telegram recaps post, for example "+3.1% this week over 12 trades, LTC the best coin". It never sees or writes dollar amounts, balances or customer names. A post that quotes a result always gets the line "Past performance does not guarantee future results."',
      'If a draft quotes a number that is not in the week\'s figures, an amber note says so, so nobody posts a wrong figure by accident.',
      'Planner → "Suggest ideas" gives a handful of post ideas, each with a hook and why it could work. "Add to planner" saves one, and "Write it" drafts it in full.',
      '"Make the video" on a drafted plan opens the Studio with the plan and the video description already filled in.',
      'Every Saturday just after midnight (Manila time), right after the weekly Telegram recap, a "Weekly recap" plan appears in the Idea column, already written. Admins can switch this off on the Planner.',
      'Each draft costs a few cents (typically $0.03 to $0.10) and counts against the same monthly cap as the videos. The Budget tab shows how much went to AI writing.',
    ],
    technical: [
      'Anthropic PHP SDK, model claude-opus-5-5 at effort medium with structured JSON output; cost from usage at $4 / $20 per million input / output tokens, recorded in creative_ai_calls and added to CreativeBudget\'s month total. Refused before the call when less than $0.50 remains.',
      'FACTS come from the public track record computation (Asia/Manila days, the week\'s daily % chained like the Telegram weekly recap). Unknown-number warnings, the platform caption limit and the disclaimer are checked in PHP after the model answers.',
      'POST /admin/creatives/ai/draft, /ai/ideas (staff group); PUT /admin/creatives/ai/settings (admin group). creatives:weekly-recap runs Saturdays 00:15 Asia/Manila. Migration 2026_11_10_000003. ANTHROPIC_API_KEY is mirrored by sync-api-env. Tests: CreativesAiTest.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'creatives-page',
    date: '2026-11-10',
    kind: 'new',
    area: 'Creatives',
    title: 'Creatives: plan marketing posts and make videos with Higgsfield',
    summary:
      'A new Admin → Creatives page for the marketing team. They can plan posts for X and TikTok, and make images and short videos with Higgsfield using one fixed pixel-art mascot, "Pixel", so the character looks the same in every post. Spending has a monthly cap of $100 that any admin can change. Higgsfield keeps each video for 7 days; download it before then, because nothing is stored on our server.',
    howItWorks: [
      'Planner: every post idea is a card that moves from Idea → Script → Generating → Review → Approved → Posted, with its platform (X or TikTok), planned date, hook, script, caption and hashtags.',
      'Character: the mascot’s description and up to 8 reference pictures. Those pictures go along with every character image and video, which is what keeps Pixel looking the same. Start by making a few candidates with "Image from text", then keep the best ones with "Use as character reference".',
      'Studio: pick a model, type what should happen, and press "Check price" first. Generate asks for confirmation and shows the cost. Rough prices: a picture costs under 10 cents, a 5-second video made from a picture about $0.30 (10 seconds about $0.60), and a 10-second character video with Seedance about $4.60 at 720p.',
      'Each result shows how long Higgsfield will keep it ("Deleted by Higgsfield in 6 d 4 h") and has a Download button. After 7 days it is gone.',
      'Budget: this month’s spend against the cap, broken down per person. A generation that would go over the cap is refused before any money is spent. Any admin can change the cap; setting it to $0 turns generating off. Failed or blocked generations cost nothing.',
      'The marketing team (collaborators) can use everything on this page except changing the cap. Everywhere else they are still read-only.',
    ],
    technical: [
      'API: /admin/creatives* in its own `staff` route group, the only admin area where a collaborator may write. PUT /admin/creatives/budget is in the `admin` group. Tables creative_settings / _characters / _character_refs / _plans / _generations (migration 2026_11_10_000002).',
      'App\\Services\\Creatives: HiggsfieldGateway (Authorization: Key id:secret; estimate / submit / status / cancel / file upload), CreativeModels (4 presets: Soul v2 image, Grok Image 2.0 with references, Kling 2.5 Turbo Pro image-to-video, Seedance 2.5 reference-to-video), CreativeBudget (UTC month; the estimate is reserved under lockForUpdate and refunded to 0 when a generation fails, is blocked or is canceled).',
      'Videos are never stored: outputs are Higgsfield URLs until expires_at (7 days). Download streams through a signed route without writing to disk. Only the reference images are stored on the API\'s private disk and re-uploaded to Higgsfield per generation. creatives:poll runs every minute.',
      'Keys HIGGSFIELD_KEY_ID / HIGGSFIELD_KEY_SECRET are mirrored by sync-api-env. Tests: CreativesTest.',
    ],
    links: [{ label: 'Creatives', href: '/admin/creatives' }],
  },
  {
    id: 'asset-leverage-per-coin',
    date: '2026-11-10',
    kind: 'new',
    area: 'Trading assets',
    title: 'Set the leverage for each coin',
    summary:
      'Each coin now has its own Leverage setting. When it is set, every entry on that coin uses it, whatever leverage the TradingView alert asks for. Left empty, nothing changes: the alert’s leverage is used (25× today). It exists because Binance stopped allowing 25× on SANTOS on 9 November, and all three SANTOS sell signals that night were refused on every account — even an order worth only $98.',
    howItWorks: [
      'Admin → Trading Assets → Edit a coin → Sizing → Leverage. Type a whole number from 1 to 125 (for example 10), or leave it empty to follow the alert.',
      'It applies from the next signal and does not wait for an open position to close. The coin’s card shows "10× leverage on every entry", and the change is listed in Change history.',
      'Each exchange’s coin has its own setting: SANTOS on Binance can use 10× while SANTOS on MEXC follows the alert.',
      'The Binance check on the edit page now works out the margin with the coin’s own leverage when it has one.',
      'When an exchange refuses the leverage and the entry then fails, the admin alert now says so — "25x leverage refused (Leverage 25 is not valid)" — and points to this setting, instead of only "Exceeded the maximum allowable position", which read like the size was too big.',
    ],
    technical: [
      'assets.leverage (unsigned tinyint, nullable; migration 2026_11_10_000001). AssetController validates `sometimes|nullable|integer|between:1,125` — absent = unchanged (the card switch sends none), \'\' = not set. Recorded by AssetHistory. Sent to the engine on GET /engine/{exchange}/assets.',
      'Engine: webhook._effective_leverage = asset.leverage → the signal\'s leverage → BINANCE_ABCD_DEFAULT_LEVERAGE (25; 0 = leave the account\'s setting alone). Each entry detail carries `leverage`; the venue\'s trade_logs row records it. A refused set_leverage is no longer swallowed: a failed entry\'s error names it (`leverage_refused`) and notify adds a fix line.',
      'Tests: AssetLeverageTest (API), tests/test_asset_leverage.py (engine).',
    ],
    links: [{ label: 'Trading Assets', href: '/admin/assets' }],
  },
  {
    id: 'ai-access-never-expiring-keys',
    date: '2026-11-10',
    kind: 'improved',
    area: 'AI Access',
    title: 'AI keys that never expire',
    summary:
      'A key for Grok can now be made to last for ever, so it never has to be replaced and re-pasted into Grok. It still stops working the moment it is revoked.',
    howItWorks: [
      'On Admin → AI Access, pick "Never (until revoked)" under "Expires after" before pressing Create key. The confirmation says plainly that this key keeps working until someone revokes it.',
      'In the list of keys it reads "Expires: Never · until revoked". The Revoke button works exactly as for any other key: the connector using it stops at once.',
      '30, 90, 180 and 365 days are still offered, and 90 days stays the default.',
    ],
    technical: [
      'POST /admin/ai-access/keys takes `never_expires: true` (an absent lifetime still means the 90-day default, never "for ever"); the key is stored with expires_at NULL, which the gate already treated as never expiring. AiAccessTest covers it, including a 5-year time jump and a revoke afterwards.',
    ],
    links: [{ label: 'AI Access', href: '/admin/ai-access' }],
  },
  // ── 2026-11-09 ───────────────────────────────────────────────────────────
  {
    id: 'ai-access-grok-connector',
    date: '2026-11-09',
    kind: 'new',
    area: 'AI Access',
    title: 'Ask Grok about trades, assets and billing',
    summary:
      'An AI assistant can now answer questions about the platform. In the Grok app, add Pixel Alpha as a custom connector with a key made on Admin → AI Access, then ask in plain words: "How many LTC signals came in this month?", "Which assets are up over the last 30 days?", "Who hasn’t paid, and who is overdue?". Grok reads the same figures the admin pages show, with customer names, and can never change anything.',
    howItWorks: [
      'Admin → AI Access shows the four fields to fill in Grok’s "Add a custom connector" form, with a copy button for each.',
      'Create a key there (it expires after 30, 90, 180 or 365 days). It is shown once: copy it into the connector’s HTTP header. Lost keys are revoked and replaced, never shown again.',
      'Grok can read: every signal and what each account did with it, signal counts per coin or day, problems, open positions, closed trades and P&L (per day, coin, person or exchange), which coins are up or down for the master and for customers, coin settings and who changed them, every exchange account’s balance and deposits, users, invoices (paid, unpaid, overdue) and the dashboard totals.',
      'It never sees exchange API keys or secrets, passwords, email addresses or IP addresses, and it has no way to trade, close a position or edit anything.',
      'Every look-up Grok makes is listed on the same page under "What it asked", with the filters it used. Revoking a key stops the connector at once.',
      'The page also has tips for asking (start with "Using Pixel Alpha", name the period, the coin or the person) and what to do when Grok says the key is not valid, the limit was reached, or it cannot connect.',
      'What Grok reads is sent to its maker (xAI). Customer names, balances and P&L are included by the owner’s decision.',
    ],
    technical: [
      'POST /api/mcp — a hand-rolled, stateless Model Context Protocol server (Streamable HTTP, tools only, JSON answers): initialize, ping, tools/list, tools/call. App\\Services\\Ai\\McpServer + AiTools; 15 read-only tools in App\\Services\\Ai\\Tools (Signal, Trade, Asset, People, Money, Guide).',
      'Auth: VerifyAiAccessKey (`ai.key`), key `pxa_…` in X-Api-Key (or Bearer); a key in the query string is refused. ai_access_keys stores the SHA-256 only; expiry, revoke, last used + IP. Limits: throttle:ai-guard 120/min per IP before the key check; 60/min + 3,000/day per key inside VerifyAiAccessKey.',
      'Search, single signal, health, open positions, assets, change history and invoices reuse the admin controllers / services, so the figures match the admin pages. AiRedactor drops credential and contact fields by name at any depth as a second wall; a test runs every tool and asserts no api_key, secret, email or password hash comes back.',
      'ai_access_logs: one row per call (method, tool, arguments, status, duration, IP). Admin: GET /admin/ai-access, GET /admin/ai-access/log, POST /admin/ai-access/keys, DELETE /admin/ai-access/keys/{id} — full admins only.',
    ],
    links: [{ label: 'AI Access', href: '/admin/ai-access' }],
  },
  // ── 2026-11-08 ───────────────────────────────────────────────────────────
  {
    id: 'vps-cpu-alert-averaged',
    date: '2026-11-09',
    kind: 'fixed',
    area: 'Server monitoring',
    title: 'Server CPU alerts only fire when the server is actually busy',
    summary:
      'The admin group sometimes got "CPU 96% — over the 95% threshold" from a server that averages 2–3% all day. Every minute, the background jobs of Pixel Alpha and Pixel Pay started together and kept the server busy for about two seconds; the alert measured a single second, and now and then that second landed on this burst (8 Nov, 6:40 PM). The alert now measures the average over the two minutes since its last check, and the two products’ jobs start half a minute apart.',
    howItWorks: [
      'The CPU figure in alerts and in the 4-hourly report is now the average since the previous check (normally 2 minutes), and the message says so: "CPU 97% (avg over 2 min)".',
      'A busy spell that lasts minutes still triggers the alert; a two-second burst no longer can.',
      'Pixel Pay’s every-minute jobs now start 30 seconds into the minute, so they no longer pile up with Pixel Alpha’s at the start of each minute. Nothing they do changes, only when in the minute they start.',
    ],
    technical: [
      'pixel-telegram: metrics.cpu_average() — psutil.cpu_times() stored in state.json (`cpu`) by each watch run, busy % = Δ(total − idle − iowait) / Δtotal (psutil’s own arithmetic, steal counts as busy). Window must be 30 s – 15 min, else a 5 s sample (first run, stopped timer, a report seconds after a watch). The report reads the snapshot and never writes it.',
      '/etc/cron.d/pixelpay: `sleep 30 &&` before schedule:run (deploy_pixelpay.py PAY_CRON_OFFSET_SECONDS; new `cron` command writes it alone). Laravel decides what is due from the clock, and :30 is the same minute.',
      'Measured on 9 Nov: both cores ~98% busy at hh:mm:02 (a third of it host steal), 2–3% average all day, load 0.00.',
    ],
  },
  {
    id: 'signal-rejected-says-why',
    date: '2026-11-09',
    kind: 'improved',
    area: 'Signal Log',
    title: 'Rejected signals now say whether the coin is turned off or was never added',
    summary:
      'When a buy or sell signal arrives for a coin the bot cannot trade, the admin Telegram group gets a "Signal rejected" message. It used to say "asset_not_configured" in every case, whether an admin had switched the coin off or nobody had ever added it, so you could not tell which one to fix. Example: with Litecoin switched off, the message now reads "LTCUSDT is turned off on Binance. Turn it back on in Admin → Trading Assets to trade it."',
    howItWorks: [
      'Coin switched off by an admin: the message says it is turned off and where to turn it back on.',
      'Coin switched off by the kill switch: the message says so and gives the reason, e.g. "the master lost 3 trades in a row".',
      'Coin never added for that exchange: the message says it is not added yet and to add it with a base size.',
      'A switched-off coin is announced once a day per exchange: the first refused signal of the day (Philippine time) sends the message, and later ones that day, buy or sell, main or test feed, are refused without another message. The message says so. Every other cause still sends a message each time, because someone has to fix it.',
      'Other refusals get their own sentence too: no base size set, coin set to long-only or short-only, no account on that exchange to receive it, or the coin list could not be loaded.',
      'In the Signal Log, a signal refused because the coin is switched off now counts as normal (the switch did its job), so it no longer turns the health banner amber. A coin that was never added still shows as a problem, labelled "Coin not added yet".',
      'Exits are unchanged: an open position always closes, whether its coin is on or off.',
    ],
    technical: [
      'GET /engine/{x}/assets adds `disabled: [{ticker, killed, killed_reason}]`; `assets` is still enabled-only. assets_api.rejection() returns asset_disabled | asset_not_added | assets_unavailable (list never loaded) | asset_not_configured (API too old to send `disabled`).',
      'notify.reject_hint() writes the sentence; notify_rejected / notify_test_feed_rejected take `hints`. The reason code stays on the message’s Reason line.',
      'Once a day: binance_abcd/daily_alerts.py, keys `asset_disabled|{exchange}|{symbol}`, REPORT_TIMEZONE days, state in out/daily_alerts.json (survives a restart). Only when every venue’s reason is asset_disabled; the trade_logs row is posted either way.',
      'SignalHealth: asset_disabled → asset_off (normal), asset_not_added → asset_missing (problem), assets_unavailable (problem). Older asset_not_configured rows stay the generic "Signal rejected", since they could have meant either.',
    ],
    links: [{ label: 'Trading Assets', href: '/admin/assets' }, { label: 'Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'usdt-payment-watcher-restored',
    date: '2026-11-08',
    kind: 'fixed',
    area: 'Billing',
    title: 'Crypto payments: USDT payments are confirmed automatically again',
    summary:
      'From 7 October the job that spots incoming USDT (TRC-20) payments and marks invoices paid had stopped working: a library update on 7 October rejected one of its settings, so it failed every minute without anyone seeing it. No customer was affected, because October’s invoices were all $0 and nobody had to pay. It works again, so a customer who pays an invoice in USDT is marked paid within minutes, as before.',
    howItWorks: [
      'Nothing changes for the customer: they send USDT to the address on their invoice and it is matched by the amount.',
      'When it restarted, the job first caught up on the transfers it had missed since 2 October, so anything paid in that gap is picked up.',
      'Admin → Crypto Transfers shows when each network was last scanned; it should now say a minute or two ago.',
    ],
    technical: [
      'Guzzle 8.2 (installed with the 2026-10-07 dependency sweep) throws InvalidArgumentException on a raw CURLOPT_IPRESOLVE inside the "curl" request option. TronGateway and CoinsbuyGateway now pin IPv4 with Guzzle’s own force_ip_resolve => v4. payments:watch-tron had failed with exit 1 every minute since 2026-10-07 08:44 UTC (45,632 log errors).',
      'Http::fake() never reaches Guzzle’s option check, which is why every gateway test kept passing. PaymentHttpOptionsTest now pins the option on the real PendingRequest of both gateways.',
    ],
    links: [{ label: 'Crypto Transfers', href: '/admin/tron-transfers' }],
  },
  {
    id: 'billing-transfers-not-profit',
    date: '2026-11-08',
    kind: 'fixed',
    area: 'Billing',
    title: 'Billing: money a customer adds or takes out no longer counts as profit or loss',
    summary:
      'We only charge while a customer’s account is above its previous high point (the high-water mark). That check used to look at the plain balance, so a withdrawal looked like a trading loss and a deposit looked like a gain. Example from October: a customer closed +$120.18 in trades and withdrew $254.99, ended below his September high point, and was billed $0. Now the withdrawal is put back before the check: he was above his high point, so the bill is 20% of $120.18 = $24.04. That October invoice has been re-issued.',
    howItWorks: [
      'Before deciding whether to charge, the monthly bill adds back everything the customer withdrew that month and takes away everything they deposited. Only what trading did is compared with the high point.',
      'The high point then moves with the money. Withdraw $2,000 and it drops by $2,000; deposit $5,000 and it rises by $5,000. Next month is measured against what is actually in the account, so nobody has to “earn back” cash they took out, and a top-up never pays for profit that was not made.',
      'Money moved on the morning of the 1st, before the bill runs, belongs to the new month and is set aside the same way.',
      'The fee itself is unchanged: 20% of the month’s closed profit (6% of open profit), whenever the account is above its high point.',
      'The invoice page, the printable invoice and the admin invoice view now say how much was added or taken out that month, so a high point that went down is explained.',
      'October’s invoices were re-checked with the new rule. Only one amount changed (the $24.04 above); the other customers lost money in October, so their $0 stands. Lloyd’s high point was lowered by the $5,910 he took out, so December’s bill measures him fairly.',
    ],
    technical: [
      'InvoiceService::applyHighWaterMark (pure) is the one definition: performance_equity = equity_now − flow_in_month − flow_after_month_end; chargeable when > hwm_before; hwm_after = max(hwm_before, performance_equity) + flow_in_month. First invoice: hwm_before = initial_deposit + flows before the month.',
      'BinancePnlSource adds flowBefore / flowAfter. Readers of the current mark use Invoice::latestHwmByAccount (latest month per exchange:account) instead of MAX(hwm_after), which is wrong once a mark can fall: UserStatsService summary, AdminUserController (accounts[].hwm, summary.hwm). AdminInsights forecast status uses performance_equity.',
      'toApiArray adds capital_flow; lib/billing capitalFlowNote. Three new hand-derived Invoice Scenarios (withdrawal_profit_month, withdrawal_loss_month, deposit_hides_loss); InvoiceScenariosTest runs the whole catalogue in CI; InvoiceCapitalFlowTest. Issued invoices are not regenerated; October 2026 rows were corrected once from their stored figures.',
    ],
    links: [
      { label: 'Invoice History', href: '/admin/invoices' },
      { label: 'Invoice Scenarios', href: '/admin/sandbox' },
    ],
  },
  // ── 2026-11-07 ───────────────────────────────────────────────────────────
  {
    id: 'assets-editor-page',
    date: '2026-11-07',
    kind: 'improved',
    area: 'Trading Assets',
    title: 'Trading Assets: adding or editing a coin now has its own page, with a live preview',
    summary:
      'The “Create / Edit asset” pop-up had grown too long to use comfortably (sizes, the Binance check, streak sizing, the kill switch). It is now a page of its own: the form on the left and, beside it, a preview of the coin’s card that changes as you type, plus the Binance check. The list of coins got a tidier filter bar and clearer cards. Example: typing a base size of 0.5 with “3×” picked shows straight away “1.5 LTC · up to 3 entries per position” and the card preview with three dots.',
    howItWorks: [
      'On Admin → Trading Assets, press New coin (or “Add Binance coin” on an exchange’s section, which opens the page with that exchange picked). Press Edit on a card, or click the coin’s name, to change it.',
      'The page is in four parts: Coin (ticker, image, exchange, trade direction), Sizing (base size and max position), Trading (on or off) and Streak sizing & kill switch (folded away until you need it).',
      'On a computer, the preview card and the Binance check stay in view on the right while you scroll the form. On a phone, they appear right after Sizing.',
      'The bar at the bottom says whether there is anything to save. If something is wrong (an empty ticker, a max position smaller than one entry), it says what and takes you to it. Saving still asks for confirmation, and you return to the list with a “saved” note.',
      'Leaving the page with unsaved changes asks first.',
      'On the list: filter by status (Trading, Off, Needs attention = stopped by the kill switch or a size change waiting for a close), by type, or search by ticker. The filters stay in the address, so a link keeps them. Each card shows how many entries fit as dots (or the number, for long stacks) and has a labelled Edit button.',
    ],
    technical: [
      'Routes /admin/assets/new[?broker=] and /admin/assets/:assetId/edit → pages/admin/AdminAssetEditor (loads GET /admin/assets, picks the row). Saves through the existing createAsset / updateAsset (unchanged API).',
      'components/admin/assets/editor/* (AssetEditor, Identity/Sizing/Trading/StreakSection, AssetPreview, EditorActionBar, ChoiceGroup); state in hooks/useAssetDraft + hooks/useAssetImage, pure rules in lib/assetDraft (draftFrom opens on intendedSizing, so a waiting size change is kept). Replaces AssetFormModal.',
      'List filters moved to the shared filter kit (useUrlFilters: q, status, type); lib/assetFilters. Designed with the ui-ux-pro-max guidance (44px targets, inline validation, sticky save bar, visible focus).',
    ],
    links: [
      { label: 'Trading Assets', href: '/admin/assets' },
      { label: 'New coin', href: '/admin/assets/new' },
    ],
  },
  // ── 2026-11-07 ───────────────────────────────────────────────────────────
  {
    id: 'binance-sizing-check',
    date: '2026-11-07',
    kind: 'new',
    area: 'Trading assets',
    title: 'Pick the max position as 1×, 2× or 3×, and check a coin’s size against Binance before saving',
    summary:
      'When you add or edit a Binance coin, the max position is now a choice of 1×, 2× or 3× the base size, so nobody has to multiply by hand. A new Binance check shows, in dollars, the smallest order Binance accepts for the coin, what one entry and the full position are worth, and how much of the smallest trading account’s balance the full position ties up. If that is too much, it suggests a smaller base size you can use with one click. Example: LTC at $52.49 with a base size of 14 and 3× is a full position of 42 LTC ≈ $2,205. At 25× leverage that needs about $88 of margin, 19% of a 470 USDT account, so it fits. On a 300 USDT account it would be 29%, and the check suggests a base size of 11 instead.',
    howItWorks: [
      'Admin → Trading Assets → Add coin (or Edit) on a Binance coin: choose 1×, 2× or 3× under Max position. Custom still lets you type the amount. A coin whose max is not exactly 1×, 2× or 3× its base size opens on Custom, unchanged.',
      'The Binance check fills in once the ticker is typed. Binance minimum order: the smallest order Binance takes for this coin, in coins and dollars. Base size: one entry, and how many times the minimum it is. It is flagged when it is under the minimum, or close to it.',
      'Full position: all the entries the max allows, on the smallest account, with the margin it needs at the leverage the signals use.',
      'Smallest trading account: the smallest account the bot would actually trade, so one that has deposited at least 1,000 USDT and has a working key. It is green up to 25% of its balance, amber above 25%, and red when the full position needs more than its whole balance.',
      'Amber or red comes with a suggested base size and a “Use” button that puts it in the form. Nothing is saved until you press Save.',
      'Prices move, so the check is a snapshot. Press the refresh arrow to check again. MEXC and Bybit coins keep the old fields.',
    ],
    technical: [
      'GET /api/admin/assets/binance-check?ticker= (admin, throttle 30/min) → App\\Services\\Assets\\BinanceSizingCheck: /fapi/v1/exchangeInfo cut to step size, min quantity (the stricter of LOT_SIZE / MARKET_LOT_SIZE) and MIN_NOTIONAL, cached 1 h with a 7-day last-good copy; /fapi/v1/premiumIndex mark price, cached 30 s.',
      'Smallest account: EngineController::accounts’ filter, minus blocked keys, with initial_deposit + net transfers >= services.engine.min_deposit and balance > 0. Live first, demo only when no live account qualifies (demo_only).',
      'Leverage: the latest non-null trade_logs.leverage for exchange=binance, main feed, this ticker; else main feed, any ticker; else any feed. If there is none, the client assumes 25×.',
      'Client: lib/binanceSizingCheck.ts (entries = entriesFor, entry = scalePreview, floors to the step size; the suggestion is 25% × min(balance, 1000) × leverage ÷ (entries × price), floored to 2 significant figures and the step size). UI: components/admin/assets/BinanceSizingCheck.tsx + hooks/useBinanceSizingCheck.ts.',
      'Tests: tests/Feature/AssetBinanceCheckTest.php.',
    ],
    links: [{ label: 'Trading Assets', href: '/admin/assets' }],
  },
  // ── 2026-11-06 ───────────────────────────────────────────────────────────
  {
    id: 'mexc-open-to-customers',
    date: '2026-11-06',
    kind: 'new',
    area: 'Exchange Accounts',
    title: 'Customers can now connect MEXC',
    summary:
      'MEXC was open to staff accounts only. Every customer can now connect a MEXC account, the same way as Binance. Bybit stays staff-only for now. Example: a customer who cannot use Binance in their country can connect MEXC and trade the coins switched on there (LTC and RENDER today).',
    howItWorks: [
      'Exchange Accounts → Connect exchange now offers MEXC to everyone, with the same steps as Binance: pick live or demo, paste the two keys, review, confirm.',
      'MEXC trades only the coins switched on for MEXC under Admin → Trading Assets. Today that is LTC and RENDER.',
      'Bybit still shows “Coming soon” to customers. Staff and testers can still connect it.',
      'The website now says Binance and MEXC are live in the home page, How it works, the FAQ and the Trading Bot page.',
      'Not yet: MEXC customers do not receive a monthly invoice, because billing only covers Binance so far. See Admin → To be Done.',
    ],
    technical: [
      'Server: EXCHANGES_STAFF_ONLY=bybit in api/.env + config:cache (was unset = code default mexc,bybit). Backup of the previous file: _backups/api.env.before-open-mexc.20261106.',
      'Client twin: EXCHANGE_META.mexc.staffOnly false. ExchangesV2 now marks a venue Live only when available AND not staffOnly (it had shown Bybit as Live).',
      'InvoiceService / monthly_invoices.INVOICED_EXCHANGES are still Binance-only; owner decision mexc-customer-billing.',
    ],
    links: [
      { label: 'Exchange Accounts', href: '/dashboard/exchanges' },
      { label: 'To be Done', href: '/admin/todo' },
    ],
  },
  {
    id: 'dashboard-exchange-filter-fix',
    date: '2026-11-06',
    kind: 'fixed',
    area: 'Trading Dashboard',
    title: 'Picking Binance, Bybit or MEXC now changes every figure on the dashboard',
    summary:
      'The exchange buttons at the top of the trader pages lit up when clicked, but the figures underneath stayed on all exchanges combined. Now every number follows the button. Example: a customer trading on Binance and MEXC who picks MEXC now sees only their MEXC balance, profit, trades, calendar and fees.',
    howItWorks: [
      'Open the Trading Dashboard and pick All, Binance, Bybit or MEXC at the top right.',
      'Everything on the page changes to that exchange: the balance and equity chart, the statistics row (win rate, profit factor, drawdown and so on), profit by asset and by strategy, the high-water mark, this month’s fees, the daily P&L calendar, the today / 7 days / month figures and the asset cards at the bottom.',
      'The choice is remembered, so Positions and Asset Performance open on the same exchange. They had the same problem and are fixed too.',
      'If the customer has no account on the exchange they pick, the page says so instead of showing $0.00.',
    ],
    technical: [
      'Cause: ExchangeFilterProvider was mounted inside DashboardLayout, but the PAGES (Dashboard, Positions, AssetPerformance) call useExchangeFilter() and render DashboardLayout themselves — so they read the context default (\'all\') while the TopBar pills wrote to a provider below them. Broken since the pills became the data scope (2026-09-17).',
      'Fix: the provider moved to App.tsx, above the routes; DashboardLayout no longer mounts one. The API side (?exchange= on /dashboard/*, /binance/*) was already correct.',
    ],
    links: [{ label: 'Trading Dashboard', href: '/dashboard' }],
  },
  {
    id: 'dashboard-asset-carousel',
    date: '2026-11-06',
    kind: 'improved',
    area: 'Trading Dashboard',
    title: 'Dashboard: the asset buttons under the profit chart slide in one row',
    summary:
      'The coloured asset buttons under “Equity by Asset” used to wrap onto several lines. They now sit in one row that slides along by itself, with arrows on both sides. Example: with 10 coins, the row shows as many as fit and moves one coin along every 3 seconds.',
    howItWorks: [
      'The row moves one asset along every 3 seconds and goes back to the start after the last one.',
      'Use the arrows on either side, or swipe on a phone, to move it yourself. After that it waits 8 seconds before moving again.',
      'It stops moving while the mouse is over it, so a button never slides away just as someone clicks it. Clicking a button still shows or hides that asset’s line on the chart, as before.',
      'When all the assets fit on one line there are no arrows and nothing moves. It also stays still for anyone whose device is set to reduce motion.',
      'The same applies to the strategy buttons when the chart is switched to By Strategy.',
    ],
    technical: [
      'components/ui/AutoCarousel.tsx (reusable): overflow-x row with snap, prev/next wrap around, setInterval step paused on mouse hover / focus-within / document.hidden / 8 s after user input; off under prefers-reduced-motion and when nothing overflows. Items are not duplicated (they are toggle buttons).',
      'Used by EquityByGroupCard for its asset / strategy legend.',
    ],
    links: [{ label: 'Trading Dashboard', href: '/dashboard' }],
  },
  // ── 2026-10-28 ───────────────────────────────────────────────────────────
  {
    id: 'visitor-counter',
    date: '2026-10-28',
    kind: 'new',
    area: 'Visitors',
    title: 'Visitors: who opens the website, where from, and how many sign up',
    summary:
      'A new Visitors page in the admin portal counts the people who open the public website (home page, guides, sign-in, legal pages), where they came from, their country and device, and how many of them go on to create an account. Bots, spam, refreshes and our own team are filtered out before anything is counted. Example: 120 visitors in a week, 40 of them from Google and 25 from Telegram, and 6 sign-ups, a 5% sign-up rate.',
    howItWorks: [
      'Open Admin → Visitors. It shows the last 30 days; pick another period at the top. Every admin role can open it, collaborators included.',
      'The top cards show visitors, page views, sign-ups, the sign-up rate and how many people are on the site right now. A visitor is one person per day: someone who comes back on another day counts again.',
      'The chart shows visitors per day, with each day’s sign-ups in green above the bar. Below it: the path from visit to trading (visited → opened sign-in → created an account → confirmed email → approved → connected an exchange), the sites that sent people, invite and campaign links, what new sign-ups ticked under “Where did you hear about us?”, the top pages, countries and devices.',
      'A page only counts once it has been on screen for 2 seconds. Search engines, scanners, link previews and automated browsers are thrown away. The same person refreshing a page counts once per 30 minutes. Anyone signed in with a staff account is not counted.',
      'An IP address that sends more than 30 visits a minute (or 300 a day), or opens 6 pages within 15 seconds, is marked suspicious for the rest of the day. Its visits are kept so you can look at them (Visitor log → Suspicious) but are left out of every number.',
      'The “Not counted” line shows how many visits each rule kept out in the period, so you can see the filter working.',
      'The visitor log lists every page view with its IP address. Click an address to see all its visits and any account that signed up or signed in from it.',
      'Full IP addresses are kept for 90 days, then deleted automatically. The counts stay. The privacy banner and the Privacy Policy now say that website visits are recorded, and the banner asks every visitor once more.',
      'Counting starts on Oct 28, 2026. There are no numbers for earlier days.',
    ],
    technical: [
      'Ping: components/visits/VisitTracker (2 s visible dwell) → POST /api/public/visits (always 204, throttle:visits 120/min backstop).',
      'Rules: App\\Services\\Visits\\VisitRecorder — bot / foreign origin / unknown page (VisitPages, twin of lib/visitPages.ts) / staff token / flood 30 per min or 300 per day / repeat 30 min; burst = 6 rows in 15 s. Refused pings are only tallied (site_visit_filtered); suspicious rows are kept with suspicious = 1.',
      'Visitor = HMAC(UTC day + IP + User-Agent, app key) — daily unique, no cookie. Tables site_visits + site_visit_filtered; visits:purge-ips daily 01:10 nulls ip and user_agent after 90 days.',
      'Reads: GET /admin/visitors/summary and /admin/visitors/log (staff group, App\\Services\\Visits\\VisitorStats). Accounts per IP come from user_access_events.',
      'Consent banner CONSENT_VERSION 1 → 2; Privacy Policy sections 2.3, 3, 7 and 9 updated.',
    ],
    links: [
      { label: 'Open Visitors', href: '/admin/visitors' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
  {
    id: 'exchange-accounts-card-redesign',
    date: '2026-10-28',
    kind: 'improved',
    area: 'Exchange Accounts',
    title: 'Exchange Accounts: real exchange logos and a clearer card',
    summary:
      'Each connected account now shows its exchange’s real logo (Binance, Bybit or MEXC) instead of a letter, and the card is easier to read: the balance is bigger, live or demo is spelled out under the name, and an account with nothing in it says where the money needs to go. Example: an empty MEXC account now reads “Nothing in your MEXC Futures account yet. The bot only trades the money in it.”',
    howItWorks: [
      'Open Exchange Accounts. Each card shows the exchange logo, the account name, and “Live trading” or “Demo trading” under it, then two tags: Active or Disabled, and Live or Demo.',
      'The balance is shown large with its currency beside it. If the account holds an open trade, its current profit or loss is shown under the balance.',
      'When the balance is 0, a short note names the wallet the bot trades from on that exchange: the USDⓈ-M Futures wallet on Binance, the Unified Trading account on Bybit, the Futures account on MEXC.',
      'The API key and the secret sit together in one box. The key can be shown or copied. The secret is never shown again after connecting.',
      'The exchange buttons in the top bar (All, Binance, Bybit, MEXC) are hidden on this page, since it already lists every exchange and has its own filter, which now carries the logos too. The top bar keeps only the light/dark switch and the profile picture.',
      'On a wide screen the cards sit three to a row. On a phone they stack, and every button is large enough to tap.',
    ],
    technical: [
      'ExchangeAccountCard renders ExchangeLogo (EXCHANGE_META.logo, public/*-logo.*) at 48px; ExchangeLogo uses rounded-row from 44px up.',
      'New EXCHANGE_COPY[kind].walletName for the empty-wallet note. Open P&L reads ExchangeAccount.unrealized_pnl (hidden when 0 or null).',
      'DashboardLayout takes exchangeFilter (default true) → TopBar showExchangeFilter; /dashboard/exchanges passes false.',
      'Grid: repeat(auto-fill, minmax(min(100%,420px),1fr)). Icon buttons 36px, 44px under 640px.',
    ],
    links: [{ label: 'Open Exchange Accounts', href: '/dashboard/exchanges' }],
  },
  // ── 2026-10-26 ───────────────────────────────────────────────────────────
  {
    id: 'signal-log-tradingview-vs-quantlab',
    date: '2026-10-26',
    kind: 'new',
    area: 'Signal Log',
    title: 'TradingView vs QuantLab: which signal reaches us first',
    summary:
      'TradingView and QuantLab both send signals for the same coins (LTC, RENDER and a few more). The Signal Log has a new tab that puts the same signal from both side by side: which one reached our server first, by how many seconds, and the price the master account and the test account each got. Example: an LTC buy reached us from QuantLab at 9:37:32.640 and from TradingView at 9:37:39.032, so QuantLab was first by 6.4 seconds.',
    howItWorks: [
      'Open Admin → Signal Log and pick the “TradingView vs QuantLab” tab. It shows the last 7 days unless you choose other dates.',
      'Two signals count as the same one when they are for the same coin and the same action (buy, sell, close long, close short) and reach us at most 2 minutes apart.',
      'The cards at the top count how often each one was first, and the average lead. Below them: which side got better prices, how long each signal was on the way, and the biggest gap in the period.',
      'Each signal shows both sides: when it reached us, to the thousandth of a second; when the provider fired it, if the provider sends that time; and what the master (TradingView side) or the tester (QuantLab side) did with it, with the fill price.',
      'A signal only one side sent within 2 minutes is listed too, as “Only TradingView sent it” or “Only QuantLab sent it”, so missed signals are visible.',
      'Coins only one side trades (for example TradingView’s BTC, which QuantLab does not send) are left out and only counted. Otherwise every one of them would read as a signal QuantLab missed.',
      'Prices are only compared when both accounts trade with real money. A demo account fills on Binance’s test market, where prices differ, so those fills are shown but not compared.',
      'Arrival times are exact to the thousandth of a second from Oct 26, 2026. Earlier signals were stored to the whole second.',
    ],
    technical: [
      'API: GET /admin/trade-logs/compare (AdminTradeLogController::compare → App\\Services\\Admin\\FeedComparison). Takes exchange / side / type / ticker / from / to (feed, delivery and result are ignored); no dates = last 7 days. First runs only (category ≠ retry) with a received_at, each feed reading its own newest SignalHealth::SCAN_LIMIT.',
      'Pairing: same exchange + action + ticker, |received_at gap| ≤ FeedComparison::MATCH_SECONDS (120); candidate pairs sorted by gap and taken greedily, each row used once. Only (exchange, ticker) pairs present in BOTH feeds in the window are compared; the rest are counted in summary.not_compared. Tie = under 100 ms.',
      'Sides: main = the is_master detail; test = the first filled detail (else the first). Demo flag from {x}_accounts by account name (unique per table). Better price: lower for BUY / EXIT_SHORT, higher for SELL / EXIT_LONG; summary.prices counts real-money pairs only.',
      'Milliseconds: migration 2026_10_26_000001 makes trade_logs.sent_at / received_at DATETIME(3); TradeLog casts them with App\\Casts\\MillisecondDateTime (the built-in datetime cast writes Y-m-d H:i:s and drops the fraction). SignalDelivery::iso() now serialises with milliseconds, so the Signal Log delivery block carries them too.',
      'Frontend: ?view=compare on /admin/trade-logs (fetched only while open), components/admin/tradeLogs/compare/*, wording in lib/feedCompare.ts (FEED_SOURCE names the two feeds in one place).',
    ],
    links: [{ label: 'Open the comparison', href: '/admin/trade-logs?view=compare' }],
  },
  // ── 2026-10-25 ───────────────────────────────────────────────────────────
  {
    id: 'signal-delivery-proof',
    date: '2026-10-25',
    kind: 'new',
    area: 'Signal Log',
    title: 'Proof that a signal TradingView marked “timed out” still traded',
    summary:
      'TradingView sometimes marks an alert as “Webhook delivery failed — request took too long and timed out” even though the signal reached us and traded. On Oct 24 the 10:15 PM LTC buy (Manila time) read “failed” in TradingView, but it arrived 8 seconds after it fired and five accounts bought. Each signal in the Signal Log now shows when TradingView fired it, when it reached us, how fast we answered and what traded, so a red line in TradingView can be checked in one click.',
    howItWorks: [
      'Open a signal in Admin → Signal Log. The Delivery box reads, for example: “TradingView fired Oct 24, 10:15:01 PM → Reached us 10:15:09 PM · 8.1 s later → We answered in 3 ms → 5 of 6 accounts filled”.',
      'TradingView only waits about 3 seconds for an answer. A signal that took longer to reach us and be answered gets a gold “Slow delivery · traded” tag on its row. TradingView may show that alert as failed; the row shows what really happened.',
      'The tag means “may show as failed”, not “did”: TradingView sometimes holds an alert for a few seconds before sending it and still reports it as delivered.',
      'The new Delivery filter, “Slow only”, lists every such signal, so the whole history can be checked at once.',
      'The times are shown in your own time zone with seconds, so they line up with the times in TradingView’s alert log.',
      'The “TradingView fired” time needs one line added to each TradingView alert (see Admin → To be Done). Until then a signal shows when it reached us and how fast we answered, but not how long it was on the way.',
      'If a signal never reaches us at all, there is nothing to show. Only TradingView’s own log knows about it.',
    ],
    technical: [
      'Engine: _handle_webhook stamps received_at first thing and ack_ms up to the dispatch hand-off; the payload’s optional `sent_at` ({{timenow}} ISO, or epoch s/ms) is parsed leniently (unreadable = null, never a 400). _finish_job adds sent_at / received_at / ack_ms to every trade-logs POST and the local JSONL; retries carry none.',
      'API: migration 2026_10_25_000001 adds trade_logs.sent_at / received_at / transit_ms / ack_ms. SignalDelivery::fromPayload parses outside validate() (bad timing is dropped, never a 422 that loses the row) and derives transit_ms at millisecond precision. GET /admin/trade-logs rows carry `delivery` {sent_at, received_at, transit_ms, ack_ms, slow}; `?delivery=slow` = transit + ack > 3000 ms (SignalDelivery::SLOW_MS) and hides outside-close rows.',
      'Frontend: DeliveryProof strip + “Slow delivery” chip in TradeLogCard, Delivery segment in TradeLogToolbar (?delivery=slow in the URL). The Webhooks page template and field list now include "sent_at": "{{timenow}}".',
    ],
    links: [
      { label: 'Open Signal Log', href: '/admin/trade-logs' },
      { label: 'Slow deliveries', href: '/admin/trade-logs?delivery=slow' },
    ],
  },
  // ── 2026-10-23 ───────────────────────────────────────────────────────────
  {
    id: 'closed-trades-sizing-column',
    date: '2026-10-23',
    kind: 'improved',
    area: 'Positions',
    title: 'Closed trades show a Sizing column instead of “Closed”',
    summary:
      'The closed trades list used to end with a “Closed” column that almost always read “1 Position”. That column is now “Sizing”: it shows the trade’s size and, when Streak Sizing changed it, a label saying so. Example: after a losing RENDER trade, the next RENDER trade reads “Smaller size · after a loss”.',
    howItWorks: [
      'The column shows how much of the coin the trade held, for example “127.5 LTC”. That number used to sit under the ticker.',
      'When Streak Sizing set the size, a gold label sits under the number, such as “Smaller size · after 2 losses”. A trade at normal size has no label.',
      'Admins also see the exact numbers underneath, for example “size 40 instead of 60 · loss step 1”. Customers see only the pill, never the sizes.',
      'The same change applies to the customer’s Positions page and to the Positions tab on a user’s admin page.',
      'Trades closed before Oct 14, 2026 never carry a label, because the sizing used for a trade was only recorded from that day on.',
    ],
    technical: [
      'ClosedPositionsTable: the Closed (positions count) column is replaced by Sizing = |qty| + base coin, with StreakTag under it; SideTag there no longer prints the qty. No API change.',
    ],
    links: [{ label: 'Open Positions', href: '/dashboard/positions' }],
  },
  {
    id: 'user-capital-flow-transfers',
    date: '2026-10-23',
    kind: 'improved',
    area: 'User Management',
    title: 'Capital Flow on a user’s page lists every deposit and withdrawal with its date',
    summary:
      'The Capital Flow card on a user’s page used to show only totals — for example “$16,109.51 deposited in 4 transactions”. It now also lists each deposit and withdrawal underneath: when it happened, which way the money went and how much.',
    howItWorks: [
      'Newest first. A deposit reads green with a “+”, a withdrawal red with a “−”. Example: “Withdrawal · Oct 2, 2026, 3:15 PM · −$15,622.00”.',
      'The date is when the money moved on the exchange, shown in your own time zone. Transfers recorded before Sep 25, 2026 may show the day our system first saw them instead, which can be a day or two later.',
      'The exchange pill at the top of the page narrows the list like every other figure. When the list mixes exchanges, each row names its exchange.',
      'Long lists scroll inside the card.',
    ],
    technical: [
      'UserStatsService::capitalFlow adds `transfers[]` (id, exchange, type deposit|withdrawal, amount, currency, at) to GET /admin/users/{uniId}/summary → capital_flow. `at` = transaction_time (ms) when set, else created_at, as UTC ISO with Z. No api_key in the payload. Pinned by AdminUserExchangeFilterTest.',
    ],
  },
  // ── 2026-10-21 ───────────────────────────────────────────────────────────
  {
    id: 'strategies-show-test-feed',
    date: '2026-10-21',
    kind: 'improved',
    area: 'Strategies',
    title: 'Strategies page shows test-feed strategies such as QuantLab, and two old test strategies are gone',
    summary:
      'Strategies run on the test feed, like QuantLab’s “VWMA Reversion - QuantLab”, now get their own card on the Strategies page, the same as any other strategy. They used to be left out because they trade on test accounts. The old “vwma-reversion” card (one LTC trade on Sep 4) and the “VWAP-Deviation” card (six BTC trades, Jul 24 – Aug 1) were test runs and have been removed.',
    howItWorks: [
      'A test account’s trades count from the day the test feed started (Oct 15, 2026). Example: QuantLab’s seven LTC trades since Oct 16 show as one card with their own win rate and P&L.',
      'Trades a test account made before Oct 15 are not shown, because it was still following the main signals then. They would otherwise be mixed into the real VWMA-Reversion card.',
      'Test accounts usually trade test money. A test-feed card therefore shows how the strategy behaves, not money anyone made or lost. The real VWMA-Reversion card is unchanged.',
      'The removed trades no longer appear anywhere, including the master account’s P&L history and calendar.',
    ],
    technical: [
      'AdminInsights::strategyTrades: scope `all` adds testerAccounts() (type = tester, demo included) with pastRows since AdminInsights::TEST_FEED_SINCE (2026-10-15 12:00 UTC). `master` / `customers` are unchanged. Pinned by AdminInsightsTest.',
      'Deleted from binance_pastpositions on prod: ids 489, 494, 497, 499, 505, 516 (VWAP-Deviation, master) and 552 (master) + 553 (tester) (vwma-reversion). Rows backed up on the box before the delete.',
    ],
    links: [{ label: 'Open Strategies', href: '/admin/strategies' }],
  },
  // ── 2026-10-19 ───────────────────────────────────────────────────────────
  {
    id: 'admin-size-and-balance-columns',
    date: '2026-10-19',
    kind: 'improved',
    area: 'Admin',
    title: 'Position size with a downsize marker on Trading Positions, and each user’s balance on User Management',
    summary:
      'Trading Positions now has a compact Size column showing how big each position or closed trade is. When a losing streak made the bot open it smaller than normal, a small yellow ↓ sits beside the size, and clicking it shows why. User Management now has a Balance column, so you can see how much money each user has with us without opening their row.',
    howItWorks: [
      'Size is the amount of the coin, the same figure the Signal Log shows as “Quantity”, on one line. Example: “14.2 LTC”. Hover it for the dollar value (today’s price for an open position, the closing price for a closed trade).',
      'The yellow ↓ appears only on a downsized position. Click it and a small box explains it. Example: “After 3 losing trades in a row on this coin, the bot opened this trade at a smaller size. Normal size 60, size used 40 (−33%), ladder step after 2 losses.” Those are the sizes set on Trading Assets → Streak Sizing Settings, before each account’s balance scales them.',
      'This now works for open positions too, not only closed trades, so you can see a downsized position while it is still running.',
      'In the Combined view, a line adds up the size of every position it merges. A long and a short on the same coin are both counted, because both are held.',
      'Balance adds up the user’s connected exchange accounts across Binance, MEXC and Bybit. Demo (test-money) balances are shown on their own line marked “Demo” and never added to the real total. Example: “$12,400.00” with “Demo $5,000.00” under it.',
      'A disconnected account is not counted, because that money is no longer traded. It is still listed when you expand the user’s row. A user with no connected account shows “—”.',
      'Collaborators do not see the Balance column.',
    ],
    technical: [
      'GET /admin/positions now left-joins each open position to its entry tag (open_strategies on exchange + api_key + symbol + position_side) and returns `streak` (EntryStreak::forStaff) like the closed trades already did. lib/adminPositionRows.ts adds `sizeValue` (|qty| × price, summed on a merged line), makes a merged line’s qty the sum of absolute sizes (the per-row qty keeps its stored sign for the editor), and keeps a merged open line’s streak only when every row agrees. The quantity and the StreakTag moved out from under the ticker into the Size column; DownsizeButton (positions/) shows for effect = smaller only.',
      'User Management: components/admin/UserBalanceCell.tsx sums the `accounts` the list already returns (deleted_at excluded, demo kept apart), hidden when isCollaborator.',
    ],
    links: [
      { label: 'Open Trading Positions', href: '/admin/positions' },
      { label: 'Open User Management', href: '/admin/users' },
    ],
  },
  // ── 2026-10-16 ───────────────────────────────────────────────────────────
  {
    id: 'tester-admin-access-fetch',
    date: '2026-10-16',
    kind: 'improved',
    area: 'Signals',
    title: 'Testers now have the admin portal, and a Fetch button on their Positions page',
    summary:
      'A Tester account now opens the admin portal like an Admin does, so the person running the tests can send test signals, read the Signal Log and copy webhook addresses from the same account. On their own Positions page, testers also get a Fetch button that reads their positions and balance from the exchange right away.',
    howItWorks: [
      'Tester = the Admin role’s access + the test feed. The two developer-only tools (the Database console and test-mode payments) stay with the Developer role.',
      'A developer or admin can now switch their own role to Tester — before, that was refused as “demoting yourself out of the admin roles”. It is still refused while that person holds an open position, because the position would never get its exit from the other feed.',
      'Fetch: after a test signal opens a position, press Fetch on Dashboard → Positions and the position appears within seconds, instead of up to 5 minutes later when the next automatic check runs. It also refreshes the balance. One press every 15 seconds; the button counts down.',
      'Only tester accounts see the button. Everything else about a tester stays the same: test signals only, never billed, not counted as a customer.',
    ],
    technical: [
      'EnsureAdmin::ROLES (and lib/roles.ts ADMIN_ROLES) gain `tester`, so the staff-only exchange gate, the calendar edit gesture and every admin route admit it; developer-only checks are unchanged. POST /user/positions/refresh (PositionRefreshController, testers only, 15 s per-user cooldown → 429 REFRESH_COOLDOWN, 503 when the engine does not answer) runs App\\Services\\Exchanges\\AccountRefresh — the same balances + positions sync the admin’s user-page Refresh uses, scoped to the caller’s keys.',
    ],
    links: [{ label: 'Open Positions', href: '/dashboard/positions' }],
  },
  // ── 2026-10-15 ───────────────────────────────────────────────────────────
  {
    id: 'tester-role-test-feed',
    date: '2026-10-15',
    kind: 'new',
    area: 'Signals',
    title: 'Test accounts with their own signal feed, and a Webhooks page with every signal address',
    summary:
      'There is a new account role, Tester, for our own test accounts. A tester account does not receive the normal TradingView signals. It only receives signals sent to a separate test address, so we can send test signals to the live system, or plug in a different signal provider, without touching any customer. Nothing a test signal does is posted in the Telegram or Discord channels, and tester accounts are never billed. A new Webhooks page lists every signal address with copy buttons.',
    howItWorks: [
      'Each exchange now has two addresses. The main one (for example …/binance_abcd_webhook) is the TradingView one: it trades every customer, the master account and staff. The test one (for example …/binance_test_webhook) trades tester accounts ONLY.',
      'The test address has its own password (secret). A test server or another signal provider holding it can only ever move tester accounts — never a customer’s money. The TradingView password does not work on the test address, and the test password does not work on the main one.',
      'Any signal provider works, not only TradingView: it just has to send the same short message (action, coin, price) to the test address. Admin → Sandbox → Manual trade also has a “Test feed” switch to send one by hand.',
      'Tester accounts can be demo or real money. Everything else works exactly like for customers — position sizes, the minimum deposit, the 3-entry limit, streak sizing, and a coin switched off (including by the kill switch) — so a test shows what a customer would get. The one rule skipped is “when the master is full, nobody adds”, because testers follow different signals than the master.',
      'Example: send BUY LTC to the Binance test address. Two tester accounts open an LTC long; customers and the master do nothing; the channel stays silent; the admin chat gets one “🧪 TEST FEED” message listing what each tester account did, and the Signal Log shows the signal with a “Test feed” tag (there is a Feed filter).',
      'To make an account a tester: User Management → change the role to Tester (or create a new user with role Tester). The change is refused while that person still has an open position, because a position opened by one feed would never get its exit from the other.',
      'Testers sign in like a normal trader and see the trader dashboard only. They are not counted as customers on the Admin Dashboard, are not invoiced, and do not get the Discord “Trader” role. They may connect MEXC and Bybit, which customers cannot yet.',
      'Admin → Webhooks shows, per exchange and per feed: the production and local address with a copy button, whether that exchange is on, whether the test feed is ready, how many real-money and demo accounts would receive a signal there, and a ready-to-paste alert message (with a placeholder where the password goes — passwords are never shown on the page).',
    ],
    technical: [
      'user_credentials.type gains `tester`. GET /engine/{x}/accounts carries feed: main|test (test = tester owner). Engine: hooks.TEST_WEBHOOK_PATHS (/{venue}_test_webhook), BINANCE_ABCD_TEST_WEBHOOK_SECRET (empty or equal to the main secret = test feed off, 403); _process_trade_job(feed=…) filters accounts, sets announce=False, skips _main_account_full, reports via notify.notify_test_feed (_send_private only); retries carry the feed; the admin manual close uses feed=None (every feed). /health adds test_feed + webhooks.',
      'trade_logs.feed (main default); Signal Log ?feed= filter; SignalHealth counts main only. Role change to/from tester → 409 OPEN_POSITIONS while any position is open; it pings the engine to drop its account cache. GET /admin/webhooks (full admins): paths, prod/local bases, venue_live/enabled from the engine’s /health, receivers per feed + demo, secrets as presence booleans only. Manual trade console takes feed (API key ENGINE_TEST_WEBHOOK_SECRET = the engine’s test secret). nginx proxies the three test paths (deploy-nginx).',
    ],
    links: [
      { label: 'Open Webhooks', href: '/admin/webhooks' },
      { label: 'Open the Signal Log', href: '/admin/trade-logs' },
      { label: 'Open User Management', href: '/admin/users' },
    ],
  },
  // ── 2026-10-14 ───────────────────────────────────────────────────────────
  {
    id: 'signup-wizard',
    date: '2026-10-14',
    kind: 'improved',
    area: 'Sign-up',
    title: 'Sign-up is now four short steps instead of one long form',
    summary:
      'Creating an account now asks one thing per screen, with a progress bar at the top: 1. your name, 2. email and password, 3. Telegram and Discord (optional — “Skip for now”), 4. how you heard about us, the Terms, and “Create free account”. Signing up with Discord gets the same screens without the password step.',
    howItWorks: [
      'Each step checks itself before moving on. For example, a password shorter than 8 characters or two passwords that do not match keep you on step 2, and two ticks under the fields turn green as the rules are met.',
      'Back keeps everything already typed. The finished steps in the progress bar can be clicked to jump back to them.',
      'If the server refuses something at the end — for example an email that already has an account — the form jumps back to the step with that field and shows the message there.',
      'The panel beside the form changes with each step: what Pixel Alpha is, why your money stays on your exchange, who answers your questions, and what happens after you sign up.',
      'The numbers under that panel (“48.2K traders · $128M profit”) were placeholder numbers from the original design, never real ones, and have been removed.',
      'Password fields now have a show / hide eye, on sign-in too.',
    ],
    technical: [
      'components/auth/wizard/* (RegisterWizard, WizardProgress, WizardNav, LoginStep, SocialsStep, SourceStep), hooks/useSignupWizard, lib/registerWizard (steps, checks, field → step map). Auth.tsx split into SignInForm + AuthBrandPanel; DiscordTerms uses the same pieces. No API change.',
    ],
    links: [{ label: 'Open the sign-up page', href: '/auth?mode=register' }],
  },
  {
    id: 'signup-details',
    date: '2026-10-14',
    kind: 'new',
    area: 'Sign-up & user details',
    title: 'Sign-up asks where people heard about us, and records where they signed up from',
    summary:
      'The sign-up form now has an optional “Where did you hear about us?” question — nine tick boxes in a 3 × 3 grid, the last one “Other” with a text box — and optional Telegram and Discord username fields. Every sign-up and sign-in also records the visitor’s IP address, country and device. All of it shows on a new “Sign-up info” tab on each user’s page in User Management.',
    howItWorks: [
      'The nine choices: Discord server, Telegram, AI chatbot (ChatGPT, Claude…), Friend / referral, YouTube, X (Twitter), Google search, TikTok / Instagram, Other. People can tick as many as apply, or none. Someone who arrives through an invite link starts with “Friend / referral” already ticked.',
      'Telegram and Discord usernames are optional at sign-up and can be added or changed later in Settings → Telegram & Discord. If someone signs in with Discord, the Discord username Discord itself confirmed is shown instead (marked “Linked”).',
      'Recorded automatically on every sign-up and sign-in: date and time, IP address, country (for example “TH · Thailand”), and the device — phone, tablet or computer, with the browser and system, for example “Phone · Safari 18 · iOS 18”.',
      'A privacy banner now greets every first-time visitor with two buttons: “Essentials only” and “Accept all”. With Accept all we also record the device’s time zone, language and screen size. Anyone can change their answer from “Privacy choices” at the bottom of the home page.',
      'User Management → open a user → Sign-up info: how they found us, their Telegram / Discord, the sign-up itself, and their last 25 sign-ins. Every admin role sees it, read-only staff included. Accounts created before today show “not recorded” for the sign-up, and their sign-ins appear from today on.',
      'The Privacy Policy was updated (14 Oct 2026) to say exactly what is collected and why.',
    ],
    technical: [
      'API tables: user_access_events (register/login fingerprint; client timezone/language/screen stored only with consent = all), user_signup_sources (one row per ticked option, slugs in SignupSources::SLUGS), user_contact_handles (typed telegram/discord). App\\Services\\Auth\\AccessLog + DeviceInfo (hand-written user-agent parser); country from the CF-IPCountry header.',
      'Endpoints: register / login / discord callback, link-with-password and complete accept heard_from, heard_from_other, telegram, discord, client, consent; GET|PUT /user/contacts; GET /admin/users/{uniId}/signup-info (staff group).',
      'Frontend: lib/consent.ts + components/ui/CookieConsent.tsx, lib/signupSources.ts, components/auth/HeardAboutGrid.tsx, settings/ContactHandlesCard.tsx, admin/user-detail/UserSignupTab.tsx.',
    ],
    links: [{ label: 'Open User Management', href: '/admin/users' }],
  },
  {
    id: 'equity-card-gold-silver',
    date: '2026-10-14',
    kind: 'improved',
    area: 'Trading dashboard',
    title: 'The Account Equity card is gold for real money and silver for a demo account',
    summary:
      'The big Account Equity card on the trading dashboard now has a light gold shade and a soft shine that passes over it every 5 seconds. When the account in view trades test funds (a demo / testnet account), the card is silver instead and says DEMO ACCOUNT, so nobody mistakes play money for real money.',
    howItWorks: [
      'Real money: gold shade, gold chart line, and the green LIVE badge as before.',
      'Demo only: silver shade and chart line, a silver DEMO ACCOUNT badge in place of LIVE, and the line “Test funds on the exchange’s demo network — not real money.” under the balance.',
      'Both at once: a customer with a real Binance account and a demo account sees them pooled under “All”. The card stays gold and adds a silver INCLUDES DEMO badge. Picking the demo exchange at the top shows that one alone, in silver.',
      'The shine is one gentle sweep every 5 seconds. It is switched off for people whose device asks for reduced motion.',
    ],
    technical: [
      'GET /dashboard/summary carries demo_accounts (accounts in scope with demo = 1). EquityHeroCard mode: live | demo | mixed; --silver token (both themes); @keyframes cardshine.',
    ],
    links: [{ label: 'Open the dashboard', href: '/dashboard' }],
  },
  {
    id: 'closed-trades-show-streak-size',
    date: '2026-10-14',
    kind: 'new',
    area: 'Trading positions',
    title: 'Past positions say when streak sizing set the size',
    summary:
      'When streak sizing changed a trade’s size, its Past Positions row now says so: for example “Smaller size · after 3 losses” under the coin. Customers see only that sentence. Admins also see the sizes, for example “size 25 instead of 50 · loss step 3”.',
    howItWorks: [
      'Example: LTC’s normal size is 50, and after 3 losses in a row the Streak Sizing Settings use 25. A customer’s next LTC trade after 3 losses opens at 25 (scaled to their balance as usual). When it closes, their Past Positions shows a gold “Smaller size · after 3 losses” tag. A size raised after wins reads “Larger size · after 2 wins”.',
      'The bot records this when the trade OPENS, the only moment it is known, and carries it to the closed trade. All entries of one position share one step, so each closed trade has one answer.',
      'Customers never see the sizes themselves (normal size and the step sizes stay admin-only, like before). Admins see them on Trading Positions and on a user’s Positions tab.',
      'It starts with trades opened from today. Older trades show nothing: the step sizes may have changed since, so working it out afterwards could show the wrong answer.',
    ],
    technical: [
      'Engine: entries on a coin with a ladder POST open-strategies with streak_kind / streak_run / streak_step / streak_size / streak_base_size; the exit recovers the tag (only when the signal has no label or the coin has a ladder) and posts the five fields on past-positions/sync.',
      'API: migration 2026_10_14_000003 adds the five columns to open_strategies and every {x}_pastpositions (open_strategies.strategy now nullable); App\\Services\\Positions\\EntryStreak; ingest null-fills them as one unit. Customer payload: streak {kind, run, effect}; staff: + step, size, base_size.',
    ],
    links: [
      { label: 'Open Trading Positions', href: '/admin/positions' },
      { label: 'Open My Positions', href: '/dashboard/positions' },
    ],
  },
  {
    id: 'signal-log-timeline',
    date: '2026-10-14',
    kind: 'improved',
    area: 'Signal Log',
    title: 'Signal Log: long/short, entry/exit, results, retries folded, and closes made on the exchange',
    summary:
      'The Signal Log now reads as one timeline of what happened to positions: every row says LONG or SHORT and Entry or Exit, an exit shows what each account paid in, got out and made, retries sit inside the signal they repeat, and positions a customer closed themselves on the exchange appear as their own amber rows. The filters were rebuilt.',
    howItWorks: [
      'Each row starts with a green LONG or red SHORT tag and the word Entry or Exit — instead of the bot’s BUY / SELL / EXIT_LONG / EXIT_SHORT.',
      'Entries show the price TradingView sent and the average price the accounts actually filled at; each account shows its coins and how deep its stack now is (for example “stack 2/3”).',
      'Exits show the main account’s result on the row (for example “main −$460.91”), and inside, every account’s “In 2.0506 → Out 2.1209”, its P&L after fees and the fee.',
      'Retries: when the bot re-ran a signal for accounts that failed it, those re-runs are now inside the original row (“retried 5×”) instead of five extra rows.',
      'Closed outside the bot: when a customer closes a position on Binance themselves (or their own take-profit / stop-loss fires, or it is liquidated), it appears in the timeline as an amber row with the account, coin, side, prices and P&L. Example: BOT ALEX G’s RENDER short closed by hand on 12 Oct 14:56 sits right before the 13 Oct signal that gave him a fresh entry. These rows never count in the signal totals.',
      'Closes an admin makes from the portal are shown as ordinary exits.',
      'Filters: exchange, Long/Short, Entry/Exit, source (bot signals or closes outside the bot), coin, account outcome, reason, account search and quick date ranges (today, 24 h, 7 days, 30 days, custom). They are kept in the page address, so a reload or a shared link shows the same view, and active filters show as chips you can remove one by one.',
    ],
    technical: [
      'GET /admin/trade-logs: side=long|short, type=entry|exit, source=all|signals|outside; items carry kind signal|outside_close, side, type, retries[] and details[].close; summary.outside_closes; filters.exchanges.',
      'Retries fold under the latest earlier non-retry row with the same exchange+action+ticker within 60 min (AdminTradeLogController::foldRetries). Closed trades matched within ±15 min, never close_source=outside.',
      'Frontend: shared filter kit in components/ui/filters + hooks/useUrlFilters (the convention every admin list should follow).',
    ],
    links: [{ label: 'Open the Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'positions-show-long-short',
    date: '2026-10-14',
    kind: 'fixed',
    area: 'Trading positions',
    title: 'Every position says LONG or SHORT, and shows where it went in and out',
    summary:
      'Closed trades on the admin Positions page showed “BUY” for a short. That was the order that closed the trade, not its direction. Every positions list now says LONG or SHORT, and the customer’s own Positions page now shows the entry and exit prices as well.',
    howItWorks: [
      'Example: on 13 Oct the RENDER trades went in at $2.05 and out at $2.12, at a loss. They were shorts, closed by buying the coins back, so the page printed “BUY”. They now read SHORT, in red. A long reads LONG, in green.',
      'Under each coin you see its direction and size, for example “SHORT 2,340.000”. The price column shows “In” (the entry) above “Out” (the exit) for a closed trade, or above “Now” (the current price) for an open one.',
      'Same on the customer’s Positions page (Active and Past Positions), on a user’s Positions tab in User Management, and on the admin Positions page.',
      'Editing a closed trade now picks LONG or SHORT. The closing order is filled in to match automatically, so the two can never disagree.',
    ],
    technical: [
      'GET /admin/positions and GET /admin/users/{uniId}/positions: closed trades now carry position_side (and entry_price on the per-user one). `side` stays the closing order (BUY closes a short).',
      'PUT /admin/past-positions/{id} accepts position_side LONG|SHORT and derives side from it (and position_side from side when only side is sent).',
      'lib/tradeSide.ts is the one place that resolves a direction: position_side first, else the closing order for a trade, else the sign of the size for an open BOTH row.',
    ],
    links: [
      { label: 'Open Trading Positions', href: '/admin/positions' },
      { label: 'Open My Positions', href: '/dashboard/positions' },
    ],
  },
  {
    id: 'main-account-full-holds-everyone',
    date: '2026-10-14',
    kind: 'improved',
    area: 'Bot',
    title: 'When the main account is full on a coin, nobody else adds',
    summary:
      'If the main account already holds its maximum on a coin (for example 3 of 3 entries on a RENDER short), the bot now opens no new entry on that coin and side for anyone — even a customer whose own stack still has room.',
    howItWorks: [
      'Example: on 13 Oct a 4th RENDER SELL arrived while the main account was at 3 of 3. The bot refused it for the main account and five customers, but one customer had closed his position by hand the day before, so his stack read 0 — and he got a fresh first entry, which the channel announced as a new trade. Now he is held back too, and nothing is announced.',
      'Every account still has its own limit as well: a customer at 3 of 3 is refused even when the main account is at 2 of 3.',
      'Closes are never held back — every account can always exit.',
      'It applies to signals from TradingView. A manual trade an admin places for chosen users, and the automatic re-try of an entry that failed, are not held back. On an exchange with no main account (MEXC today), each account keeps only its own limit.',
      'In the Signal Log these accounts show “Main account already full”, a normal outcome, not a problem. The admin Telegram group lists them under “Held back — the main account is already full”.',
    ],
    technical: [
      'trading-flask routes/webhook.py: _main_account_full() per venue in _plan_exchange (live, untargeted entries only), using the same _stack_verdict() as every account’s own cap; skip reason "main account at max" (+ main_increment), checked after the account’s own cap. Unknown main open size = not full.',
      'SignalHealth: main_full (normal). notify_max_increments(held_back=…).',
    ],
  },
  {
    id: 'open-position-entry-price',
    date: '2026-10-14',
    kind: 'improved',
    area: 'Trading positions',
    title: 'Open positions show their entry price',
    summary:
      'The Active Positions list now shows each position’s entry price above its current price. Before, it showed only the current price, so you could not see that one account was holding a different position from everyone else.',
    howItWorks: [
      'The price column is now “Entry / Now”: the top line (“In”) is the average price the account entered at, the bottom line (“Now”) is the current market price.',
      'The entry is the exchange’s own average over everything still open in that position. Example: on 13 Oct every customer’s RENDER short read “In 2.0505” (three entries), while one customer’s read “In 2.212” — he had closed his position by hand the day before, so the bot opened a fresh one for him at the next signal.',
      'A user’s page in User Management shows the same entry price in its Avg Price column, which until now was showing the current price by mistake.',
    ],
    technical: [
      'GET /admin/positions and GET /admin/users/{uniId}/positions: open rows carry entry_price ({x}_positions.entry_price, from the exchange’s positionRisk); price stays the mark. Merged lines average the entries that carry one.',
    ],
    links: [{ label: 'Open Trading Positions', href: '/admin/positions' }],
  },
  {
    id: 'asset-size-waits-for-close',
    date: '2026-10-14',
    kind: 'improved',
    area: 'Trading assets',
    title: 'A new coin size waits for the open position to close',
    summary:
      'If you change a coin’s size while the main account has that coin open, the new size now waits and goes live by itself when that position closes. Changing size in the middle of a stack used to make the bot miscount how full the stack was.',
    howItWorks: [
      'Example: LTC trades at base 60 with a max of 180 (3 entries). The main account holds 2 entries. You change the base to 120 and the max to 360. Before, the bot would have measured the open 120 as “1 entry of 120” and allowed two more — a position of 360, twice what you meant. Now the 60 / 180 sizes stay until the LTC position closes, and the next position starts at 120 / 360.',
      'While it waits, the coin card shows a yellow “New size waiting” strip: what changes, what it is waiting for (for example “the main account’s LTC short”), and who saved it. The size shown in the card’s tiles is what the bot trades right now.',
      'Two buttons on the strip: “Apply now” puts the new size live straight away (for emergencies — it asks first), and “Cancel change” drops it and keeps the current size.',
      'If nothing is open when you save, the new size applies straight away, as before. On an exchange where there is no main account (MEXC today), it waits until no account there holds the coin.',
      'Switching a coin on or off, Long/Short only, and the kill switch are never delayed — turning a coin off is a safety action.',
      'New check: the max position size can no longer be smaller than the base size (one entry would already be over the limit). The edit form also shows what one entry means for the main account, for example “one entry ≈ 2,136 RENDER ≈ $4,600”.',
    ],
    technical: [
      'assets.pending_sizing (JSON: base_size, max_increments, streak_sizing_enabled, streak_sizes) + pending_since / pending_by / pending_by_name. App\\Services\\Assets\\PendingSizing: save() → applied | waiting | cancelled | unchanged; holder() reads {x}_positions for the master’s real-money keys (any account when the venue has no master).',
      'Goes live from EngineSyncController (positions/upsert delete, positions/sync, past-positions/sync) and `assets:apply-pending` every minute. The engine only ever reads the live columns.',
      'PUT /admin/assets/{id}: base_size / max_increments optional on update (absent = unchanged — the on/off switch no longer re-posts sizes). POST /admin/assets/{id}/pending-sizing/apply, DELETE /admin/assets/{id}/pending-sizing. Streak ladder edits (streak tab and form) go through the same rule; the kill switch does not.',
      'GET /admin/assets carries pending_sizing (+ waits_for) and main_account {balance, price} for the one-entry preview (lib/assetSizing.ts, scalePreview).',
    ],
    links: [{ label: 'Open Trading Assets', href: '/admin/assets' }],
  },
  {
    id: 'asset-change-history',
    date: '2026-10-14',
    kind: 'new',
    area: 'Trading assets',
    title: 'Change history for every coin’s settings',
    summary:
      'Every change to a coin’s settings is now recorded: what changed, from what to what, who did it and when — including the automatic ones, like a waiting size going live or the kill switch switching a coin off.',
    howItWorks: [
      'Example line: “Changed · RENDER/USDT · Binance — Base size 60 → 120 · Max position size 180 → 360 — by Ops Admin, 12 Oct 06:02”.',
      'Each coin card has a new History button (the clock icon) that opens that coin’s list. Trading Assets also has a new “Change history” tab with every coin, filtered by the exchange switcher at the top.',
      'Recorded: base size, max position size, streak sizing on/off and its steps, the kill switch, on/off, Long/Short, name, exchange and logo — plus coins being added and deleted.',
      'The history starts on 14 Oct 2026. Earlier changes were not recorded anywhere.',
    ],
    technical: [
      'asset_changes (asset_id, ticker, broker, event created|updated|waiting|applied|cancelled|deleted|kill_switch, actor_uni_id/actor_name, changes JSON {field: {from, to}}, note). App\\Services\\Assets\\AssetHistory (best-effort writes). GET /admin/assets/history?asset_id=&broker=&before_id=&limit=.',
    ],
    links: [{ label: 'Open the change history', href: '/admin/assets?tab=history' }],
  },
  {
    id: 'closed-outside-the-bot',
    date: '2026-10-14',
    kind: 'new',
    area: 'Positions',
    title: 'Trades closed outside the bot are marked',
    summary:
      'A trade the customer closed themselves on the exchange — by hand, with their own take-profit or stop-loss, or by a liquidation — is now marked “Closed outside the bot” on the admin screens. It also no longer counts toward that account’s streak sizing.',
    howItWorks: [
      'Example: on 12 Oct a customer closed their RENDER short by hand on Binance. At the next signal the bot saw that account as empty and opened a fresh first entry while every other account was full — which looked like “the bot reopened it”. That close is now marked, so the reason is visible.',
      'Where you see it: Trading Positions → Past Positions (a chip on the row, and a “Closed by” filter), a user’s Positions tab, and Overview → Needs attention (“Closed outside the bot · last 7 days”). It is information, not an error.',
      'How it is decided: every close the bot makes is in the Signal Log. A close with no bot exit for that account and coin at that time is marked outside the bot, a few minutes after it happens.',
      'Streak sizing: an outside close is not a strategy trade, so it no longer moves that account’s winning or losing run.',
      'Closes made by an admin from the Open positions page go through the bot, so they count as closed by the bot.',
    ],
    technical: [
      '{x}_pastpositions.close_source (bot | outside | NULL). App\\Services\\Positions\\CloseSource: bot when increments_closed is set or an EXIT_* trade_logs row within ±15 min lists the owner as filled; judged 3+ min after the close, only from the first trade log on; sandbox / SBXINV- rows never. `positions:classify-closes` every 5 min (--days, --dry-run).',
      'StreakSizing::runs skips close_source = outside. Admin /positions, /admin/users/{id}/positions and insights overview attention.outside_closes carry it.',
    ],
    links: [
      { label: 'Open Trading Positions', href: '/admin/positions' },
      { label: 'Open Needs attention', href: '/admin?view=attention' },
    ],
  },
  // ── 2026-10-13 ───────────────────────────────────────────────────────────
  {
    id: 'binance-offer-page-and-guide-part-1',
    date: '2026-10-13',
    kind: 'new',
    area: 'Website',
    title: 'Binance offer page, and a guide that starts from “I have no Binance account”',
    summary:
      'A new public page explains the Binance offer: open your Binance account through our link and pay 15% of your profit instead of 20%. The Binance setup guide now starts one step earlier — creating the Binance account itself — so someone new to Binance can get from nothing to connected on one page.',
    howItWorks: [
      'The offer page (pixel-alpha.com/binance-offer) shows the rate, a worked month — $1,000 profit is a $200 fee normally and $150 with the offer, so the customer keeps $850 instead of $800 — who qualifies, how we confirm it, and a short list of questions, including what we earn from Binance.',
      'The Binance guide is now in two parts. Part 1 is for people with no Binance account: sign up through our link (checking the Referral ID HPU7VNUZ is in the box), turn on two-factor security, verify identity, and put USDT in. Part 2 is the existing connect steps, unchanged.',
      'Someone who already has Binance presses “I already have Binance” and Part 1 folds away. The page remembers that choice and every ticked step on their device. Readers who had already ticked Part 2 steps before today see Part 1 folded automatically.',
      'Only the guide links to the offer for now. The landing-page “Learn more” and the links in the connect screen come once billing applies the 15% by itself; until then an admin confirms each customer and sets their rate by hand (see To be Done).',
    ],
    technical: [
      'lib/binanceOffer.ts holds the referral code, the URL, both rates (20 / 15) and the page copy — the one spelling for every surface. The rate applies to realized profit only.',
      'lib/binanceGuide.ts: ACCOUNT_STEPS (Part 1), CONNECT_STEPS (renamed from GUIDE_STEPS), GUIDE_PARTS. Each part numbers its own steps, so "Part 2, step 6" references stay valid.',
      'Guide page split into components/binance-guide/* and hooks/useGuideProgress.ts; the "has account" choice is stored under pa-binance-guide-has-account.',
    ],
    links: [
      { label: 'Open the offer page', href: '/binance-offer' },
      { label: 'Open the Binance guide', href: '/docs/binance' },
    ],
  },
  // ── 2026-10-12 ───────────────────────────────────────────────────────────
  {
    id: 'coin-not-listed-skip',
    date: '2026-10-12',
    kind: 'fixed',
    area: 'Signal Log',
    title: 'A coin the exchange does not list is now a clear skip, not a false alarm',
    summary:
      'When an exchange does not offer a coin, the bot now says so plainly — “not listed on MEXC Demo” or “not listed on MEXC Production” — instead of raising a red “manual action required” alert for a trade that could never exist.',
    howItWorks: [
      'Example: on 11 Oct the MEXC test account received the LTC signals, but MEXC’s demo exchange does not offer LTC at all. The buys failed, and the close was reported as “could not read positions”, retried for five minutes and escalated to a red alert, although nothing was open.',
      'Now the same signals show in the Signal Log as skipped with the reason “not listed on MEXC Demo”, and no alert is sent. On a real-money account the reason says “Production”, and the Signal Log marks it as a problem to fix.',
      'Demo and production exchanges offer different coins: MEXC’s demo lists about 155, and LTC is not one of them.',
      'Other read failures now say what actually went wrong (for example “timed out” or the exchange’s own error message) instead of only “could not read positions”.',
      'Safety rule: a close is only skipped when the exchange’s coin list was read successfully and the coin is missing from it. If the list cannot be read, the bot keeps retrying exactly as before.',
    ],
    technical: [
      'ExchangeClient.not_listed(ticker) — asked only after a read or an order failed; per-host symbol lists (MEXC contract/detail, Binance exchangeInfo with a 10-min TTL, Bybit instruments-info only when every page was read).',
      'Skip reason "not listed on {Venue} {Demo|Production}", the network read off the client’s base URL. SignalHealth: not_listed_demo (normal), not_listed (problem), positions_unreadable (problem).',
      'Each venue client records last_read_error (endpoint + HTTP status + the venue’s code and message, never the signed URL), carried into "could not read positions (…)".',
    ],
    links: [{ label: 'Open the Signal Log', href: '/admin/trade-logs' }],
  },
  // ── 2026-10-10 ───────────────────────────────────────────────────────────
  {
    id: 'assets-by-exchange',
    date: '2026-10-10',
    kind: 'improved',
    area: 'Trading assets',
    title: 'Trading Assets grouped by exchange, with logos',
    summary:
      'Trading Assets now shows Binance, MEXC and Bybit coins in their own sections, with each exchange’s logo and each coin’s logo, so the same coin on two exchanges is never confused.',
    howItWorks: [
      'Pick an exchange at the top (or All) to see only its coins. Each section shows how many coins it has and how many are switched on.',
      '“Add coin” inside a section opens the form with that exchange already chosen.',
      'Every card carries its exchange’s logo, and Litecoin and Render show their own coin logos.',
      'Each exchange’s copy of a coin keeps its own settings: size, streak steps and kill switch are set separately on Binance and on MEXC.',
      'The Streak Sizing Settings tab is grouped the same way.',
    ],
    technical: [
      'Coin logos ship in the frontend public/ folder; assets.asset_image stores the site path (/litecoin-logo.jpg), which Asset::EXTERNAL_IMAGE passes through untouched.',
      'Exchange logos live in components/exchanges/meta.ts.',
    ],
    links: [{ label: 'Trading Assets', href: '/admin/assets' }],
  },
  // ── 2026-10-09 ───────────────────────────────────────────────────────────
  {
    id: 'signal-log-health',
    date: '2026-10-09',
    kind: 'improved',
    area: 'Signal Log',
    title: 'Signal Log health check',
    summary:
      'The Signal Log now tells you at a glance whether trading is working, and separates harmless skips from real problems that need someone to act.',
    howItWorks: [
      'A banner at the top sums up the last 24 hours: green when every account traded, grey when only harmless skips happened, red when something needs attention — with a button that takes you straight to the fix.',
      'Harmless skips (nothing open to close, stack already full) show in grey. Real problems (a customer’s API key refused, an order rejected) show in red.',
      'The Issues view groups problems by cause and customer — for example “API key refused · 13 times” — so one broken key no longer fills the whole page.',
      'Filter by what happened to each account (filled, skipped, failed, problems only), by reason, or search for a customer to see only their part of each signal.',
    ],
    technical: [
      'App\\Services\\Admin\\SignalHealth::classify sorts every account outcome into a reason key + label + severity (normal | problem).',
      'GET /admin/trade-logs/health (24 h: healthy | normal | attention | quiet) and /admin/trade-logs/issues (grouped per reason + account, default last 7 days).',
      'The list takes outcome / reason / account filters (PHP over ≤3,000 signals). A master absent from the fan-out is not a missed signal.',
    ],
    links: [{ label: 'Open the Signal Log', href: '/admin/trade-logs' }],
  },
  {
    id: 'kill-switch',
    date: '2026-10-09',
    kind: 'new',
    area: 'Trading assets',
    title: 'Kill switch per coin',
    summary:
      'Each coin can switch itself off for everyone if the master account loses a set number of trades in a row.',
    howItWorks: [
      'On a coin’s Streak Sizing Settings card, set for example “switch this coin off if the master loses 3 trades in a row”.',
      'When that happens, the coin stops opening new trades for everyone. Trades that are already open still close normally on the exit signal.',
      'The team gets an email, the admin Telegram group gets a message, and a red strip appears on the Admin Overview.',
      'It stays off until someone turns it back on. From that moment it starts counting the master’s losses again from zero.',
    ],
    technical: [
      'assets.kill_switch_losses / kill_switch_armed_at / killed_at / killed_reason; App\\Services\\Assets\\KillSwitch.',
      'Checked after every past-positions sync that touched a master row; only closes after kill_switch_armed_at count. The trip is a conditional update, so it announces once.',
      'Telegram goes through the engine (POST /admin/kill-switch, admin chat only); email template team-kill-switch.',
    ],
    links: [{ label: 'Streak Sizing Settings', href: '/admin/assets?tab=streak-sizing' }],
  },
  {
    id: 'streak-step-helpers',
    date: '2026-10-09',
    kind: 'new',
    area: 'Trading assets',
    title: 'Step helpers: calculator and “Build steps for me”',
    summary:
      'Two helpers work out streak step sizes for you, so you can think in “decrease by 0.25” or “25% less” instead of final numbers.',
    howItWorks: [
      'The calculator next to each step: decrease or increase by an amount or a percentage, starting from the normal size or from the previous step.',
      '“Build steps for me” makes a whole pattern at once — for example “every 2 losses, decrease by 0.25 until 0.5” gives 0.75 after 2 losses and 0.5 after 4.',
      'The results are saved as plain numbers. If you change the normal (Base) size later, rebuild the steps.',
    ],
    technical: ['Pure math in src/lib/streakSizing.ts (applySizeChange, buildStreakSteps); calculated once, not stored as rules.'],
    links: [{ label: 'Streak Sizing Settings', href: '/admin/assets?tab=streak-sizing' }],
  },
  {
    id: 'streak-sizing',
    date: '2026-10-09',
    kind: 'new',
    area: 'Trading assets',
    title: 'Streak Sizing Settings',
    summary:
      'The bot can trade a different size after a run of losses or wins on a coin — for example a smaller size after 2 losses in a row — and goes back to the normal size when the run ends.',
    howItWorks: [
      'Per coin, add steps: pick Loss or Win, type how many in a row, and the size to use from then on.',
      'Each account follows its own trades. A win ends a losing run and a loss ends a winning run. When there is no step for the current run, the normal size is used.',
      'Sizes still grow with each account’s balance, exactly like the normal size. Only new trades change; closing a position is never affected.',
      'The “Right now” line shows how many accounts are on each step today, and “Get to know more” opens a guide with a worked example.',
    ],
    technical: [
      'asset_streak_sizes (kind loss|win, streak 1–10, size) + assets.streak_sizing_enabled; App\\Services\\Assets\\StreakSizing.',
      'GET /engine/{x}/streaks returns a signed run per account; webhook._streak_size picks the deepest step of that kind ≤ the run. An unreadable run trades base size.',
      'A size ceiling keeps any position within the asset’s max position size, even with a win size above base.',
    ],
    links: [{ label: 'Streak Sizing Settings', href: '/admin/assets?tab=streak-sizing' }],
  },
  // ── 2026-10-08 ───────────────────────────────────────────────────────────
  {
    id: 'tron-same-amount-hold',
    date: '2026-10-08',
    kind: 'improved',
    area: 'Billing',
    title: 'Crypto payments with the same amount are no longer guessed',
    summary:
      'When two customers owe the same amount and a payment arrives, the system now asks for the transaction ID instead of guessing whose it is.',
    howItWorks: [
      'If a payment could belong to more than one invoice, it is held, and each of those customers’ invoice pages asks them to paste the transaction ID from their exchange.',
      'A payment that arrives late (after the payment timer ran out) is matched the same way, instead of settling whoever else happened to be waiting.',
      'If a second customer pastes an ID that is already paying another invoice, the team gets an email and a red strip on the Overview, and the dispute is settled on Crypto Transfers.',
    ],
    technical: [
      'TronIntentService::matchCandidates (open intents + intents expired within 24 h on unpaid invoices); tron_transfers.candidate_invoice_ids.',
      'POST /payments/tron/intent/{id}/claim; tron_payment_claims.outcome = disputed → team-payment-disputed email.',
    ],
    links: [{ label: 'Crypto Transfers', href: '/admin/tron-transfers' }],
  },
  // ── 2026-10-07 ───────────────────────────────────────────────────────────
  {
    id: 'security-hardening-2026-10-07',
    date: '2026-10-07',
    kind: 'improved',
    area: 'Security',
    title: 'Security improvements across the site, the API and the bot',
    summary: 'A round of safety fixes that makes accounts and the trading bot harder to misuse.',
    howItWorks: [
      'Suspending a user now signs them out everywhere, and every sign-in expires after 30 days.',
      'Changing your email needs your password and a code sent to the new address; the old address keeps working until the code is entered.',
      'Too many wrong passwords on one account are slowed down, whichever network they come from.',
      'An account paused for an unpaid invoice cannot be reconnected on another exchange until the invoice is paid.',
      'The bot only listens on the server itself, and its admin commands have their own secret.',
    ],
    technical: ['See CLAUDE.md, “Security hardening (2026-10-07 audit)”, for the full list and the items deliberately left as they are.'],
  },
  {
    id: 'manual-close-announces',
    date: '2026-10-07',
    kind: 'fixed',
    area: 'Open positions',
    title: 'Closing the master’s position by hand now posts the exit',
    summary:
      'A manual close of the master account from the admin now posts the normal exit message to the public channel.',
    howItWorks: [
      'Before, a manual close left the channel with an entry and no exit, and the daily recap was one trade short.',
      'Closing only customers’ positions stays silent, as before.',
    ],
    links: [{ label: 'Open positions', href: '/admin?tab=positions' }],
  },
  // ── 2026-10-05 ───────────────────────────────────────────────────────────
  {
    id: 'period-return-added',
    date: '2026-10-05',
    kind: 'improved',
    area: 'Analytics',
    title: 'Period Return adds up each day’s percentage',
    summary:
      'Performance Analytics’ Period Return now adds the daily percentages together, so “yesterday 4%, the day before 1%” shows 5%.',
    howItWorks: [
      'Each day’s percentage is the one on the P&L calendar.',
      'Click the tile to see both ways side by side: added up, and compounded. The landing page and the channel recaps still compound.',
    ],
  },
  // ── 2026-10-03 ───────────────────────────────────────────────────────────
  {
    id: 'open-positions-one-step-close',
    date: '2026-10-03',
    kind: 'improved',
    area: 'Open positions',
    title: 'Closing positions is one step',
    summary:
      'On Admin → Open positions, choose Everyone, Master only or one user, then Close all.',
    howItWorks: [
      'The master’s positions are shown first; a Users view compares every account with the master.',
      'Big closes are sent in batches automatically, and positions on a venue the bot is not trading are left out so one of them cannot block the rest.',
    ],
    links: [{ label: 'Open positions', href: '/admin?tab=positions' }],
  },
  // ── 2026-10-02 ───────────────────────────────────────────────────────────
  {
    id: 'separate-pay-buttons',
    date: '2026-10-02',
    kind: 'improved',
    area: 'Billing',
    title: 'Pay with crypto and Pay with card are separate buttons',
    summary: 'Invoices now show two buttons: Pay with crypto, and Pay with Stripe (card).',
    howItWorks: [
      'Crypto opens the USDT wallet window, with an optional QR code for the address (the amount is always typed by hand).',
      'Card goes straight to Stripe’s checkout page.',
      'Every invoice is due on the 4th of the month after the month it bills.',
    ],
  },
  // ── 2026-10-01 ───────────────────────────────────────────────────────────
  {
    id: 'monthly-auto-billing',
    date: '2026-10-01',
    kind: 'new',
    area: 'Billing',
    title: 'Monthly invoices are created and chased automatically',
    summary: 'Every month the system invoices customers for the month that ended and follows up by itself.',
    howItWorks: [
      '1st: invoices for last month are created and emailed.',
      '2nd and 3rd: reminders go to everyone still unpaid.',
      '4th (the due date): unpaid accounts are paused and told why.',
      'Everything runs at 16:00 Thailand time. The master and staff accounts are never invoiced.',
    ],
    links: [{ label: 'Invoice History', href: '/admin/invoices' }],
  },
  {
    id: 'email-verification',
    date: '2026-10-01',
    kind: 'new',
    area: 'Accounts',
    title: 'New users confirm their email',
    summary: 'A new sign-up confirms their email address with a 6-digit code before they can use the app.',
    howItWorks: [
      'The code is emailed right after sign-up and works for 15 minutes; a new one can be requested after a minute.',
      'The team’s “someone registered” email and the approval queue wait until the address is confirmed.',
      'People who sign up with a verified Discord email skip the code.',
    ],
  },
]

/** Every distinct area, in first-seen order — the page's filter pills. */
export function adminChangeAreas(items: AdminChange[] = ADMIN_CHANGES): string[] {
  const seen: string[] = []
  for (const item of items) {
    if (!seen.includes(item.area)) seen.push(item.area)
  }
  return seen
}

/** "2026-10-09" → "v2026.10.09" — one version per day. */
export function versionLabel(date: string): string {
  return `v${date.replaceAll('-', '.')}`
}
