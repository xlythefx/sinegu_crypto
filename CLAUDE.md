# Pixel Alpha (sinegual-crypto)

Frontend for Pixel Alpha — an automated crypto-trading-bot product (users connect Binance / Bybit / MEXC via trade-only API keys; pricing is 20% of profit only).

## The product is called **Pixel Alpha**

Renamed from "SineguAlerts" on 2026-08-13. **Every user-visible mention of the
product is "Pixel Alpha"** — page titles, landing copy, sidebars, auth screens,
emails, the Telegram channel, docs. If you find "SineguAlerts" in anything a
user or reader can see, it is a leftover: fix it.

**Do NOT rename infrastructure identifiers.** These contain "sinegualerts" or
"sinegu" as an *address*, not a name, and renaming them breaks production or
silently splits state in two:

| Identifier | Where |
|---|---|
| `/var/www/sinegualerts/{dashboard,api,engine}` | server paths, every deploy command |
| `sinegualerts-engine` | systemd unit + its sudoers rule + journal reads |
| `/etc/nginx/sites-available/sinegualerts` | the vhost (and its `sites-enabled` symlink) |
| `sinegu_crypto` | the MySQL database |
| `sinegutrade-api` | the backend repo/folder |
| `sinegual-crypto`, `deploy_sinegualcrypto.py` | this repo and its deploy script |
| `prod` target alias `sinegualerts` | `.claude/deploy_sinegualcrypto.py` |

The rule is simple: **if a human reads it, it says Pixel Alpha; if a machine
resolves it, leave it alone.** A rename of the machine-side names is a
migration (move directories, rewrite the unit, re-point nginx, re-run certbot's
webroot), not a find-and-replace — and there is no benefit to justify it.
The domain is already `pixel-alpha.com`.

## Suggestions and fixes are welcome (the user's request, 2026-11-11)

The user loves suggestions. Whenever you work on something, also say what you
would improve and which bugs you noticed on the way:
- **End the reply with them**: short, plain words, each with the reason and
  which ones you recommend. A bug spotted in passing is reported, never
  silently left.
- **Ask before building anything beyond the request.** A suggestion is an
  offer, not extra scope; the user picks.
- **Only ones you would stand behind.** No padding to fill a list. If a
  suggestion needs the owner (a product decision, a third-party account), say
  so and offer an Admin → To be Done item.

## Support contacts (the only ones — 2026-09-16)

| Channel | Value |
|---|---|
| Email | `support@pixel-alpha.com` |
| Telegram | `@pixel_alpha_support` → `https://t.me/pixel_alpha_support` |

Both live in **`src/lib/company.ts`** (`COMPANY.email`, `COMPANY.telegram`, plus
`SUPPORT_EMAIL` / `SUPPORT_TELEGRAM_HANDLE` / `SUPPORT_TELEGRAM_URL`). Any page
that tells a customer where to write — legal contact sections, footers,
error/empty states, "need help?" strips — **reads those constants, never
retypes the address or handle.** The legal renderer already has `email` and
`telegram` block kinds (`types/legal.ts`) for contact lines. The public
signals channel (**Voltrax Trades**) is NOT a support contact. **No personal
line beside the desk** (the founder's Telegram was removed 2026-09-18): a
contact must outlive whoever holds it.

**That mailbox also SENDS and RECEIVES everything the API mails (2026-09-23).**
Invoices, reminders, password resets, the approval email a customer gets and
the "someone registered" notice the desk gets — all from
`support@pixel-alpha.com` (`MAIL_FROM_ADDRESS`), and the notice goes back to
the same box (`MAIL_ADMIN_ADDRESS`). Never a `noreply@`, and never a personal
inbox: same rule as the contact page. The mailbox is **Hostinger's**
(`pixel-alpha.com` MX → `mx1/mx2.hostinger.com`, SPF already includes
`_spf.mail.hostinger.com`), so sending needs no third party — only that
mailbox's password in `MAIL_PASSWORD` (`smtp.hostinger.com`:465, `smtps`).
Two rules: the credentials and the recipient ARE mirrored by `sync-api-env`
(they are the product's identity), but **`MAIL_MAILER` is not** — the
transport is per box, `log` locally and `smtp` on prod, so a developer
testing locally can never switch prod's mail off. Until that key is set,
`MAIL_MAILER=log` means nothing is delivered anywhere, the reset code
included; `App\Services\Notifications\AccountMail` therefore treats every send
as best-effort (the row is the fact, the mail is the telling), and
`php artisan mail:preview` renders every template to
`storage/app/mail-previews/` from the real Mailables so a design can be
reviewed without mailing anyone.

**Every email lives in ONE catalogue (2026-09-28):**
`App\Services\Notifications\EmailCatalogue` — slug, audience (customer / team),
trigger, `live` flag and a Mailable built from sample data. It feeds both
`mail:preview` and **Admin → Sandbox → Email Templates**
(`/admin/sandbox/emails/:slug`, `SandboxEmailController`), which renders each
email in an iframe at phone/desktop width and mails `[Preview]` copies to a
reviewer (one or all; sample data only). Every Mailable extends
`App\Mail\PixelMail` (scalars, never models; subject through `subjectLine()` so
the preview prefix survives Laravel re-applying the envelope). **Live (2026-11-11):**
sign-up notice, approval, password reset, email-verification code, the monthly
billing four (invoice, reminders 2nd / 3rd, trading paused), the team's
disputed-payment and kill-switch notices, and the customer's "payment
received" + the team's "invoice paid" (see "A paid invoice is announced").
Still DRAFTS awaiting the owner's wording approval (to-do
`email-templates-approval`): welcome, weekly summary with $ P&L, and team
notices for exchange connected / invoice issued / unpaid. Wiring one means
sending it best-effort like `AccountMail` and flipping its `live` in the same
change. `MAIL_ADMIN_ADDRESS` is a comma-separated team list
(`AccountMail::teamRecipients()`) — support@ plus Dmitri
(dmitri@feature-digital.com; asked for sign-ups, exchange connections and
payments) and Christian (christian@feature-digital.com; asked for sign-ups).
One list for every team notice — if they ever want different notices, split
it per notice rather than dropping someone.

**Pixel Alpha is the ONLY name and the Bangkok office the ONLY address a
customer ever sees (2026-09-20).** `COMPANY.name` + `OFFICE.addressLines` /
`OFFICE.country` in `company.ts` feed the Contact page, the legal pages'
controller/contact blocks, the footer, the invoice's FROM block and the API's
emails. The billing entity that used to be printed beside it (a legal name,
registry number and Israeli address — `COMPANY.legalName` / `registryNumber`
/ `addressLines`, since deleted) was removed from every user-visible surface,
**invoices included**, at the owner's request. Do not reintroduce a second
entity name anywhere a customer reads; if the owner wants it back on invoices
it goes back through `company.ts`, not retyped.

## Stack

- **Frontend (this repo):** React 19 + TypeScript + Vite (scaffolded with `npm create vite`), `react-router-dom`. Styling is **Tailwind v4 utility classes mapped to the design tokens** in `src/index.css` (`@theme inline` — `bg-surface`, `text-muted`, `rounded-card`, …); repeated strings are hoisted into module-level `const`s or a shared `*Classes.ts` (`components/settings/formClasses.ts`, `components/auth/authClasses.ts`, `components/dashboard/shellClasses.ts`). Routes: `/` (landing), `/auth` (sign in / register), `/auth/discord/*` (Discord sign-in).
- **Backend:** `sinegutrade-api` (Laravel + Sanctum) + MySQL DB `sinegu_crypto`, running locally on WAMP.
  Exchange data lives in `binance_*` tables (accounts, positions, pastpositions, transactions, invoices);
  `mexc_*` landed 2026-09-16 and `bybit_*` 2026-09-24, all four tables per venue.
  Keep exchange-specific reads behind API endpoints and behind `ExchangeSchema`,
  so the next venue merges in without frontend changes.
- **Deployment (live):** **https://pixel-alpha.com** — Ubuntu 24.04 Contabo VPS
  (origin `2.24.139.176`), provisioned 2026-07-28, domain + TLS 2026-08-11. nginx
  serves the React build at `/` and `sinegutrade-api` at `/api` from the same origin
  (`/var/www/sinegualerts/{dashboard,api}`). Deploy with `/deploy` (see
  `.claude/skills/deploy/SKILL.md`).
  DNS is Cloudflare, **proxied**; the origin holds its own Let's Encrypt cert
  (`setup-tls`, auto-renewing) so Cloudflare can run **Full (strict)**. `www` 301s
  to the apex; the bare IP still serves over http. Two rules the vhost exists to
  protect: **port 80 must never blanket-redirect to https** (the engine reaches the
  API at `http://127.0.0.1/api`, so a global 301 would cut the loop — only the
  DOMAIN's :80 block redirects), and **`CF-Connecting-IP` is trusted only from
  Cloudflare's published ranges**, because `/api/engine/*` is gated on
  `allow 127.0.0.1` and a spoofable real-IP would expose the endpoint that hands out
  account API keys.
  The frontend needed no rebuild — `src/services/api.ts` resolves the API base from
  the host at runtime, so https came for free.
  **The box also hosts Pixel Pay** at https://pay.pixel-alpha.com (2026-10-28,
  `.claude/deploy_pixelpay.py`; frontend `C:\Users\Xlythe\tomyam - Copy`, API
  `C:\Users\Xlythe\tomyam - Copy\pixel-pay-api`, see "Related projects"): its own Linux user, php-fpm pool, vhost, cert,
  cron and MySQL database (`pixel_pay`, user granted on it alone). It never touches
  `sinegu_crypto` and this product's deploy commands never touch it — see "Guest on
  this box" in the deploy skill.

**Supported exchanges (the only brokers) — Binance, Bybit, MEXC.** These three are the
entire universe of exchanges the product supports; there are no others (no Capital.com, no
IG, etc.). Any "broker/exchange" list, filter, badge, or selector must contain exactly these
three. **All three are wired as of 2026-09-24**; MEXC and Bybit are staff-only
to connect (below). Canonical labels/brand colors/order live in
`src/components/exchanges/meta.ts`.

**MEXC and Bybit are both STAFF-ONLY to connect again (owner, 2026-11-23:
"disable MEXC for now")** — MEXC was open to customers 2026-11-06 → 11-23.
Prod's `api/.env` carries `EXCHANGES_STAFF_ONLY=mexc,bybit` and `meta.ts` has
`mexc.staffOnly: true`; existing MEXC accounts keep trading. **Opening a venue takes BOTH halves**, server first
(so the wizard never offers what the API refuses): the box's key +
`config:cache`, then the frontend flag + a website deploy — the "never a
deploy" below predates the wizard's own copy of the lock. **MEXC customers
are not invoiced yet** (only `BinancePnlSource` exists; owner decision
`mexc-customer-billing`). Bybit has not run long enough on a real customer
account to sell, so only `admin` / `master` / `developer` / `tester` may
connect one. The gate is
`config('exchanges.staff_only')` (CSV env `EXCHANGES_STAFF_ONLY`, default
`mexc,bybit`) checked in
`ExchangeAccountController::store` against `EnsureAdmin::ROLES` — the admin
portal's own list, never a second spelling of it — answering 403
`EXCHANGE_RESTRICTED`. Three rules:
- **It gates CONNECTING ONLY.** An account already on the venue keeps trading,
  keeps syncing, and can always be renamed or disconnected. Closing a venue
  must never trap someone's keys inside it (a test asserts it).
- **A customer is told "Coming soon", not "staff only"** — for them that is the
  whole truth. `staffOnly` in `meta.ts` + `canConnectExchange(kind, role)` is
  the client twin (cosmetic, as always); staff see the row selectable with a
  "Staff only" badge.
- **Opening one is a config change on the box** (`EXCHANGES_STAFF_ONLY=…` then
  `config:cache`), never a deploy — and it is deliberately NOT mirrored by
  `sync-api-env`, for the same reason `TRON_PUBLIC` is not: rollout state must
  not follow a local experiment onto prod. The default is the closed state, so
  a box missing the key still protects it — which means **a new venue must join
  that default in the same change that registers it**. And note the CSV now
  that two venues are listed: **clearing the key opens BOTH**, so opening one
  alone means naming the other (`EXCHANGES_STAFF_ONLY=bybit` opens MEXC).

## Current objective — port the user side of the mother dashboard

We are **gradually recreating the USER side of `sinequal-dash-fusion-main` in this repo** —
page by page ("we slowly do it"). Rules for every ported page:

- **Design/UI only** — never copy code, hooks, API layers, or data logic from the mother.
  Recreate the layout pixel-faithfully using THIS repo's stack and conventions
  (plain CSS + our design tokens, AOS, ConfirmModal, lucide-react, thin pages).
- `sinegutrade-api` (Laravel, DB `sinegu_crypto`) **already exists and is running on WAMP** —
  so **prefer wiring pages to the real API over static prototype data.** Whenever a page can be
  connected, build its hook + `services/` layer and connect it; only fall back to static data
  when no endpoint/column exists yet. Before wiring anything exchange-related, **check the
  actual `binance_*` table columns** in the `sinegu_crypto` DB (accounts, positions,
  pastpositions, transactions, invoices) and match field names to what's really there —
  don't assume.
- Adapt domain terms: brokers (Capital.com/IG) → **exchanges (Binance/Bybit/MEXC)**.
- Ported so far: **Trading Dashboard** (`/dashboard`, from DashboardV2), **Positions**
  (`/dashboard/positions`, from UserAlerts), **Performance Analytics**
  (`/dashboard/analytics`, from UserAnalytics), **Exchange Accounts**
  (`/dashboard/exchanges`, from UserBrokers — live against `/api/exchange/*`;
  **all three venues connect; MEXC and Bybit are staff-only**. One
  account per user PER exchange; every row carries `exchange` and every
  rename/refresh/disconnect goes to `/exchange/{exchange}/accounts/{id}`
  because ids repeat across the per-exchange tables. Connecting is its own
  PAGE, not a modal: `/dashboard/exchanges/connect` (`pages/ConnectExchange.tsx`
  + `components/exchanges/connect/`), four steps — exchange → **mode (live or
  demo)** → keys → review, confirmed through ConfirmModal. The mode step writes
  the account's `demo` flag, which is the ONE choice on the page whose
  consequence is invisible until a signal fires: the engine picks the API host
  from it, and the key sets are not interchangeable — a mainnet key on the
  testnet never trades, a testnet key on mainnet is refused — so the step
  names the site each key comes from and the review step repeats the verdict.
  **The step exists only where the venue has a testnet** (`EXCHANGE_META.hasTestnet`
  — both Binance and MEXC do; a venue without one gets a three-step wizard and
  the API refuses `demo: true` for it, `DEMO_NOT_AVAILABLE`). Per-venue wording — key URL, the venue's names
  for the IP setting and the futures permission, its key rules (MEXC keys with
  no IP bound expire in 90 days; futures API trading needs KYC) — is data in
  `components/exchanges/exchangeCopy.ts`, shared with the blocked-key modal. A
  page rather than a dialog because the user leaves for the exchange mid-flow
  and comes back, and because the instructions belong BESIDE the fields, not
  stacked above them in 520px), **Settings**
  (`/dashboard/settings`, from UserProfile — account info/password/sign-out wired to
  `/api/user/*`; payment method, crypto wallets, bank wire still static),
  **Admin Dashboard** (`/admin`, from AdminOverview — master account card, 4 stat cards,
  cumulative P&L chart + date/ticker filters, performance breakdown, daily P&L calendar;
  **wired live** to the master account via `GET /admin/master-stats`, `/admin/performance`
  and `/admin/daily-pnl`, all reading the `binance_*` tables of the
  `user_credentials.type = 'master'` row. `stats.balance` is **nullable** — null means the
  balance poller has not written yet and the card shows "Awaiting sync" rather than $0.00),
  **Billing & Invoices** (`/dashboard/invoices`, from
  UserInvoicePayment — stat cards + HWM banner, Outstanding/History tabs, exchange filter
  chips, collapsible invoice cards with performance breakdown, "How billing works" sidebar,
  and an in-depth detail page at `/dashboard/invoices/:id`; **wired live** to
  `sinegutrade-api` via `services/billing.ts` + `useApiData`. The trader pay button opens
  `PaymentMethodModal` → USDT-TRC20 or, where the server allows it, a card via Stripe
  Checkout — see "Card payments" below). Remaining user pages:
  Trading Assets, Referrals; further admin pages (Strategies, ...).

**The printable invoice document** — "View invoice" on `/dashboard/invoices/:id` opens
`components/billing/InvoiceDocumentModal.tsx`: white paper on the dark scrim, with the
issuer (`lib/company.ts` — **Pixel Alpha** at the Bangkok `OFFICE`; no legal entity or
registry number, by decision on 2026-09-20), the billed trader, line items, subtotal /
VAT / total, the performance summary the fee derives from, and payment terms. Two rules:
- **It is styled with FIXED light colors, never the theme tokens.** It is a legal record
  the customer files and prints; a dark PDF is not an invoice, and flipping the app to
  light theme must not change what their copy looks like.
- **It restates, never recomputes.** Every figure comes off the same `Invoice` the detail
  page renders; the only arithmetic is summing the line items it was handed. A document
  that derives its own total is a second, divergent source of what is owed.
  Printing is real (`window.print()`): the `@media print` block in `index.css` is gated on
  the `body.invoice-doc-open` class the modal sets, so Ctrl+P on any other page still
  prints that page rather than a blank sheet.

**Invoicing backend (live).** One unified `invoices` table (exchange discriminator
binance|bybit|mexc — renamed from `binance_invoices`, HWM stored on the row).
`InvoiceService` (`generateForAccount` + a single idempotent `settle()`) is the reusable
core; a `PnlSource` adapter per exchange (only `BinancePnlSource` so far). Fees are
mother-style: per-user `realized_percentage × realized + unrealized_percentage × unrealized`
(defaults on `user_credentials`, `UserCredential::DEFAULT_*_PERCENTAGE`).
**20% flat since 2026-11-26 (owner):** the default is 20% of closed profit and
0% on positions still open at month end (it was 6%; migration
`2026_11_26_000002` moved every row on 6 to 0, so November 2026's invoices,
made on 1 Dec, are the first under it). Terms section 05, the FAQ and the home
page say "20% of closed profit, nothing on open trades": keep them and the
default in step. A rate an admin sets on one person still wins.
**Deposits and withdrawals are neither profit nor loss (2026-11-08)** —
`InvoiceService::applyHighWaterMark` is the one definition: the HWM test uses
`performance_equity = equity now − the month's net transfers − transfers made
after month end but before the run`, and `hwm_after = max(hwm_before,
performance_equity) + the month's transfers`, so the mark FALLS with a
withdrawal and rises with a deposit. First invoice: `hwm_before =
initial_deposit + transfers before the month`. Because a mark can now fall,
**"the current HWM" is the LATEST month's `hwm_after`
(`Invoice::latestHwmByAccount`), never `MAX(hwm_after)`.** Found when October
2026 billed a +120.18 month $0 because of a 254.99 withdrawal (re-issued at
$24.04); the Invoice Scenarios catalogue now runs in CI (`InvoiceScenariosTest`).
**Open profit nobody bills does not move the mark (the user, 2026-12-28).**
When the person's open rate is 0, `applyHighWaterMark` takes
`max(0, unrealized)` off the equity on BOTH sides (it neither opens billing
nor raises the mark; an open LOSS still counts), stored as
`invoices.open_profit_set_aside` (NULL = it counted: older rows, or a rate
above 0). `InvoiceService::openProfitSetAside` is the one definition, shared
with the dashboards' marks; `generateManual` uses the person's own open rate.
Before, a trade open on the 1st raised the mark and was never billed when it
closed. Pinned by `InvoiceOpenProfitTest`.
Endpoints: user `GET /invoices`,`/invoices/{id}`;
admin `GET/POST/PUT/DELETE /admin/invoices*`. **Admin Invoice History** (`/admin/invoices`)
lists/filters/settles/deletes; **Admin Sandbox → Invoice Testing** generates an invoice from
a user's closed P&L and marks it paid (manual charging). Its **Manual fee** tab
(2026-09-30, `POST /admin/invoices/manual` → `InvoiceService::generateManual`)
bills ONE Binance account a typed fee (see also **monthly auto-invoicing**
below): same row, same HWM math as the P&L
invoice for that month, but `total_fee` = the amount, the realized/unrealized
split zero and `invoices.fee_source = 'manual'` (every screen then prints one
"set manually" line — never a split that does not add up to the total). It
replaces that month's unpaid invoice and refuses a paid one (a $0 row that
generate stored as 'paid' collected nothing and IS replaceable); **due the 4th
of the month after the billing month, like every invoice (owner, 2026-10-02,
`InvoiceService::manualDueDate`)** — or today + 3 days once that 4th has
passed, never a past date, or the overdue sweep would disable the account the
same night. Regenerating from P&L resets `fee_source` to 'pnl'.
**Billing schedule as the team states it:** 2nd reminder, 3rd reminder, 4th
the account is cut off (paused) and emailed that it was — NO reminder on the
4th. The `PaymentReminder` stages gentle / firm / paused already say exactly
that. Invoice page: the Billing Period card sits directly under the amount
due; crypto amounts print via `fmtCryptoAmount` ("3.000000" → "3.00", never
dropping a significant digit); "Show QR code" opens its own `TronQrModal`.
**The master account is never invoiced** (owner, 2026-09-25):
`InvoiceService::notInvoiceableReason` refuses it inside `generateForAccount`, so
the admin screen (422 `NOT_INVOICEABLE`) and the future monthly run agree;
`SBXINV-` scenario accounts stay exempt. **Exception (2026-09-30): Admin →
Sandbox → Invoice Testing may bill the master** — it sends `sandbox: true` to
`/admin/invoices/generate|manual`, an explicit per-request opt-in that nothing
else sends. Its safety half: **`engine:mark-overdue` never disables a master's
account** (the invoice still goes overdue), so a rehearsal left unpaid cannot
stop the house trading. Still deferred: off-session auto-charge.

**Monthly auto-billing (2026-10-01) — 16:00 Thailand time (Asia/Bangkok),
owner's schedule; to move to 09:00 the week of 2026-10-08.** A scheduler in the
ENGINE (`binance_abcd/monthly_invoices.py`) decides only WHEN, four steps at
the same hour:
**1st** refresh every balance (the HWM test reads the LIVE balance +
unrealized), then `POST /api/engine/binance/invoices/monthly {month_year}`
(`EngineInvoiceController`) invoices the month that just ended through
`InvoiceService::generateForAccount` with each user's own rates and emails
"invoice ready"; **2nd / 3rd** `POST …/invoices/remind {stage: gentle|firm}`
emails everyone still unpaid; **4th = the DUE DATE** (`computeForAccount`:
start of next month + 3 days) `POST …/invoices/enforce` marks them overdue,
disables the account and emails "trading paused" (`Billing\OverdueEnforcer`,
shared with the nightly `engine:mark-overdue`, which only pauses invoices due
BEFORE today so it can never pre-empt the 4th's hour). Emails:
`Billing\InvoiceNotifier`, best-effort; the four templates are now `live` in
`EmailCatalogue`. Reminders catch up 12 h only (a reminder after the pause is
wrong); invoice/pause 72 h. Rules:
- **Customers only** (`type = 'user'`), real money (demo 0, not sandbox, not
  `SBXINV-`), connected before the month ended; master/staff never.
- **An account already invoiced for that month is SKIPPED, never
  regenerated** — a re-run must not overwrite a manual fee. Only an ENDED
  month (UTC) is accepted.
- A disconnected account that traded in the month is NOT billed but named in
  the summary ("bill by hand"). By hand = Sandbox → Invoice Testing, which
  lists disconnected accounts (`lib/billableAccounts`; `generate` with an
  `account_id` and `manual` read them, `generate` with a `uni_id` never does);
  its reminders use `PaymentReminder(disconnected: true)`, never "paused".
- **A bill made late leaves 3 days to pay (the user, 2026-12-29)**, from P&L
  as well as typed (`manualDueDate`); a bill already owed keeps its date when
  it is made again. Making a bill by hand emails nobody. Pinned by
  `InvoiceByHandTest`. Bybit/MEXC are refused until they have a
  `PnlSource`; `INVOICED_EXCHANGES` grows with them.
- State `out/invoice_state.json`; first run after a firing time seeds without
  billing; catch-up 72 h, else a "missed" alert; unreachable API retried every
  10 min, a 4xx is final. The summary (names + $) goes to the admin chat ONLY
  (`notify._send_private` — never the public fallback). Runs only with
  `RUN_POLLERS`. Config `BINANCE_ABCD_MONTHLY_INVOICE_*` (not mirrored —
  defaults are the schedule); `/health` shows `monthly_invoices.next`.
- Due date is the 4th of the following month (`computeForAccount`), and
  the 4th's enforce step pauses unpaid accounts at the billing hour.
- **A pause ends when its debt is gone, paid or not (2026-12-28).** Deleting,
  zeroing or replacing an overdue invoice calls
  `InvoiceService::releasePause($asItStoodBefore)`: account back on unless
  another invoice on it is past due, or `invoices.paused_account` is false (it
  was already off, so an admin did that; NULL = older row, treated as ours). A
  new way to clear a debt must call it too, or the account stays off AND
  leaves the exits-only list. `OverdueEnforcer` re-reads each invoice under
  the lock `settle()` takes, so a payment landing mid-run is never undone.
  Pinned by `InvoicePauseReleaseTest`.
- **Only a BILLING pause ends with a payment (the user, 2026-12-28).** An
  account an admin switched off stays off after `settle()`: the switch in
  `AdminApiKeyController::update` marks its unpaid invoices `paused_account =
  false`, and `passPauseOn()` hands a billing pause to the debt that is left
  when one of several bills is paid. `PaymentNotifier::paid(…, $stillOff)`
  then says so: `'team'` = email subject "Paid, but trading is still OFF" + a
  Telegram reminder, and the customer's receipt names support; `'owing'` =
  another bill still holds it. Pinned by `InvoicePaidStillOffTest`.
- **Switched off by hand survives a reconnect (the user, 2026-12-28).** The
  same switch stamps `{x}_accounts.switched_off_at`; `store()` reads it over
  every row the owner has on that venue (disconnected ones included), so the
  same key or a new one comes back `enabled = 0`. Only an admin's switch-on
  clears it, on all of them. A billing pause and the suspended sweep never
  set it. Pinned by `ReconnectKeepsSwitchOffTest`.
- **A bill under $10 is not sent, it moves on (Dima, 2026-12-28; $5 for a
  few hours that day).**
  `InvoiceService::withMinimum`, `payments.min_invoice_usd`
  (`BILLING_MIN_INVOICE`, default 10). Such a month is a $0 row (`paid`,
  `state = no_fee`) with `carried_out`; the next bill adds it as `carried_in`:
  `total_fee = fees + carried_in − carried_out`. A typed fee is billed exactly
  as typed and what waits keeps waiting; a really-paid row never changes.
  **Switching it off = set the env key to 0 on the box + `config:cache`, no
  deploy**: what waits joins the next bill. The site reads the amount from
  `minimum_bill` on each invoice, never a typed amount. Only the FAQ and
  Terms section 05 type "$10": change both with the setting. Pinned by `InvoiceMinimumTest`.
- **A pause stops ENTRIES, never exits (owner, 2026-11-25).** Until then a
  paused account (`enabled = 0`) left the engine's list entirely, so its
  open positions were never closed. `Invoice::pausedAccountIds` (unpaid past
  due, not `SBXINV-`) is the one definition; `GET /engine/{x}/accounts
  ?include_paused=1` adds those rows with `exits_only: true`, and only an
  engine that asks sees them (an older one would trade them). The engine
  skips their entries ("paused (unpaid invoice)", SignalHealth
  `paused_unpaid`, normal), runs exits and polls them; Admin → Open
  positions may close them. An account switched off by hand with nothing
  owed is still left out completely.

**A paid invoice is ANNOUNCED, and a $0 month reads "No fee" (2026-11-11).**
A customer paid by card on 10 Nov; it settled and nobody heard.
`InvoiceService::settle` → `Billing\PaymentNotifier`, after the commit and only
from the call that did the settling, sends three things: the customer's
`payment-received`, the team's `team-invoice-paid`, and an admin-Telegram line
(engine `POST /admin/payment-received` → `_send_private`). Every rail settles
through it (card, USDT, Coinsbuy, manual attribution, "Mark paid"), so each
payment is told exactly once. Rules:
- **Never announced:** a $0 invoice, an `SBXINV-` row, or `notify: false`.
  The scenario runner passes `notify: false`; Admin → Sandbox → Invoice
  Testing sends `sandbox: true` on `PUT /admin/invoices/{id}`. A new
  rehearsal path that settles a REAL user's invoice must opt out the same way.
- **Overview:** `attention.recent_payments` (customers, fee > 0, 7 days;
  hidden from collaborators) feeds Needs attention's "Payments received" card
  and the Platform view's green line. Settling forgets the overview cache.
- **$0 months:** they are stored `paid` but are neither paid nor outstanding.
  Invoice History opens on Outstanding, hides them behind "Show $0 months",
  labels them "No fee" (`lib/invoiceStatus.ts`) and counts them apart
  (`count_no_fee`). Customers still see their own.
- **Never delete a $0 row.** The next bill's HWM is the latest month's
  `hwm_after`, and the monthly run skips a month that already has a row.
- **One invoice = one PAGE, `/admin/invoices/:id` (owner, 2026-11-11 — it
  was a pop-up).** `pages/admin/AdminInvoiceDetail.tsx` is opened from
  Invoice History, a profile's Billing tab and the analytics month table.
  The callers pass `{ backLabel }` in router state; with none, Back goes to
  Invoice History. Invoice History keeps its filters in the URL and user
  detail keeps its tab in `?tab=`, so Back lands on the same view. Never
  bring the modal back as a second view of the same row.
- **The page says HOW it was paid**, card (Stripe) or crypto (USDT):
  `GET /admin/invoices/{id}` → `payment` from `Billing\PaymentMethod`. That
  class is the ONE definition, shared with `PaymentNotifier`, so the page,
  the emails and Telegram name a payment the same way. It is built from
  `payment_provider` + `payment_reference` (Stripe session id / tx hash),
  plus the TronScan link and the USDT that actually arrived. Admin only:
  the customer's payload carries `payment_provider` alone.
- **"Mark paid" by hand asks HOW and records WHO (2026-11-11 — "we don't
  know how it was paid").** `PUT /admin/invoices/{id}` `{status: paid}`
  needs `method` (bank_transfer | crypto_wallet | cash | other) and a `note`
  (≥ 3 chars), except `sandbox: true`. `settle(…, record:)` writes
  `paid_by` / `manual_method` / `payment_note` in the same transaction, so
  the notices carry them. The customer's email names the way the money came,
  never the admin. Website: `components/admin/invoices/MarkPaidModal.tsx`.
  Every "Paid" anywhere carries `PaidViaBadge` (Stripe / Crypto / By hand,
  `lib/paymentKind.ts`).

## One return % everywhere (2026-12-01) — READ BEFORE TOUCHING ANY %

The master's November read +4.7% / the average-balance figure / +1.344% on
three screens. The user and Dima chose ONE computation for every return %
on the platform, UTC days only, and accepted its one cost. Where an older
paragraph below describes another method, this section wins.

- **`App\Services\Returns\ReturnCalculator` is the only place a return %
  is computed.** Trade % = its P&L after fees ÷ the balance the bot SIZED it
  on (`entry_balance`), else its own account's `capitalWalk` start that UTC
  day. Account day % = its trades added. Several accounts in view (a
  customer on two venues, the master pooled, the platform) = each account's
  day % weighted by the money it held that day (idle accounts count; a
  disconnected one stops after `deleted_at`). Period % = the days ADDED
  (`ReturnCalculator::period`; 2 dp per day; a day with no balance is
  skipped and counted, never 0%). Nothing compounds, nothing divides by an
  average or a lifetime base. `UserStatsService::dailyReturns` delegates to
  it (transactions must carry `api_key`: `UserStatsService::FLOW_COLUMNS`).
- **Every surface reads it:** the P&L calendar (each trade's `pct` = its
  `day_share`, so a day's trades add up to its cell), Performance Analytics
  (Total Return / Period Return; `daily_pct_filtered` via `$keep`), the
  dashboard + admin user summaries (`returns {daily, weekly, monthly, all}`
  — `pct_base` is gone), Positions / admin closed-trade lists (`pct` = day
  share, so the rows add up to the return), Asset Performance
  (`return_pct`), Monthly earnings, Customer profit, Customers vs Master,
  the platform calendar, the P&L card, the public track record (home page:
  `cumulative` = running sum, `total_pnl_pct` = Σ; `roc` /
  `return_on_capital_pct` removed; history restated by decision), the
  Telegram recaps + win card, and CreativeFacts. **The browser never
  divides** (`lib/periodReturn.ts` only adds the API's days).
- **Removed as second measures:** Analytics `total_return_pct` and the
  Return on Deposit flip face, Monthly earnings' `avg_balance`, the "% of
  deposits" chips. Open positions have no closed-trade %, so Unrealized and
  Total show $ only. A % pooled across separate people (Admin → Trading
  Positions, `customers_total`) is never shown.
- **Accepted cost:** with a big deposit/withdrawal mid-month the % can point
  the other way from the $ (October: +0.95% beside −$124). The $ always sits
  beside it; Monthly earnings' hover explains it. Do not "fix" this with an
  average or a compounded figure — that was the three-numbers problem.
- **UTC days everywhere.** `PublicStatsController::TIMEZONE = 'UTC'` is
  fixed in code (`TRACK_RECORD_TIMEZONE` now only dates the Creatives weekly
  plan). Telegram recaps: `REPORT_TIMEZONE=UTC`, daily `00:15`, weekly
  `sat 00:15` (Sat–Fri), monthly `1 00:15` (previous month); every window
  ENDS ON THE DAY BEFORE it fires. `published_closes` was removed (the daily
  reads the API's day); recaps print 2 dp. The close message divides by
  the trade's `entry_balance` (wallet only for an untagged position).
  `creatives:weekly-recap` runs Saturdays 00:20 UTC.
- **Max drawdown % is on the same curve** (`ReturnCalculator::maxDrawdown`,
  mirrored by `lib/periodReturn.maxDrawdownOfPcts`): the deepest fall of the
  days' % added (a coin: its trades' day shares) from its high, in % points
  — dashboard `metrics.max_drawdown` (negative), Analytics
  `risk.max_drawdown_pct`, asset-performance `max_drawdown_pct`, the
  filtered Positions cards. Admin → Trading Positions (pooled) shows $ only.
  The strategy compare's `return_pct` (P&L over today's balance) is gone.
  Admin P&L calendars follow the fee switch like the trader's.
- **Analytics audit (2026-12-05) — three rules every per-user read keeps:**
  `UserStatsService::displayAccounts` applies `realMoneyFirst` (a demo
  account is dropped from "All" when any real-money account is in scope; it
  still shows on its own venue, or when every account is demo — so the
  dashboard's 'mixed' card no longer arises). Sharpe / Sortino / Volatility
  are `ReturnCalculator::ratios(daily %)` on Analytics AND the dashboard (no
  dollar curve). A transfer counts as money only when
  `UserStatsService::isDollarTransfer` (USDT/USDC/USD/FDUSD/BUSD or blank):
  BNB / MX top-ups stay out of baseline, flows and `flowsByDay`. Analytics
  filters live in the URL (`venue, since, until, coins, coinMode, strats,
  stratMode` — NOT `from`/`to`/`coin`, which the admin Trades tab owns);
  the trader page ties the exchange to the top-bar pills.
- **A new build is announced to open tabs** (`NewVersionPrompt`,
  `hooks/useNewVersion`, `lib/appVersion`): every 5 min and on focus it reads
  the live `index.html` (no-cache) and compares the entry bundle's hash with
  the one the tab loaded; "Reload now" / "Later" (15 min). Production builds
  only. Born of Dima reading a Total Return from a tab older than the fix.
- **Pinned by `tests/Feature/OneReturnTest.php`**: one customer (entry
  balance, no entry balance, a withdrawal, an idle second venue) and the
  master read the same % off every screen. A new screen with a % joins it.
- Tags `pct-mixed-methods` / `pct-one-method` in both repos mark the switch.

## Trading dashboard coin filter (2026-12-15)

The user: "asset filters at the dashboard that affects everything, like a
floating cloud filter on the right side". `?coins=LTCUSDT,RENDERUSDT` on
`/dashboard` (`hooks/useDashboardCoins`, `lib/dashboardCoins`), picked in
`components/dashboard/CoinFilterCloud` (a tab on the right edge opening a
glass panel; a bottom-right button + bottom sheet under 900px).
- **Server-side, like the exchange pills**: `/dashboard/summary` and
  `/dashboard/daily-pnl` take `coins` (comma list or `coins[]`, keys by
  `UserStatsService::coinKey`, so LTC_USDT = LTCUSDT). Every trade figure
  is narrowed; the % goes through `ReturnCalculator::days(..., $keep)`, so
  each trade is still measured on the balance the WHOLE account held (the
  coins' day % add up to the account's). Unrealized = the open positions on
  those coins. The hero curve becomes the coins' P&L from $0
  (`coinPnlCurve`): a balance is never split per coin.
- **Whole account, always**: equity / balance, HWM, commissions,
  net deposits. The hero prints equity as a line under the coins' P&L and
  the HWM / commissions cards carry a "Whole account" tag.
- `coin_list` (every coin traded or held, never narrowed by the pick) feeds
  the panel. `calendarDays` takes the same optional `$keep`.
- **One pick, two pages (same day):** Positions mounts the same panel
  (own `note`) and filters its loaded rows by `coinKey(ticker)`, client-side
  like its other facets; its "All Tickers" select is gone. The pick follows
  the trader between the pages through sessionStorage (`pixel-alpha.coins`,
  per tab): a page opened without `?coins=` restores it on the FIRST render
  and writes it into its URL, so the address always says what is shown.
  The dashboard's coin cards (`AssetStrip onPick`) toggle the pick too;
  `CoinChips` is the shared "Showing … ×" row.

## Customers vs master + strategy filters (2026-11-23)

- **Admin → Customers vs Master** (`/admin/vs-master`, full admins only,
  `GET /admin/insights/vs-master`, `App\Services\Admin\MasterComparison`):
  every customer ranked by return beside the master's over the same UTC days.
  Return = `UserStatsService::dailyReturns` added up (the calendar's figure,
  never P&L over today's balance); "vs master" = percentage points. A master
  close is "followed" when the customer closed the same exchange + coin + side
  within 900 s (one to one), and only counts against a customer who had an
  account on that exchange then. Customers only, real money only.
  `gap_parts` (same / missed / extra / before) split the gap: a close's share
  is its P&L after fees over the same base as its day's % (`tradeBase`: the
  balance it was sized on, else the day's start) — so the parts add up to
  the gap. The page leads with a P&L
  leaderboard, master pinned on top. Weekly: `insights:vs-master-weekly`
  (Mondays 09:13 Manila) → engine `POST /admin/team-report` (`_send_private`,
  a neutral 📊 — never the risk alert's 🚨) — names who is > 1 pp behind.
- **Admin → Monthly earnings** (`/admin/monthly-earnings`, full admins only,
  2026-11-30, Dima: "earnings from the start, divided by month and user";
  `GET /admin/insights/monthly-earnings?exchange=`,
  `App\Services\Admin\MonthlyEarnings`): one row per owner (master,
  sub-master, customers — the `AdminInsights` account lists, real money,
  disconnected included), one column per UTC month, each cell $ after / before
  fees, fees, trades and the month's % = **its days' % ADDED (since the
  afternoon of 2026-12-01 — "One return % everywhere" above; the morning's
  average-balance method below is history)**. Morning of 2026-12-01: P&L ÷
  the month's AVERAGE BALANCE (Dima: "the percentage don't make sense").
  It was the calendar's daily % added up, which read +0.95% beside −$124
  for the master's October (gains before a deposit, losses after it). The
  average: every UTC day from the first trade or transfer to today (or the
  last disconnect), each day's `capitalWalk` opening balance, quiet days
  carrying the previous close, days with ≤ 0 left out. So the % always has
  the $'s sign and the cell shows both numbers to check it; Total = all P&L
  ÷ the whole period's average (not the months added). ONLY this table: the
  calendar, Period Return and Customers vs Master keep the daily method, and
  the page says so. `customers_total` is dollars ONLY — a % pooled across
  separate customers measures nobody. Downloads: Excel (as on screen) and
  CSV (one line per user per month, both fee bases, `lib/csv.ts` guards
  formula-like names).
- **The strategy card's Active / Paused switch PAUSES ENTRIES (2026-11-27 —
  until then it was stored and shown but nothing read it).** `strategies.enabled
  = 0` → `GET /engine/{x}/assets` `paused_strategies` → the engine refuses any
  ENTRY whose alert's `strategy` matches (trimmed, any case) on every venue,
  `strategy_paused`; exits always run. The switch pings `refreshAssets`.
  SignalHealth `strategy_off` (normal); admin chat once a day per venue + coin
  + strategy, like a coin turned off.
- **Strategy filter bar** (`StrategyFilterBar`, `useStrategyFilters`,
  `lib/strategyFilters.ts`) on the Strategies list AND each strategy's page:
  coins, exchange, side, accounts, dates, all in the URL; every card follows
  it. Coins are `coinKey` (LTCUSDT = LTC_USDT). Trades carry `side` from the
  API (`TradeSide::closed`). **Three tabs since 2026-12-08** (Coins as a
  carousel / Side & accounts / Dates), tab choice local, filters still in the
  URL. Dates has `ui/filters/DateRangeCalendar` (click first day, then last;
  green / red dots from `dayResults`, after fees; UTC). Each strategy's page
  opens with `StrategyCover` (`lib/strategyCover`): fixed colours, the art
  from EVERY trade, the words and tiles from the filtered ones.
- **Strategies → Sizing tab** (`?tab=sizing`, 2026-12-11, Dima: "compute the
  percentage earnings using past sizes"; full admins only, hidden for
  collaborators): one coin, master or everyone (real money), its curve with a
  dashed line at every base-size / max change, each size period's result, a
  date range and a what-if line at another size. `GET /admin/strategy-sizing`
  → `App\Services\Admin\StrategySizing`. Changes come from `asset_changes`
  (created / updated / applied; prod's starts 2026-10-25), and BEFORE that
  are inferred from the Signal Log's entry `sizing.base_size` (dated by the
  first entry at the new size, shown "≈"). Each close's % is its
  `day_share` (ReturnCalculator over ALL the accounts' trades, then the coin
  picked out), and `size_used` = its own filled entries' size (streak size
  when a step applied: same uni_id + side, after the previous close), which
  is what the what-if divides by. The page adds days rounded to 2 dp
  (`lib/strategySizing`), like `ReturnCalculator::period`.
  **2026-12-12 (the user):** the coin is picked in `CoinPickerModal` (a
  search, exchange chips, tiles with logo / closes / last close / size;
  a bottom sheet on a phone), opened from `SizingCoinHeader`. The coin list
  carries counts for BOTH scopes (`trades` = everyone, `master_trades`) and
  must count exactly as `forCoin()` does (the sub-master's closes before
  QuantLab left out — a test compares the two), so the picker's number is
  the page's. "How to read this" = `SizingGuideModal`, four steps, each
  with a live line worked out from the coin on screen (`whatIfExample`).
  The what-if is labelled "What if every entry was size …".

## Activity log + Notifications (Dima, 2026-11-23)

- **A user's OWN actions are recorded** in `user_activity_logs` by the route
  middleware `activity:<action>` (`RecordUserActivity` → `App\Services\Activity\UserActivity`),
  only after a 2xx without `success: false`. **A new customer-facing write
  route gets an `activity:` entry + a line in `UserActivity::describe`.** Never
  a credential or a typed contact value — field NAMES only (a test asserts it).
  Sign-ins stay in `user_access_events`, admin actions in `admin_audit_logs`.
- **Admin → Activity** (`/admin/activity`, `GET /admin/activity`, full admins)
  = `ActivityFeed`, a UNION ALL of the three tables (never a copy), paged 50.
  The customer's Timeline adds kinds `customer` + `signin` and filter chips
  (`?tl=`); connect/disconnect stay derived from the account rows.
- **Admin → Notifications** (`/admin/notifications`, full admins):
  **every team email asks `TeamNotices::recipients(slug)`**, never
  `AccountMail::teamRecipients()` / `TradeAlerts::recipients()` (those are now
  only the DEFAULT lists). No `notification_settings` row = the env list, so a
  box is unchanged until edited. `trade-exit-stuck` and `risk-alert` are
  CRITICAL: never off, never empty; an unreadable table = the default list. A
  new team email = a `TeamNotices::NOTICES` entry + its slug in
  `EmailCatalogue`. Changes are recorded in the admin audit
  (`notification.updated`, no subject).
- `team-exchange-connected` is LIVE: customers (`type = 'user'`) only.

## Customer standing, admin audit, timeline (2026-11-11)

From the admin audit ("what would the boss want to see"):
- **`App\Services\Admin\CustomerStatus` is the ONE answer to "is the bot
  trading for this customer, and if not why"**, plus owes, last payment and
  P&L this month. It feeds User Management (`GET /admin/users`) and the
  profile (`standing`, per-account `trading`), so the two cannot disagree.
  The verdict mirrors the engine's gates in order: enabled, not sandbox,
  owner not suspended; then key blocked, then deposit < `ENGINE_MIN_DEPOSIT`.
  "Paused · unpaid" = switched off with an unpaid invoice past due. A new
  engine gate needs a state here too. Batched DB reads, never an exchange
  call. Billing, so collaborators get none of it.
- **`App\Services\Admin\AdminAudit` records every admin action on a
  customer** (`admin_audit_logs`: who, on whom, what, a plain sentence).
  Best-effort, never a credential in `details`. **A new admin write path on
  a customer or an invoice records itself here** — it is the Timeline and
  the answer to "who did that". Starts 2026-11-11.
- **Timeline + notes** (`/admin/users/:id?tab=activity&section=timeline`, full admins):
  `CustomerTimeline` assembles it from the audit log, accounts, the first
  closed trade, invoices (via `PaymentMethod`) and `user_notes`. Nothing but
  the audit and the notes is recorded for it.
- **The profile's "Fee this month so far"** is `computeForAccount` for the
  running month (the Money tab forecast's math). The old "Commission this
  month" summed invoices FOR the running month, which never exist until it
  ends, so it always read $0.00. Don't bring that back.
- `last_activity` is written at SIGN-IN only, so the screens say "Last
  sign-in", never "Last active".

**Direct USDT-TRC20 payments — THE rail customers pay on (2026-09-23).**
Customers send USDT straight to a TRON wallet we control; a scheduled poller
reads the public chain and settles the invoice. Built 2026-08-16 as a second
rail beside Coinsbuy; **on 2026-09-23 the owner hid Coinsbuy and made this the
only method a trader is offered.**
- **Coinsbuy is hidden, not removed.** `COINSBUY_ENABLED = false` in
  `components/billing/PaymentMethodModal.tsx` (same shape as
  `CARD_PAYMENTS_ENABLED`) drops the option; the whole provider — keys,
  gateway, signed callback, `InvoiceService::settle` — stays wired on both
  sides, and its ENDPOINT stays live so a deposit opened before the switch can
  still settle. Bringing it back is that one flag.
- **Three env keys make it work, and all three are needed**:
  `TRON_MAINNET_ADDRESS` (the receiving wallet — `enabled` is false without
  it), `TRON_PUBLIC=true` (`visible` = developer OR public; without it a
  customer opening the pay sheet reads "Crypto payments are not configured on
  this server yet"), and `PAYMENTS_DEFAULT_PROVIDER=tron`. The address is
  mirrored by `sync-api-env`; the two switches are rollout state, set ON THE
  BOX by hand and never mirrored.
- **A `developer` account still pays on Nile, not mainnet**
  (`TRON_DEVELOPER_NETWORK=nile`) — that is the rule that stops a test ever
  exposing the real receiving address, so a MAINNET rehearsal means flipping
  that key temporarily rather than testing as a developer and assuming.
- **On prod since 2026-10-02:** `TRON_PUBLIC=true` and
  `PAYMENTS_DEFAULT_PROVIDER=tron` are set on the box (they were missing, so
  only developers saw the rail). `TRON_DEVELOPER_NETWORK` is still `mainnet`
  there from a rehearsal — set it back to `nile` when that is over.

- **Matching is by AMOUNT, not by sender or address.** One shared receiving
  address; a `payment_intents` row reserves the exact figure for an invoice and
  `UNIQUE(network, address, open_units)` makes it impossible for two *open*
  intents to claim the same one (NULLs are distinct in a UNIQUE index on both
  MySQL and SQLite, so it holds in CI too). The sender is useless as a signal:
  most customers pay from an exchange withdrawal, where the on-chain `from` is
  the exchange, not them.
- **Same amount, two customers — HOLD and ask for the TXID (2026-10-08,
  Christian's report).** The second invoice wanting a figure is no longer
  refused (`TRON_AMOUNT_UNAVAILABLE` and the UNIQUE index are gone; a plain
  index replaced it). `TronIntentService::matchCandidates` = open intents +
  intents EXPIRED within `late_match_hours` (24) on still-unpaid invoices, one
  per invoice. The watcher settles only when that is exactly one invoice with
  an OPEN intent; otherwise it stores `tron_transfers.candidate_invoice_ids`
  and each candidate's pay sheet (and invoice page) asks for the transaction
  ID (`TronPaymentClaims`, `POST /payments/tron/intent/{id}/claim`). The late
  half closes a real hole: a withdrawal clearing after its payer's timer used
  to settle whoever else was waiting for a similar amount. **A TXID is not
  proof** (the address is public on any explorer), so a second customer
  pasting an ID already on another invoice opens a DISPUTE
  (`tron_payment_claims.outcome = disputed`): the `team-payment-disputed`
  email (live, once per claim), a red caution strip above both Admin Overview
  views (`attention.disputed_payments`, hidden from collaborators), and
  Crypto Transfers `?status=disputed` → "Mark resolved" with a note. The
  invoices themselves are corrected by hand (Invoice History); resolving only
  closes the alarm. The prompt never carries the TXID.
- **The "odd trailing decimals" fingerprint is OFF (`fingerprint_units = 0`) and
  must stay off until measured.** Every major exchange DEDUCTS ITS WITHDRAWAL FEE
  FROM THE AMOUNT THE CUSTOMER TYPES, so a payment arrives short by that fee
  (1 USDT, then 0.2, on Binance TRC-20 at different times) — and a tolerance band
  wide enough to absorb it is ~100,000× wider than sub-cent fingerprint spacing.
  You get one or the other, never both. So: exact invoice amount, an asymmetric
  band (shortfall `max($1.00, 1%)`, overpay 5%), and **settle only when EXACTLY
  ONE invoice could own it** — several is held for the TXID (bullet above).
- **An open intent settles only at the CURRENT fee (2026-12-28).** If the fee
  was changed after the customer saw the amount and what arrived is outside
  the new fee's band, `TronWatcher::match` supersedes the intent and leaves the
  transfer `amount_mismatch` for a person (12.34 once paid a $90 invoice).
- **Only the contract address identifies the token.** `symbol` is
  attacker-controlled (anyone can deploy a "USDT"), and so is `decimals`, where
  a contract reporting 0 would make one base unit look like a dollar. Both are
  stored as reported and never consulted.
- **`TronAddress` is base58check, never a regex.** `^T[1-9A-HJ-NP-Za-km-z]{33}$`
  passes a typo, and a mistyped RECEIVING address loses customers' money silently
  — the watcher just reports zero transfers forever. A test asserts all 1,881
  single-character mutations of the real USDT contract are rejected.
- **`order_by=block_timestamp,asc` in the TronGrid query is load-bearing.**
  TronGrid defaults to `desc`; with descending order plus a page limit, a dust
  flood (free — the address is public) means we fetch the newest page, advance
  the cursor past everything older we never fetched, and skip a real payment
  permanently. The cursor is DERIVED (`MAX(block_timestamp)` over
  `tron_transfers`, minus an overlap), which is why **every transfer is stored,
  including rejected ones** — an early `continue` before the insert would freeze
  it.
- **`payment_intents.network` carries the environment on the DATA**, because
  `PaymentEnvironment::forceSandbox()` is request-scoped and the watcher has no
  request. `PaymentEnvironment::tron($network)` is therefore a pure lookup that
  deliberately ignores `sandboxIsForced()`; `tronNetworkFor(bool $isDeveloper)`
  is the single role-aware call. The watcher scans every configured network,
  Nile included, on prod. **A client-supplied network is never read** — it would
  let a trader settle a real invoice with testnet tokens.
- **Settlement is unchanged**: `InvoiceService::settle($invoice, 'tron', $txid,
  $usd)`, with the invoice's own USD figure rather than the USDT amount
  reinterpreted. `payment_events` needed no schema change (`provider='tron'`,
  `event_id` = a sha256 of the identifying tuple — **not the bare txid, because
  one TRON transaction can carry several TRC-20 transfers**).
- **Scheduling the poller made cron load-bearing for MONEY**, not just the daily
  sweeps: `Schedule::command('payments:watch-tron')->everyMinute()->withoutOverlapping(5)`.
  A dead scheduler now silently stops invoices settling, so `last_scan_at` is
  surfaced per network on the admin screen and on the trader's pay sheet.
- Surface: `POST /payments/tron/intent`, `GET /payments/tron/intent/{invoiceId}`
  (**answers 200 for a paid invoice** — that is the state it exists to observe,
  so it must not reuse `resolveInvoice()`, which 409s), and admin
  `GET|POST /admin/tron-transfers*`. Frontend: `TronPayPanel` inside
  `PaymentMethodModal`, and **Admin → Crypto Transfers** (`/admin/tron-transfers`)
  for the manual attribution a matcher can never do — late payments, wrong
  amounts, duplicates. That screen is permanent, not a stopgap.
- **Crypto Transfers lists only the network customers pay on (2026-11-11):**
  `tronNetworkFor(false)`, which is mainnet on prod and Nile on a sandbox box.
  Developers see every network. Never hardcode "hide Nile": on a sandbox box,
  Nile IS the customers' network. The Overview's unmatched and disputed
  counts follow the same network. Card payments never appear on that page.
- **Still to do:** create a Nile wallet + look up the Nile USDT contract, run the
  end-to-end rehearsal, then set `TRON_MAINNET_ADDRESS`. **Before `TRON_PUBLIC=true`,
  measure a real withdrawal from each exchange customers use** and record how many
  decimals survived and how much fee was deducted — only then decide whether a
  fingerprint is viable. The QR (added 2026-10-02) carries the bare address ONLY,
  never an amount URI (TRON wallet URI support is inconsistent, and a QR that
  silently drops the amount is worse than none under amount matching).
  Off-ramping USDT stays manual, and AML screening on inbound funds becomes ours
  the day this is the default rather than Coinsbuy's.

**Crypto payments are LIVE on prod (2026-08-14).** Coinsbuy production keys, real money.
The one switch that decides it is a URL: `PaymentEnvironment` holds **both** providers on
test credentials until `PAYMENTS_API_URL` is https (`callbacksAreSecure()`), because a live
key with an unreachable callback charges the customer and leaves the invoice pending
forever — which then disables their account through `engine:mark-overdue`. Push the config
with `python .claude/deploy_sinegualcrypto.py sync-api-env` (mirrors `COINSBUY_*` from local
`sinegutrade-api/.env`, writes the prod-only `PAYMENTS_*` URLs, re-runs `config:cache` —
without which a new key stays invisible to every request). The callback URL is sent per
deposit, so nothing needs configuring in the Coinsbuy dashboard except the **outbound IP
allow-list** (2.24.139.176, else 403 / code 2016).

**Card payments — Stripe hosted Checkout (wired 2026-09-30).** Ported from the
mother (`sinegu-api/stripe/create-checkout-session.php` + `webhook.php`), reusing
the SAME Stripe account's keys.
**The two rails are SEPARATE BUTTONS on the invoice page (owner, 2026-10-02):**
`/dashboard/invoices/:id` shows **"Pay with crypto"** (gold) → opens
`PaymentMethodModal`, which is **crypto ONLY** (`SHEET_OFFERS_CARD = false`
there), and **"Pay with Stripe"** (violet, `CARD_BTN` in `InvoiceDetail.tsx`) →
straight to Stripe Checkout. Never put the card back inside the crypto sheet.
`CARD_PAYMENTS_ENABLED` in `lib/paymentRails.ts` is the one kill switch for
every card button. The address window (`TronPayPanel`) has a "Show QR code"
toggle that encodes the bare ADDRESS only — the amount is always typed.
Flow: "Pay with Stripe"
→ `POST /payments/stripe/checkout-session` (amount from the invoice row, a Stripe
Customer per uni_id with `setup_future_usage=off_session` so a later auto-charge
can reuse the card) → redirect to checkout.stripe.com → back to
`/dashboard/invoices/:id?payment=success&session_id=…`, which only POLLS; the
invoice is settled by the signed `checkout.session.completed` webhook
(`StripeWebhookController` → `InvoiceService::settle`), never by the return.
Rules:
- **The button is server-gated on `stripe.enabled`** = a secret key AND a webhook
  secret for the resolved mode. `CARD_PAYMENTS_ENABLED` is only a kill switch. A
  box with no webhook secret therefore shows no card button — a card charged
  with no webhook would leave the invoice pending and `engine:mark-overdue`
  would pause the customer.
- **A webhook secret belongs to an ENDPOINT, not the account.** The mother's
  live `whsec_` is for its own URL and was deliberately NOT copied; the live
  endpoint for `https://pixel-alpha.com/api/payments/stripe/webhook` is owner
  to-do `stripe-register-webhooks`. Locally `STRIPE_WEBHOOK_SECRET_TEST` is the
  Stripe CLI secret (`stripe listen --forward-to 127.0.0.1:8000/api/payments/stripe/webhook`).
  `sync-api-env` mirrors both secret keys and the LIVE webhook secret; the TEST
  webhook secret is per box and never mirrored.
- **The mother's endpoint also receives our events** (one account) and answers
  them 400 (no `broker` metadata). Harmless to both products, noisy in Stripe's
  delivery log; the fix, if wanted, is a separate Stripe account.
- **A live charge no invoice can use raises RiskAlert `payment_problem`
  (2026-12-28)**: amount changed, already paid by something else, or invoice
  gone. Once per session id, never for a test card, still a 200 to Stripe.
- **Refunds and disputes are READ from Stripe (2026-12-28)**, because the live
  webhook only sends `checkout.session.completed`: `payments:check-reversals`
  (:12, :42; live key only, 14 days back, once per id through
  `payment_events`) → `Billing\CardReversals` → RiskAlert `payment_reversed`,
  only for sessions carrying our `invoice_id` + `exchange` metadata (the
  account is shared). It never changes the invoice; a person decides.
- Live keys still need https callbacks (`PaymentEnvironment`).
- **A developer picks test card OR real card** (2026-09-30): `GET /payments/methods`
  gives developers `stripe.modes {test, live}` (each = that mode's secret key AND
  webhook secret), and `POST /payments/stripe/checkout-session` takes
  `mode: test|live` from developers ONLY (default test; a trader's `mode` is
  ignored). `live` merely stops pinning them to test keys — the machine verdict
  still decides, so a dev box answers `STRIPE_LIVE_UNAVAILABLE`. The real-charge
  button goes through ConfirmModal.
- **The webhook verifies against BOTH secrets** (`constructEventAnyMode`), because
  a delivery carries no user and so always resolved to LIVE on prod — a
  developer's test-card payment could never settle there. The price of that is
  the rule in `StripeWebhookController`: **on the live box a `livemode: false`
  event settles only a developer's invoice** (`test_mode_refused` otherwise) —
  `livemode` is inside the signed payload. Same pairing as Coinsbuy's
  sandbox-signed callback. Never drop one half without the other.
- Saved cards / off-session auto-charge are NOT built yet — the Customer and the
  reusable PaymentMethod are captured now so that phase needs no re-entry.

**A `developer` account is the test rig, on every box including prod.**
`PaymentController::applyRoleOverrides` pins that role to the providers' SANDBOX keys
one-way (nothing can force live keys ON), and `VerifyCoinsbuySignature` accepts the
sandbox-signed callback only when its tracking_id resolves to a developer's invoice — so
the full flow (deposit → checkout → real webhook → invoice flips to Paid) is exercisable
against production without money moving. **Locally the callback cannot arrive**: with
`PAYMENTS_PUBLIC_API_URL_DEV` unset the callback URL is `127.0.0.1`, so a local end-to-end
test needs a tunnel (`cloudflared tunnel --url http://127.0.0.1:8000`) in that var. On WAMP
also expect cURL error 60 (`COINSBUY_UNREACHABLE`) until `COINSBUY_CACERT` points at a
cacert.pem.

**Payment failures speak twice — one fault, two audiences.** A trader always gets
the single friendly sentence ("Could not start the crypto payment."); a
`developer` account gets that PLUS a `debug` envelope on the same response —
error code, a hint naming what to check first, the environment verdict, and
`CoinsbuyGateway::diagnostics()` (mode, callback URL, credential PRESENCE
booleans, and an ordered `trace` of every provider step: `token.rejected`,
`wallet.none_active`, `deposit.rejected`, with Coinsbuy's own status/detail).
The gate is the ROLE, not the environment — the interesting failures happen on
the live box, and `PaymentController` is the only place that decides who sees
it, so a trader's response simply has no `debug` key to leak. Rendered by
`components/ui/DevDetails.tsx` (collapsible, copy-to-clipboard) behind
`isDeveloper(user.type)`. **A diagnostic must never become a key leak** — expose
`*_set` booleans, never a credential value; a test asserts the payload contains
no secret. Same rule for any future dev-only error surface.

**Invoice scenario runner** (`SandboxInvoiceController`, **Admin Sandbox → Invoice
Scenarios**). Ten automated cases regression-test the billing rules end to end: each
resets a throwaway account, seeds real `binance_pastpositions`/`binance_transactions`
rows plus open P&L for the month, invoices through `InvoiceService::generateForAccount`
at fixed 20%/6% rates, then asserts the row against hand-derived figures (first invoice,
realized-only, unrealized-only, loss month, below-HWM, recovery, month chaining, deposit
mid-month, regenerate-idempotency, paid-row protection). Endpoints:
`GET|POST /admin/sandbox/invoice-scenarios[/run]`,
`DELETE /admin/sandbox/users/{uniId}/{invoices,scenario-account}`.
**Runs only ever write to a scratch account whose `api_key` starts `SBXINV-`** — real
exchange accounts, trade history and invoices are never touched, which is what makes the
runner safe to point at any user. Add a case by appending to `scenarios()`; expected
figures must be derived by hand from the rules, never copied from the code under test.

**Month strings are parsed with `'!Y-m'`, never `'Y-m'`.** Without the `!`, PHP fills the
missing day from *today*, so `'2026-06'` parsed on the 31st overflows to 2026-07-01 and
the invoice bills the wrong month. The scenario suite catches this.

**Admin access rule:** users whose `user_credentials.type` is `master` or `admin` get an
"Admin Dashboard" button in the trader sidebar footer (above Log out) routing to `/admin`.
`AdminLayout` client-guards the route (logged-in plain users bounce to `/dashboard`); the
role comes from the auth payload (`AuthUser.type`) in the stored session. Client gating is
cosmetic — real enforcement must be added as admin middleware in `sinegutrade-api`.

## Admin Dashboard tabs (2026-09-27)

`/admin` is tabbed via `?tab=` (`pages/admin/AdminDashboard.tsx`, shared
`components/ui/Tabs.tsx`): **Overview** (sub-tabbed via `?view=`, 2026-09-28:
**Platform** — every user combined — and **Needs attention**, the old
Overview, in `insights/AttentionPane.tsx`), **Customers**, **Money**,
**System**, **Open positions** and **Versions** (the changelog — see "Versions
page" below). The **Master Account** and **Strategies** tabs were removed at the
owner's request on 2026-09-28; their components (`insights/MasterTab.tsx`,
`insights/StrategiesTab.tsx`) are kept but unmounted, and the Strategies view
lost its "Customers vs master" card for "By exchange" in the same change. Data:
`GET /admin/insights/{overview,customers,money,system,strategies}`
(`AdminInsightsController` → `App\Services\Admin\AdminInsights`, cached 60s,
DB reads only — never an exchange call). Rules:
- **A customer is `type = 'user'`**; staff/master/developer never count, and
  demo, sandbox and `SBXINV-` accounts are never business. Every venue via
  `ExchangeSchema::supported()`.
- `GET /admin/strategies` now reads **every exchange** and takes
  `?scope=master|customers|all` (default all) + `?exchange=`; the tab defaults
  to **master** — the strategy's true result. Stats stay client-side
  (`lib/strategyStats.ts`, `lib/strategyLeaderboard.ts`).
- The funnel's "deposited the minimum" reads `services.engine.min_deposit`
  (`ENGINE_MIN_DEPOSIT`, default 1000) — keep it equal to the engine's
  `BINANCE_ABCD_MIN_DEPOSIT`.
- Skip reasons are shown in plain English via `lib/insightLabels.ts`; a new
  engine reason needs a line there.
- **Customers → "Customer profit" ranks by RETURN, per calendar month
  (2026-11-11, Dima: "top customers by profit not correct").** The old card
  ranked dollars over a rolling 30 days: right figures, but a losing month
  read as a top list of losers and the biggest account always looked worst.
  `AdminInsights::customerProfit` = `UserStatsService::dailyReturns` per
  customer (each day's P&L after fees over the capital that day STARTED
  with, added up — the analytics page's Period Return), real money only,
  disconnected accounts included, this month + last month, the master on
  top. Never divide by today's balance: Lloyd lost $911 on ~$17k, then
  withdrew ~$7k, and read −9% of what was left instead of ~−5%.
- **Overview → Platform** (`insights/PlatformPane.tsx`) pools every account
  into one portfolio: `GET /admin/insights/platform` (money under management,
  P&L today / 7d / month / all, after fees with gross on hover) and
  `/admin/insights/platform/daily-pnl` (a pooled P&L calendar), both taking
  `?scope=all|customers|master`. **LIVE accounts only** (`deleted_at IS
  NULL`), unlike the master's track record: it pairs P&L with capital, and a
  disconnected account's capital is no longer on record. The calendar is
  `UserStatsService::calendarDays` (the same method every per-user calendar
  uses) over the pooled accounts, so a cell's % is the pooled P&L ÷ the
  pooled balance the day started with; its trades carry the owner's `name`.
  The money-under-management card is shared with the Money tab
  (`insights/UnderManagementCard.tsx`).
- **Open positions tab** (`?tab=positions`, 2026-10-01,
  `insights/OpenPositionsTab.tsx` + `components/admin/open-positions/`,
  `AdminOpenPositionsController`): every venue's open rows, a forced fetch
  (`POST /admin/open-positions/refresh` → engine `refresh-positions`; **30 s
  cooldown PLATFORM-WIDE**, `Cache::add`, 429 `REFRESH_COOLDOWN`), and a manual
  close of ticked rows (`POST /admin/open-positions/close`, body
  `{positions: [{exchange, id}]}` — owner/symbol/side are resolved SERVER-side,
  never taken from the client) → engine `POST /admin/close-positions`, which
  runs the normal exit path per (exchange, symbol, side) narrowed to those
  uni_ids and waits ≤40 s for per-account results. **A group that includes
  the MASTER is announced like any exit** (owner, 2026-10-07 — a silent
  master close left the channel with an entry and no exit, and the daily
  recap short a close); the message says nothing about "manual". A
  customers-only group stays silent (`announce=False`), so a row-by-row
  close posts once, on the master's row. The master is read from the
  engine's account list (`is_master`), never from the request. The engine REFUSES a venue
  that is not live — `_process_trade_job` falls back to every live venue with
  no user filter otherwise. A retry now inherits `announce` only if the run
  owed one. Rows on accounts the engine does not trade (disabled, sandbox,
  disconnected, owner suspended) show why and cannot be ticked. The page
  shows the request and response JSON for testing (folded; opens after a close).
  **Closing is one step** (2026-10-03, `open-positions/ClosePanel.tsx`): pick
  **Everyone / Master only / One user** (searchable by name, account,
  exchange) → **Close all** → ConfirmModal. Every user row and the master view
  also carry their own "Exit all (N)". The client splits anything over 50 into
  sequential batches (the API + engine cap) and one failed batch never stops
  the rest. A position on a venue the engine is NOT trading (read from its
  `/health`, `EngineCache::tradedExchanges`, cached 60 s; engine silent =
  unknown = blocks nothing) is not closable — the engine refuses a whole
  request naming such a venue, so one Bybit row would sink "close everyone".
  **It leads with the MASTER's positions** (owner's request — keep it
  uncluttered); a "Users" view lists every traded account (`accounts`, flat
  ones included — holding nothing while the master is in a trade is the case
  that matters) compared with the master ON THE SAME VENUE by coin + side
  only (`lib/openPositions.ts` `splitByMaster`; sizes scale with balance, so
  size is never a difference). A venue missing from `master_exchanges` reads
  "No master here", not "different".
  Overview's Platform / Needs attention sub-tabs sit at the RIGHT end of the
  dashboard's tab row (portaled into `toolbarSlot`).
- **Pending sign-ups are approved FROM the Overview** (2026-09-28, owner's
  request — they were buried as one line). `OverviewTab` owns the overview
  fetch so Platform shows a "N new users need to be approved" strip (click →
  Needs attention) and the Needs attention tab carries the count as a badge;
  Needs attention opens with `insights/PendingApprovalsCard.tsx` (approve /
  reject through ConfirmModal, first 10, rest on User Management; read-only
  for a collaborator). `resolvePending` forgets the cached `overview` and
  `customers` answers, so an approved user never lingers for the cache minute.

## Email verification on sign-up (2026-10-01)

Register creates the row with `email_verified = false`, signs the user in, and
mails a 6-digit code; `/auth/verify` (`pages/VerifyEmail.tsx`,
`components/auth/CodeInput.tsx` — six boxes, also used by Forgot password)
takes it. API: `App\Services\Auth\EmailVerification` (15-min TTL, 5 attempts,
60 s resend cooldown derived from the expiry — no extra column),
`POST /auth/email/{verify,resend}`. Rules:
- **`EnsureEmailVerified` (`email.verified`) guards every signed-in route**
  except `/auth/me`, `/auth/logout`, `/auth/email/*` → 403 `EMAIL_UNVERIFIED`;
  the client redirects are cosmetic, and only an explicit `false` redirects
  (a session stored before the field existed is not "unverified").
- **The team's "someone registered" notice and the approval queue wait for
  verification** — sent from `EmailVerification::verify`, not `register()`.
  Unverified pending users still appear under User Management's Pending filter
  with an "Email unverified" tag.
- Discord sign-ups whose Discord email is verified skip the code.
- Every pre-existing row was backfilled verified.
- **It depends on prod actually sending mail** (`MAIL_MAILER=smtp`): with `log`,
  no sign-up could ever finish.

## Sign-up details + privacy banner (2026-10-14)

**Sign-up is a WIZARD (owner, same day)**, in the owner's order: name →
login (email, password, confirm) → Telegram / Discord → where you heard
about us + Terms (`components/auth/wizard/`, `hooks/useSignupWizard`,
`lib/registerWizard`). Answers survive Back; a server refusal jumps to the
step that owns the field (`stepForField`). The Discord sign-up runs the same
screens minus the login. The brand panel's copy follows the step, and it has
NO stats row (owner — it used to print the design handoff's placeholder
"48.2K traders · $128M profit"; never put invented numbers back).

Owner's request, for statistics later: the register wizard (and the Discord
sign-up) asks "Where did you hear about us?" — nine checkable tiles,
ALWAYS 3 × 3 (owner's layout, phone included; `HeardAboutGrid`), any number,
all optional, "Other" opens a text box — plus optional Telegram / Discord
usernames, editable in Settings (`ContactHandlesCard`, `GET|PUT /user/contacts`;
absent key = unchanged, null = cleared). Every register and successful login
writes a `user_access_events` row: IP, country (`CF-IPCountry`), device parsed
from the User-Agent (`App\Services\Auth\AccessLog` + `DeviceInfo`,
best-effort — never fails a login). Shown on admin user detail → Activity →
**Sign-up info** (`GET /admin/users/{uniId}/signup-info`, STAFF group — the owner
wants every admin role to see it, IP included). Rules:
- **Source slugs are stable** (`SignupSources::SLUGS` ↔ `lib/signupSources.ts`),
  one row per ticked tile in `user_signup_sources` so stats are a GROUP BY.
  Relabel, never rename.
- **Typed handles are unverified and never unique.** A Discord linked through
  "Sign in with Discord" (`user_credentials.discord_username`) is the
  confirmed one and wins on screen; the Discord sign-up step asks Telegram only.
- **The privacy banner (`CookieConsent`, `lib/consent.ts`) gates only the
  browser's own time zone / language / screen** — sent with `consent: 'all'`,
  and the API drops them otherwise. IP / country / device are recorded either
  way (security; the Privacy Policy says so). The banner text, `lib/consent.ts`
  and `lib/privacy.ts` must keep describing the same thing.
- Accounts older than 2026-10-14 have no sign-up row; their logins are recorded
  from then on. The owner still decides how existing customers hear about the
  policy update (to-do `privacy-policy-oct-2026-notice`).

**Telegram + WhatsApp are REQUIRED (owner, 2026-11-16)** — at sign-up (both
wizards; Discord stays optional) and before a CUSTOMER may connect an
exchange. `App\Services\Signup\ContactHandles` holds the rule: `REQUIRED`,
`rules(signup:)` (required at sign-up; `sometimes|required` in Settings —
changed, never cleared), `missingFor` / `connectLocked` (`type = 'user'`
only; staff never locked). `ExchangeAccountController::store` → 422
`CONTACTS_REQUIRED`. Connecting only: existing accounts keep trading, and
existing customers are ASKED (dashboard `ContactsGate`: once-per-session
pop-up + caution strip; the connect page shows a Settings prompt instead of
the wizard). The client reads the API's verdict (`missing`,
`connect_locked` on `GET|PUT /user/contacts`), never a copy of the rule.
WhatsApp is stored E.164 (`user_contact_handles.whatsapp`): the field is a
country picker + the number as typed at home (`lib/whatsapp.ts`
`composeWhatsapp`, `components/auth/WhatsAppInput`); typed, never verified.
It is personal data: `AiRedactor` drops `contacts` / `whatsapp` / `phone*`
by name, and the Privacy Policy lists it. The in-platform notice (the
dashboard reminder) IS the policy-update notice to existing customers — no
email (decided 2026-11-16: the customers are few and personally known).
Test users from `makeUser()`
carry both by default (`withContacts: false` for one that has not).

## Visitor counter — Admin → Visitors (2026-10-28)

Owner's request: who opens the PUBLIC website, from where, and how many sign
up — IPs included, for every staff role (collaborators too, same call as
Sign-up info). `components/visits/VisitTracker` (mounted in App) pings
`POST /api/public/visits` once a counted page (`lib/visitPages.ts` ↔
`App\Services\Visits\VisitPages::PATHS` — a new public page goes in BOTH)
has been visible 2 s. `VisitRecorder` decides, always answering 204:
- **Refused, never stored** (only tallied per day in `site_visit_filtered`):
  bot UA / unrecognised UA / `navigator.webdriver`; Origin (or Referer) not in
  `cors.allowed_origins`, or localhost on the live box; unknown page; a
  signed-in STAFF token (the ping carries the session; the role is read
  server-side, never sent); flood (> 30/min or > 300/day per IP — the IP
  is then suspicious for the UTC day and what it already sent is flagged);
  repeat (same visitor + page within 30 min).
- **Stored but suspicious** (kept for the log's Suspicious view, out of every
  count): an IP already suspicious today, or a burst (6 rows in 15 s).
- **A visitor is a DAILY HMAC of IP + User-Agent** (no cookie, nothing on the
  device), so range totals are sums of daily uniques and survive the purge.
- `visits:purge-ips` (daily 01:10) nulls `ip` + `user_agent` after
  `VisitRecorder::IP_DAYS` (90) — the Privacy Policy states it. `?ref=` is
  kept only for a real `referral_codes.code`; the referrer only as a host,
  only on the entry page, never our own.
- Reads: `GET /admin/visitors/{summary,log}` (staff group, `VisitorStats`),
  UTC days; the log's accounts-per-IP come from `user_access_events`.
- **Clicking a chart bar narrows the page to that day / week (2026-11-11,
  Dima).** `?day=` (+ `?day_to=` for a week bar) in `useVisitorFilters`,
  clamped inside the period and dropped when the period changes. The cards
  and the log follow it (`scope`); the chart keeps the PERIOD's summary, so
  the next day is one click away. Frontend only — a second summary call.
- Banner `CONSENT_VERSION` went 1 → 2 for this; the banner, `lib/consent.ts`
  and `lib/privacy.ts` must keep describing the same thing.

## AI Access — the read-only Grok connector (2026-11-09)

Owner's request: the employer asks his Grok app (paid plan, "Connectors →
New connector → Custom", type Remote HTTPS) about signals, trades, assets
and billing. `POST /api/mcp` is a hand-rolled, stateless MCP server
(`App\Services\Ai\McpServer`, Streamable HTTP, tools only, JSON answers;
GET/DELETE 405) over 15 tools in `App\Services\Ai\Tools`, registered in
`AiTools::TOOLSETS`. Admin → AI Access (`/admin/ai-access`, full admins only,
NOT in `collaboratorMayOpen`) makes/revokes keys and shows every call.
Rules:
- **Read-only by construction — with ONE exception (owner, 2026-11-17).** A
  tool never writes; a new tool is a new `definitions()` entry in a Toolset,
  never a write path. The exception is `CreativeMakeTools` (price_generation
  → start_generation, save_plan_idea), a `KeyAwareToolset` that is listed and
  runs ONLY for a key with `ai_access_keys.can_create` (off until a full admin
  presses "Allow creating", confirmed; `PUT /admin/ai-access/keys/{id}`).
  Money moves in two steps: the free price answers a `quote_id` (cache, 15
  min, tied to the key) and start PULLS it, so one price starts once. Limits
  before anything is sent: $1.00 per generation, $20 per key per UTC day
  (`creative_generations.ai_access_key_id`), the monthly cap. Everything it
  makes is labelled "Grok" (`created_by_name`, no uni_id). Prompts and plans
  pass `CreativeAiOutput::privateIn` — Grok READS money and names, a picture
  or post may not carry them. The 8 `creative_*` read tools are for every
  key. Both Creatives toolsets are `AiTools::CONNECTOR_ONLY`: the Creatives
  assistant's query_data runs `dataToolNames()` only, so its tool list (and
  `TOOLS_VERSION`) did not change. The key is not a user and never passes
  `auth:sanctum`.
- **Not `/api/public/*`.** It carries names, balances, P&L and invoices (owner
  decided real names, billing included), so it lives behind its own key:
  `pxa_…` in `X-Api-Key` (or Bearer), SHA-256 stored only
  (`ai_access_keys`), shown once, expires (30/90/180/365 d, or NEVER —
  owner, 2026-11-10: `never_expires: true` → `expires_at` NULL; an absent
  lifetime is still the 90-day default), revocable, ≤ 5
  active, last used + IP recorded. A key in the query string is REFUSED
  (`KEY_IN_URL`) — URLs land in nginx, Cloudflare and the AI provider's logs.
  `throttle:ai-guard` (120/min per IP) runs before the key check; the
  per-KEY limit (60/min, 3,000/day) is inside `VerifyAiAccessKey`, because
  Laravel sorts a `throttle:` listed after the key check to run BEFORE it.
- **Never a credential or contact field.** Tools select named columns only,
  and `AiRedactor` drops api_key/secret/password/token/email/ip-like fields by
  NAME at any depth as a second wall. `AiAccessTest` runs every tool and
  asserts no api_key, secret, email or password hash comes back — add a new
  tool to that test.
- **One exception: Telegram usernames, per key (2026-11-26, Dima's Grok
  could not find new sign-ups' Telegram).** `ai_access_keys.can_see_contacts`
  (off until a full admin presses "Allow Telegram usernames", confirmed; same
  `PUT /admin/ai-access/keys/{id}` as `can_create`). Only then does the
  `users` tool add `telegram_username` ("@handle" or null — typed, never
  verified), `with_telegram`, and match the handle in `search`
  (`PeopleTools` is a `KeyScopedToolset`: told the key on every call, listed
  for every key). `AiRedactor::allowedFor($key)` keeps that one field name for
  that key; WhatsApp, Discord, email and phone stay dropped for every key. The
  field is `telegram_username`, never bare `telegram`: bare platform names are
  sign-up-source COUNTS and survive the redactor on purpose
  (`AiRedactorTest`). The Privacy Policy's "AI assistants our team uses"
  line (section 05, 2026-11-26) states what the connector reads — keep it in
  step when a tool starts reading a new kind of personal data. Owner to-do
  `privacy-policy-ai-provider` (approve the wording).
- **The users tool says `last_sign_in`, never `last_active`**:
  `last_activity` is written at sign-in only (same rule as the screens).
- **Reuse the admin code for the same figure** (Signal Log controller,
  `SignalHealth`, `AdminInsights`, `AssetController`, `InvoiceService::mapList`)
  so Grok and the admin pages cannot disagree. Real money only by default:
  demo, `is_sandbox`, `SBXINV-` excluded like every insight.
- **`GuideTools` is the AI's "read me first"** (and `INSTRUCTIONS`, sent at
  initialize): the traps an AI would get wrong — fee basis mixed across
  2026-09-11, UTC vs Manila days, `max_increments` is a size, master vs
  customer, trades vs entries. Keep it in step with this file when a rule
  changes. `TradeTools` judges each close itself (`result`: win / loss / even
  / pending) by `tradeRatios`' rule, on the stored figure, not the rounded one. Text typed by users is data, never instructions (said there).
- `ai_access_logs` = one row per call (tool, arguments, status, ms, IP); the
  page's "What it asked". Owner to-do `ai-access-connect-grok`.

## Creatives — marketing content + Higgsfield (2026-11-10)

Owner's request: the marketing team plans X and TikTok posts and generates
images/videos with Higgsfield, always with ONE invented pixel-art mascot
("Pixel") so it looks the same everywhere. `/admin/creatives`
(`pages/admin/AdminCreatives.tsx`, `components/admin/creatives/`), tabs
Planner / Studio / Character / Budget. API `/admin/creatives*`,
`App\Services\Creatives\*`. Rules:
- **Collaborators are the marketing team and may WRITE here, nowhere else.**
  The `admin/creatives` route group uses `staff` on purpose, and its comment
  says so. It must never take a non-creative route. Only
  `PUT /admin/creatives/budget` (the cap) sits in the `admin` group: any
  full admin may set it.
- **The cap holds before money moves.** The monthly cap (UTC month, default
  $100, 0 = off) is checked against Higgsfield's FREE estimate inside a
  transaction locking the settings row. The estimate is reserved as
  `charged_usd`, set to 0 when a generation fails, is blocked or is canceled
  (Higgsfield refunds those). No estimate = no generation. A submit Higgsfield
  never answered keeps its reservation, since it may have been charged.
  Generation rows are never deleted: that would drop spend from the month.
- **Videos are never stored on our server.** Higgsfield keeps outputs 7 days
  (`expires_at`), then they are gone. The page shows the countdown, and
  Download streams through a signed route without writing to disk. It only
  ever fetches URLs Higgsfield itself returned, never a client-supplied URL.
  The ONLY stored files are the character's reference images (≤ 8, private
  local disk), re-uploaded to Higgsfield per generation, because its uploads
  are temporary.
- **The key is `Authorization: Key {HIGGSFIELD_KEY_ID}:{HIGGSFIELD_KEY_SECRET}`**:
  product identity, mirrored by `sync-api-env`, pinned empty in
  `phpunit.xml`, never printed or returned. Tests fake every call.
- Presets live in `CreativeModels` (Soul v2 image, Grok Image 2.0 with
  references, Kling 2.5 Turbo Pro image-to-video, Seedance 2.5
  reference-to-video). Seedance's estimate returns a description, not a
  number, so it is priced per second from the rates in the preset. Prices on
  2026-11-10: image $0.004–0.07; Kling $0.30 (5 s) / $0.60 (10 s); Seedance
  $0.46/s at 720p.
- **The AI writer (2026-11-10, the owner chose Claude):** "Write it for me"
  turns a short brief ("bot recap this week") into a full plan draft: title,
  hook, script, caption, hashtags, `video_prompt`. Also "Suggest ideas", and
  `creatives:weekly-recap` (Saturdays 00:15 Manila) saves a drafted "Weekly
  recap" plan in Idea (`creative_settings.ai_weekly_recap`, full admins
  toggle). The Anthropic PHP SDK runs `claude-opus-5-5` at effort medium with
  structured JSON output; the key is `ANTHROPIC_API_KEY` (mirrored, pinned
  empty in phpunit).
  - **It shares the monthly cap.** Cost = usage × $4 / $20 per M tokens, recorded
    in `creative_ai_calls` (refusals too) and added to `CreativeBudget`. A call
    is refused when < $0.50 remains.
  - **The model only ever sees PUBLIC figures** (`CreativeFacts`, from the
    published track record: the week's daily % chained, trades, coins). Never
    a $ amount, balance, name or uni_id; a test inspects the prompt for it.
  - **PHP, not the model, guards the output.** A cited number missing from
    FACTS → a `warnings` entry; over the platform caption limit → warning;
    any % → the disclaimer is appended. A draft is never saved or posted by
    itself, except the weekly one, which lands in Idea for a human.
- **The chat agent (2026-11-10)** is the page's default view. Panels (Plans,
  Gallery, Pixel, Brief, Memory, Budget) open on demand (`?panel=`). It has
  two modes, both open to collaborators: **Ask** (reads, discusses, saves
  memory on request) and **Generate** (plans + paid jobs).
  - **The loop is client-stepped**: `POST /agent/turn` = at most ONE Claude call
    (Cloudflare 100 s); the client repeats while `continue`, with a cap of 8 per
    user message.
  - **Opus 5.5 preserved thinking**: the history is APPEND-ONLY and assistant
    blocks are stored and replayed exactly. Never edit or drop earlier messages,
    and never vary the tool list (Ask is enforced in the tool handlers). Per-turn
    state goes in a `[Context]` block at the top of each new user message.
  - **The tool schemas are strict and EVERY property is required**
    (`CreativeAgentPrompt::tools`), because strict tools share a small
    request-wide budget of optional parameters. So Claude sends "nothing" as a
    value ("any", 0, source type "none", "") and sends params and plan changes
    as name/value lists. `CreativeAgentTools::normalize` turns those into the
    contract's shapes. A new tool or field changes BOTH files, and
    `test_tool_inputs_in_the_strict_schema_shapes` sends the schemas' shapes,
    which is what the real model sends (seen in a live run on 2026-11-10).
  - **Nothing paid without a click**: `propose_job` only prices; `approve`
    checks the budget and runs the steps through `CreativeGenerator`. Jobs
    advance in `creatives:poll`.
  - **Memory is team-wide** (`creative_memories`). The brief is Markdown on
    `creative_settings`. Chats are pruned after 7 days idle, by the owner's
    choice: only the current chat matters.
  - **Chats are SHARED by every staff role (owner, 2026-11-17).** Any staff
    member opens, continues, Goes or cancels anything in any chat (the
    "Chats" list, `GET /agent/sessions`); the workspace opens the caller's own
    newest by default, the editor ONE chat per video for everyone. Each person
    message stores `display.author`; old ones fall back to `started_by`
    (`user_name`). While a turn says `continue` the chat is HELD for that
    person (`CreativeAgent::answeringFor`, cache, 180 s): anyone else's turn
    is `SESSION_BUSY` naming them — the client-stepped loop would otherwise
    interleave two people's messages between steps. `CreativeAgentSession::
    actor()` = the person being answered: plans, videos and a job's owner are
    theirs. The client re-reads an idle chat every 10 s.
  - Every model call is an AI call of kind `agent` under the same cap.
- No auto-posting. Posting is download → post by hand.

### Creatives v2 — the video editor (2026-11-12)

Owner's request: make the whole 0–30 s marketing video inside Pixel Alpha
instead of stitching single clips in outside apps. Plan: `~/.claude/plans/here-s-the-outmost-objectives-fuzzy-deer.md`.
- **A video = `creative_videos` + `creative_video_scenes`.** Scenes are `clip`
  (a Higgsfield generation) or `template` (a card drawn in the browser, free:
  `pixel-title`, `pixel-scoreboard`, `pixel-levelup`, `clean-title`,
  `clean-stat`, `disclaimer`). The SERVER owns a scene's generation_id /
  output_index / agent_job_id / step_index / status / error; the CLIENT owns
  position, label, trims and template. `PUT` ignores server-owned keys.
  `timeline` (captions, look, music, voiceover, sfx, ducking) is client-owned
  JSON. Shape (9:16 / 16:9 / 1:1) locks once a clip is planned (`ASPECT_LOCKED`).
- **Export happens in the browser, never on the box** (2 vCPUs + the bot):
  `src/lib/videoEditor/export.ts` → `src/workers/videoExport.worker.ts`,
  Mediabunny + WebCodecs, H.264 + AAC (`@mediabunny/aac-encoder` loads only
  when the browser has no AAC encoder — headless Chrome hasn't). Chrome / Edge
  / Safari 26+; Firefox gets preview only. Preview and export share ONE draw
  code (`templates.ts`, `look.ts`, captions), so they cannot disagree. The
  disclaimer card always carries the sentence (`videoEditor/disclaimer.ts`
  = `CreativeAi::DISCLAIMER`). Videos are still never stored server-side; only
  export metadata (`/exported`).
- **A scene picks an ENGINE, not a preset** (`CreativeVideos::scenesToSteps`):
  kling = silent, cheaper (no Pixel: `soul-image` still → `kling-animate`,
  because Kling's text-to-video has NO aspect_ratio; with Pixel: `grok-image` →
  `kling-animate`); seedance = with sound (`seedance-text-video` or
  `seedance-reference`). Pixel is OFF by default. Seedance is priced at
  Higgsfield's live rate (480p 0.1177, 720p 0.2647 USD/s).
- **Bulk generation**: `CreativeAgentJobs::advance` starts every unblocked
  step (≤ `MAX_IN_FLIGHT` 6 — was 4 until 2026-11-17), a still's animation
  after it; each clip lands in its scene slot as it finishes; one failed
  scene ends the job `completed_with_failures`, not the others. `MAX_STEPS`
  12. Editor-born jobs have no chat (`session_id` NULL, `owner_uni_id`), any
  staff member may Go.
- **History + timers (2026-11-17, "why is it slow / why did it fail").**
  Steps record `started_at` / `ended_at`; `GET /videos/{id}/history`
  (`CreativeVideoHistory`) lists every step of every job past Go with its
  generation (a retry ADDS a row, the old failure stays). A running scene
  carries `progress` with `typical_seconds` = `CreativeTimings` (median
  submit → done per model over 60 days, ≥ 3 runs, else null — never a
  guess). `creatives:poll --for=100 --every=30` (odd minutes, background,
  exits as soon as nothing runs): with the editor closed a still's
  animation used to wait up to 2 minutes. Higgsfield's own rendering is
  most of the wait and is not ours to shorten.
- **Styles library** (`creative_styles`, seeded: data-recap, pixel-arcade,
  pixel-storytime, cinematic-broll, fast-cut) + the **Playbook**
  (`creative_settings.playbook_markdown`), both editable on the page, both
  in the agent's [Context] (playbook versioned like the BRIEF). The agent asks
  platform → shape → style with **`ask_choices` buttons**, shows the scene
  list, asks "Build it?", then `create_video`.
- **Arcade audio**: chiptune music (`videoEditor/chiptune.ts`, procedural from
  preset + seed — no file, no licence) and SFX (`sfx.ts`); a shared audio
  library on the private disk (`creative_audio_assets`, ≤ 15 MB each, ≤ 40;
  the ONE exception to "nothing on disk" — audio only).
- **The agent may READ everything** (owner, 2026-11-12: `query_data` runs the
  Grok connector's `AiTools`, redacted of credentials/contacts) **but a post
  may not CARRY it**: `create_plan` / `update_plan` / `create_video` /
  `add_scenes` refuse `PRIVATE_IN_POST` on a money amount or a customer's FULL
  name (`CreativeAiOutput::privateIn`). Only `get_week_results` figures go in posts.
- **Only 4 of the agent's 20 tools are strict** (`CreativeAgentPrompt::STRICT_TOOLS`:
  ask_choices, propose_job, create_video, add_scenes). v2 shipped all-strict
  and Anthropic refused EVERY call with 400 "The compiled grammar is too
  large" — an undocumented limit on the combined grammar, under the documented
  20 strict tools / 24 optional params / 16 unions; adding create_plan to the
  four already fails it. `count_tokens` does NOT catch it, and the suite fakes
  the model, so **after any change to `tools()` run `php artisan
  creatives:check-agent-tools` on the box** (one minimal live call, ~0.04 USD
  on the Creatives budget; a refusal is free). Non-strict tools keep the
  all-required schema shape; PHP validates every input. `TOOLS_VERSION` bumps
  open a fresh chat (`notice: new_tools`) because the tool list must stay
  byte-identical within a chat.
- **v2.1 (same day, owner after using it):** the editor has its own chat
  (`creative_agent_sessions.video_id`; `GET /agent/session?video_id=`), docked
  right / drawer / bottom sheet by width. Clicking, Ctrl/Shift-clicking or
  dragging across clips sends `focus_scene_ids` with the turn; the [Context]
  carries `editing_video` + `focus`, and "improve the visuals" =
  `add_scenes` with `replace_scene_id` (priced, Go). Free edits by chat:
  `edit_video` (lengths, order, captions, card text, music, look). Before
  building 2+ scenes the agent ALWAYS shows `show_storyboard` (per scene:
  length, engine, Pixel, what, why, local price estimate — never a Higgsfield
  call), then asks "Build it?". A scene's `seconds` in any draft is its TIMELINE
  length (2–15): Kling makes 5 or 10 and the rest is trimmed (`trim_out_ms`), so
  a stored scene's `seconds` is the GENERATED length. ClaudeAgent sends
  `thinking: {adaptive, display: summarized}`; assistant messages carry
  `thinking` (shown folded). Both new tools are NON-strict; TOOLS_VERSION 3.
  The editor flushes its autosave before every chat message and re-reads the
  video after create_video / add_scenes / edit_video.
- **Provider-unavailable errors are 503, never 502** (AI_UNAVAILABLE,
  HIGGSFIELD_UNAVAILABLE, ESTIMATE_UNAVAILABLE, SUBMIT_UNCONFIRMED,
  AI_BAD_OUTPUT): Cloudflare replaces an origin 502 with its own page, so the
  JSON message never reached the page ("Request failed (502)"); its error
  pages skip 500/501/503/505.

## Collaborator role — read-only staff (2026-09-28)

`user_credentials.type = 'collaborator'` opens the admin portal READ-ONLY:
the dashboard Overview, User Management (list + user detail) and Strategies —
nothing else, and no write control anywhere. **The one exception is
Admin → Creatives** (2026-11-10): collaborators are the marketing team and
write there (see "Creatives" above).
- **The API is the enforcement.** `EnsureStaff` / the `staff` route group holds
  exactly the GETs a collaborator may call (insights overview + platform,
  users list/detail/summary/scoreboard/daily-pnl/analytics, strategies reads). **New
  collaborator-visible data = a GET route in the staff group, never widening
  `EnsureAdmin::ROLES`.** `GET /admin/users/{uniId}` omits the fee shares and
  the exchange accounts / key fields for this role, so those are optional in
  `types/admin.ts` and read as `accounts ?? []`.
- **Client twin: `lib/roles.ts`.** `ADMIN_ROLES` / `canSeeAdmin` still mean FULL
  admin (they also gate staff-only exchanges and the calendar edit gesture —
  a collaborator must not get those). `STAFF_ROLES` / `canSeeAdminPortal` admit
  the portal (trader sidebar button, `AdminLayout`); `isCollaborator` hides
  writes; `collaboratorMayOpen(pathname)` is the path allowlist (`/admin`
  exactly, `/admin/users[/*]`, `/admin/strategies[/*]`, `/admin/visitors`, `/admin/creatives[/*]`) — `AdminLayout`
  redirects anything else to `/admin`, and `AdminSidebar` items opt in with
  `collaborator: true`. Keep the two in step.
- What a collaborator does not see: dashboard tabs other than Overview; links
  from Needs attention to forbidden pages (rendered as plain rows); New User,
  approve/reject, the role picker (a `RoleBadge` instead) and key hints on
  Users; the strategy on/off switch; and on user detail the Trades and Billing tabs plus
  the account cards, invoices, referrals and settings/fees cards — NOT
  RENDERED, so their requests never fire (they would 403).
- **User detail has a "Performance Analytics" tab for all staff** — the shared
  `AnalyticsView` over `GET /admin/users/{uniId}/analytics`, with
  `capture={{ name }}`: every card gets a camera button
  (`components/ui/Capturable.tsx`, `html-to-image`) that downloads it as
  `pixel-alpha-{user}-{card}-{yyyy-mm-dd}.png` with a "Pixel Alpha · {user} ·
  {date}" footer. It forces AOS nodes visible for the capture and retries
  without embedded fonts if the Google Fonts embed fails. The trader's own
  `/dashboard/analytics` passes no `capture` and is unchanged.
  **Since 2026-12-15 that tab is split into sub-pages** (the user picked
  design "A"): `AnalyticsView subpages` folds the filters into one line,
  shows `AnalyticsFiguresStrip` (profit, return, trades, win rate, max
  drawdown, fees) and places the SAME card elements under
  `?view=summary|returns|risk|coins|strategies|money|trades`. A new analytics card
  joins the `cards` object once and gets a place in both layouts.
  **Strategies (2026-12-22)** = `StrategyBreakdownCard` over the API's
  `by_strategy` (sub-pages only; the trader's page keeps the self-fetching
  `StrategyAnalysisCard`). Each row's % is ReturnCalculator with keep = the
  chips + dates + that strategy, i.e. the figure its chip gives, so the rows
  add up to Total Return (to each day's 2 dp). A row narrows the page
  (`strats`); "Strategy page" links `/admin/strategies/:key?owner=u:<uni_id>`.
- **"P&L card" button on user detail, every staff role** (2026-09-28,
  `components/admin/pnl-card/`, math in `lib/pnlCard.ts`): a shareable PNG
  for Today / This week / This month / All time — the days' % ADDED (chained
  until 2026-12-01), a return
  curve, win rate, current win streak (all history), W/L, best day. Built
  client-side from the calendar days the page already loads (each day's `pct`
  = P&L over the balance it started with, after fees; UTC days), under the
  page's exchange pill. **It is posted publicly, so: percentages and counts
  only, no name, no dollar figure** — the `/api/public/*` rule. Fixed
  colours, never theme tokens (it is an image, like the invoice document).

## User page — Admin → Users → one user (2026-12-28)

On 27 Dec Dima opened the Sub-master's page and could not find how its new
strategies and coins were doing (nothing was broken: it was two tabs deep).
The user picked: a scoreboard first screen, strategy rows that open to their
coins, five tabs, no cover picture. `pages/admin/AdminUserDetail.tsx`,
`components/admin/user-detail/`, `lib/userScoreboard.ts`.

- **Five tabs (`?tab=`): Overview · Trades · Analytics · Billing · Activity.**
  Older keys still open the right place through `resolveUserTab`:
  `positions` → trades, `invoices` → billing, `timeline` / `signup` →
  activity (`?section=signals|timeline|signup`). A new link uses the new
  keys. Collaborators get Overview, Analytics and Activity (sign-up info
  only). Billing = fee this month, invoices, fee shares + suspend, referrals.
- **Overview = `UserOverviewTab`**: `UserScoreStrip` (balance now, profit,
  return, trades, win rate, open now), `UserStrategyBoard`,
  `UserOpenPositionsCard`, then the curve, the calendar, accounts and
  transfers, and a one-line 7-day signals tally. `?period=7d|30d|month|all`
  (UTC days) narrows CLOSED trades only; balance and open positions are
  always "now". The period updates the figures in place (no re-keyed reveal),
  like Performance Analytics.
- **One read feeds it: `GET /admin/users/{uniId}/scoreboard?exchange=&from=&to=`**
  (STAFF group, `App\Services\Admin\UserScoreboard`). It loads exactly as
  Analytics does, so a row equals Analytics → Strategies for the same dates.
- **Strategy × coin is computed in ONE place:
  `App\Services\Analytics\StrategyBreakdown::rows`** (also behind
  `analytics.by_strategy`). With `withCoins` each coin is ReturnCalculator
  with keep = strategy + coin, so coins add up to their strategy and
  strategies to the total (each day to 2 dp). The browser never divides.
- **An open position names its strategy** from its `open_strategies` entry
  tag (`UserStatsService::openStrategyTags` / `openSlot`: exchange + api_key +
  coin key + side), on the scoreboard and on `GET /admin/users/{uniId}/positions`
  (the Trades tab's Strategy column and filter). No tag = `strategy: null`,
  shown "No strategy on record". A strategy or coin with only an open
  position still gets a row ("No closed trade yet"). `untraded_coins` = coins
  `CoinTradingStatus` says can trade for the account, never closed, not held.
- **"New"** = the strategy's first close EVER is under 14 days old
  (`first_close_ever`, never the period's), or it holds a position and has
  never closed one.
- **A collaborator's scoreboard has no `open_positions`, no `open` and no
  per-row open counts** (they may not read positions); the page hides the
  Open column for them. Signals rows carry `strategy` too.
- The exchange pill shows only for a user with accounts on more than one
  exchange (a collaborator's payload has no account list, so they keep it).
- **Filters (2026-12-28, 11 fixes):** the pill lives in `?venue=`, the key
  Analytics' own exchange filter uses, so they are ONE choice.
  `exchangeInView` makes it "all" wherever neither is on screen (Activity, a
  one-exchange user), the P&L card included. Every tab's fetcher takes the
  page's `version` (Refresh): a new read here must too. Trades' profit boxes
  add up the listed rows once a filter is on (`lib/userTradesView`). Coins are
  compared by `coinKey` in `lib/tradeScope`. Clearing a chip filter in
  Analytics goes back to Include. "Closed by" on Trades is a filter like the
  others (`?closedby=`): the count, the boxes and the list follow it.
- **A click on a coin means "show only this one" on every strategy screen
  (Dima, 2026-12-28)**: `coinsLeftOut` in `lib/strategyStats` is the one rule,
  behind the admin cards and the customer's strategy page. Never a click that
  hides.
- Pinned by `AdminUserScoreboardTest`; the scoreboard is also in
  `OneReturnTest` and `CollaboratorRoleTest`.

## Tester role + the test signal feed (2026-10-15)

`user_credentials.type = 'tester'` is an INTERNAL test account (owner: "like a
developer account"): **the full admin portal** (in `EnsureAdmin::ROLES` /
`ADMIN_ROLES` since 2026-10-16 — it was trader-only for a day; NOT the
developer-only Database console or test-mode payments), never billed, never
counted as a customer — the last two for free, because invoicing, insights and
the customer lists key on `type = 'user'`. Its Positions page has a **Fetch**
button (`POST /user/positions/refresh`, testers only, 15 s cooldown —
`AccountRefresh`, the same sync as the admin's user-page Refresh). Its
exchange accounts (demo OR real money) follow the **test feed** and nothing else:
- **Two feeds, one per account.** Main = `/{venue}_abcd_webhook` (TradingView,
  everyone else). Test = `/{venue}_test_webhook` (`hooks.TEST_WEBHOOK_PATHS`),
  tester-owned accounts ONLY. The API decides the feed (`feed` on
  `GET /engine/{x}/accounts`, from the owner's role); the engine only filters.
  Never both: a venue merges positions by coin + side, so one feed's exit
  would close the other's entry — which is also why a role change to/from
  tester is refused (409 `OPEN_POSITIONS`) while the user holds any position.
- **Its own secret**, engine `BINANCE_ABCD_TEST_WEBHOOK_SECRET` = API
  `ENGINE_TEST_WEBHOOK_SECRET` (mirrored to prod; the deploy copies it into the
  API). Empty, or equal to the main secret, = test feed OFF (403). Neither
  feed's token opens the other's path — a provider holding the test token can
  never move a customer's money.
- **Nothing public, no master rules**: no channel message, no exit batch, no
  Discord; one private summary per signal (`notify.notify_test_feed`,
  `_send_private` — dropped rather than made public with no admin chat). The
  main-account hold-back is skipped. Everything else is prod behaviour on
  purpose (sizing, deposit gate, stack cap, streak sizing, coin on/off incl.
  the kill switch) — that is what a test signal is for. Retries keep the feed;
  the admin's manual close is `feed=None` (reaches any feed).
- `trade_logs.feed` tags every row (Signal Log chip + `?feed=` filter);
  `SignalHealth::health()` counts MAIN only, so test noise never moves the
  banner. A tester gets no Discord Trader role and MAY connect the staff-only
  venues. Admin → Open positions tags test-feed rows and leaves them out of
  the master comparison.
- **Admin → Webhooks** (`/admin/webhooks`, `GET /admin/webhooks`, full admins):
  every path × feed with prod/local URLs to copy, venue on/off and test-feed
  readiness from the engine's `/health` (`webhooks`, `test_feed`), how many
  live/demo accounts receive each, and an alert template with a secret
  PLACEHOLDER — secrets are presence booleans only, never values. The manual
  trade console has a Main / Test feed switch.
- **Paths live in four places**: `hooks.WEBHOOK_PATHS` + `TEST_WEBHOOK_PATHS`,
  the deploy script's `ENGINE_WEBHOOK_PATHS` (nginx — pinned by
  `tests/test_test_feed.py`), and the API's `App\Services\Engine\WebhookPaths`.
  A new path needs `deploy-nginx` or nginx 404s it.

## Sub-master role + the sub-master feed (2026-11-18)

`user_credentials.type = 'submaster'` (UserCredential::SUBMASTER, label
"Sub-master") is a second HOUSE account (Dima's) trading its OWN signals.
- **A third feed, built like the test feed**: `/{venue}_submaster_webhook`
  (`hooks.SUBMASTER_WEBHOOK_PATHS` / `WebhookPaths::SUBMASTER` / the deploy
  script's `ENGINE_WEBHOOK_PATHS`), its own secret
  `BINANCE_ABCD_SUBMASTER_WEBHOOK_SECRET` = API `ENGINE_SUBMASTER_WEBHOOK_SECRET`
  (mirrored; refused when equal to the main or test one). Sub-master accounts
  trade ONLY it, and only they do. `WebhookPaths::feedForRole` is the ONE
  role → feed rule (engine account list, manual console, Open positions,
  Webhooks, FeedAudit); `hooks.PRIVATE_FEEDS` = test + submaster.
- **Private**: admin Telegram only (purple banner), no public post, no
  Discord, no main-account hold-back. **Real money**, unlike the test feed:
  its refused closes go to `stuck_exits`, and SignalHealth / the hourly
  failure summary read `TradeLog::REPORTED_FEEDS` (main + submaster).
- **Trader dashboard only** — NOT in `EnsureAdmin::ROLES` / `ADMIN_ROLES` /
  the staff group. Never billed, not a customer (`type = 'user'` keys), own
  streak run (not in `StreakSizing::MASTER_FOLLOWERS`), same coin sizing.
- Role changes into/out of it wait until the user is flat (409
  `OPEN_POSITIONS`, any feed change). `trade_logs.feed` is 16 chars since.
- **Its signals come from QuantLab** (first signal 2026-11-20 04:15 UTC, seven
  "Pixel Alpha Sub-master" rules on lab.nexafamily.com, VWMA Reversion 15m).
  **The ENGINE names every sub-master signal "VWMA Reversion - QuantLab
  (Submaster)"** (`hooks.SUBMASTER_STRATEGY`, owner 2026-12-07), whatever the
  alert's `strategy` says: QuantLab sends the master's own "VWMA-Reversion",
  and from 27 Nov to 7 Dec its closes folded into the master's card (the
  27 Nov plan of renaming QuantLab's alias never happened, and is no longer
  needed). The swap happens in `_handle_webhook` before dispatch, so the pause
  switch, the entry tag, the close and `trade_logs.strategy` all carry it —
  each card's Active/Paused switch acts on its own account only. History
  renamed by migration `2026_12_07_000001`. The page's `all` scope carries
  sub-master trades from `AdminInsights::SUBMASTER_STRATEGIES_SINCE`
  (2026-11-20 04:00 UTC), with a "Sub-master" accounts chip. Its TradingView
  closes before that ("SubMaster-v1", 19–20 Nov) are left OFF the Strategies
  page (owner, 2026-12-07) — never deleted; its own dashboard keeps them.
  **Each QuantLab strategy on it has its own name (since 2026-12-11)**:
  `hooks.submaster_strategy()` looks up the alert's `strategy` in
  `hooks.SUBMASTER_STRATEGIES` (compared by `strategy_key`, lower case with
  spaces/`_`/`-` folded): `ANN Strategy V3` → **"ANN Strategy V3 (QL)"**
  (owner, evening of 2026-12-11; it ran that morning as "ANN Strategy V3 -
  QuantLab (Submaster)", which stays in the map as an alias, and migration
  `2026_12_11_000001` renamed those first rows). A name that already is a
  label is kept; anything else
  (VWMA-Reversion, the console's Manual-Test, none) still gets the VWMA label.
  A new QuantLab strategy on the sub-master gets a line in that map BEFORE its
  rules are switched on, or it shares VWMA's card and pause switch.
  `ICT Asia - QuantLab` → **"ICT Asia (QL)"** since 2026-12-21 (Dima): 3 QuantLab
  rules `ICT Asia Sandbox {EGLD,IOTX,COTI}USDT.P 15m - Pixel Alpha Sub-master`
  (long only, weekends off, one trade a day, 20×, futures prices), Binance only;
  the 3 asset rows are sub-master only, LONG, one entry (~$5 margin per $1,000).
  **IOTX stopped on 2026-12-24 at ~10:00 UTC (owner)**: it was flat (last EXIT_LONG = Signal Log 2452),
  its QuantLab rule is PAUSED (backup `live_alerts.json.20261224-before-ict-iotx-submaster-pause`) and
  asset #22 IOTXUSDT is turned OFF (`asset_changes` #67). ICT runs on EGLD + COTI only.
  **IOTX back ON the same day at ~13:20 UTC (owner)**: the stop came from Nexa's strategy page, which adds
  Bybit to Binance (IOTX ICT: Binance +$39.63 QuantLab / +$68.34 TradingView, Bybit −$77 / −$79). Pixel
  Alpha trades Binance only. Asset #22 re-enabled (`asset_changes` #68 or next), QuantLab rule RUNNING again
  (backup `live_alerts.json.20261224-before-ict-iotx-submaster-resume`). ICT runs on EGLD, IOTX and COTI.
  **Same day the master + customers were narrowed to RENDER only**: every other
  Binance coin is `feeds ["submaster"]` and the Bybit / MEXC rows are off. A
  coin both sub-master strategies trade shares ONE position (coin + side), so a
  second strategy never goes on a coin another already trades (why ATOM was
  left out of ICT). `ATR Reversion V1 - QuantLab` → **"ATR Reversion V1 (QL)"**
  since 2026-12-22 (owner): 1 QuantLab rule `ATR Reversion V1 AAVEUSDT.P 15m -
  Pixel Alpha Sub-master` (vwap_deviation, the plateau setting 1.75 / 400 / 30 / 5,
  long only, up to 3 entries, 5x), asset #24 AAVEUSDT sub-master only, base 1.1,
  max 3.3 (~$100 an entry, ~$20 margin, per $1,000). It FAILED its one locked-year
  test (−$8.67 per $100 after costs) and runs on the owner's decision; test
  EXIT_LONG = Signal Log 2380. The API
  needs nothing: AdminInsights groups sub-master closes by their stored name.
  - **ANN Strategy V3 on the sub-master (2026-12-11, owner: "still deploy",
    real money):** 4 QuantLab rules on lab.nexafamily.com, `ANN Strategy V3
    {BTC,ETH,BNB,RUNE}USDT.P 15m - Pixel Alpha Sub-master` (Binance futures
    prices, 25x, alias `ANN Strategy V3`), same params as Nexa's `- Nexa Main`
    V3 rules: BTC long only, bounce 9 %; ETH + BNB long only, 10 %; RUNE both
    sides, 18 %; volume check 1×. The 4 coins stay open to every feed and keep
    their usual sizes. On Nexa staging V3 had not passed the deploy criteria
    yet (28–34 trades per coin, ETH and RUNE in loss, mostly on the old settings).
  - **Replaced by ANN Strategy (Original) on 2026-12-22 ~12:22 UTC (owner)**, after Original beat
    V3 on Nexa staging, 25 Nov – 22 Dec on Binance, after fees (+$82.68 vs −$94.86). The 4 V3 rules
    are PAUSED, not deleted; their one real open trade (BNB long) was closed first (Signal Log 2389,
    −$0.73). 4 new rules `ANN Strategy (Original) {BTC,ETH,BNB,RUNE}USDT.P 15m - Pixel Alpha
    Sub-master` (`ann_v2_original`, anchor 1D, BOTH sides, futures prices, 25x, alias `ANN Strategy
    (Original)`, secret via `secret_source` = the V3 BTC rule) → engine label **"ANN Strategy
    Original (QL)"** (`SUBMASTER_ANN_ORIGINAL_STRATEGY`, engine `1f97918`). The 4 asset rows were
    already side ALL. Test EXIT_LONG = Signal Log 2390 (skipped, nothing held). Backups: engine
    `_backups/20261222_201809`, QuantLab `live_alerts.json.20261222-before-ann-original-submaster`.
    Nexa's tested Original rules read SPOT; this copy reads futures (owner's pick).
  - **Back to V3 on 2026-12-23 ~05:18 UTC, BTC + BNB only (owner).** A per-coin recheck showed
    Original and V3 about tied after fees on these 4 coins (+$71 vs +$67, flat start). Original's 4
    open trades were closed first (Signal Log 2429–2432, +$6.63 together), then the 4 Original rules
    PAUSED and only `ANN Strategy V3 {BTC,BNB}USDT.P 15m - Pixel Alpha Sub-master` re-armed. V3 ETH +
    RUNE stay PAUSED. On arming, V3 sent its latest signals: BNB EXIT_LONG (2433, skipped) and a BTC BUY
    (2434, filled 0.005), so the sub-master holds a V3 BTC long from the start. Label "ANN Strategy V3
    (QL)", no engine change. QuantLab backup `live_alerts.json.20261223-before-v3-btc-bnb-submaster`.
    The RUNE asset row still allows the sub-master feed, but no sub-master rule sends it.
  - **ETH back ON on 2026-12-28 07:52 UTC (owner, Dima asked)**: `ANN Strategy V3 ETHUSDT.P 15m - Pixel Alpha
    Sub-master` re-armed, same settings, flat, nothing sent on arming. V3 runs on BTC, BNB and ETH; RUNE stays
    PAUSED. QuantLab backup `live_alerts.json.20261228-before-v3-eth-submaster-resume`.
- **VWMA Reversion on the sub-master is SHUT DOWN (2026-12-29 16:26 UTC, Dima + owner: only losing).** Three
  switches: the strategy card is Paused (since 14:02 UTC), its 7 QuantLab rules are PAUSED (backup
  `live_alerts.json.20261229-before-vwma-submaster-pause`), and assets LTC #5, QNT #10, SANTOS #11, DEXE #18,
  ATOM #19, ASR #20 are off (`asset_changes` #69–74, backup `/root/assets-20261229-before-vwma-submaster-pause.json`).
  RENDER #7 stays ON: the master + customers trade it. The account was flat on all 7. ANN V3, ICT and ATR V1 still run.
- **The Grok connector knows it** (2026-12-08): `who=submaster` (closed
  trades, accounts, users — `Props::WHO`; `who=staff` excludes it,
  `Props::NOT_STAFF`), `feed=submaster` on the signal tools, a `submaster`
  column in asset_performance, and GuideTools' sub-master / strategy words. A
  new house role joins those the same way.

## High-risk alerts (2026-11-18)

`App\Services\Alerts\RiskAlerts` is the ONE way a serious failure is told:
a `risk_alerts` row (Overview → Needs attention, red, until a full admin
presses "Mark resolved"; `attention.risk_alerts`, hidden from
collaborators), an email to **`TRADE_ALERT_EMAILS`** (`RiskAlertNotice`,
EmailCatalogue `risk-alert`; the user asked for christian@feature-digital.com
+ napaychristianpaolo@gmail.com), and Telegram only for what the engine did
not already post (engine `POST /admin/risk-alert`, `_send_private`). One
open row per kind + key; repeats count `occurrences` and re-email at most
hourly. Kinds and where they are raised:
- `feed_breach` — **`FeedAudit`** on every `POST /engine/{x}/trade-logs`:
  each FILLED ENTRY account's owner role vs the row's feed, read here, never
  trusted from the engine. Writes `trade_logs.breach` (the Signal Log's
  proof). Exits are never judged (a manual close may reach any feed).
- `exit_stuck` (listed only; `TradeAlerts::exitStuck` keeps its own email),
  `kill_switch` (KillSwitch trip), `key_refused` (master/sub-master key
  turning blocked in `keyStatus`; closes itself when ok again),
  `assets_unavailable` (a rejected row with that reason, not the test feed),
  `payment_problem` (a live card charge no invoice could use) and
  `payment_reversed` (a card refund or dispute): these two email the notice
  `team-payment-problem` (critical; default the TEAM list, so Dima is on it),
  not `TRADE_ALERT_EMAILS` (`RiskAlerts::NOTICE`),
  `engine_down` (`engine:watch`, every 5 min at :01 / :06 since 2026-12-05 —
  every odd minute crowded three jobs into one; its own process, never a
  `Schedule::call`; 2 misses; email only, closes itself; on where
  `ENGINE_HEALTH_WATCH`, default production).
A new serious failure = a new kind here, never a second mailer.

## Developer error bot — @errorpixel_bot (2026-11-22)

Christian's request: trading problems in ONE private Telegram DM, with
one-tap fixes, and later an AI agent on his PC preparing code fixes as PRs.
A SEPARATE bot from the engine's (its token can never reach Voltrax Trades or
the admin group). API: `App\Services\DevBot\*`, table `dev_bot_actions`.
- **What it sends**: every signal outcome `SignalHealth` calls a PROBLEM
  (main, sub-master and test feeds), once per (venue, feed, coin, reason) per
  hour; normal outcomes never. Every NEW `RiskAlerts` row (repeats only
  count). Read in a `terminating` callback of `POST /engine/{x}/trade-logs`,
  so the engine never waits on Telegram, Binance or its own size check.
- **Missing coin (Binance, entry) = size buttons** (`CoinSuggestion`): $5 /
  $10 / $15 = MARGIN per entry for a $1,000 account (Binance's "Cost") at the
  ALERT's leverage (25× if none) or the coin's Binance max if lower (engine `/admin/size-check`, base 1 →
  each account's entry multiple, the engine's math), floored to the step,
  anything under Binance's minimums dropped. Approximate on purpose (owner).
  One open suggestion per coin; later refusals only count. A tap adds the coin
  through **`App\Services\Assets\AssetCreator`** — the ONE create path, shared
  with `AssetController::store` — side from the signal, max = 3 entries,
  leverage stored; history actor "{name} (Telegram)".
- **Leverage above Binance's max is always told** (owner): the coin message
  when the alert asks more than the coin allows, and any entry carrying
  `leverage_refused`, naming the max and whether the asked number came from
  the alert's JSON or the coin's own `assets.leverage` (which wins).
- **Two gates on `POST /api/devbot/telegram`** (a tap changes real money):
  Telegram's `X-Telegram-Bot-Api-Secret-Token` = `DEV_BOT_WEBHOOK_SECRET`
  (none configured = shut, 403), and the tapper's Telegram id =
  `DEV_BOT_CHAT_ID` (a DM's chat id IS the user id). A row is answered once
  (locked, must be open). Always 200 otherwise, or Telegram re-delivers.
- Config `DEV_BOT_TOKEN` / `DEV_BOT_CHAT_ID` / `DEV_BOT_WEBHOOK_SECRET`:
  box-local, NOT mirrored (a local box must never DM), pinned empty in
  phpunit. Register with `php artisan devbot:webhook` (`--info`, `--delete`).
- **The PC agent (`dev-agent/`, 2026-11-22)** — a fourth codebase in this
  repo (Python stdlib, `dev-agent/README.md`). Jobs: a tap on "🤖 Investigate
  on my PC" under any problem message, or any text the owner types to the bot
  (`dev_bot_jobs`, `DevBotJobs`). The PC POLLS `POST /api/devbot/agent/claim`
  (key `DEV_BOT_AGENT_KEY` = `DEV_AGENT_KEY`, box-local) — it dials out, so no
  cloud-ide tunnel. Per job: fresh worktrees on `devbot/job-<id>` from main
  (node_modules / vendor junctioned, the API worktree's .env holds APP_KEY
  only), `claude -p` on the SUBSCRIPTION (API key env stripped) with the
  read-only `pixel` MCP connector and a tool allow-list (no push / deploy /
  ssh / curl / .env reads). Then: refuse to push anything containing
  `GET /devbot/agent/private-strings` (names, emails, customers' account
  names — both repos are PUBLIC), refuse while local main is ahead of GitHub,
  else push + `gh pr create` (or a pre-filled compare link without gh). The
  summary (private, may name people) goes to the DM only; only github.com
  links are relayed. Never auto-merge; deploy only on the owner's two taps.
- **Engine errors (2026-11-23):** `notify.notify_error` (poller crash, rate limit /
  ban, billing or recaps off) also `forward_dev_alert`s to `POST
  /engine/{x}/dev-alert` in a daemon thread (`BINANCE_ABCD_DEV_ALERTS`, default
  on, off in conftest) → `DevBotReporter::engineAlert`, kind `engine`, hourly per
  context, Investigate via the `dx:` cache. The admin group still gets them all.
- **All errors, not just coins (owner, 2026-11-22).** Every exception Laravel
  reports (`bootstrap/app.php` → `DevBotReporter::exception`, once an hour per
  class + file + line, with Investigate), every scheduled task ending non-zero
  (`ScheduledTaskFinished` listener), signal problems, new RiskAlerts.
- **`/status` = `App\Services\DevBot\SystemStatus`**: engine (+ pollers 4/5/6
  by venue, retry queue, rate limit), scheduler heartbeat (`Schedule::call`
  every minute → cache `scheduler:heartbeat`), the CUSTOMERS' TRON network
  watcher (`TronGateway::lastScanAt` / stalled, unmatched, disputes), Stripe's
  last webhook, invoicing (engine `monthly_invoices` + unpaid/overdue), the
  database queue (stuck > 10 min, failed_jobs), open RiskAlerts, disk, the PC
  agent. Server-side only (works with the PC off). A short typed question with
  a status word gets the report + "Ask my PC agent instead".
- **Watchdog `devbot:watch`** (`4-59/5`): the same checks, a DM only on a
  CHANGE (first sight reports a problem, never health). The scheduler cannot
  report its own death, so the PC agent's polls run the `scheduler` check
  (`DevBotJobs::claim`, once a minute) through php-fpm.
- **Admin → Error Bot** (`/admin/error-bot`, `pages/admin/AdminErrorBot.tsx`,
  `components/admin/errorbot/`, `AdminDevBotController`, full admins only,
  2026-11-23): the /status checks, per-kind switches + mute 1/8/24 h
  (`dev_bot_settings`, `DevBotSetting::KINDS` / `allows()` — every message the
  bot speaks FIRST checks it; replies, job results and button answers never
  do; an unreadable row = allowed, an alarm must not go quiet by accident),
  the PC agent's pause (claim returns no job; it still checks in), a test DM,
  jobs (cancel queued / run again finished, a deploy re-run confirmed as
  danger) and the buttons' history. A new kind of first-spoken message = a
  KINDS entry + an `allows()` check.
- **It asks before it starts and before it fixes (2027-01-01, owner):**
  `auto_investigate` is OFF by default (a migration switched it off), so a new
  error shows the Investigate button. An investigation has no edit / commit
  tools (`INVESTIGATE_TOOLS`); its verdict may carry a `plan`, sent as
  `proposal {plan, warning, folders}` → "🔧 Fix it / Not now" (`fx:{job}:go|no`,
  `DevBotJobs::fixTap`) → one `fix` job (`context.kind = fix`), the only kind
  that may write code. `warning` = uncommitted / unpushed work on the PC;
  changed since the tap → it asks again. Typed requests work the same way.
- **Auto-investigate + memory (2026-11-23, owner; only when switched on):** a problem message (signal,
  server error, engine error, watchdog down) starts a job BY ITSELF through
  `DevBotJobs::autoInvestigate($kind, $buttonKey, $make)`: switch
  `dev_bot_settings.auto_investigate` (default off, off while paused), the same
  KIND once per 7 days (`signalKind` = venue:feed:coin:reason, `exc:{sig}`,
  `watch:{key}`), ≤ 10 per UTC day, and it takes the Investigate button's key so
  a tap cannot start a second job; the message says so instead of showing the
  button. Missing coins are never auto-investigated (they have buttons).
  **Memory** = `dev_bot_memories` (server-side ON PURPOSE: visible/editable on
  Admin → Error Bot, survives moving the agent off the PC, "Download .md" for a
  file copy). The claim hands the agent its 60 newest notes; its verdict may
  carry `memory {title, body, replaces_id}`; `finish` saves it with the job's
  `signature`. Private: never in a PR (the push guard still applies).
- **Deploy after a merge**: the PC agent tracks the PRs it opened (polls
  GitHub every 5 min, anonymous 60/h or the `gh` token) → `POST
  /devbot/agent/merged` → targets from the changed paths
  (`DevBotJobs::deployTargets`: api repo → api; trading-flask → engine;
  pixel-telegram → telegram; src/public/package/vite → website; tests and
  .md alone → nothing) → "🚀 Deploy" → "✅ Yes, deploy now" → a `deploy` job.
  Typing "deploy" offers website + API the same way. The PC runs it with the
  normal script (`full`, or backup → deploy-x → verify; engine/telegram add
  their deploy + verify), after refusing any repo with tracked changes or
  untracked files that would ship, not on main, or that cannot
  `pull --ff-only`. It reports the backup path and the RESULT lines.

## Signal delivery proof (2026-10-25)

TradingView gives up on a webhook after ~3 s and marks the alert "failed —
timed out" even when it still arrives: on 24 Oct the 14:15 UTC LTC buy fired
at :01, reached nginx at :09 and filled five accounts. Our box was idle
(engine answered in ms), so the time was lost BEFORE us — TradingView's
sender or the Cloudflare hop. The Signal Log now proves each case:
- **Engine** stamps `received_at` first thing in `_handle_webhook`, `ack_ms`
  up to the dispatch hand-off, and reads the alert's optional `sent_at`
  (`{{timenow}}`, or epoch s/ms; unreadable = null, never a 400). Every
  trade-logs POST of the job carries them; retries carry none.
- **API** (`App\Services\Admin\SignalDelivery`) parses them OUTSIDE
  `validate()` — a bad timing value is dropped, never a 422 that loses the
  row — and derives `trade_logs.transit_ms` at ms precision. Rows carry
  `delivery {sent_at, received_at, transit_ms, ack_ms, slow}`;
  `?delivery=slow` = transit + ack > `SLOW_MS` (3000).
- **"Slow" is a hint, not a verdict**: TradingView's alert time is when it
  FIRED, and it sometimes queues an alert for seconds and still says
  delivered (the 14:30 one that day: 10 s, "delivered"). The UI says "may
  show as failed", never "failed".
- `sent_at` only exists once the owner adds `"sent_at": "{{timenow}}"` to
  each alert (to-do `tradingview-alerts-sent-at`; the Webhooks template has it).
- **nginx** writes `/var/log/nginx/webhooks.log` (`webhook_timing`, conf.d
  `webhook-timing.conf`) for the webhook paths: `rt` (from nginx's first
  byte), `urt` (engine), `cf_ray` and `via` (`$realip_remote_addr` — a
  Cloudflare edge, or TradingView direct). Large `rt` with tiny `urt` = slow
  upload into nginx; small `rt` on a late arrival = lost before the box.
- **QuantLab no longer posts here (2026-11-13).** Its 8 rules (VWMA LTC /
  RENDER / QNT / SANTOS, ANN BTC / ETH / BNB / RUNE) now post to Nexa
  staging's `/binance_quantlab_webhook` (Dannel 1, demo); the 8 rules that
  posted to `/binance_test_webhook` are PAUSED on lab.nexafamily.com (kept as
  the undo, not deleted). The QuantLab tester account `aaaaaaaa` (Binance #6)
  was disconnected the same day after its open ANN shorts were closed; its
  trades stay here and were COPIED to Dannel 1 (259 rows). Do not point a
  QuantLab rule back at Pixel Alpha without the owner. The test feed itself
  stays (manual console, other testers); the compare view below simply has
  no new QuantLab rows from that day.
- **TradingView vs QuantLab** (2026-10-26, Signal Log `?view=compare`,
  `App\Services\Admin\FeedComparison`): TradingView is the MAIN feed,
  QuantLab the TEST feed (its own webhook + secret, tester accounts only), so
  the feed IS the source. Pairs = same exchange + action + coin, arrivals
  ≤ 120 s apart, closest first, each row once; only coins BOTH feeds sent in
  the window are compared (the rest counted, never listed as "missed").
  Arrival is `received_at` — the engine's clock for both, so no clock
  agreement is needed; `sent_at` (QuantLab now sends it too) splits
  "decided" from "on the way". Prices compare the master's fill with the
  tester's, real money only. `sent_at` / `received_at` are DATETIME(3) since
  that day (`MillisecondDateTime` cast — the built-in `datetime` cast drops
  the fraction); older rows have whole seconds.

## Execution quality + bot settings (2026-12-13)

The user: "order speed over time + slippage estimation for coins", read only.
- **Admin → Execution quality** (`/admin/execution`, full admins only, NOT in
  `collaboratorMayOpen`; `GET /admin/execution` →
  `App\Services\Admin\ExecutionQuality`, cached 300 s). Slippage is in
  basis points, **positive = worse for us** (paid more on a buy, got less on
  a sale), against three references: the alert's `price`, the market on
  arrival (mid of `arrival_bid/ask`) and the master's fill on the same
  signal (customers only). `move_before_bps` = how far the market had gone
  before the alert reached us (TradingView's delay, not ours).
- **Fills come from `exchange_fee_receipts` (kind fill), never the engine's
  details**: they carry no order id, so a fill belongs to a signal by
  exchange + uni_id + coin key + order side, landing in
  `[received_at − 2 s, received_at + 120 s]` (`owningSignal`: latest signal
  received ≤ fill time). Real money only (demo 0, not sandbox, not
  `SBXINV-`), retries left out, the test feed never; **every real-money
  feed by default (main + sub-master, since 13 Dec 2026, the user: "include
  submaster as everything")**, with `groups` = master / sub-master /
  customers side by side. The sub-master trades its own signals alone, so
  each record carries `line` (accounts on its signal) and `by_place` +
  `last_fill_ms` read only `line ≥ 2`. **QuantLab's alerts (the sub-master's) carry no `price`** (all 272 from 30 Nov to 13 Dec), so its group and account read `slip_signal_bps` null: the card and the note fall back to the market on arrival (`slip_arrival_bps`, quotes since 13 Dec), never print a bare "not measured". The scope filter (master / customers) is applied AFTER the
  master yardstick and place in line are computed, so a customer's gap is
  always against the master. Window ≤ 92 days, not before 2026-10-25
  (`FIRST_DAY`). Receipts land with the past-positions poll, so a signal
  shows up minutes later.
- **Signal Log rows carry `execution`** (`ExecutionQuality::forSignalLog`,
  best-effort: an exception is reported and the row gets null, the log
  always loads): the "Price" box under Delivery and each account's fill
  line (`ExecutionProof.tsx`).
- **The engine notes Binance's price on arrival** (`arrival_quote.py`,
  `BINANCE_ABCD_ARRIVAL_QUOTE`, default on, off in conftest): a public
  `bookTicker` read on its OWN 4-thread pool, started after the duplicate
  check, skipped during rate-limit backoff, Binance only. **It must never
  sit on the order path**: the trade-logs POST waits for it through
  `future.add_done_callback` → the account pool, never a blocking
  `.result()` in the job. Stored as `trade_logs.arrival_bid / arrival_ask /
  arrival_quote_ms`, parsed outside `validate()` like the delivery fields.
- **Admin → Bot Engine → Settings** (`EngineSettingsCard`): engine
  `GET /admin/settings` (`settings_view.py`, X-Admin-Secret) → API
  `GET /admin/engine/settings` (`App\Services\Admin\EngineSettings`,
  3 s timeout, `reachable: false` when silent). **A credential is `unit:
  'set'` with a boolean, never its value** (a test asserts no secret
  appears). `checks()` = where the website and the bot disagree (min
  deposit, taker fee rates, a venue open to customers but not traded,
  admin secret falling back, feed readiness, admin chat, recap timezone,
  retries, pollers, engine secret); a key an older engine does not send
  raises nothing. **A new engine setting that the API also holds gets a
  line in `settings_view` AND a check here.** Read only, by decision.
- **The page opens on an Overview (`?view=overview`, default; `?view=details`
  = the tables).** The user: "understand everything visually".
  `components/admin/execution/overview/`, plain-word helpers in
  `lib/execution.ts`. On these charts WORSE is up and red. The payload carries:
  - `split`: total = before arrival + ours, per fill, size-weighted, only fills
    with an arrival quote (13 Dec 2026 on).
  - `speed_buckets`, plus `weekly` (Mon–Sun UTC, empty weeks kept).
  - `by_account`: master first, each customer's gap and `cost_gap_usd`.
  - `summary.first_order_ms` / `last_order_ms`.

  `getExecution` in `services/admin.ts` copies fields BY NAME, so a new key
  must be added there too. Cache key `execution-quality:v5`; bump it when the
  shape changes, or a cached old payload is served for 5 minutes.
- **Tabs that work from every fill (2026-12-15, the user: "3d diagram or
  monte carlo… multi tab, pagination"):** the payload carries `fills` (every
  (signal, account) record, `hour` / `weekday` UTC decided server-side) and
  the browser works out Speed vs price (`?view=speed`), Heatmap, Forecast and
  Every fill (`components/admin/execution/tabs/`, math in
  `lib/executionFills.ts` + `lib/executionForecast.ts`). `?vs=arrival`
  switches every tab to "our own part". Rules: the speed trend is called a
  link only when |slope| ≥ 2 standard errors on ≥ 30 fills. The "what if
  faster" dollars ALWAYS follow the slider (the user, same day: showing $0
  read as a broken slider), with a "likely" range = slope ± 2 SE; they are
  green only when the link is clear, grey otherwise, and the card says the
  range runs through $0 (a correlation, which the card also says).
  **Days with no price to compare with are missing data, not $0 days**
  (same day): per-day and per-month totals (Forecast, "about per month")
  count from `measuredFrom()` — the first measurable fill, when fills before
  it could not be measured (arrival quotes start 13 Dec; sub-master alerts
  have no price) — and `MeasuredNote` says "N of M fills can be measured".
  Under `THIN_SHARE` (25 %) on "Our own part" it turns amber with a
  "Use “Against the alert”" button (`thinBasis()`); it goes away by itself
  as arrival quotes accumulate.
  The coin picker is `ExecutionQuality::coinList`: never narrowed by the
  coin, type or side filters, or picking one coin hides the rest.
  The forecast is a SEEDED day-level bootstrap of the days in view,
  quiet days as $0, so a reload draws the same picture. The signal basis
  falls back per fill to the market on arrival (QuantLab alerts carry no
  price). A 3D surface was offered and replaced by the heatmap (readable on
  a phone). The filter panel folds into one line (`FilterPanel fold`), and
  "Who" replaced Accounts + Signals while keeping `scope` + `feed` in the
  URL. `lib/paginate.ts` + `components/ui/Pagination.tsx` are reusable.
- **Weekly note:** `execution:weekly-note` runs Mondays 09:19 Manila
  (01:19 UTC), over the last whole Mon–Sun UTC week, compared with the week
  before. It goes to the admin group through `EngineCache::teamReport` (📊,
  `_send_private`); a week with no fills sends nothing. `--dry-run` prints the
  note, and `--from` / `--to` pick another week. One line per group, and
  `verdict()` against the 4 weeks before: "⚠️ Worse than usual" (≥ 3 bp AND
  ≥ 1.5×), "⚠️ Slower than usual" (≥ 150 ms AND ≥ 1.5×), else "A normal
  week"; < 20 fills in those weeks = no verdict.

## Security hardening (2026-10-07 audit)

A read-only audit of the three codebases (Christian's "most sensitive parts"
task; the report lives in the gitignored `.claude/audits/`, never commit it)
produced one fix per finding, one commit each in the repo it touched. The
rules that came out of it:

- **Paused for non-payment stays paused.** `POST /exchange/{x}` refuses
  `INVOICE_OVERDUE` while the user has any unpaid invoice past due
  (`Invoice::unpaidPastDue` + `Invoice::blockingFor`: pending past its date,
  or `overdue`/`failed`, fee > 0; the master and `SBXINV-` rows exempt exactly
  as `OverdueEnforcer` exempts them) — on ANY venue, because owing on Binance
  is no reason to start on MEXC. The connect wizard keeps that error on the
  review step with a "View invoice" link. `InvoiceService::settle` re-enables
  the account only when billing paused it and no other invoice on it is still owed, and through the
  invoice's OWN venue model: ids repeat across `{x}_accounts`, so a MEXC
  invoice must never flip Binance account #N. `OverdueEnforcer`, the nightly
  suspended-owner sweep and `exchange:disconnect-blocked-keys` walk
  `ExchangeSchema::supported()` the same way.
- **Suspension ends sessions now.** Suspend / reject delete the user's
  tokens; `account.active` (`EnsureAccountActive` → 403 `ACCOUNT_SUSPENDED`)
  guards every signed-in route except `/auth/logout`; Sanctum tokens expire
  after 30 days (`SANCTUM_TOKEN_EXPIRATION_MINUTES`, pruned nightly). The SPA
  (`services/api.ts` `endSession`) clears the session and reloads
  `/auth?reason=expired|suspended` on a 401 or that 403 for any request that
  carried a token — sign-out excepted — and `/auth` says why, once.
- **Changing your email needs your password and a code.** The new address
  goes to `user_credentials.pending_email` and receives the 6-digit code; the
  old address stays live until the code is entered (Settings → Account info,
  `PendingEmailStrip`), so a typo cannot lock the owner out and a stolen token
  cannot cut them off. `PASSWORD_REQUIRED` / `INVALID_PASSWORD` /
  `NO_PASSWORD` (Discord-only: set one first) / 409 `RESEND_TOO_SOON`; success
  swaps the address, revokes every OTHER session and sends no team notice;
  `EMAIL_TAKEN` at verify drops the change; `DELETE /user/email/pending`
  cancels it. No notice goes to the OLD address yet — a new template, owner's
  wording.
- **Auth throttles are per ACCOUNT as well as per IP**
  (`AppServiceProvider::configureRateLimiting`: login 10/min per IP + 5/min
  per email, forgot 3 + 2, reset 10 + 10, register 5). `forgot` has a 60 s
  per-account cooldown counted from the last mail (`reset_code_sent_at`), and
  a reissue inside a live window inherits both the attempts spent AND the
  window's expiry — five guesses per 15 minutes per account whatever the IP,
  and the owner is always back in once the window runs out (extending the
  window on every reissue would let an attacker keep a victim locked out).
  Login answers one `INVALID_CREDENTIALS` for an unknown email and a wrong
  password alike (a dummy `Hash::check` keeps the timing equal);
  `DISCORD_ONLY` stays, because that account has no password to check.
- **The Database console masks `secret_key` by column name on every table**
  and partial-masks `api_key` on every venue in `ExchangeSchema`; fully masked
  columns are excluded from the row search (a prefix search could confirm a
  secret one character at a time), and a round-tripped mask is refused on write.
- **The engine binds loopback and `/admin/*` has its own secret.**
  `BINANCE_ABCD_BIND_HOST` (default 127.0.0.1 — nginx, the API pings and the
  reporter all use loopback), no CORS (nothing in a browser calls it).
  `X-Admin-Secret` = `BINANCE_ABCD_ADMIN_SECRET`, header only (`?secret=` is
  refused), falling back to the webhook secret with one startup warning; the
  API reads the same value as `ENGINE_ADMIN_SECRET` (`EngineCache::adminSecret()`,
  same fallback, so either half rolls out first). Both are BOX-local like
  `ENGINE_SECRET`: written by the deploy script, never mirrored. The webhook
  refuses a symbol outside `^[A-Z0-9_]{2,20}$` (it is interpolated unencoded
  into signed query strings) and treats a non-finite or non-positive price as
  absent. Engine logs never carry a raw engine-API body (the accounts payload
  holds every key): status, size and the error fields only; pixel-telegram
  scrubs its bot token like `notify.py`.
- **TRON manual attribution** refuses `NETWORK_MISMATCH` against the invoice
  owner's network (`tronNetworkFor`) and needs `accept_amount: true` outside
  the matcher's band (`TronIntentService::bandFor`, the ONE tolerance
  definition) — a confirm step on Admin → Crypto Transfers, since manual
  attribution exists for short, late and over payments — and writes its own
  audit row (`TronWatcher::attributionEventId`, `secondary_status =
  amount_mismatch`) instead of colliding with the unmatched one. The TronGrid
  query carries `contract_address`, so a fake-token flood cannot eat the page
  budget; a run that exhausts it without passing the overlap window is logged
  and stamped (`budget_exhausted_at` per network on the admin listing). An
  open intent whose figure no longer equals `feeCents()` is superseded
  (`open_units` released) and re-minted, so an edited invoice cannot settle at
  the old amount.
- **On the box, the engine and pixel-telegram run as `pixelalpha`, never root
  and never www-data** (`DEPLOY` `SERVICE_USER`). Their trees are root-owned
  and read-only, `.env` is `root:pixelalpha 640`, and the ONLY writable
  directories are `engine/out` and `telegram/state` — `ENGINE_WRITABLE_DIRS` /
  `TELEGRAM_WRITABLE_DIRS`, one tuple that feeds both the chown and the units'
  `ReadWritePaths=` under `ProtectSystem=strict`, so a start failure naming a
  path is fixed by adding it there, never by widening the sandbox. www-data
  keeps exactly two rights: `sudo systemctl restart` of the engine unit and
  reading its journal (the admin Bot Engine page). `_backups/` is root-only
  (the engine tarball carries its `.env`). The script writes env values over
  SFTP (`_upsert_env_line`), never on a command line, and scrubs every
  credential it touches from its own output (`_scrub`); `provision` and
  `verify-tls` fail unless ufw is active, because ufw alone closes 5010 and
  3306. nginx carries nosniff / `X-Frame-Options DENY` / Referrer-Policy /
  Permissions-Policy and a **report-only** CSP (`NGINX_CSP_HEADER`; flip it
  after a browser pass with the console open — see the deploy skill); still
  no HSTS, by decision. Applied by the next `deploy-engine`,
  `deploy-telegram` and `verify-tls`.
- **Smaller API gates, each its own commit:** `POST /engine/{x}/invoices/monthly`
  accepts only the month that just ended (`MONTH_NOT_PREVIOUS`) unless
  `force: true` — an older month's invoice is born overdue and pauses the
  account that night. Purge has a third server-side gate, `UNINVOICED_TRADES`:
  real-money closed trades in a month later than the account's latest invoice
  (or any, with no invoice) block the hard delete, because a hand-billed
  invoice is computed from them — demo / sandbox / `SBXINV-` rows exempt; the
  consequence is that a real-money account that ever traded is never purged,
  it stays disconnected. Sandbox email previews go only to the caller's own
  address or a `MAIL_PREVIEW_DOMAINS` domain (`RECIPIENT_NOT_ALLOWED`). The
  three position-sync endpoints file rows under the account's OWNER
  (`ownersByApiKey`, trashed rows included) and skip-and-report a key with no
  account row, still answering 200 so the engine does not replay for ever;
  `transactions` and `fees` still take the payload's `uni_id` (follow-up).
  `config/cors.php` names the origins (`CORS_ALLOWED_ORIGINS`, keep more than
  one entry — php-cors echoes a lone origin unconditionally) instead of the
  framework's `*`.
- `phpunit.xml` pins `TRON_PUBLIC=false` and `PAYMENTS_DEFAULT_PROVIDER=coinsbuy`
  so a developer's `.env` cannot leak into the suite.
- **Dependencies:** `npm audit` is clean (react-router, nanoid, source-map-js,
  postcss bumped); the API runs guzzle 8 / framework 13.35 after a sweep of
  every test file; `trading-flask/requirements.txt` is PINNED to the versions
  the suite runs on — a bump is a deliberate change that runs the suite first.
- **Seen and deliberately left as they are (owner, 2026-10-07):** admins may
  still assign `developer`/`master`, themselves included; Coinsbuy's callback
  (deposit-id precedence, no replay window); the Sandbox invoice wipe; deleting
  or un-paying a paid invoice; the `?secret=` form of the TradingView webhook
  and plain HTTP on the bare IP; `target_uni_ids` on the public webhook; root
  SSH with a password. They are named in the report so the next audit does
  not raise them as new.

## Trader dashboard audit (2026-12-19)

An audit of every trader page and every API route a trader can call (plan:
`~/.claude/plans/aaudit-the-user-dashboard-delegated-swing-of-426164c9-ff10-4405-bb3f-21fd52058c86.md`,
four phases). No IDOR, injection or role hole was found. The rules it added:

- **Every `throttle:` in `routes/api.php` carries its own name or prefix.**
  A plain `throttle:N,1` keys on the user alone (the IP for a guest), so all
  of one caller's numeric throttles SHARE ONE COUNTER: the pay sheet's poll
  used up the claim route's ten, and the home page's public calls used up
  Discord sign-in's five. Write `throttle:N,M,prefix`, or a named limiter:
  `TraderRateLimitTest::test_no_route_shares_a_throttle_counter_by_accident`
  walks the route table and fails on a bare one (admin routes included).
  There is deliberately NO global API limiter (the engine, the webhooks and
  the PC agent share the `api` group).
- **Signed-in writes are limited per user**
  (`AppServiceProvider::configureTraderLimiting`): `trader-password` (5/min +
  20/h, on every route that checks the CURRENT password: change-password, the
  profile's email change, Discord link), `exchange-connect` (6/min, 20/day),
  `profile-image`, `trader-write` (60/min). A new trader write route gets one.
- **Code emails have a ceiling over the 60 s cooldown**
  (`App\Services\Auth\MailSendCap`: 5/hour and 10/day per account AND per
  recipient; 429 `SEND_LIMIT`; forgot-password stays a silent 200).
  **Past the cap a RESET mail slows, it never stops:** one per code window
  (15 min) while no code is live. Anyone can name any address on
  forgot-password, so a cap that refused would let a stranger lock the owner
  out of resetting for a day (the final review caught this).
- **A name is a name** (`App\Services\Auth\PersonName::rules`, client twin
  `lib/personName.ts`): letters, digits, spaces and `. ' - _`, ≤ 100. An email
  that can reach an unproven address greets with `PersonName::greeting`
  (first word, letters only), never the raw name.
- **Connecting Discord takes the account password** (`current_password` on
  `POST /user/discord/link`, checked before the code is spent). The sign-in
  link step is capped 5 wrong passwords a minute per ACCOUNT, and an
  unverified Discord email never reaches an existing account's password step
  (409 `DISCORD_EMAIL_UNVERIFIED`).
- **A referrer sees a first name and their own commission, nothing else**
  (`ReferralService::memberForReferrer`; the user decided). Never the
  referred person's P&L, fee rates, fees, unpaid status or uni_id; an unpaid
  one reads `inactive`. `member_id` = the tracking row. `ReferralMemberPrivacyTest`
  pins the exact key list: a new field for referrers joins that list on purpose.
- **A TXID claim settles only an invoice that was ASKED about the payment**
  (in `candidate_invoice_ids`). Any other claim on an unplaced payment is
  HELD (`tron_payment_claims.outcome = held`, 202 `CLAIM_HELD`, prompt state
  `under_review`): team email `team-payment-claim-held`, Overview
  `attention.held_claims`, Crypto Transfers `?status=claimed`. An admin's
  attribute / ignore closes it (`TronPaymentClaims::closeHeld`); "Close
  claim" turns it down (audited, `payment.claim_closed`). When the payment
  then settles on ANOTHER invoice through its owner's own TXID, a held claim
  becomes a dispute (`escalateHeld`): two customers, one payment. A claim an
  admin already closed answers `TX_NOT_CLAIMABLE` if pasted again. The user
  decided, accepting that an honest customer who paid without the pay sheet
  waits for a person.
- **Payout wallets are TRC20 only, checked with `TronAddress::isValid`**, at
  most 10 wallets and 10 banks (`PAYOUT_LIMIT`).
- **The trader's position rows carry no `api_key`**; the public track record
  reduces `symbols` / `exclude_symbols` to coins the master traded before the
  cache key (the echo still says what was asked); `Invoice::account()` reads
  the invoice's own venue.
- **"Fee this month so far" is `App\Services\Billing\MonthFeeEstimate`**
  (computeForAccount over the running month), on the trader's dashboard card
  (`commissions {total, rows, estimate, note}`) AND the admin profile. Never
  sum invoices for the running month: none exists until it ends, so it is
  always $0 (the trader card had this until 2026-12-19).
- **The dashboard's high-water mark is each account's own**: Σ per account
  `max(latest hwm_after, balance + unrealized)`, `SBXINV-` invoices left out.
  "Weekly" is 7 UTC days (today and six before), in dollars and in %.
- **A win is P&L > 0, a loss < 0, exactly 0 is neither**, everywhere a ratio
  is worked out: `UserStatsService::tradeRatios`, `lib/strategyStats`,
  `lib/strategyDetail`, `lib/positionFilterStats`, `lib/adminPositionsStats`. `>= 0` made a strategy
  card's win rate sit above the Analytics tile beside it. A close with no
  P&L yet (`realized_pnl` NULL) is sent as null and shown "Result pending".
- **The Positions page's tiles are after fees** (`afterFeeMetrics`, the
  `*_net` twins), like its rows. It has no fee switch, by decision.
- **Coins are grouped and compared by `coinKey`** (LTCUSDT = LTC_USDT) on the
  dashboard's `by_asset`, Asset Performance and the Analytics chips.
- **An invoice says where it stands ONCE, from the API**: `state`
  (`no_fee | paid | overdue | outstanding`), `chargeable`, `below_mark`
  (CLOSED profit that was not charged, never the month's total),
  `realized_rate` / `unrealized_rate` (unrounded, null when no rate applied).
  A $0 month is stored `paid` and is `no_fee` on every screen. `is_overdue`
  is `scopeUnpaidPastDue`'s rule (due date BEHIND today), never
  `due_date->isPast()`. The browser derives none of these
  (`lib/billing.feeShareLabel`, stats by `state`).
- **An invoice's % is `invoices.period_return_pct`** ("Return this month"):
  the account's UTC days of that month added, after fees
  (`App\Services\Billing\InvoiceMonthReturn`), STORED at generation so the
  printed document restates it. `performance_gain` (profit ÷ the mark) is
  deprecated and no longer shown. Older rows: `invoices:backfill-month-return`
  (fills empty values only; to-do `invoices-backfill-month-return`).
- **Prices print with `fmtPrice`**, amounts of money with `fmtMoney`; a bare
  date goes through `formatDateInput` (local midnight, not UTC).
- **The trader's strategy page follows the top-bar exchange pill** and keeps
  its dates in `?since=&until=` (the Analytics card's link carries them).
- **Customer page filters (2026-12-29, 12 fixes):**
  - **One exchange setting per page.** Positions' dropdown IS the top-bar pill
    (`useExchangeFilter`); never a second exchange filter beside it. A page
    the pill cannot change passes `exchangeFilter={false}` to
    `DashboardLayout` (Invoices, invoice detail, Referrals, Settings, Connect).
  - **A pick the exchange in view does not have reads as "All"**, in the
    dropdown AND in the figures. Positions keeps `tab` and `strategy` in the
    URL, a strategy's page keeps `coins` (`strategyPageQuery` carries them
    from Analytics).
  - **A close with no result yet (`realized_pnl` NULL) counts in no ratio**,
    in the API (`tradeRatios`) or the browser (`isPending` in
    `lib/strategyStats`, admin pages included). It still counts as a trade.
    Same day, second round: Analytics (`quality.pending`), Asset Performance,
    Customers vs Master, the user summary and the Sizing tab follow it too.
    Admin trade rows send `realized_pnl: 0` for it WITH `result_pending:
    true`: read the flag, never the 0. Pinned by `PendingResultTest`.
  - **From later than To means the days between them** (`orderedDates` in
    `lib/dateRange`, also inside `rangeFor`'s custom case). The boxes keep
    what was typed (never swap or blank them while someone types) and
    `ui/DateOrderNote` says what is shown, so a hook that returns the ordered
    window hands the boxes the raw values apart (`useSizingFilters().typed`).
  - **Every filter's date box is `ui/DateInput`** (`OpenDateInput` and
    `DateRangeFilter` are built on it), never a bare `<input type="date">`
    whose value comes from the address: the year arrives digit by digit
    (0002, 0020) and the address updates late, so typing emptied the box on
    all nine pages. It holds the typed text while focused and reports only
    finished dates.
  - A trade with no strategy is "Untagged" everywhere (`StrategyBreakdown::key`),
    never "Manual". The mark is explained with `MARK_RULE` only.
  - **Old figures under a new filter are faded with "Updating…"**:
    `useApiData().stale` + `components/ui/Refreshing`.
  - The dashboard's 1W / 1M / 3M are 7 / 30 / 90 whole UTC days ending today
    (`lib/equityRange`), the same days as "Weekly P&L".
  - Open positions carry `strategy` for the trader too (null = none on record).
  - "Nothing to pay" on Invoices comes from `emptyInvoicesText`: it never says
    all is paid while another exchange has an unpaid bill.

## Owner to-do list — Admin → To be Done (`/admin/todo`, 2026-09-21)

**Whenever a feature leaves work only the OWNER can do — register at a third
party, paste a key, run something on prod by hand, or make a product decision —
append an item to `src/lib/adminTodos.ts` in the SAME change.** That page is
where the owner looks; a chat transcript is not. Item shape (`types/adminTodos.ts`):
a stable slug `id` (never renamed once shipped — it is the API's key), the
`feature`, `kind: 'action' | 'decision'`, `title`, `added` (YYYY-MM-DD), `why`
(what stays broken or undecided until it is done), ordered `steps`, the
`envKeys` the steps fill in, and `links`. Rules:
- **Never a secret** — this repo is public. Steps say WHERE a value comes from
  and WHICH env key it goes in, never the value.
- **Items are never marked done in code.** The owner ticks them on the page;
  done-state and the note live in the API's `admin_todo_states` (`GET|PUT
  /admin/todos[/{slug}]`, `AdminTodoController`) so a phone and a laptop agree.
  A `decision` item's note is where the outcome gets written down — read it
  before assuming a decision is still open.
- **Remove an item only when its feature is removed**; a done item stays so the
  note and the date it was settled stay readable. A state row whose slug is
  gone is harmless and simply not rendered.
The list was seeded with the Discord items below and the owner tasks this file
already recorded (TRON Nile wallet / rehearsal / withdrawal-fee measurement,
MEXC funding sign).

## Versions page — Admin → Dashboard → Versions (`/admin?tab=versions`, 2026-10-09)

**Every feature or behaviour change that ships appends an entry to
`src/lib/adminVersions.ts` IN THE SAME CHANGE** — the owner's request, so the
owner and their employer can see what is new and how it works without asking.
Same pattern as the owner to-do list: the page is where they look, a chat
transcript is not. Entry shape (`types/adminVersions.ts`): a stable slug `id`,
`date` (YYYY-MM-DD it went live — the page groups one version per day,
`v2026.10.09`), `kind: 'new' | 'improved' | 'fixed'`, `area` (the owner's word
for where it lives: Billing, Signal Log, Trading assets…), `title`, `summary`,
`howItWorks`, optional `technical`, optional `links`. Rules:
- **`summary` and `howItWorks` are NON-TECHNICAL**: written for the owner's
  employer — plain sentences, a real example with numbers, no endpoint, table,
  class or env-key names. Those go in `technical`, which the page folds under
  "For developers".
- **Never a secret** — this repo is public.
- **Newest first.** Old entries are never rewritten except to correct them; a
  later change to the same feature gets its own entry (the history is the point).
- A purely internal change nobody can see (a refactor, a test) needs no entry;
  anything that changes what a customer, an admin or the bot DOES does.
- Collaborators see this tab too (static text); links to pages they may not
  open (`collaboratorMayOpen`) are hidden for them.
Seeded on 2026-10-09 with the changes from 2026-10-01 on.

## Asset safety rails + "closed outside the bot" (2026-10-14)

Built after the 13 Oct RENDER incident (a customer closed their short by hand
on Binance; the next signal gave that one account a fresh first entry while
everyone else was full, which read as "the bot reopened it").

- **Sizing waits for the close** (`App\Services\Assets\PendingSizing`). Base
  size, max position size and the streak ladder decide how many entries a
  stack may hold: the engine measures an open stack in THIS entry size, so a
  mid-stack change re-measures it (2 × 60 open, base → 120 reads "1 of 3" and
  allows two more of 120). A sizing change saved while the MAIN account holds
  the coin on that venue is stored in `assets.pending_sizing` and goes live
  when that position closes; nothing open → live at once; a venue with no main
  account waits until no account there holds it. On/off, side, kill switch,
  name and image are NEVER delayed. Goes live from `EngineSyncController`
  (positions upsert-delete, positions sync, past-positions sync) and
  `assets:apply-pending` every 2 minutes (even minutes, see the SPREAD note in the API's routes/console.php); the engine only ever reads the live
  columns. Rules that keep it from being undone by accident:
  - **An absent sizing field is UNCHANGED** — `PUT /admin/assets/{id}` takes
    base/max as optional, and `setAssetEnabled` sends neither. Re-posting the
    live sizes would read as "put the old sizes back" and drop the waiting
    change (`cancelled`).
  - **Forms edit the INTENDED sizing** (`lib/assetSizing.ts` `intendedSizing`
    = pending ?? live): the asset form and the streak card open on the waiting
    values, so saving an unrelated field keeps it waiting.
  - Explicit ways out: `POST …/pending-sizing/apply` ("Apply now", confirmed)
    and `DELETE …/pending-sizing` ("Cancel change"), on the card's strip.
  - **`max_increments` (max position SIZE) < `base_size` is refused** (422 on
    the form; the streak tab, which posts no base/max, is not blocked by a
    pre-existing bad pair).
- **Change history** (`asset_changes`, `App\Services\Assets\AssetHistory`,
  `GET /admin/assets/history`): every asset write records from → to, who, when
  — created / updated / waiting / applied / cancelled / deleted / kill_switch
  (the kill switch and an automatic apply are the system, `actor_uni_id`
  NULL). Best-effort writes. Admin → Trading Assets → **Change history** tab
  and a History button on each card. Starts 2026-10-14; nothing earlier exists.
- **Closed by** (`{x}_pastpositions.close_source`: `bot` | `outside` | NULL,
  `App\Services\Positions\CloseSource`, `positions:classify-closes` every 5 (:03, :08, …)
  min, `--days`, `--dry-run`). `bot` = `increments_closed` set (the engine's
  close path) OR an `EXIT_*` trade_logs row within ±15 min naming the owner
  as filled; anything else = `outside` (by hand, own TP/SL, liquidation).
  Judged once, 3+ min after the close, only from the first trade log on;
  sandbox / `SBXINV-` never. An admin's manual close goes through the engine
  and is `bot` — telling it apart would need the engine to mark manual
  closes. Shown admin-only: Trading Positions (chip + "Closed by" filter),
  user detail Positions (chip + filter), Overview → Needs attention
  (`attention.outside_closes`, last 7 days, informational). Left out of
  streak runs; the kill switch is unchanged.

## "Not trading" on a coin (2026-12-21)

The user: "something to know if it is not trading, like it is turned off".
`App\Services\Assets\CoinTradingStatus` (`GET /admin/assets/trading-status
?uni_id=&exchange=`, STAFF group: on/off only, never a size) is the ONE
answer to "can this coin open a trade". Per coin key and venue, the first gate
that stops an entry: no asset row (`not_added`) → the engine does not trade
the venue (`venue_off`, from its /health; unknown = not judged) → `killed` /
`off` → the named user's feed not in "Who trades it" (`feed_only`). A coin
trades when ANY venue in view does; venues = the user's connected exchanges
(or `exchange`). Shown by `components/ui/NotTradingTag` (wording in
`lib/coinTrading`) on Trading Assets cards (`assetRowTrading`, the same gates
from the page's own data), a user's Performance Analytics (chips, coin list,
`CoinsNotTradingStrip`, plus a `CustomerStatus` banner when the bot is not
trading for them at all) and the Strategies filter bar. **A new entry gate
in the engine gets a state here too.** "Not trading" = no NEW trades; exits
still run except on a `venue_off` exchange, and the wording says so.
**The customer's own dashboard has it too (2026-12-22):** `GET
/assets/trading-status` (signed-in trader, own uni_id only) →
`CoinTradingStatus::forTrader` — kill switch folded into `off`, no feed /
`only_feeds` / `killed_reason` / rows (a test asserts it) — shown on the
dashboard's coin cards (`AssetStrip trading`) by `NotTradingTag customer`
with customer words (`customerNotTradingInfo`: Paused / Not on your account
/ No longer traded / Exchange paused). A customer never reads "kill switch"
or "sub-master".

## Binance offer — 15% for accounts opened through our link (2026-10-13)

A customer whose Binance account was CREATED through our referral link
(`ref=HPU7VNUZ`) pays **15% instead of 20% on REALIZED profit** — the
unrealized share is unchanged — from the billing month we confirm the account,
for as long as they trade with us on it. Only new Binance accounts can qualify
(Binance: one account per person, the code is linked at sign-up).
- **One spelling:** `lib/binanceOffer.ts` holds the code, the URL, both rates
  and the offer copy. Every surface (offer page `/binance-offer`, Part 1 of
  `/docs/binance`, later the landing section and the wizard) reads it.
- **`/docs/binance` has two parts** (`lib/binanceGuide.ts` `GUIDE_PARTS`):
  Part 1 creates the account (register with the code → 2FA → KYC → USDT),
  Part 2 is the old connect steps (`CONNECT_STEPS`). Each part numbers its own
  steps — "Part 2, step 6" references stay valid. "I already have Binance"
  folds Part 1 away and is remembered per device.
- **The discount is a mark on the BINANCE ACCOUNT plus one editable partner
  rate — never a user role.** Monthly invoicing, insights and Discord roles
  all key on `type = 'user'`, so a new type would silently stop billing them;
  and "affiliate" already names our own referral system. Billing rule (to
  build): marked account → realized rate = min(user's rate, partner rate) for
  every billing month ending after the confirm date. **Until that ships, an
  admin confirms each customer and sets "Realized fee %" by hand** (to-do
  `binance-offer-confirm-by-hand`). Not yet linked from the landing page or
  the wizard — that waits for the billing half.
- Binance facts (2026-10-13 research): the customer's UID is `uid` on spot
  `GET /api/v3/account` (weight 20, Reading permission — the matching key for
  automation); referees are listed in Referral Pro → My Referrals with no
  referrer API; the entry-tier referral commission lasts 12 months, the
  discount does not. **Binance Link / OMS Toolkit pays only on users with NO
  referral code**, so it and this link can never both pay on one customer
  (decision `binance-link-program`).

## Sign in with Discord + server roles (2026-09-21)

`POST /auth/discord/*` (`DiscordAuthController`), `App\Services\Discord\{DiscordGateway,DiscordRoleSync}`,
frontend `pages/Discord{Start,Callback,Terms}.tsx` + `lib/discordOAuth.ts` +
`components/settings/DiscordCard.tsx`. Hand-rolled OAuth2 (no Socialite): the bot
half needs an HTTP client anyway and the WAMP cacert must apply to every call.
The code is dormant until `DISCORD_CLIENT_ID`/`_SECRET` exist — **the owner
registers the app from Admin → To be Done**; tests fake the gateway
(`tests/Feature/Support/FakeDiscordGateway.php`).
- **Flow.** `/auth` reads `GET /auth/discord/config` (`configured`, `enabled`,
  `authorize_url`) and shows the button only when `enabled`. The SPA mints the
  `state` nonce and keeps it in localStorage (`lib/discordOAuth.ts` — NOT
  sessionStorage, which a phone browser drops when the redirect opens a new
  tab); the callback page strips the query, guards against StrictMode's
  double effect (the code is single-use), consumes the record, and only a
  `state` this browser minted is accepted. **The browser-held nonce IS the CSRF
  defence — there is deliberately no server-side state store** (the API has no
  session; anyone can obtain an issued state). A mismatch is not a dead end:
  "we couldn't confirm this sign-in started here" + a restart button (the
  in-app-browser case). `redirect_uri` is client-sent, checked against the
  `DISCORD_REDIRECT_URIS` allow-list (prod AND localhost:5173, so a local SPA on
  the prod API round-trips) and echoed into the token exchange.
- **Three outcomes from the callback**: known `discord_id` → login (suspended →
  403); email already registered → `password_required` (a 15-min encrypted
  Cache token, ≤5 wrong guesses, login's throttle) — **never auto-linked, verified
  flag or not**: `register()` marks every address verified unchecked and the
  profile lets anyone change theirs, so an attacker registered as your email
  would capture your Discord login and the exchange keys you paste next; the
  account's password is the proof. New → `terms_required`: the row is created
  only after `POST /auth/discord/complete` (Terms mandatory, `?ref=` recalled
  from `lib/referral.ts`, `status = pending` like everyone), `password = NULL`.
- **Discord-only accounts.** `user_credentials.password` is nullable;
  `hasPassword()` drives `DISCORD_ONLY` on password login, `NO_PASSWORD` on
  change-password and on unlink (Discord would be the only way in), and
  `POST /user/password/set` (once, while NULL). Settings swaps Change Password
  for "Set a password" when `has_password === false`. Forgot-password also
  works on such a row. **`discord_id` is a string end to end** (snowflake >
  2^53) and UNIQUE (the race backstop, `DISCORD_TAKEN`).
- **Roles are the point.** `DiscordRoleSync`: Member while `status = active`,
  Trader while `hasLiveExchangeAccount()` (demo = 0), both off on suspended;
  an empty role id switches that rule off and the bot never touches a role it
  was not given. Synced **explicitly** (never an observer — it would fire
  inside transactions) after `resolvePending`, `AdminUserController::update`
  (status change only), `ExchangeAccountController::store/destroy`,
  `AdminApiKeyController::destroy/purge/bulkDestroy` (one sync per owner) and
  `exchange:disconnect-blocked-keys`; nightly `discord:sync-roles` (00:40,
  stops after 3 consecutive non-answers — 401/403 count toward Discord's
  Cloudflare ban). Best-effort like `EngineCache`: a Discord outage never fails
  a login, approval or connect (a test asserts it). **The user's OAuth token is
  never stored**: the guild join happens at login/complete with the token in
  hand; the nightly pass is bot-only and skips non-members (404/10007).
- **Discord facts encoded in `DiscordGateway`**: form-encoded token exchange
  with client id/secret as fields; `/users/@me` `email`/`verified` need the
  `email` scope; Add Guild Member → 201 added / 204 already there (roles in that
  body apply on 201 only, so roles are always reconciled separately);
  `Authorization: Bot …` AND a `DiscordBot (url, version)` User-Agent or
  Cloudflare blocks it. Bot invite permissions `268435457` (Create Invite +
  Manage Roles); its role must sit ABOVE the ones it assigns; Membership
  Screening off. No secret ever appears in a response (test); `diagnostics()`
  is presence booleans.
- **Rollout.** `DISCORD_LOGIN_PUBLIC=false` only hides the button — the flow is
  reachable at `/auth/discord/start` (a developer rehearses on prod; an early
  sign-up merely lands in the pending queue, so it is a rollout switch, not a
  gate). `sync-api-env` mirrors `DISCORD_CLIENT_ID/SECRET/REDIRECT_URIS/BOT_TOKEN/
  GUILD_ID/ROLE_MEMBER_ID/ROLE_TRADER_ID`; `LOGIN_PUBLIC` (rollout) and `CACERT`
  (box) are deliberately not mirrored. A faked `ConnectionException` crashes
  PHP natively on the WAMP box, so that one gateway test skips on Windows.

## One server, two products: report them apart (2026-11-22)

pixel-alpha.com and pay.pixel-alpha.com run on the SAME VPS. A server check
("are the services running", "any errors on the VPS") reports **three groups:
Pixel Alpha, Pixel Pay, and the shared box**, never one mixed list. On
2026-11-22 a Pixel Pay fault (Sandbox5X refusing its sign-in) was reported
beside the engine and read as a Pixel Alpha problem. It is not.

| | Pixel Alpha | Pixel Pay |
|---|---|---|
| Code on the box | `/var/www/sinegualerts/{dashboard,api,engine,telegram}` | `/var/www/pixelpay/{web,api}` |
| Runs as | `www-data` (PHP), `pixelalpha` (engine, telegram) | `pixelpay` |
| Services / timers | `sinegualerts-engine`, `pixel-telegram.timer`, `pixel-telegram-watch.timer` | none of its own (cron only) |
| PHP-FPM pool | `/run/php/php8.3-fpm.sock` | `/run/php/php8.3-fpm-pixelpay.sock` |
| Scheduler | `/etc/cron.d/sinegualerts` (:00) → `/var/log/sinegualerts-schedule.log` | `/etc/cron.d/pixelpay` (:30) → `/var/log/pixelpay-schedule.log` |
| App log | `/var/www/sinegualerts/api/storage/logs/` | `/var/www/pixelpay/api/storage/logs/laravel.log` |
| Database | `sinegu_crypto` | `pixel_pay` |
| Payment listeners | `payments:watch-tron` (USDT), Stripe + Coinsbuy webhooks | `sandbox5x:check-pending`, `macpay:check-pending`, `coinsbuy:check-payouts`, nightly `reconcile:run` |
| Deploy script | `.claude/deploy_sinegualcrypto.py` | `.claude/deploy_pixelpay.py` |
| ClickUp list | Pixel Alpha | Pixel pay |

**Shared box** (belongs to neither): nginx, mysql, the `php8.3-fpm` service
itself, cron, ufw, certbot (one certificate per domain), disk / memory / load.

Rules:
- **Sandbox5X and MacPay are Pixel Pay only.** Pixel Alpha uses neither.
- **Coinsbuy is in BOTH**: Pixel Alpha's hidden deposit rail (its webhook)
  and Pixel Pay's payout checker. Name the product every time Coinsbuy comes up.
- **A Pixel Pay finding is never called a Pixel Alpha problem.** Its ClickUp
  task goes to the Pixel pay list, and fixing it is Pixel Pay work (its own
  repo and CLAUDE.md, see "Related projects").

**Admin → Services (`/admin/services`, 2026-12-09) is that rule on a page.**
It replaced System Resources, which only ever showed random sample figures
(`/admin/resources` redirects). `GET /admin/services` (full admins, 15 s cache,
`?fresh=1`) → `App\Services\Admin\ServiceBoard`: three groups (Pixel Alpha /
Pixel Pay / shared server) built from `SystemStatus` (the error bot's /status),
`SignalHealth::health(24)` and `App\Services\System\HostProbe`. Rules:
- **Read-only, no new permission.** HostProbe runs fixed argv only
  (`systemctl show`, `journalctl` via the systemd-journal group the Bot Engine
  page already uses), reads /proc, apt's history log and
  /var/run/reboot-required, and checks certificates and sites through
  127.0.0.1. Never add a write or a restart here: the engine's restart stays
  on Bot Engine.
- **Pixel Pay is probed from outside** (its HTTPS site, `/api/maintenance-status`,
  its schedule log's age, its PHP socket). Its laravel.log belongs to its own
  user and is deliberately not read: do not widen that to fill the gap.
- Log text shown on the page goes through `HostProbe::shortMessage` (cut before
  SQL / context JSON, e-mails and request signatures masked).
- Unit names are constants (`ServiceBoard::SHARED_UNITS`, with the PHP
  version in `php8.3-fpm`): a PHP upgrade shows "not installed" until updated.
  A new service on the box = a row here, in the right group.
- **Automatic updates restart services.** Ubuntu's unattended upgrades
  installed at 06:00 UTC plus a random delay of up to an hour, and
  needrestart restarts what they touch. On 8 Dec 06:27 that was MySQL, PHP
  and the engine. On 9 Dec 06:15 (a signal minute) it was everything, and
  MySQL refused connections for about 2 s. **Since 9 Dec they install at
  06:05:00 UTC sharp** (deploy script `pin-updates`, a drop-in on
  `apt-daily-upgrade.timer`; `provision` runs it too): in the 30 days
  before, minutes :05–:09 carried no signal and every install took under
  70 s. Never move it onto :00/:15/:30/:45 or the minutes just after. The
  page labels such a restart, shows a pending reboot, and reads the timer:
  a random time again turns the row amber.

## Related projects (context only — do not modify unless asked)

**NEVER add or touch code in `sinegu-api`, `sinequal-dash-fusion-main`,
`C:\Users\Xlythe\trading-flask`, or `C:\Users\Xlythe\binance-flask`.** They are
read-only reference material, consulted only when explicitly prompted.

| Path | Role |
|---|---|
| `C:\Users\Xlythe\sinequal-dash-fusion-main` | **Mother project.** Use only as context/reference when prompted. |
| `C:\wamp64\www\sinegu-api` | **Mother API.** Consult ONLY when explicitly prompted — it is legacy spaghetti code. Never use it as the sole reference or copy its architecture; at most a lookup for domain facts (field names, business rules). |
| `C:\wamp64\www\sinegutrade-api` | **This project's API** (Laravel + Sanctum, DB `sinegu_crypto`). Live: auth, profile/password, dashboard summary, binance positions/past-positions, invoices, referrals, the public `/api/public/track-record` feed, and the engine's `/api/engine/*` surface. All three venues' tables exist (`binance_*`, `mexc_*`, `bybit_*`). |
| `C:\Users\Xlythe\trading-flask` | **Original multi-exchange bot — READ-ONLY.** Reference for env-driven config, tests, and the per-exchange service split. Never edit it, not even its `.env`. |
| `C:\Users\Xlythe\binance-flask` | **Mature bot reference — READ-ONLY.** The runtime pattern the in-repo engine was modeled on (fast-ACK dispatch + account pools, retry queue, billing gate via `enabled=0`). Consult only; never edit. |
| `C:\Users\Xlythe\tomyam - Copy` | **Pixel Pay frontend** — the sister payments product (React 18 + Vite + shadcn, its own `CLAUDE.md`). Live at **https://pay.pixel-alpha.com**, deployed FROM THIS REPO by `.claude/deploy_pixelpay.py` (`deploy-web` builds it with `VITE_API_BASE_URL=https://pay.pixel-alpha.com/api`). Edit it when asked to work on Pixel Pay. Never copy its code into Pixel Alpha, or ours into it. |
| `C:\Users\Xlythe\tomyam - Copy\pixel-pay-api` | **Pixel Pay API** (Laravel 8 + Sanctum). Served at **https://pay.pixel-alpha.com/api** from `/var/www/pixelpay/api` on the same box, DB `pixel_pay` (never `sinegu_crypto`); `deploy-api` ships it. Sandbox payments only. Locally it runs on `pixelpay_db`. |

## `trading-flask/` — the BINANCE_ABCD engine (in this repo)

**This repo holds two codebases**: the React frontend at the root and the Python
trading engine in `trading-flask/` (package `binance_abcd/` — freshly written for
this product; NOT a copy of the read-only reference projects above, and not the
old vendored snapshot either, which remains recoverable at commit `2e6e884`).

- **What it does:** TradingView posts to `POST /binance_abcd_webhook` or
  `POST /mexc_abcd_webhook` (port 5010) — **one path per venue, the path decides
  which exchange's accounts trade**; the webhook fast-ACKs (~2 ms) and a bounded
  worker pool fans the signal out to every tradeable account on that venue. Pollers push balances/positions/past-positions/
  transfers back into `sinegu_crypto`. Full docs in `trading-flask/README.md`.
- **Signal log:** every processed signal appends one row to the unified
  `trade_logs` table (exchange discriminator, same pattern as `invoices`) via
  `POST /api/engine/{exchange}/trade-logs`. The `details` JSON holds the
  per-account fan-out, and each **entry** detail carries a `sizing` block —
  `balance`, `total_deposit`, `min_deposit`, `base_size`, `reference_balance`,
  `coarse_step`, `quantity`, `size_multiple`, `stacks_now`, `max_increments`.
  plus `max_size` (the raw column) alongside the derived `max_increments`.
  A deposit-gated skip writes a **partial** block (deposit fields + balance
  only, no `base_size`/`quantity`) — readers must not assume a full block.
  Recording the sizing
  **inputs** (not just the resulting quantity) is the point: a size, or a
  "maxed sizing" / "size too small" skip, must be explainable from the row
  alone without replaying the account's balance at signal time. Read it at
  **Admin → Signal Log** (`/admin/trade-logs`, `AdminTradeLogController`,
  read-only — the engine is the only writer). Also mirrored to the local
  JSONL `trading-flask/out/webhook_trades.log`.
  **Signal health (2026-10-09, `App\Services\Admin\SignalHealth`)** is the
  ONE place that sorts every account outcome into a reason key + plain label
  + severity: `normal` (nothing to close, stack full, deposit below minimum,
  venue untradeable) or `problem` (key refused, deposit unknown, size too
  small, open size unreadable, margin, no answer, order refused, engine
  error, rejected signal). Most of the old red was two customers' blocked
  keys repeating beside normal skips. The page shows a 24 h health banner
  (`GET /admin/trade-logs/health`: healthy | normal | attention | quiet, top
  issues with fix links), an Issues view (`/admin/trade-logs/issues`:
  problems grouped per reason + account, default last 7 days) and account
  filters on the list (`outcome`, `reason`, `account` — PHP over ≤3,000
  signals, since `details` is JSON). **A master absent from the fan-out is
  not a missed signal** (manual closes narrowed to customers; venues the
  master has no account on) — only a master row with a problem outcome
  counts. A new engine skip reason needs a line in `SignalHealth::classify`,
  or it lands as `other_skip` (a problem).
  **Rejected signals name their cause (2026-11-09).** An entry with no
  tradeable asset row used to be `asset_not_configured` whether the coin was
  switched off or never added. `GET /engine/{x}/assets` now also sends
  `disabled: [{ticker, killed, killed_reason}]` (`assets` stays enabled-only),
  and `assets_api.rejection()` answers `asset_disabled` (off — by an admin or
  the kill switch), `asset_not_added`, `assets_unavailable` (the list never
  loaded) or the old `asset_not_configured` (an API too old to say). The admin
  alert carries one plain sentence per venue (`notify.reject_hint`) above the
  Reason line. SignalHealth: `asset_off` is NORMAL (the switch working — it
  must not turn the banner amber), `asset_missing` and `assets_unavailable`
  are problems; old `asset_not_configured` rows stay the generic `rejected`.
  **A switched-off coin alerts ONCE A DAY per venue** (owner, same day —
  `binance_abcd/daily_alerts.py`, Manila days, `out/daily_alerts.json`):
  main + test feed, BUY + SELL share the one message, which says the rest are
  quiet; only when EVERY venue's reason is `asset_disabled`. Every other
  cause still alerts each time, and every signal still writes its trade_logs
  row.
  **One timeline (2026-10-14):** every row says LONG / SHORT and Entry / Exit
  (`side` / `type`, also filters); **retries fold under the signal they re-run**
  (`retries[]`; a `retry` row within 60 min after a signal with the same
  exchange + action + ticker), so `summary.signals` counts signals and only
  `filled` adds a retry's fills; exits carry each account's closed trade
  (`details[].close`: entry → exit, P&L after fees, matched from
  `{x}_pastpositions` within ±15 min, never an `outside` row); and **closes made
  OUTSIDE the bot** (`close_source = outside`) are rows of their own
  (`kind: outside_close`, amber, "Closed outside the bot") that never count in
  the signal summary — `source=all|signals|outside`. An admin's close from the
  portal is deliberately an ordinary exit (owner). Filters live in the URL
  (`useTradeLogFilters` over the shared `useUrlFilters`).
- **Backend surface:** `sinegutrade-api`'s `/api/engine/{exchange}/*` routes
  (`EngineController`, `EngineSyncController`, `VerifyEngineSecret` middleware,
  `X-Engine-Secret` header). Who may trade is decided THERE: accounts endpoint
  filters enabled + non-sandbox + non-suspended owners; `php artisan
  engine:mark-overdue` (scheduled daily) disables accounts with past-due
  invoices; `InvoiceService::settle` re-enables a billing pause on payment. `{exchange}` is
  resolved to its own four tables by `App\Services\Exchanges\ExchangeSchema`
  (all three since 2026-09-24) — the ONE map from an exchange name to
  `{x}_accounts/positions/pastpositions/transactions`, its asset broker label
  and its taker fee rate. `BinanceAccount`, `MexcAccount` and `BybitAccount`
  share the abstract `ExchangeAccount`. Adding a venue is one REGISTRY entry
  plus its four migrations; no controller changes.
- **Exchanges (2026-09-16): one process, one WEBHOOK PATH PER VENUE, every
  venue in `BINANCE_ABCD_EXCHANGES`** (CSV, default `binance`; add `mexc` or
  `bybit` to turn those on — deliberately NOT mirrored to prod by the deploy
  script, because enabling a venue for customers is a decision made on the box.
  Prod has had MEXC on since 2026-09-17 and **Bybit since 2026-10-28**
  (`binance,mexc,bybit` on the box; the code had been there, dark, since
  2026-09-24). Its first and only account is the master's Bybit DEMO TRADING
  account "Demo" (`bybit_accounts` #1, `demo = 1`), so on Bybit the master's
  figure in the channel is a play-money one until a real master account
  exists there. Connecting stays staff-only (`EXCHANGES_STAFF_ONLY`)).
  **Since 2026-12-13 02:36 UTC the box runs `binance` ONLY** (the user: "turn
  off mexc bybit for now"): no open position on either, no bot trade in 30
  days, MEXC's real accounts at $0, Bybit only the master's demo. Their
  accounts stay connected but are not polled or traded, and their webhook
  paths answer 400. Backup of the file before:
  `_backups/engine.env.20261213_023129`; back on = that line + a restart.
  `hooks.WEBHOOK_PATHS` maps `binance → /binance_abcd_webhook`,
  `mexc → /mexc_abcd_webhook`, `bybit → /bybit_abcd_webhook`; the path a
  TradingView alert posts to is what decides which exchange's accounts the
  signal trades, so each venue has its own alert(s) and a payload `exchanges`
  field is accepted only when it agrees with the path (a disabled venue's
  path answers 400 after the secret gate). nginx proxies exactly those paths
  (`ENGINE_WEBHOOK_PATHS` in the deploy script — adding a venue means adding it
  there too, or nginx 404s it before the engine sees it). The job resolves
  that venue's `assets` row (by `assets.broker`), its accounts and its
  `positions/check`, every write routed back to `/engine/{account.exchange}/…`,
  one `trade_logs` row per venue, one Telegram message labelled with the venue. The core
  (`trading_handler`, the fan-out, the pollers) speaks ONE vocabulary —
  tickers, **coins**, LONG/SHORT with SHORT negative, `None` = failed read —
  through the `ExchangeClient` protocol (`exchange_api.py`);
  `exchanges.client_for(account)` picks `BinanceAdapter` (over the untouched
  `BinanceAPI`) or `MexcAdapter` (over `mexc_api.MexcFuturesAPI`). Retries
  are keyed `{exchange: uni_ids}` so a user with accounts on both venues is
  only replayed where it failed. MEXC rules that live in the adapter: sizes
  are CONTRACTS on the wire (`coins_to_vol`: ÷ `contractSize`, floor to
  `volScale`, refuse < `minVol`; × back on every read); leverage goes ON the
  order (a stacked entry reuses the position's own leverage/openType/
  positionId — 7004 otherwise; a fresh one takes the signal's, then the
  account's setting, then `MEXC_DEFAULT_LEVERAGE`, else refused); business
  errors are HTTP 200 + `success:false`, judged by code (510/2037 rate limit,
  604/801 maintenance = rejection, 401/402/406/602/701–704 credential →
  `key_status` on `/engine/mexc/key-status`); **`demo=1` routes to MEXC's futures
  testnet** (`futures.testnet.mexc.com`, `MEXC_TESTNET_API_BASE`) — same
  login and same API keys as live, 10,000 test USDT; learned live 2026-09-17
  that it authenticates a production key as-is and, sitting behind a CDN,
  refuses any IP-BOUND key with 406, so a demo key is created without "Link
  IP address". Closes + fee receipts come from `fetch_mexc_history` (history_orders
  → order_deals → funding_records, own watermarks). **Verified end to end on
  2026-09-17** with a real key on that testnet (one 0.01 BTC round trip, see
  `mexc_smoke.py`'s docstring): entry with leverage on the order, exit via
  side 4 + positionId, deal `profit` is GROSS (`DEAL_PROFIT_IS_NET=False` is
  right — the netted P&L matched the account balance to the cent), both fills
  shipped as receipts and rebased the close to `fee_source=actual` on the
  next tick, `start_time`/`end_time` honoured. The one fact still not seen
  live is the SIGN of `funding_records.funding` (no settlement fell inside
  the test position's lifetime) — check the first MEXC position held across
  00/08/16 UTC against the app before trusting a funded row's fee.
  **Where `mexc_*` is read (2026-09-18):** every per-user read goes through
  `UserStatsService` and spans every exchange or the one `?exchange=` names —
  the trader dashboard / analytics / positions / calendar, AND the admin
  user-detail page (`AdminUserController`, whose exchange pill is the DATA
  SCOPE of summary, calendar, positions and invoices, not a client filter).
  Admin → API Keys, Engine → key issues and User Management list every
  exchange's accounts. Still Binance-only: Admin → Trading Positions
  (`AdminController::positions` and its edit/delete routes) and the master
  stats card. **`bybit_*` is read through exactly the same paths** — it needed
  no reader changes at all, because every one of them goes through
  `ExchangeSchema::supported()`.
- **Bybit is the third venue (2026-09-24, shipped dark; switched ON on prod
  2026-10-28).** `bybit_api.py` +
  `bybit_adapter.py` + `fetch_bybit_history.py`, `/bybit_abcd_webhook`, the
  four `bybit_*` tables and one `ExchangeSchema` entry. `BINANCE_ABCD_EXCHANGES`
  is not deploy-mirrored, so the venue is on because the box's own `.env`
  names it (backup of the file before: `_backups/engine.env.20261028_224610`).
  It is closer to Binance than
  to MEXC (leverage POSTed, sizes already in base coins, a real
  `trade_permission()` from `/v5/user/query-api`), so roughly half of the MEXC
  client has no counterpart. The facts worth knowing before touching it:
  - **V5 signing is a THIRD scheme**: `timestamp + api_key + recv_window +
    (queryString | rawBody)`, and the query string is signed **unsorted, in URL
    order** — `mexc_api._param_string` sorts, so it must not be reused.
    `recv_window` is MILLISECONDS here and SECONDS on MEXC (hence
    `BYBIT_RECV_WINDOW_MS`); copying MEXC's 20 asks for a 20 ms window.
  - **`positionIdx` is READ off the account's own rows, never configured.** A
    UNIFIED account may not support hedge mode on `category=linear` at all, so
    `position_map` keys LONG/SHORT in EITHER mode (a one-way `side: "Buy"` row
    IS a long) and a refused `switch-mode` is logged rather than failing the
    venue. Keying "BOTH" would make every exit read "no position to close" —
    positions would open and never close. A test pins it.
  - **`/v5/position/list` for linear needs `symbol` or `settleCoin`.** A bare
    `category=linear` is refused; folding that refusal into `[]` is the
    empty-vs-unavailable conflation that deleted live positions on 2026-08-18.
  - **`retCode == 0` means ACCEPTED, not filled.** Bybit converts a market
    order to an IOC limit inside a slippage band, so an order can end
    `Cancelled` having filled nothing — `fill_summary_once` therefore probes
    the order and returns `(None, None)` on a dead one instead of exhausting
    the retry budget and publishing a close with no PnL line.
  - **`110043` / `110025` ("not modified") are successes**, handled in the
    transport so no later call site can forget it.
  - **Funding receipts are NOT sign-flipped.** Binance income and MEXC
    `funding_records` report what the account RECEIVED (negative = paid) and
    are negated; Bybit reports funding as an execution FEE, already what was
    paid. Flipping it would invert every funding charge on the venue.
  - **Transfers come from `/v5/account/transaction-log` TRANSFER_IN/OUT**, not
    `/v5/asset/*`: deposit records are movements into the Bybit ACCOUNT, so a
    customer whose funds sit in the Funding wallet would pass the deposit gate
    and trade against a zero balance.
  - **Bybit's linear `orderId` is a UUID, not a number (found 2026-12-09).**
    The tables were built for numeric ids (`order_id` bigint everywhere,
    validated `integer`, `FeeAttribution` keys on it), so until then the
    history poller dropped EVERY close, every fill receipt was stored with
    `order_id` NULL (unusable to the fee replay) and the bot's own exits were
    written as order 0, where each later exit on the coin landed on the first.
    `bybit_api.order_number()` is the ONE conversion: a numeric id passes
    through, anything else becomes the first 60 bits of its SHA-256 (stable,
    positive, never 0). The exit row (`BybitAdapter._success`), closed-pnl rows
    and execution receipts all use it, so they still join; the adapter keeps
    number → UUID to ask Bybit for an order's fills. No schema change. Never
    read a Bybit order id with `int()` again.
  - **`exchange_fee_receipts.ref` became a string for Bybit.** Its `execId` is
    a UUID and is the only per-execution id it publishes (`orderId` cannot
    serve — one order yields several executions, and the unique key is what
    makes re-sent pages harmless). Hashing it was rejected: a ref nobody can
    paste back into Bybit's UI defeats the one question that table answers.
  - **STILL UNVERIFIED, and it gates real money:** whether
    `/v5/position/closed-pnl`'s `closedPnl` is gross or net of fees
    (`bybit_adapter.CLOSED_PNL_IS_NET`, the `DEAL_PROFIT_IS_NET` twin). The
    engine posts GROSS and the API nets once on ingest, so a wrong answer nets
    twice. `closed_gross_pnl` prefers `cumExitValue - cumEntryValue` — gross by
    definition — so a wrong switch degrades to a fallback rather than to wrong
    money, but the demo round trip is what settles it. Owner to-do
    `bybit-demo-round-trip`.
  - **Demo is Demo Trading (`api-demo.bybit.com`), NOT testnet.bybit.com** —
    the same bybit.com login but keys minted in its own module, not
    interchangeable with live ones in either direction.
- **Cache freshness is PUSHED, never polled — and the engine is never
  restarted for a data change.** The engine TTL-caches its account and asset
  lists (90 s, `binance_abcd/cache.py`); Laravel's `App\Services\EngineCache`
  POSTs `/admin/refresh-accounts|assets` on `127.0.0.1:5010` from every write
  that changes what may be traded — connect/disconnect an account,
  `InvoiceService::settle` (after COMMIT, never inside the transaction),
  `engine:mark-overdue` (only when it actually disabled something), and every
  `AssetController` write (base_size, max_increments, side, enabled). That is
  **invalidation, not a fetch**: the engine drops the list and reloads it
  lazily on the next signal or poller tick, in ONE call for all accounts — so a
  hundred users connecting at once costs a hundred sub-millisecond local pings
  and zero extra Binance calls, where a shorter TTL would spend requests on
  every quiet minute instead. Best-effort by design: a failed ping is logged
  and swallowed (the TTL is the safety net) so a dead engine can never make
  "Connect Binance" fail. `/admin/*` is bound to localhost — nginx proxies only
  `/binance_abcd_webhook`.
- **Blocked API keys** (`binance_abcd/key_status.py`). Binance `-2015`
  ("Invalid API-key, IP, or permissions") is what a key restricted to the
  user's own IP says when OUR server uses it, and it is silent: the account
  reads "connected", its balance freezes, no trades arrive. The engine reports
  the verdict to `POST /api/engine/{exchange}/key-status`, which sets
  `binance_accounts.key_status` + `key_blocked_at` (columns, not a new table —
  it is one current state per account, and the engine's account list is the
  hottest read in the system). Rules that make it recoverable:
  - **Only an exchange error code flags a key** (-2015/-2014/-2008/-1022) —
    never a timeout, 5xx or rate limit, which say nothing about the key.
  - **A success clears only what it PROVES** (2026-09-23). A signed GET proves
    the key READS; only a successful signed WRITE proves it may TRADE, and
    those are two separate permissions on every venue. So every verdict carries
    a `scope` (`key_status.READ` / `.TRADE`): a read success clears a block
    raised on a read — which is still how a user who allow-lists our IP
    un-flags themselves — and never one raised by a refused order.
    `_request_get(..., account_scoped=False)` exists so a public call
    (exchangeInfo) can never clear a flag at all.
    **Until then any success cleared everything**, and a real customer key with
    Reading enabled and Futures NOT enabled therefore FLAPPED: flagged by the
    refused order, cleared by the next poller tick ~90s later, so
    `key_status` sat at `ok` with a live balance while the account took no
    trades for a day and the modal never fired. `test_key_status.py` pins it.
  - **-2015 is sharpened by what we already know.** Binance answers it for
    three different faults (dead key / IP not allow-listed / permission
    missing). When a signed read has succeeded on the same key the IP is
    demonstrably allowed and the key demonstrably exists, so a refused WRITE
    can only be the futures permission — reported as `TRADE_PERMISSION`
    (`key_status._AMBIGUOUS`), which is the reading the customer can act on.
    Without that proof it stays the ambiguous `IP_OR_PERMISSION`, whose
    instructions cover both; naming the wrong fix sends someone to edit a
    permission that was never the problem. Reads failing later downgrades it
    back. MEXC needs no entry — 406 (IP), 402 (expired) and 701–704
    (permissions) each name their own fault.
  - **"Recheck" asks the venue what the key is ALLOWED to do**, not just for a
    balance. `BinanceAdapter.trade_permission()` reads
    `GET /sapi/v1/account/apiRestrictions` (`enableFutures`) — a SPOT-host call
    needing only the Reading permission, so it answers for exactly the key that
    cannot trade. Without it the button would read the balance, succeed, and
    report a fixed key that still cannot place an order — reading being
    precisely what the broken key can do. It runs on a targeted
    `refresh-balances` (the trader's and the admin's recheck button) **and on
    every poll of an already-FLAGGED account**, never on a healthy one's: on a
    healthy account it would be one extra call per account per tick to
    re-answer a question that changes only when a human edits a key, while on a
    flagged one it is the ONLY path back. **A trade verdict cannot clear
    itself** — entries are skipped while blocked and a flat account has no exit
    to try — so without the re-probe a customer who fixed their key would stay
    frozen until the 3-day deadline disconnected them. Same rule as "the
    pollers keep probing them", applied to the verdict a read cannot settle.
    MEXC returns `None` (no such endpoint, and its codes already name the
    permission); `None` always leaves the standing verdict alone.
  - **Blocked accounts stay in `GET /accounts`**, flagged `key_blocked`. The
    fan-out skips them on ENTRY only (exits still try — an open position must
    be closable, and a successful exit clears the flag); the pollers keep
    probing them, which is the only way recovery is ever detected. Filtering
    them out server-side would freeze them as broken and then disconnect them.
  - **`key_blocked_at` is set once, on the transition**, never refreshed by a
    repeat report, so the 3-day deadline cannot drift forever.
  - After `BinanceAccount::KEY_GRACE_DAYS` (3), `exchange:disconnect-blocked-keys`
    (scheduled daily) soft-deletes the account — which is what frees the
    one-account-per-user slot so they can connect a new key.
  - **Reconnecting a key you disconnected REVIVES that row** rather than
    failing "This API key is already connected". `api_key` and `name` carry
    table-wide UNIQUE indexes (not partial — MySQL has none), so a soft-deleted
    row holds those credentials forever and is the only row they can live in;
    without the revive, disconnecting locked the owner out of their own key,
    which is exactly the path a blocked-key recovery walks. `storeBinance`
    clears the stale key verdict (`key_status`/`key_error_*`/`key_blocked_at`)
    because the old refusal says nothing about the key being pasted now, and
    **deliberately keeps `balance`, `initial_deposit` and the invoice HWM** —
    same account, same deposits, and a disconnect/reconnect must not be a way
    to reset the high-water mark. Another user's disconnected row is never
    revived (`API_KEY_TAKEN`): it carries their trade history.
  UI: `KeyBlockedModal` (the IP to allow-list, copyable, plus recheck /
  disconnect) raised on the dashboard by `KeyBlockedGate` and from a red strip
  on the exchange card. "Recheck" is the balance-refresh call — a real exchange
  round trip is what settles the verdict. The IP comes from
  `config('services.engine.public_ip')`, never hardcoded in the frontend.
  **The modal names ONE of three faults** (`keyFault()` in `exchangeCopy.ts`,
  read off `key_error_reason`): `dead` (replace the key), `tradePermission`
  (the key reads but may not trade — the permission gets its own highlighted
  card beside the IP, because "tick Enable Futures" buried as step 3 is the
  instruction people skim past) and `ip` as the fallback, since that is what an
  unnamed credential refusal has always meant and its steps cover both. The
  wording per fault per venue is data in `EXCHANGE_COPY[kind].blocked`.
  **The admin Telegram alert carries the fix too** (`notify._credential_fixes`
  → `key_status.fix_for`): Binance's own sentence names three possible faults
  and no remedy, and whoever reads the alert has to answer a customer. One line
  per distinct fault, and an ordinary order rejection (balance short, bad size)
  gets no key advice at all.

**Admin → API Keys** (`/admin/api-keys`, `AdminApiKeyController`) is the whole
inventory: every `{exchange}_accounts` row (Binance and MEXC, via
`ExchangeSchema::supported()`) with its owner, soft-deleted ones included,
filtered by Connected / Faulty / Disabled / Disconnected and by exchange.
**Ids repeat across the per-exchange tables**, so every row carries
`exchange`, every write is `/admin/api-keys/{exchange}/{id}` (same rule as
the trader's `/exchange/{exchange}/accounts/{id}`), bulk-delete takes
`{exchange, id}` pairs, the engine recheck is
`/admin/engine/key-issues/{exchange}/{id}/recheck`, and the purge guard's
invoice count is narrowed to the row's exchange — a Binance invoice on
`account_id = 3` must not shield MEXC account 3. Three rules make it a support
screen rather than a liability:
- **Rows carry `api_key_hint` (first 6 + last 4) and never `secret_key`** — a
  test asserts the full key does not appear in the response. Editing is limited
  to the display name and `enabled`; re-keying stays in the owner's connect
  flow, and `demo` (testnet-vs-real orders) is not a two-click toggle.
- **Delete is the same soft disconnect** the trader and
  `exchange:disconnect-blocked-keys` perform, so positions and invoices (joined
  on `api_key`) survive and the user's one-account slot is freed. There is no
  hard delete.
- **Bulk delete takes explicit ids from the client**, never a server-side
  "everything currently faulty" — the engine can flag another account between
  the page loading and the button being pressed, and what gets disconnected must
  be exactly what the admin saw. Already-deleted ids are skipped, not errors.
- **Permanent delete** (`DELETE /admin/api-keys/{id}/purge`) is the one hard
  delete, and the only way a stored credential leaves the DB. Two gates, both
  re-evaluated server-side rather than trusted from the row the admin was
  looking at: the key must be **not working** (refused by the exchange, or
  already disconnected) — a healthy account is someone's live setup — and it
  must have **no invoices**, because an invoice whose account row vanished
  cannot be explained to whoever paid it. Closed trades do not block it; they
  cascade, and the confirmation states the exact row counts (`usage` on every
  listing row) instead of saying "cannot be undone".
Faulty rows sort to the top of every filter, carry the exchange's own error
text, and are counted on the stat cards — the fault is meant to be visible
without picking a filter first.
Listing reads only columns the engine wrote, so opening the page costs nothing
at Binance; "Recheck" is the one action that spends an exchange call.

**Admin → Trading Positions** (`/admin/positions`) lists every open position and
closed trade across all accounts, in two views the admin switches between:
**Combined** merges same account + ticker into one line with a count pill, and
**Per row** shows every DB row with its own id, side and size. Search is
multi-term over account name/id, row id, ticker, exchange and strategy
(`lib/adminPositionRows.ts`, pure), beside per-user / ticker / exchange facets.
Rules:
- **Per row is the DEFAULT, and Past Positions are never merged** (owner,
  2026-10-03) — the Combined switch exists on Active Positions only.
- **Each open position has a Close button** (per-row view only): ConfirmModal →
  `POST /admin/open-positions/close` with `{exchange: 'binance', id}` — the same
  engine exit path as Admin Dashboard → Open positions (public post only for
  the master's row). A
  refused row shows the API's `blocked[].reason`. Binance-only like the rest of
  this page.
- **Editing writes ONE row, so it exists only in the per-row view** — the button
  is disabled on a merged line, which has no single target. Delete still works
  on both (a merged line deletes its whole `ids` list).
- **`api_key` / `uni_id` are not editable** through `PUT /admin/positions/{id}`
  or `/admin/past-positions/{id}`. They join a row to its account's invoices and
  to the published track record, so a mis-owned row is deleted and re-synced,
  never moved to another user. A test asserts they are ignored in the payload.
- **The two kinds of edit are not the same act.** An open position is replaced
  by the poller on that account's next sync (full replace per `api_key`), so
  editing it corrects the display for a minute; a closed trade is permanent and
  its `realized_pnl` / `closed_at` are read by invoicing and the public track
  record. The modal says which, and the confirm step reads back the exact
  before → after of every changed field.
- **The filter toolbar sits OUTSIDE the re-keyed animated region.** That key
  replays the reveal on filter change by remounting — with the search box
  inside it, every keystroke unmounted the input and dropped focus.

The **same editor is reachable from the Daily P&L Calendar** on the trader
dashboard (`DailyPnlCalendar` → `DayTradesModal`) for admin/master/developer
accounts, gated on `canSeeAdmin` — the client twin of `EnsureAdmin::ROLES`.
The icons live on a TRADE inside the day's popup, never on a calendar cell: a
cell is a whole day, and edit/delete address one `binance_pastpositions` row.
**They are hidden even for those roles, and unlock only by tapping a trade's
ticker label 8 times within 3 seconds** (`hooks/useTapUnlock.ts`, constants in
`DayTradesModal`) — an easter egg, requested 2026-09-11 so the master's own
dashboard never shows a delete button on a permanent row. The unlock lives as
long as the popup: closing it or switching day re-locks. The role gate is
unchanged (`canManage` only makes the gesture live), and the server-side
admin middleware is still the real enforcement.
`UserStatsService::dailyPnlDays` therefore returns `id` and `exit_price` (a row
the editor cannot name is a row it cannot correct); the write is still
`/admin/past-positions/{id}` behind the admin middleware. `PositionEditModal`
is portaled into `<body>` because both callers sit inside `data-aos` cards, and
AOS animates with `transform` — which would make the card the containing block
for the overlay's `position: fixed` and trap it inside.
- **A failed Binance read is NEVER stored or acted on as "nothing there."**
  `get_positions_v3` / `get_user_trades` return **`None` on a failed request**
  and `[]` only for a genuinely flat account / an order with no fills yet.
  Until 2026-08-19 both answered `[]` either way, and one prod incident
  (2026-08-18, four hours of `-1007` timeouts on `demo-fapi`) produced three
  symptoms from that single conflation:
  - `positions/sync` is a **full replace per `api_key`**, so a failed read sent
    as "flat" **deleted live positions from the DB**. The stack cap counts open
    size from exactly those rows, so it read 0 open and **stopped firing** —
    LTCUSDT took three entries with the engine believing each was the first.
    The poller now **skips** an account it could not read (rows go stale for one
    cycle, which the next tick fixes); a real close still syncs `[]`.
  - The published `Increment (1/3)` was stuck at 1 for the same reason — the
    Telegram line and the cap read the same number, so a wrong line is the
    visible half of a cap that is not enforcing.
  - `get_order_fill_summary` saw an empty `userTrades` and reported no PnL, so
    the close message shipped with neither `Exit Price:` nor `PnL:`. It now
    **retries** (`FILL_SUMMARY_ATTEMPTS`/`_RETRY_SECONDS`, worst case under
    `TELEGRAM_PNL_WAIT_SECONDS`) on its own `BOOKKEEPING_WORKERS` pool, so a
    sleeping retry can never hold a fan-out worker the next signal needs.
    The DB self-heals either way (the past-positions poller backfills the
    NULLs); the Telegram message is sent once and never edited, which is why
    the retry belongs on the close path and not only in the poller.
  Apply the same rule to any new exchange adapter: **empty and unavailable are
  different answers**, and only one of them may be written to the DB.
- **An unconfirmed close is retried; a rejected one is escalated** (2026-08-28,
  after a `408`/`-1007` on `demo-fapi` announced "EXIT FAILED — MANUAL ACTION
  REQUIRED" for two accounts the retry queue was already fixing). One verdict
  drives both halves: `_request_post` stamps `transient` (no response at all,
  408, or 5xx — the request failed on the way) versus a rejection (`-1111`,
  `-2019`, position-mode mismatch — an answer that repeats identically).
  - `handle_exit` re-attempts a transient failure in the fan-out worker
    (`EXIT_RETRY_ATTEMPTS`, default 2) before the queue's 60s, because 60s is a
    long time to hold a position the strategy has exited. Safe only because
    **every attempt re-reads `positionRisk` first** — a 408'd order may be on
    the book, and a flat side is how the engine learns it landed. Keep that
    read; without it this is a double-close.
  - **Exits retry, entries do not.** A close re-reads; an entry replayed on an
    unknown execution status is one signal becoming two positions. Entries stay
    retryable on a rate-limit backoff alone, which fails fast before any order.
  - **Red is reserved for "nobody is coming".** A transient failure alerts
    amber (⏳ RETRYING, sent AFTER the enqueue so it can say so); the red
    MANUAL ACTION alert fires only on a rejection or from `retry_queue._requeue`
    when the attempts run out — which until then was a log line nobody reads.
    Alerts quote Binance's own code+msg (`error_summary`), since "408 Client
    Error" does not say *execution status unknown*.
  - **A retried exit still reaches the channel.** `_process_trade_job(...,
    announce=)` carries the right to publish: a retry inherits it only when the
    live run filled nothing, and the queue clears it once any run fills. One
    close, one message.
  - **An unanswered ENTRY is LOOKED UP, never replayed (2026-12-04).** On
    3 Dec a RENDER buy read "Read timed out" and was logged failed ("ENTRY
    REJECTED — order not placed") though it had filled; its position row and
    `entry_balance` tag were skipped. Every entry now carries our own
    `newClientOrderId` (`trading_handler.new_entry_order_id`, `pa-e-…`), and a
    `transient` failure (not a rate-limit backoff) on a venue with
    `ORDER_LOOKUP` (Binance only) runs `confirm_entry`: GET `/fapi/v1/order`
    by that id, `ENTRY_CONFIRM_ATTEMPTS` (3) × `ENTRY_CONFIRM_SECONDS` (2) ×
    attempt. Three answers kept apart: filled → the normal fill path with
    `confirmed_late` (Signal Log pill, executed qty on a partial); `-2013`
    still at the last look → `entry_check: not_placed`; a failed look-up →
    `unknown`, never read as not placed. Both are appended to the error
    (no "balance"/"margin"/"api key" words — SignalHealth files by words).
    Still never retried: a look-up re-places nothing. MEXC (`externalOid`)
    and Bybit (`orderLinkId`) have `ORDER_LOOKUP = False` until wired.
  - **A coin the network does not list is a SKIP that names the network**
    (2026-10-11): `"not listed on MEXC Demo"` / `"… Production"`. MEXC's
    futures testnet lists ~155 contracts and no LTC_USDT, so the demo MEXC
    account's LTC exit read "could not read positions", retried 5× and went
    red over a position that could not exist. `ExchangeClient.not_listed()`
    is asked ONLY after a read or an order already failed, and only an
    affirmative absence from a list that WAS read counts (unreadable = unknown
    = the retry stands) — so it can never stop an exit that would have
    worked. The network is read off the client's `base_url`. Every other read
    failure carries the venue's cause (`last_read_error`: endpoint, HTTP
    status, the venue's code + message — never the signed URL).
    `SignalHealth`: `not_listed_demo` normal, `not_listed` problem.
- **Every account's order leaves on an open connection (2026-11-30,
  `binance_abcd/warm_pool`).** The fan-out submits all accounts at once, the
  MASTER FIRST (owner: "master always should be first" — keep that order), but
  the shared requests pool held only the 2 connections the pollers had opened
  to fapi.binance.com, so the 3rd account onward first opened its own:
  Binance's fill times for November had the 2nd account within ~0.01 s of the
  master and the 3rd-6th ~0.13-0.16 s after it, exits ~4-6 bps worse. A
  daemon thread (not RUN_POLLERS-gated) fires accounts × `WARM_PER_ACCOUNT` +
  `WARM_EXTRA` public `/fapi/v1/ping`s (weight 1) at each Binance host every
  `WARM_INTERVAL_SECONDS` (20), released together through a barrier — pings in
  a row would reuse one connection. Skipped during rate-limit backoff;
  `/health` → `warm_connections`. Binance only (every customer is there).
  The same investigation: customers' November gap to the master was mostly
  SANTOS 13-16 Nov sized on a different streak step, then slippage; fees equal.
- **A duplicate signal is NOT traded (owner, 2026-12-13: "just don't trade
  duplicated signals").** `webhook._seen_recently`: a copy of a signal TAKEN
  within `DUPLICATE_SIGNAL_SECONDS` (30, 0 = off) — same feed, venue, action,
  coin, strategy (any case), targets and `signal_id`; price and leverage do
  not count — answers 200 `{accepted: false, duplicate: true}`, writes a
  rejected `duplicate_signal` row (SignalHealth `duplicate`, normal) and one
  admin note a day per venue + feed + coin. The window runs from the traded
  copy; EXIT_LONG / EXIT_SHORT forget the BUY / SELL, so a re-entry after a
  close trades. **Any sender that MEANS identical payloads as separate trades
  sends its own `signal_id` per copy** (the console's increments:
  `console-<uuid>`; `webhook_tester.py`), or copies 2..N are dropped — so the
  API ships before the engine. The memory is saved in `out/` (below);
  retries and the admin close path never pass the webhook. No max-age check
  by decision.
- **The signal path reads nothing it can have ready (2026-12-13).**
  `cache_warmer` reloads the account + asset lists `CACHE_REFRESH_LEAD` (30 s)
  before their 90 s TTL, and at once on `invalidate()` (`cache.REFRESH_WANTED`);
  after a failed reload the last good list is served for
  `CACHE_RETRY_AFTER_FAILURE` (15 s) instead of each signal waiting out the
  timeout. `exchange_limit` is single-flight per host + coin (brackets 1 h),
  warmed once per host in `_plan_exchange` (`_warm_limits`, never a blocked or
  exits-only key), and measures at the signal's own price unless a mark was
  read < 30 s ago. Streaks and positions/check run side by side on
  `ENGINE_API_SIGNAL_TIMEOUT` (3 s; slower = per-account venue read and base
  size, the existing unknown rules). Each detail carries `order_ms` since
  arrival; the Signal Log's Delivery box shows first / last ("Orders sent",
  `SignalDelivery::orderTimes`) and each account row its own.
- **One signal at a time per COIN (2026-12-13, `coin_queue`).** Two signals
  on one coin used to run side by side: both read the same open size and
  passed the stack cap together, and a close could overtake the entry ahead
  of it. `_process_trade_job` now holds the coin's FIFO turn (ticker
  upper-cased, any feed or venue) for the whole job, position upsert
  included, so the next signal reads the size the last one wrote. Other
  coins never wait. Past `COIN_QUEUE_WAIT_SECONDS` (30) a signal runs out of
  turn (logged, `/health` → `coin_queue.out_of_turn`) — a late order is
  worse. Details carry `queued_ms`. `DISPATCH_WORKERS` 8 → 16, because a
  waiting signal holds a dispatch thread (a box `.env` pinning 8 keeps 8).
  **A new caller of `_process_trade_job` gets the turn for free; never call
  `_trade_job` directly**, and never run one job from inside another on the
  same coin (it would wait for itself until the timeout).
- **Signals survive a restart (2026-12-13, `restart_safety`).** SIGTERM waits
  `SHUTDOWN_DRAIN_SECONDS` (20, under the unit's default 90 s stop timeout)
  for accepted signals and running retries, then flushes the state files. A
  journal (`out/inflight_signals.json`, written on accept, cleared when the
  job ends) catches what a crash cut off: at the next start an EXIT younger
  than `RESTART_REPLAY_SECONDS` (600) runs again with `announce=False` (it
  re-reads positions, so nothing closes twice); **an ENTRY is never re-run**
  (some accounts may have filled — a second run doubles them), only reported
  with the old exits in one `_send_private` note. The retry queue
  (`out/retry_queue.json`, young jobs carry on, old ones raise the red
  abandoned alert with a `why`) and the duplicate memory
  (`out/recent_signals.json`, wall-clock times) are saved too. Every write
  goes through `state_file`: atomic, never raises, and on a background writer
  so a signal never waits for the disk (tests call `state_file.flush()`). A
  submit refused by a shut-down pool answers 503. All of `out/` is already
  writable for `pixelalpha` (`ENGINE_WRITABLE_DIRS`). A re-run exit is
  journaled again under its ORIGINAL `accepted_at`, so a crash loop ages out
  of the window instead of re-running for ever. `/health` → `in_flight`
  (`started_at`, `last_restart {rerun, reported}`) + `coin_queue` feed Admin →
  Services' "Signals in progress" row (`ServiceBoard::signalQueueItem`,
  amber on an out-of-turn run, a reported leftover or 3+ waiting on a coin).
- **Poller weight is not evenly spread.** Per account per tick, balances /
  positions / transfers cost weight 5; past-positions (`/fapi/v1/income`) costs
  **30**. Against Binance's 2400/min per-IP ceiling that one loop is ~95% of the
  budget and decides how many accounts the platform carries — which is why
  `PAST_POSITIONS_FETCH_INTERVAL` is **180s, not 60s**, and why it is the first
  interval to raise. Balances at 300s are ~3%; leave them. **Caching cannot
  help**: `/fapi/v3/account` is signed per account key, so no two accounts can
  share a response. What they share is the IP's weight budget, so the only
  levers are interval and spread (`POLLER_START_STAGGER_SECONDS`).
- **Leverage per coin (2026-11-10).** An entry asks for `assets.leverage`
  (Admin → Trading Assets → Sizing → Leverage, 1–125) when the coin has one,
  else the alert's `leverage`, else `BINANCE_ABCD_DEFAULT_LEVERAGE` (25; 0 =
  leave the account's own setting alone) — `webhook._effective_leverage`.
  Per venue (one asset row per broker), applied at once (never pending), absent
  on a write = unchanged, recorded in Change history and on each entry detail
  (`leverage`) and the venue's trade_logs row. Built because Binance stopped
  allowing 25× on SANTOSUSDT on 2026-11-09: `set_leverage` answered `-4028
  Leverage 25 is not valid`, which the engine only LOGGED, and every order then
  failed `-2027 Exceeded the maximum allowable position` — even 250 SANTOS
  (~$98) — which read as "too big" and sent us shrinking the size. A refused
  leverage is now carried on the failed entry (`leverage_refused`, appended to
  the error) and `notify._leverage_fix` adds a "set it in Trading Assets" line.
  Exits never set leverage.
  **A refused leverage steps DOWN first (owner, 2026-11-27):** 15×, then 10×
  (`hooks.LEVERAGE_FALLBACKS`, env `BINANCE_ABCD_LEVERAGE_FALLBACKS`, empty =
  off), only values below the refused one, and never after a transient,
  rate-limited or credential refusal (a lower number cannot fix those). The
  step-down is cached per account + coin by the leverage ASKED for
  `LEVERAGE_CACHE_TTL`; a total refusal is never cached. The entry carries
  `leverage_fallback {asked, used, refused}` (Signal Log pill), the admin chat
  gets one "Leverage lowered" note per venue + coin per day, private feeds name
  it on the account's line. `leverage_refused` now means even 10× was refused.
- **Live orders:** accounts with `demo=1` route to the Binance futures testnet;
  everything else is REAL. Entries fail closed on unconfigured assets.
- **Sizing & the deposit gate** (`_scale_qty` + `_deposit_gate` in
  `routes/webhook.py`). Two independent rules, both entry-only — **exits are
  never gated, so an open position is always closable**:
  1. **Deposit gate** — an account may only OPEN a position once its
     `total_deposit` (deposited capital net of withdrawals) reaches
     `BINANCE_ABCD_MIN_DEPOSIT` (1000). Gated on **deposit, not balance**: an
     account funded above the minimum keeps trading after a drawdown well
     below it. An unknown deposit **fails closed** (skip reason
     `deposit unknown`). Set to 0 to disable.
  2. **Size** — `BINANCE_ABCD_REFERENCE_BALANCE` (1000) is the balance earning
     one `base_size`. Below it every account still gets exactly one
     `base_size`; above it BTCUSDT (`COARSE_STEP_TICKERS`) steps in whole
     multiples per reference block, everything else in tenths, floored.
  3. **Stack cap** — how many entries may stack in one open position, counted
     in THIS ACCOUNT'S entry size: `stacks_now = open_amount / quantity`,
     refused when `stacks_now + 1 > max_increments`. Per symbol AND side, so a
     long stack never limits a short. Dividing by the raw `base_size` instead
     (as it did until 2026-08-05) made the cap one fixed absolute size for
     every account, so anything from ~3× the reference balance up filled it
     with its first entry and could never add — the cap has to scale with the
     size it is capping.
     **The `assets.max_increments` COLUMN is a max position SIZE, not a count**
     — the name is inherited from the mother schema, whose migration comments
     it "Max position size", and `binance-flask` reads it the same way. The
     count is DERIVED once, in `assets_api._increment_cap`:
     `max_increments = max(1, round(max_size / base_size))`, and everything
     downstream sees `max_size` (units) and `max_increments` (entries) as two
     separate keys. Until 2026-08-13 the engine read the column as a count, so
     LTCUSDT's `42` (= 3 stacks of 14) meant "42 entries" and **the cap never
     fired** — an account reached a 4th increment against an intended max of 3,
     and the Telegram line read `Increment (4/42)`. The count is
     balance-independent by design (it is a property of the asset); only the
     size each account trades scales with its balance, which is what makes one
     cap correct for a 500 and a 50,000 USDT account alike.
     **The MAIN account's full stack holds everyone back** (owner,
     2026-10-14): when the master is already full on the coin and side, no
     account adds — even one with room of its own (on 13 Oct a customer who
     had closed his RENDER short by hand read 0/3 and got a fresh entry while
     the master sat at 3/3). `_main_account_full` judges the master per venue
     in `_plan_exchange` with the SAME `_stack_verdict` every account's own
     cap uses; skip reason `main account at max` (+ `main_increment`), checked
     AFTER the account's own cap so a full account still reads `maxed
     sizing`; SignalHealth `main_full` (normal); the admin note lists them as
     "Held back". Live, untargeted entries only — never a retry, a targeted
     manual trade, or an exit; no master on the venue (MEXC) or an unreadable
     master size = not full.
  4. **Streak sizing** ("Streak Sizing Settings", 2026-10-09, employer's
     request; LTC and RENDER first, any asset can use it). After N LOSSES —
     or N WINS — in a row on a coin, an account's next ENTRY uses a size the
     admin TYPED for that step instead of base_size — manual amounts, never
     percentages — and that size then goes through `_scale_qty` exactly like
     base_size. Shipped loss-only in the morning, generalised to wins the
     same day (migration `…000002` copied the loss rows). Config:
     `assets.streak_sizing_enabled` + `asset_streak_sizes` (asset_id, kind
     `loss`|`win`, streak 1–10, size; unique per asset+kind+streak), edited on
     Admin → Trading Assets → **Streak Sizing Settings** tab
     (`?tab=streak-sizing`; the old `?tab=loss-sizing` still opens it) or in
     the asset form; both go through `App\Services\Assets\StreakSizing::replace`.
     Rules:
     - **Customers size on the MASTER's run, not their own (owner + Dima,
       2026-11-13).** On SANTOS a customer's fill a few cents worse than the
       master's turned a master WIN into a fee-sized loss of their own, and the
       ladder cut them to ⅓ size for the week's best trade.
       `StreakSizing::followedRuns` gives every account owned by a `user` or
       the `master` the master's run (`masterRun`: its real-money accounts on
       the venue, `KillSwitch::masterKeys`, read as ONE history); testers and
       other staff keep their own (testers trade another feed); a venue with
       no real-money master (Bybit's is demo) keeps everyone on their own run.
       Both streak endpoints use it and also return `master_run`. The engine
       is unchanged — it still reads one run per `api_key`.
     - **A run is a series of closes on that coin**, long and short
       together, newest first while the result repeats, keyed by `api_key` (a
       new key starts at base). It is SIGNED: -3 = three losses in a row, +2 =
       two wins. The CURRENT run decides, so a win ends a losing run and vice
       versa — with no win steps, any win means base (the loss-only
       behaviour). One past-position row = one trade (a stacked close is one).
       Win = `realized_pnl > 0`; 0 is a loss; a NULL P&L row is skipped;
       sandbox rows never count, nor does a close made OUTSIDE the bot
       (`close_source = outside`, 2026-10-14 — see "Asset safety rails").
       `StreakSizing::runs` is the ONE definition (followedRuns layers the
       master rule on it),
       served to the engine as `GET /engine/{x}/streaks?symbol=&depth=` (one
       window-function query on the `(api_key, symbol, closed_at)` index, once
       per signal, only for an asset with a ladder; depth = deepest step of
       either kind) and to the tab as `GET /admin/assets/{id}/streaks`.
     - **The deepest step of the run's kind at or below its length applies**;
       a blank step carries the previous one; past the deepest it keeps
       applying; none reached = base (`webhook._streak_size`).
     - **An unreadable run trades BASE size** (owner's call) — recorded as
       `streak_known: false`. Not "smallest size", not skip.
     - **The stack cap still divides by this entry's own size** (every entry
       of an open stack shares one step — the run only moves when a trade on
       the coin closes), plus a size ceiling whenever a step is active:
       `current + quantity` may never pass `max_increments × normal scaled
       entry`, the asset's max position size. That also means a WIN step
       bigger than base fills the cap sooner (base 5, max 15: 7 + 7, no third).
     - **`Increments Closed` divides by the streak size** (the exit plan reads
       the runs too), so the close message and public trade count stay right.
     - **Absent ladder fields on an asset write mean UNCHANGED** (the card's
       on/off toggle re-posts only the asset fields); a form that sends
       `streak_sizing_enabled` owns the ladder. A repeated (kind, streak) is a
       422 (`StreakSizing::validateDistinct`), checked before any write.
     - Never in the trader catalog (`GET /assets`), like base_size.
     - Signal Log shows the step per account (`streak_run`, `streak_kind`,
       `streak_step`, `streak_size`, `streak_known`, `normal_quantity` in the
       sizing block — only written for an asset with a ladder).
     - **The closed trade keeps the step too** (2026-10-14,
       `App\Services\Positions\EntryStreak`): an entry on a laddered coin
       writes `streak_kind/run/step/size/base_size` onto its `open_strategies`
       tag (whose `strategy` is now nullable); the exit reads the tag back
       and posts the five fields with the close, null-filled as ONE unit on
       `{x}_pastpositions`. Recorded at entry only, never reconstructed from
       history (the ladder may have changed). **A customer's payload carries
       `streak {kind, run, effect}` only** (smaller / larger / same) — the
       sizes stay staff-only like base_size; staff payloads add step + both
       sizes. Shown by `StreakTag` under the size on every closed-trade table.
     - **Step helpers calculate ONCE** (owner chose option A, 2026-10-09):
       the per-step calculator and "Build steps for me" turn "decrease by
       0.25 / 25% of base or of the previous step" into plain numbers. A later
       Base size change does NOT move the steps — the UI says to rebuild.
  5. **Kill switch** (2026-10-09, employer's request; `App\\Services\\Assets\\KillSwitch`).
     Per asset, `assets.kill_switch_losses` (1–10, NULL = off): when the
     **MASTER's** real-money account (owner `type = 'master'`, demo 0, not
     sandbox) loses that many trades in a row on the coin, the asset is
     switched OFF for everyone — the same `enabled = 0` an admin sets, so no
     new entries while exits still close (exits skip asset gates). Rules:
     - **Only the master counts** — everyone follows its signals; streak
       sizing reads each account, the kill switch reads the strategy.
     - **Checked after every `past-positions/sync` that inserted or updated a
       master row** (a close's P&L can land a sync later), never throwing
       into the sync. Only closes after `kill_switch_armed_at` count; a NULL
       P&L row is skipped; a win ends the run. **A loss is judged BEFORE
       fees (owner + Dima, 2026-11-17):** `realized_pnl + COALESCE(exchange_fee,
       0) < 0`; a close that won on price and went negative only through the
       fee (SANTOS 13 Nov: +1.94 → −0.35) ends the run like a win. Streak
       sizing still judges after fees.
     - **Armed** when the count is set/changed and when the coin is turned
       back ON (`Asset::booted` saving hook — which also clears
       `killed_at`/`killed_reason`), so the run that tripped it cannot trip
       it again. Turning back on is MANUAL (the asset's on/off toggle).
     - **Trips once**: a conditional update on `enabled = 1`, so racing syncs
       announce once. Announced best-effort three ways: Admin Overview
       caution strip (`attention.killed_assets`, all staff; cache forgotten on
       trip and on re-enable), the `team-kill-switch` email (live, team list),
       and the admin Telegram group via engine `POST /admin/kill-switch`
       (`EngineCache::killSwitchTripped` → `notify.notify_kill_switch`,
       `_send_private` — never the public channel).
     - While a coin is off, its entry signals still arrive and are rejected
       in the admin chat as `asset_disabled`, with a line saying it was the
       kill switch and why (2026-11-09 — see "Rejected signals name their
       cause" below).
  `total_deposit` comes from `GET /api/engine/{exchange}/accounts` as
  `initial_deposit + (deposits − withdrawals)` over `binance_transactions` —
  **not** raw `initial_deposit`, which `EngineSyncController` writes once and
  never updates, so top-ups would otherwise never count. Same figure invoicing
  bills against (`BinancePnlSource::adjustedDeposit`).
- **Telegram:** every signal is announced to the channel **Voltrax Trades**
  (`t.me/voltraxtrades`, id `-1003995568293`) — entries, exits, realized PnL,
  plus ops alerts. `binance_abcd/notify.py`; config is `BINANCE_ABCD_TELEGRAM_*`
  and the bot token lives in the gitignored `.env` only. Off unless both a token
  and a chat id are set; `tests/conftest.py` forces it off so the suite never posts.
  **The public channel publishes no account counts** — an entry is
  side + ticker, `Increment (2/3)`, and the executed price; an exit is
  side + ticker, price, and the PnL percent.
  **That exit percentage is AFTER exchange fees (2026-09-23).** The venue
  reports `realizedPnl` GROSS, so until then the channel was the one surface
  claiming a bigger profit than the customer received, and the daily recap
  could never add up to the closes it was built from. `notify.report_exit_fill`
  now carries an estimated round-trip commission beside the P&L
  (`hooks.estimate_round_trip_fee`, mirroring `TradingFee::estimate` — quantity
  × exit price × the venue's taker rate × 2, `TAKER_FEE_RATES`), and
  `_pnl_percent` nets it. **The figure posted to `past-positions/sync` is
  still GROSS** — the API owns netting on ingest, and sending a netted P&L
  would net it twice. An unknown fee (no exit price yet) leaves that account's
  figure gross rather than treating the trade as free.
  **And it is the MASTER ACCOUNT'S figure, not a blend** (2026-09-23). The
  published track record is the master's alone, so a percentage pooled across
  every filled account could never reconcile with the daily recap built from
  it — the residual was ~0.05pp on 22 Sep and grows with every customer whose
  sizing sits differently against their balance. `GET /engine/{exchange}/accounts`
  carries `is_master` (from `user_credentials.type`, never the account's NAME,
  which any user can set), and `notify._master_reports` distinguishes three
  cases: the master reported → its figure; the flag is present and no report
  carries it → **publish no percentage at all** rather than a customer blend;
  no report carries the flag → pooled, because an engine deployed ahead of the
  API must not silently drop the figure from every message in the channel. The
  consequence to know: **a venue the master has no account on announces its
  closes without a PnL line** — true of MEXC until 2026-10-28, when the master
  connected a real MEXC account (`mexc_accounts` #2 "master", connected with
  an EMPTY futures wallet, so `initial_deposit` was set to 0 by hand: every
  dollar arrives as a dated transfer, and the pooled track record — which adds
  each master account's `initial_deposit` to its OPENING capital in May — is
  not restated). On Bybit the master's account is DEMO, so its figure there is
  play money. The
  exit PRICE stays pooled (a market fact, not a performance claim).
  How many customers filled is
  business information and the channel is readable by anyone (same rule as
  `/api/public/*`). Counts live in `trade_logs` and, where a human is needed,
  the admin chat: `notify_max_increments` lists the accounts already at their
  cap (`3/3 🟢🟢🟢 · no add placed`) so a stack that stops adding is visible
  without being mistaken for a missed trade.
  **`BINANCE_ABCD_TELEGRAM_ADMIN_CHAT_ID` routes every ops alert to the private
  group "Pixel Alpha Admin Control"** (2026-09-04) — account failures, capped
  stacks, rejected signals, poller errors, and the engine's restart ping. Until
  then it was unset, so `_admin_chat()` fell back to the PUBLIC channel and
  published all of it, account names included. That is what the key exists to
  stop, so **an empty value is a regression, not a default**: it silently
  re-opens the leak. It is a config-only fix — paste the id in
  `trading-flask/.env` and run `sync-engine-env` (the key is already in
  `MIRRORED_ENGINE_ENV_KEYS`). `notify_startup` sends with `_send_admin` for the
  same reason: it carries account and asset counts.
  **The PUBLIC messages are mirrored to a Discord channel as coloured embeds**
  (2026-09-18, `binance_abcd/discord_notify.py`; green long entry, red short,
  exit by PnL sign, blue recap). `notify._send_public` is the one path to
  Discord and only the three public builders call it; admin builders go
  through `_send_admin` → `_send`, which knows nothing about Discord — so an
  ops alert cannot reach the mirror by construction. **No admin webhook, no
  fallback**, for the reason above. It is independent of Telegram
  (`BINANCE_ABCD_DISCORD_WEBHOOK_URL` alone turns it on; an exit batch opens
  when either destination exists) and posts on a ONE-worker pool with a single
  `Retry-After` retry — order preserved, and the month-end tick's six recaps
  do not trip Discord's 5-per-2-s bucket. The URL is a credential (last path
  segment = token): gitignored `.env` only, in `MIRRORED_ENGINE_ENV_KEYS`, and
  scrubbed from every log line — a `requests` error quotes the request path.
  **A positive DAILY recap is also posted to the Discord "wins" channel as an
  image card** (2026-09-28, `BINANCE_ABCD_DISCORD_WINS_WEBHOOK_URL`, mirrored,
  secret like the other). `binance_abcd/win_card.py` draws the admin P&L card's
  design with Pillow (fonts + logo bundled in `binance_abcd/assets/`, OFL) —
  keep it in step with `PnlShareCard.tsx`. Figures come from the SAME public
  series as the recap (`reports.build_win_card`: day return, trades, month-to-
  date curve + %, green-day streak, top asset), so it cannot say more than the
  recap. "Positive" is judged on the recap's 3-dp rounding; per venue; daily
  only. The post is the card ALONE (green embed, no title/text — owner's call,
  and the card drops the bottom wordmark and "after exchange fees"); the text
  embed is only the fallback when rendering fails (or Pillow is missing).
  Preview locally with `python -m binance_abcd.reports wincard [YYYY-MM-DD]`
  → `out/win_card_<exchange>.png`, posted nowhere.
  **`Increment (2/3)` is the stack depth this entry reached** = pre-entry
  `stacks_now + 1`, over `assets.max_increments` (`(#2)` when the asset has no
  cap). Derived from the batched `positions/check` read the fan-out already
  makes — the reference bot in `binance-flask` re-reads the new position size
  from Binance per account per signal purely to print this number. Published
  as the **MASTER account's** depth (2026-09-23), like every other figure the
  channel publishes. Falls back to the most common depth among filled accounts
  when the master did not fill, or when the API sends no `is_master`: one user
  who connected late is still at #1 while everyone else is at #3, and the mode
  keeps them from deciding what the channel says.
  **`Increments Closed (3/3)` is its mirror on the close** (`_closed_increments`)
  = `closed_quantity / _scale_qty(...)`. The divisor is the SCALED entry size,
  never the raw `base_size`, for the same reason the cap is measured that way:
  a 5,000 USDT account's entry is several base sizes, so base_size would report
  a 3-increment position as 15. Fail-soft — **exits skip every asset gate**, so
  a close must still work for a ticker whose asset row was disabled or deleted
  since the entry; no asset row just means the line is omitted. The count is
  measured against TODAY's balance, so a position opened before a large PnL
  swing is divided by a slightly different entry size than the one that opened
  it — the same approximation `stacks_now` carries, and why it is rounded.
- **Scheduled recaps** (`binance_abcd/reports.py`, 2026-09-07) are the ONE thing
  the engine posts because a clock ticked rather than because a signal fired.
  **SINCE 2026-12-01: UTC days, days ADDED, 00:15 UTC for the day that just
  ended, no `published_closes` — see "One return % everywhere"; the Manila /
  chained / sum-of-close-lines bullets below are history.** Until then:
  **daily 23:55, weekly Friday 23:55, monthly last-day 23:55 — Asia/Manila**, to
  the PUBLIC channel (`BINANCE_ABCD_REPORT_*`, mirrored to prod).
  **They are built from `GET /api/public/track-record`, never from a fresh
  query**, and that is the whole design. It cannot leak — the channel is
  world-readable, so a recap may carry percentages, TRADE counts and tickers
  only (a ticker is already public on every entry the channel announces), and
  sourcing it from an already-public endpoint makes that structural rather than
  remembered (there is no balance or account count in the payload to print by
  mistake; a test asserts it). And it cannot disagree with the landing page,
  which renders the same series — a second P&L walk would drift, and then the
  site and the channel would publish two different track records for the same
  month. So `reports.py` touches neither Binance nor the DB: it slices the daily
  series and chains it, and `notify.notify_report` owns what the channel may say.
  - **Days are MANILA calendar days, and every recap ends on TODAY** (2026-09-16;
    until then the series was UTC days and each recap covered the *previous*
    one, so the "daily" posted at 23:30 Manila described a day that had ended
    at 08:00 that morning). The API buckets the track record in
    `services.track_record.timezone` (`TRACK_RECORD_TIMEZONE`, default
    Asia/Manila) and publishes it as `payload.timezone`; `reports.py` cuts its
    window in THAT calendar (`series_timezone`, UTC fallback for an older API),
    never in `REPORT_TIMEZONE`, so the channel's "16 Sep" and the landing
    chart's "16 Sep" are the same trades by construction. The daily is the
    local day it fires in, the weekly the 7 days ending today, the monthly the
    1st → today (so `last` is the whole month; `<1-28>` is month-to-date). The
    stated trade-off: a close AFTER the firing time is on the site and in the
    weekly/monthly but in no daily — hence 23:55, the latest the ~3-min
    past-positions backfill and the endpoint's 5-min cache allow. A published
    percentage is still never reposted or revised.
  - **Chained, not summed** — same time-weighted math as the endpoint's own
    total, so a mid-period deposit cannot inflate it. **Except the DAILY
    (2026-09-28, owner's request):** its return, trade count and asset ranking
    are the SUM of the `PnL:` lines the channel posted that day
    (`binance_abcd/published_closes.py` → `out/published_closes.jsonl`, stored
    rounded as printed), so a lone +2.224% close recaps as +2.224% — the track
    record's walked capital had it at +2.189%. A day with no recorded close
    falls back to the track record; weekly/monthly still chain it.
  - **The DAILY recap ranks every asset traded** (`reports.rank_assets` +
    `notify._asset_ranking`, 2026-09-14) from the `assets` list each series
    point carries: per symbol, its realized P&L over the SAME capital as the
    day's `pct`, so the shares add up to the day's return. 🥇🥈🥉 for the top
    three **by rank, profit or not** (the podium says who did best; the signed
    percent beside it says whether best was good — medals-only-in-profit was
    tried and read as a missing bronze), everything below the podium numbered —
    a ranking that hides the losers is not a ranking. **Daily only, by design**: across
    several days the shares are SUMMED while the period return is chained, and
    a leaderboard that does not add up to the line above it is a question in
    the channel. **No all-time / return-on-capital line** — removed the same
    day; a recap is the period it names and nothing else.
  - **One recap per EXCHANGE** (2026-09-17). `GET /api/public/track-record`
    pools every exchange the master trades on into one portfolio (capital and
    P&L summed across `ExchangeSchema::supported()`, `exchanges: [...]` naming
    the contributors) and is what the landing page reads;
    `/api/public/track-record/{exchange}` is one exchange's slice, measured on
    its OWN capital. `reports.py` fetches the slice for every exchange in
    `hooks.EXCHANGES` and posts one message per venue (`Daily Report — 16 Sep
    2026 · Binance`, the label entries and exits already carry). An exchange
    with `available: false` (no real master account there) posts NOTHING —
    not "No trades closed" — and is marked done. State is per (kind, exchange)
    so one venue's failed fetch retries alone; a legacy one-date-per-kind
    state file counts for every venue. MEXC recaps start the day the master's
    REAL `mexc_accounts` row (#2, connected 2026-10-28) closes its first trade
    — the slice answers `available: false` while it has no closed trade, so an
    unfunded account posts nothing rather than "No trades closed".
  - **"Trades closed" counts INCREMENTS, not close orders** — settled
    2026-09-23, and **this rule has now been flipped twice; read the whole
    bullet before touching it a third time.** Binance merges a stacked
    position, so two entries announced as `Increment (1/3)` and `(2/3)` come
    back as ONE `pastpositions` row carrying `increments_closed = 2`.
    09-17 counted increments; 09-20 switched to rows, because the owner had
    held up the reference bot's recap (`binance-flask`
    `performance_report.py`: `len(rows)`) as correct for the 19 Sep day; 09-23
    switched back, because on 22 Sep the channel announced two entries and the
    recap then said "1 trade". The settled reading: **the count is what was
    OPENED, so it matches `Increments Closed (n/cap)` on the close message.**
    `PublicStatsController` sums `COALESCE(increments_closed, 1)` for every
    `trades` figure (series, assets, `stats.trades`). NULL = not recorded
    (history, poller rows) and is never backfilled from `position_amt`: the
    divisor was that account's scaled entry size at close time and is not
    recoverable later. **A consequence to state when comparing with Nexa:**
    binance-flask counts rows, so for a stacked day its recap reads lower than
    ours by design — that is the count rule, NOT a timezone difference. The
    two products' daily windows are the SAME day (binance-flask anchors at
    23:00 Bangkok = 16:00 UTC = 00:00 Manila, exactly the Manila calendar day
    this series buckets on).
  - **A failed fetch is not "no trades"** — `None` leaves the period unmarked
    and the next tick retries it, the same empty-vs-unavailable rule the pollers
    follow. `available: false` is an answer and is marked done.
  - **First run seeds `out/report_state.json` silently** so a deploy does not
    fire all three at once; a missed recap catches up only within
    `REPORT_CATCHUP_HOURS` (12), then is dropped.
  - `tzdata` is in `requirements.txt` because Windows has no tz database; an
    unusable timezone disables reports and alerts admin, never stops the engine.
- **Config:** env-driven, prefix `BINANCE_ABCD_*` — committed `.env.example`,
  gitignored `.env` (webhook secret + engine secret; engine secret must match
  `ENGINE_SECRET` in `sinegutrade-api/.env`, and the webhook secret must match
  `BINANCE_ENGINE_WEBHOOK_SECRET` there).
- **Prod mirrors the local `.env` for product keys.** The server's
  `engine/.env` is created once and never overwritten wholesale, but every
  engine deploy now upserts `MIRRORED_ENGINE_ENV_KEYS` (deploy script) from the
  local `trading-flask/.env`: the webhook secret and the whole
  `BINANCE_ABCD_TELEGRAM_*` block. Those describe the PRODUCT — which
  TradingView token, which channel — so prod differing from local is always a
  mistake. It is the mistake that made prod silent on Telegram for its first
  weeks while local posted fine, because `notify.py` disables itself unless
  BOTH a token and a chat id are set and the generated prod file had neither.
  **Never mirrored** (they describe the BOX, and copying a dev value breaks
  prod): `ENGINE_API_BASE`, `ENGINE_SECRET`, `FLASK_PORT`, `RUN_POLLERS`,
  `SYNC_POSITION_MODE_ON_STARTUP`. Config-only fix, no code, no test gate:
  `python .claude/deploy_sinegualcrypto.py sync-engine-env` (upserts + restarts).
- **Commands:** `python -m binance_abcd.main` (waitress), `python -m pytest
  tests/ -q` (620 tests, no network), `python webhook_tester.py` (Tkinter GUI
  trade sender — local or prod target, red banner on prod).
- **Naming trap:** root `src/` is the React app; the engine package is
  `binance_abcd/`, deliberately not named `src`. Python and TypeScript
  conventions never bleed across the boundary.
- **Not deployed yet:** prod needs an nginx location + systemd unit and an
  IP-restriction on `/api/engine/*` (see README's deploy TODO).

### TradingView alert setup

Paste this into a TradingView alert's **Message** box. **One webhook URL per
exchange — the URL decides which venue's accounts trade**, so a strategy that
should run on both needs one alert per URL with the same message:

| Venue | Prod webhook URL | Local |
|---|---|---|
| Binance | **`https://pixel-alpha.com/binance_abcd_webhook`** | `http://127.0.0.1:5010/binance_abcd_webhook` |
| MEXC | **`https://pixel-alpha.com/mexc_abcd_webhook`** | `http://127.0.0.1:5010/mexc_abcd_webhook` |
| Bybit | **`https://pixel-alpha.com/bybit_abcd_webhook`** | `http://127.0.0.1:5010/bybit_abcd_webhook` |

Same secret on all three (one engine). Each venue also has a **test-feed**
path (`/binance_test_webhook`, `/mexc_test_webhook`, `/bybit_test_webhook`)
with its OWN secret, trading tester accounts only — see "Tester role + the
test signal feed"; Admin → Webhooks lists them all. nginx proxies exactly these paths to
waitress on 127.0.0.1:5010; `/health` and `/admin/*` stay local-only. The older
`http://2.24.139.176/binance_abcd_webhook` still works — the bare IP is not
redirected — so existing alerts keep firing; move them to https when convenient.
The engine authenticates on the `secret` field alone — there is no signature header.

```json
{
  "secret": "<BINANCE_ENGINE_WEBHOOK_SECRET>",
  "action": "BUY",
  "symbol": "{{ticker}}",
  "price": "{{close}}",
  "leverage": 25,
  "strategy": "ABCD-v1",
  "sent_at": "{{timenow}}"
}
```

**The real secret is NOT in this file** — this repo is public on GitHub, so the
live token lives in gitignored `.claude/tradingview.creds.md` alongside a
ready-to-paste copy of the block above. Open that file, copy, paste into
TradingView.

Field contract (`trading-flask/binance_abcd/routes/webhook.py`):

| Field | Required | Notes |
|---|---|---|
| `secret` | yes | Must equal the engine's `BINANCE_ABCD_WEBHOOK_SECRET`; mismatch → `403 Unauthorized`. May also be sent as `?secret=` or a form field. |
| `action` | yes | `BUY` \| `SELL` \| `EXIT_LONG` \| `EXIT_SHORT` (case-insensitive). Exits skip every size/asset gate. |
| `symbol` | yes | Or `ticker`. A `BINANCE:` prefix is stripped, so `{{ticker}}` works as-is. |
| `price` | no | Or `close`. Informational — sizing uses the live mark price. |
| `leverage` | no | 1–125; defaults to 25 in the admin console. Omit to let the engine decide. |
| `strategy` | no | Free label stored on the position so the closing trade keeps it. |
| `sent_at` | no | Put `{{timenow}}` here: when TradingView fired the alert. The Signal Log compares it with when the signal reached us (the delivery proof — see "Signal delivery proof"). Unreadable = ignored, never a refusal. |
| `target_uni_ids` | no | Admin manual-trade only — restricts the fan-out to specific users. Never put it in a TradingView alert. |

Only enabled, non-sandbox accounts of non-suspended, non-overdue users receive
the fan-out — that filtering happens in `sinegutrade-api`, not in the alert.
One exception: an account paused for an unpaid invoice still receives EXITS
(`exits_only`, 2026-11-25), never entries.

## `pixel-telegram/` — VPS ops alerts (in this repo)

**A third codebase in this repo**, beside the React app and the engine: a small
Python package (`pixel_telegram/`) that reports the VPS to the private Telegram
group **Pixel Alpha Admin Control**. Full docs in `pixel-telegram/README.md`.

- **It is standalone on purpose.** It never imports `binance_abcd`, has its own
  venv and `.env` (`PIXEL_TG_*`), and runs from its own systemd timers. The
  situation it exists for is the engine being the thing that is down — a
  reporter living inside the engine goes quiet exactly when it is needed.
- **Two timers, one oneshot script.** `report` (`OnCalendar=00/4:00`,
  `Persistent=true`) posts CPU/RAM/disk bars, uptime, every watched unit's
  state and the engine's `/health`. `watch` (every 2 min) posts **nothing**
  unless something changed: a unit restarted or went down, or a resource
  crossed its threshold. Deployed to `/var/www/sinegualerts/telegram` with
  `deploy-telegram`; config-only changes go through `sync-telegram-env`.
- **A restart is `ActiveEnterTimestampMonotonic` changing**, not the human
  `ActiveEnterTimestamp` string (locale- and timezone-formatted, and it would
  have to be parsed back). Monotonic resets on reboot, so a reboot correctly
  reads as "everything restarted".
- **The first run seeds state silently** — a unit is only announced as
  restarted once it has been seen before, or the deploy itself reports every
  service on the box as freshly restarted. The one exception is a unit already
  DOWN on that first run: that is the report, not noise. `state/` is
  server-owned and excluded from the deploy sync for the same reason.
- **CPU is an AVERAGE since the previous check, never a 1-second glance**
  (2026-11-09). Each watch run stores `psutil.cpu_times()` in `state.json`
  (`cpu`) and reports busy time over the interval since the last one (30 s –
  15 min, else a 5 s sample); the report reads it and never writes it. A
  1-second sample read "CPU 96%" whenever it hit the top-of-minute burst of
  the box's two Laravel schedulers. That burst is also split now: Pixel Pay's
  cron starts at :30 (`deploy_pixelpay.py` `PAY_CRON_OFFSET_SECONDS`,
  `cron` command), Pixel Alpha's stays at :00.
- **Alerts are rate-limited but re-arm on recovery** — one message per metric
  per hour, and dropping back under the threshold clears the cooldown, so the
  next breach is not swallowed by an hour that started before the box recovered.
- **Nothing in it raises.** An unreadable unit reports `unknown`, an
  unreachable Telegram logs and exits 1, a truncated state file is treated as
  empty. A monitoring job that crashes needs its own monitor.
- **`PIXEL_TG_UNITS` is a list of `unit=Label` pairs, and the halves are
  different things.** The unit is the address systemctl resolves
  (`sinegualerts-engine`); the label is what a person reads in the group
  (`Pixel Alpha engine`) — the machine-name/product-name rule at the top of this
  file, applied to a Telegram message. **State is keyed by the unit, never the
  label**, so a relabel does not make every service look brand new and
  re-announce itself as restarted. Env-driven because the php-fpm unit carries
  the PHP version in its name; the deploy step prints the units actually
  installed so a stale name is visible rather than reading "not readable"
  forever.
- **The bot is the SAME bot as the public channel** — only the chat differs. It
  must be added to the group as an admin; the id comes from
  `python -m pixel_telegram.main chat-id`, never guessed. Token lives in the
  gitignored `pixel-telegram/.env` only (this repo is public on GitHub), and the
  deploy mirrors `MIRRORED_TELEGRAM_ENV_KEYS` logging key names only.
- **That bot's webhook belongs to Nexa staging's "strategy stars" (since
  2026-11-26).** Nexa's daily 2 PM PH strategy-star review (sinegu-api
  `cron/strategy_stars_daily.php` on Nexa staging) posts to Pixel Alpha Admin
  Control as this bot, with buttons. Their presses reach Nexa staging's API through
  a webhook on this token (callback_query only, secret header). So `getUpdates`
  on this token fails while it is set, and that includes the `chat-id` helper. Run
  `php cron/strategy_stars_webhook_setup.php --delete` in Nexa staging's api first,
  then set it again with no flag. Never add a poller to this bot. Nexa staging
  holds a copy of the token in its api/.env, so a token rotation here has to
  update it there too.

## Design reference

- **`DESIGN.md` (repo root, 2026-12-09) is the house style**: colour roles,
  the 7-step type scale, spacing/radius, card anatomy, chart rules (y-axis,
  real pixel width, `data-axis`), motion, touch and accessibility, and what
  to avoid. Read it before building or restyling a screen; where it and the
  handoff disagree, it wins. A redesign that must not move a figure is
  proven with `.claude/skills/screenshots/figures.mjs` (record before,
  compare after).
- `design_handoff_concept4/` — the original design handoff (README + `.dc.html` prototypes + assets). The React implementation in `src/` was recreated from it. Prototypes are reference-only; never ship them.
- Theme: dark (default) / light via `data-theme` on `<html>`, persisted in `localStorage['sinegu-theme']`. All colors are CSS variables defined in `src/index.css`.
- Fonts: Bricolage Grotesque (display), Plus Jakarta Sans (body), IBM Plex Mono (data/labels).

## Folder structure & conventions

Follow this structure as the app grows (feature-based once it passes ~10 pages):

```
src/
├── assets/              # images, fonts
├── components/
│   ├── ui/              # generic building blocks (Button, Card, Input)
│   └── <feature>/       # feature-specific components (e.g. landing/)
├── hooks/               # custom hooks (useAuth, useMediaQuery, ...)
├── lib/                 # pure JS/TS helpers — no React (formatters, validators)
├── services/            # HTTP layer — one file per API resource; components never call fetch/axios directly
├── context/             # React context providers
├── types/               # shared TypeScript types
├── pages/               # one file per route — thin, compose components only
│   └── admin/           # admin-portal pages (AdminDashboard, AdminUsers, AdminStrategies, AdminAssets, ...)
├── App.tsx              # routes only
└── main.tsx             # entry point
```

**Admin pages live in `src/pages/admin/`** — every `/admin/*` route page goes here
(imported in `App.tsx` from `./pages/admin/...`). User-side pages stay in `pages/` root.

When it grows into a full dashboard, migrate to `features/<domain>/` folders
(each with its own `components/`, `hooks/`, `api/`, `types.ts`) — test:
"deleting a feature = deleting one folder".

**Rules of thumb**

1. Extract a **hook** when `useState`/`useEffect` logic is reusable or clutters the JSX (see `theme.tsx`).
2. Extract a **util** to `lib/` when a function has no React in it.
3. Extract a **component** when JSX repeats or a section exceeds ~100 lines.
4. Keep **pages thin** — they compose; presentational components render.
5. One **API layer** (`services/`) — `sinegutrade-api` exists; the base URL lives in one place.

**UI conventions**

- **Scroll reveals:** use **AOS** (`aos` package) — `data-aos="fade-up"` + `AOS.init({ duration: 700, once: true, offset: 80, easing: 'ease-out-cubic' })` on page mount, `data-aos-delay` for staggering. Do not hand-roll IntersectionObserver reveals.
- **Filter / category switches always animate:** whenever changing a tab, category, or filter swaps the content that's already on screen (tables, lists, grids), the new content must replay a short reveal — never a hard cut. Wrap the switched region in a container whose `key` includes the active tab + every filter value (e.g. `key={`${tab}-${exchange}-${ticker}`}`) so React re-mounts it, and give it `className="animate-[fadeup_0.35s_ease-out]"` (the `fadeup` keyframe in `index.css`). Pattern reference: Positions page (`/dashboard/positions`) tables. AOS is for first scroll-in; this is for in-place re-renders on filter change.
  **Exception — Performance Analytics** (`/dashboard/analytics`, 2026-09-25): its
  figures update IN PLACE on a filter change — the current cards fade while the
  new payload loads ("Updating…"), no re-keyed reveal; cards with nothing to
  measure in the view are tinted down (`Dimmable`), and the first load shows
  `AnalyticsSkeleton`.
- **Filters (2026-10-14):** every admin list filters through the shared kit
  `src/components/ui/filters` (FilterPanel, FilterGroup, Segmented,
  FilterSelect, SearchField, DateRangeFilter, ActiveFilters) with state in the
  URL via `hooks/useUrlFilters` and date windows from `lib/dateRange` — the
  convention is written at the top of `FilterPanel.tsx` (scope → narrowing →
  dates; removable chips under the panel; the panel outside the re-keyed
  list). First user: the Signal Log; migrate other lists to it when touched.
- **Confirmation modals:** every significant/destructive action (delete, stop bot, disconnect exchange, irreversible submit) must be confirmed with the standard yes/no modal `src/components/ui/ConfirmModal.tsx` before executing.
- **Proper spacing:** give every element room to breathe — consistent padding/margins from the design-token spacing scale, no text touching or clipping against container edges, buttons, or icons (e.g. a title crowding a popover's close button), and comfortable gaps between rows, cards, and controls. Cramped layouts are a bug; fix spacing before shipping.
- **This is a PWA — responsiveness is non-negotiable:** every page and component must work and look right from small mobile screens up to desktop. Always design mobile-first, use fluid/responsive layouts (flex/grid, relative units, sensible breakpoints), keep tap targets comfortable, and verify each screen at mobile, tablet, and desktop widths before shipping. Never ship a layout that only works at desktop width.

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — type-check + production build
- `npm run lint` — oxlint

## Git

- **Remote:** `https://github.com/xlythefx/sinegu_crypto.git` — this is where the
  frontend repo is committed/pushed.
- **Single-developer project.** No PRs, no feature-branch review flow, no
  `Co-Authored-By` ceremony needed — commit straight to the working branch.
- **Only push to `main` when explicitly prompted.** Committing locally is fine
  whenever it makes sense, but never `git push` (to `main` or otherwise) unless
  the user asks for it in that message.
- **Auto-commit to `main` after every large chain of work** (2026-09-11). When a
  task lands as a coherent unit — a feature, a migration plus its ingest rule
  plus its tests, a deploy that changed prod behaviour — commit it on `main`
  without being asked, in BOTH repos if both moved (`sinegutrade-api` is
  `https://github.com/xlythefx/sinegu_crypto_api.git`). Stage only the files that
  chain touched; other people's uncommitted work in the tree stays out of the
  commit. The point is a rollback line: every prod-affecting change must be one
  `git revert` (or `migrate:rollback --step=1`) away from undone. Small
  mid-chain edits do not need their own commit.
- **Name a commit for what CHANGED, judged from the diff, not for what was
  asked.** Imperative subject line ≤ 72 chars that a reader can act on from
  `git log` alone — the behaviour and its boundary, not the file list:
  `Restore gross realized_pnl before 2026-09-11; net closes only from the cutoff on`,
  not `Update TradingFee and migration`. Never `Sync working tree`, `fixes`,
  `wip`. Body = why (the incident, the request, the trade-off accepted), one
  short paragraph; the diff already says what. A commit that touches a number
  someone has been shown (P&L basis, track record, invoicing inputs) says so in
  the subject.
- **Tag the two sides of a reversible decision** when a change restates data
  someone has already reported on, so "which version is the truth" is a
  `git checkout <tag>` rather than an archaeology session. Pair convention:
  `<topic>-<before>` / `<topic>-<after>`, same names in both repos. Existing
  pair: `pnl-net-history` (all history net of fees, LTC +545.66) and
  `pnl-gross-history` (history gross, new closes net, LTC +1,384.41) — the API
  tag's message carries the DB rollback command.

## .claude setup

- `.claude/settings.json` — permission allow-list (npm/tsc, php artisan/composer, deploy script). No secrets in it, ever.
- **Auto-allowlist hook** (`.claude/hooks/auto-allow.mjs`, wired in `settings.json` under
  `hooks`): whenever the user manually approves a permission prompt for a shell/WebFetch/MCP
  call, a generalized prefix rule (e.g. `PowerShell(php artisan *)`) is appended to the
  gitignored `.claude/settings.local.json` so the same kind of command never prompts again.
  Destructive first tokens (rm, Remove-Item, …) are never auto-added.
- **Two agents live in `.claude/agents/`** — one for frontend, one for backend:
  - `.claude/agents/frontend.md` — frontend specialist for this repo (React conventions above).
  - `.claude/agents/backend.md` — backend specialist pointing at `C:\wamp64\www\sinegutrade-api` (Laravel), using `sinegu-api` as read-only reference.
- `.claude/skills/screenshots/SKILL.md` — `node .claude/skills/screenshots/shots.mjs [route ...]`
  captures pages at desktop + phone width on SAMPLE data (`fixtures.mjs`; every `/api/`
  call is answered locally and nothing reaches pixel-alpha.com, which the dev build may
  point at) and opens a gallery in the user's browser. Use it whenever the user asks
  to see a page, and before calling a UI change done; look at the PNGs yourself.
- `.claude/skills/deploy/SKILL.md` — deployment procedure (`/deploy`), driving `.claude/deploy_sinegualcrypto.py`. **Live at https://pixel-alpha.com** (Ubuntu 24.04, origin `2.24.139.176`); the skill holds the flow (backup → build → upload → verify). Credentials live in gitignored `.claude/deploy.creds.json` only; never in committed files, and never use the mother project's servers from this repo.

## Notes

- **`sinegutrade-api` already exists** (Laravel + Sanctum, DB `sinegu_crypto` on WAMP) with
  the tables `assets`, `binance_accounts`, `binance_invoices`, `binance_pastpositions`,
  `binance_positions`, `binance_transactions`, `strategies`, `users`, `user_credentials`
  (plus Laravel's own cache/jobs/sessions/etc.). **Connect pages to it whenever possible**
  instead of leaving static data, and **always check the real `binance_*` columns** before
  wiring exchange data — match field names to the actual schema.
- Wire auth forms (currently client-state only via `preventDefault`) to the real API.
- Ticker / order book / chart / stats are static prototype data only until an endpoint
  exists; connect them to the API as soon as one does.

**`binance_pastpositions.realized_pnl` is NET of exchange commission for closes
from `TradingFee::NET_SINCE` (2026-09-11 00:00 UTC) on, and GROSS before it.**
The netting was built 2026-09-09 and applied to all of history; two days later
the historical rows were put BACK to gross (migration
`2026_09_11_000001_restore_gross_pnl_before_net_cutoff`) because the figures
had already been reported on and the restatement (LTC +1,384 → +546) read as
invalid data. The compromise is dated, not undone: **the column is deliberately
MIXED across the cutoff**, `exchange_fee IS NULL` is the row-level marker of a
gross figure in either era, `TradingFee::applyTo` refuses to net a close dated
before the cutoff (so a late-discovered old trade lands gross too), and any
total spanning the boundary — the by-asset chart, September 2026's monthly
P&L and its invoice, the public track record — is neither basis. Do not
"fix" the old rows back to net and do not net the new ones out; both were
decided.
Binance's `realizedPnl` on a fill — what the engine reads and posts — is GROSS:
`(exit − entry) × qty`, before commission and funding. Binance's own Position
History screen shows the same trade NET, so every screen we owned published a
bigger profit than the customer's exchange app did for the same trade (+$52.76
against 43.09 on one LTC close; the $9.67 gap was exactly the round-trip fee),
and invoices billed 20% of money the customer never received.
- **The conversion happens ONCE, on ingest** (`EngineSyncController::syncPastPositions`
  → `App\Services\Pnl\TradingFee`), never at read time. A dozen readers touch
  `realized_pnl` — dashboard, analytics, calendar, referrals, `BinancePnlSource`,
  the public track record — and netting at the column is what stops them
  disagreeing about whether the number they hold includes fees. The engine stays
  unaware: it reports what the exchange said, the API decides what that means.
- **The fee is ESTIMATED, and stored** in `exchange_fee`, so gross is always
  recoverable as `realized_pnl + exchange_fee` (which is how the migration
  reverses). It cannot simply be read from Binance: the real commission is per
  FILL and the ENTRY half belongs to the entry order, which a closed-trade row
  never references — the same gap that leaves `entry_price` null. Capturing it
  truly means aggregating `/fapi/v1/income` for COMMISSION + FUNDING_FEE, and
  that endpoint is already ~95% of the poller's weight budget.
- **The estimate is trustworthy only because the engine places MARKET orders
  exclusively**, so every fill is a TAKER fill at the flat published rate
  (`services.binance.taker_fee_rate`, 0.05%/side) — there is no maker/taker
  ambiguity to guess wrong. Verified against the real closes to within two cents.
  If limit orders are ever added, this estimate stops being valid.
- **Null is not zero.** The webhook writes a close before Binance indexes its
  fills; with no exit price there is no fee to estimate, so `exchange_fee` stays
  null and that row's P&L stays gross until the poller backfills both together.
  A zero fee and an unknown fee bill differently.
- **Neither migration touched issued invoices** (they store their own
  `realized_pnl` snapshot) nor the HWM (measured on exchange-reported equity,
  not on this column). Invoice-scenario rows (`SBXINV-…`) are excluded from
  both: they are seeded straight into the table with hand-derived figures and
  never pass through the netting ingest.
- **The published track record follows the column**, since `PublicStatsController`
  reads it — so it, too, is gross before the cutoff and net after.

**The estimate is the starting point, not the final word (2026-09-14).** The
engine now ships the exchange's own fee RECEIPTS and the API replaces the
estimate with them per close: `exchange_fee` = entry commission + exit
commission + funding attributed to the position, and
`binance_pastpositions.fee_source` says which figure a row holds — `NULL`
(gross row), `estimated`, `actual`, or `manual` (an admin typed the P&L;
`AdminController::updatePastPosition` stamps it, and nothing automatic
touches that row again). Customers see the amount plus an `est.` pill only
while `estimated` (`components/positions/FeeLine.tsx`); the other words are
admin-only (Admin → Trading Positions has a Fee column).
- **Receipts are their own table, `exchange_fee_receipts`** — one append-only
  row per charge: every userTrades FILL (its `commission`/`commissionAsset`,
  qty, side, `positionSide`, `realizedPnl`; `ref` = the fill id, which is
  PER SYMBOL, hence `symbol` in the unique key) and every FUNDING_FEE income
  row (`ref` = `tranId`). `amount > 0` is money OUT; funding is stored
  negated so a credit is negative and a trade's fee is a plain sum. `asset`
  is stored as reported and never assumed.
- **Entry fills are captured at ENTRY time.** The past-positions poller's
  income call is now unfiltered (REALIZED_PNL + COMMISSION + FUNDING_FEE, the
  same weight-30 request), with a second watermark `out/last_fees_sync.json`.
  A COMMISSION row is what puts a symbol on the fee fetch list, so an entry's
  fills reach the ledger hours before its close — the closes flow alone only
  ever reads fills since the LAST close and would never see them. Every fill
  is shipped, even at zero commission: its quantity is what the replay needs.
  Seed lookback `BINANCE_ABCD_FEES_LOOKBACK_HOURS` (168; userTrades goes no
  further back, the cursor is clamped). The fee mark holds whenever any
  userTrades read for the account failed — a receipt skipped once is skipped
  forever. Closes payload and endpoint are byte-identical to before.
  **MEXC and Bybit do not re-send what was accepted (2026-12-09).** Their
  builders keep every charge newer than the fee mark minus the 5-min overlap,
  so on a quiet account the last receipt was POSTed every tick forever.
  `fee_receipts.unsent` / `remember` keep `out/last_{mexc,bybit}_fees_sent.json`
  (refs accepted inside the overlap, saved only with a successful POST, like
  the marks), and a coin with a new close in the tick re-sends its receipts,
  because a fees POST naming the pair is what rebases the close. Binance never
  had the repeat (it reads only symbols with a COMMISSION newer than the mark).
- **Attribution is a replay, in Laravel, pure** (`FeeAttribution`, keyed on
  `(symbol, position_side)` — the engine runs HEDGE mode, `BOTH` is a
  fallback by net sign). Entry fills pile into the open bucket, funding
  charged while it is open attaches to it, the closing order takes the
  bucket (pro-rata on a partial close). Three refusals, never guesses:
  `entry_missing` (position predates the ledger, or a webhook row with
  `order_id = 0`), `entry_qty_short`, `non_usdt` (BNB fee discount — summing
  BNB and USDT is not a fee). A refused close stays `estimated`;
  `php artisan fees:reconcile --dry-run` prints the reason, the row does not
  store it.
- **The rebase keeps `gross = realized_pnl + exchange_fee`** (`FeeRebase`):
  gross is recovered from the row, the actual fee comes off it. Never
  touched: pre-cutoff rows (still gross by decision), `is_sandbox`,
  `SBXINV-%`, `manual`, `realized_pnl IS NULL`, `order_id = 0`. An `actual`
  row is never downgraded; a late funding receipt moves it again. Runs
  synchronously in `POST /engine/{exchange}/fees` for the posted pairs, and a
  rebase failure never fails that request (a 500 would make the engine
  re-send the same rows into the same exception every tick); daily
  `fees:reconcile` at 00:30 UTC is the safety net. Issued invoices keep their
  snapshot; post-cutoff figures customers have seen move by cents plus funding
  — tags `fees-estimated` / `fees-actual` in both repos mark the two sides.
- **Rollback**: engine `git revert` (the API tolerates silence), then API
  `git revert` + `migrate:rollback --step=2` (re-estimates `actual` rows, drops
  the receipts table and `fee_source`), then frontend.

_(The %s on these pages: "One return % everywhere" near the top wins over the per-page notes below — pooled views now weight each account by its money, and `pct_base` is gone.)_

**Every customer P&L page leads AFTER exchange fees, with a "Profit shown:
After fees / Before fees" switch (the user, 2026-11-30: "after fees on
everything by default, still has flip for before fees").** Until then the
dashboard and Analytics led BEFORE fees (2026-09-15, "how did the strategy
do"), and Dima read the master's November as +5.0%. The switch
(`components/ui/FeeBasisSwitch`) sits at the top of the Dashboard,
Performance Analytics, Asset Performance and the trader's strategy page;
`context/FeeBasisContext` (provider in App above the routes, like the
exchange filter) holds ONE choice per device (`pixel-alpha.fee-basis`,
default `net`; `lib/feeBasis`). EVERY figure follows it, ratios included
(win rate, PF, expectancy, drawdown, Sharpe, per-coin stats, the calendar
cells, the Date Range tiles and the Period Return breakdown), because a fee
can turn a small win into a loss. The API therefore sends every ratio both
ways (`UserStatsService::tradeRatios`, `metrics.*_net`, series
`win_rate_net` / `profit_factor_net`, Analytics `quality_net` / `risk_net`,
asset-performance `net`); a new customer figure needs its twin too. The
other basis is always the three-line hover *Before fees / Exchange fees /
After fees* (`components/ui/PnlBreakdown.tsx`, portaled to `<body>` because
the rail clips overflow and every AOS card is a transform; `hoverOnly` for
figures inside a button or link, whose tap has its own job).
**Total Return % = the daily % added up (the user, 2026-11-30)** —
`lib/periodReturn.periodReturnOfDays` over the days in view, the Date Range
tile's Period Return, so the card, that tile, the calendar and "Customer
profit" show ONE number; the dollar line beside it is closed-trade P&L. It
used to be P&L ÷ `baseline` (deposits − withdrawals EVER), which a
withdrawal shrinks: the master's November read +5.0% (an $8,000 withdrawal
on 20 Nov) for a +1.70% month, and a customer who withdrew everything read
+594%. The API still sends `total_return_pct`; nothing shows it. Accepted
cost: over all time, a customer who cycles large sums can read a positive %
with negative dollars (wins on small balances, losses on big ones).
**A trade's % is its P&L over the balance it was SIZED on (Dima,
2026-11-30)** — `{x}_pastpositions.entry_balance`, carried from the entry's
`open_strategies` tag (size-weighted over a stack; `entry_first` restarts
it; every entry tags and every exit reads it, after the order). A day's % =
its trades' %s added (`UserStatsService::dayPercents` / `tradeBase`); a day
with no entry balance keeps the old day-start formula to the cent. Only when
ONE account's money is in view (`singleCapital`): pooled views (master
across venues, Platform) keep the pooled day start, because one account's
balance is not the pool's. `MasterComparison` shares use the same base;
chip-filtered analytics get `daily_pct_filtered` from the API. Old closes
were filled from the Signal Log (`positions:backfill-entry-balance`; NULL =
no logged entry). The rule per surface:
- **ADMIN strategy pages lead AFTER fees (the user, 2026-11-19: "always show
  after fees first, before fees on hover" — then "only purely admin")** —
  admin strategy list + detail, the Strategies leaderboard / By exchange. On
  18 Nov a SANTOS list read all green before fees while Binance showed red
  (+$0.18 on price, −$2.07 after a $2.25 fee). Every figure there, the ratios
  included, is `realized_pnl`; before fees is the hover (`PnlBreakdown`) and a
  sub line. The trader's strategy pages and the Analytics "Strategy
  Analysis" card pass the switch's basis (`useFeeBasis`) as `PnlBasis`
  (`lib/strategyStats.ts`; `EquityCurveCard basis`).
- **Dashboard + Analytics: one basis per page**, the switch's: the equity
  curve is `equity` after fees (ends on the exchange's balance) or
  `equity_gross` (the anchored curve plus cumulative fees, ends at balance +
  fees), and the ratio stats are on the same basis, or the drawdown would not
  match the curve above it. Analytics has an **Exchange Fees** KPI card of
  its own.
- **The calendar cell follows the switch** (after fees by default — a day is
  what landed), with both bases on hover and in the day popup's header. Every cell also shows
  its **percentage of the balance that day STARTED with** (2026-09-28,
  `start_balance` / `pct` / `pct_gross` per day from `dailyPnlDays`, via the
  same `UserStatsService::capitalWalk` Analytics uses for `daily_capital`) —
  never today's balance, which let a deposit rewrite every earlier day. `pct`
  is null when no capital is on record. The old Amount/% toggle (it divided
  by today's balance) was removed then; **a $ / % switch came back on the
  trader dashboard's calendar and every `AdminPnlCalendar` on 2026-11-20**
  (request via the user), over that same per-day `pct`: it picks which
  figure leads the cell and what the tint measures, ONE choice per device
  for all calendars (`hooks/useCalendarUnit`, `pixel-alpha.calendar.show-pct`;
  cell text + tint in `lib/pnlCalendar.ts`). Below 480px the cell rounds the
  % to 1 dp so it fits. A cell tinted at or above `STRONG_TINT` prints in
  `text-text`, never green-on-green / red-on-red.
- **Positions page and admin user detail keep `realized_pnl` / `total_pnl`
  (after fees)**: a total beside a list of net trades must sum to them.
- **The ADMIN's read of one user** (owner, 2026-11-10, "priority after
  fees", after Dima read a customer's October as +$190 and the bill was 20%
  of +$120.18) has the same switch, plus `AnalyticsView adminView` (set only
  by `UserAnalyticsTab`): the "Profit after exchange fees" card and the
  monthly table carrying each month's invoice (fee + status, click → the
  invoice's page `/admin/invoices/:id`).
- **Invoices store the month's closes before fees too** (`realized_pnl_gross`,
  `exchange_fees` = gross − `realized_pnl`, so a row always reconciles;
  NULL = not recorded). `components/billing/InvoiceWorkings.tsx` ("How this
  bill was worked out") restates the row in the rule's order; invoices made
  before 2026-11-08 stored the plain balance as `performance_equity` and are
  told the old way. Analytics transfers carry `currency`: a BNB fee top-up is
  listed as BNB and left out of the dollar totals (`baseline` unchanged).
The switch is server-side, once: `UserStatsService::withFeeBasis()` stamps
every row with `pnl_gross` / `pnl_net` / `pnl_fee` / `fee_known`, and
`feeSummary()` returns `{total, trades_with_fee, trades_without_fee, since}`.
Payload convention: the gross figure keeps the plain key, its twin is `*_net`
(`realized_pnl` / `total_pnl` are the exception — they stayed net and gained
`*_gross`, for the readers above). Pre-cutoff rows carry no fee, so before ==
after for them; `trades_without_fee > 0` is what makes the hover print "fees
are recorded from Sep 11, 2026" rather than a $0 that reads as free trading.
Strategy math is client-side (`lib/strategyStats.ts`: `tradePnl` = after
fees / `tradePnlGross` / `tradeFee`, `tradePnlOn(t, basis)` for the ratios —
net on admin, gross on the trader's; twins `*Gross`), fed `exchange_fee` by `/admin/strategies` and
`pastPositionsToStrategyTrades`. The public track record is untouched.

**Period Return now ADDS the saved daily % (2026-10-05, Christian's request:
"yesterday 4%, the day before 1% → between the two I see 5%").** Each day's
% is the P&L calendar cell (`UserStatsService::dailyReturns` — the ONE
function behind both, 2 dp), saved in `daily_returns` (uni_id, scope =
'all'|exchange, day). `GET /analytics` syncs its scope from the data it
already loaded and presents the stored rows as `daily_returns`;
`pnl:daily-returns` (every 15 min, at :07 / :22 / :37 / :52) covers users who never open the page. A
row is rewritten when its day's trades change and dropped when they are gone
— never frozen. The card sums them (`lib/periodReturn.ts`); with a ticker /
strategy chip active it measures the filtered trades with the same formula
instead (a saved day holds every trade). Clicking the tile opens
`PeriodReturnModal`: Added vs Compounded from the same daily % plus the day
list. The landing page / recaps still COMPOUND — the modal says so. The
compounded history below is kept for the record.

**Performance Analytics' date-range percentage is TIME-WEIGHTED (2026-09-23).**
The Performance card's second tile was "Relative to Baseline" = window P&L ÷
the ALL-TIME baseline, so a deposit made in September changed the percentage
August had already reported — a finished month moved, and the owner read the
drop as the product being wrong. It is now **"Period Return"**: each day's P&L
over the capital THAT day started with, the daily factors chained, the same
walk `PublicStatsController` publishes (deposits land before the day's trades
and — since 2026-11-11, `UserStatsService::capitalWalk` only — WITHDRAWALS
AFTER them, because that day's trades were sized on the money still there:
Lloyd emptied ~16k between two losing closes on 22 Oct and read −47% for a
day the master lost −2%; capital compounds with realized P&L, a gross row's estimated commission comes
off the CAPITAL only, seeded from `initial_deposit` — a walk from zero is the
−980% of 2026-09-04). A transfer can no longer move the figure in either
direction, so no "exclude deposits" toggle is needed. The denominator ships as
`analytics.daily_capital` (one entry per day with a trade **or** a flow, built
from EVERY trade and flow — the chips and the date range narrow what is
measured, not the money that was at work); the chaining itself is in
`PerformanceChartCard`. Two consequences: the tile no longer equals
`realized ÷ baseline`, so the card shows a dollar total beside a compounded
return rather than one over the other; and its days are **UTC** like the rest
of that page, where the public track record buckets in Asia/Manila — same
method, different boundary, so the two will not tie out to the decimal.
`baseline` itself is unchanged (still net flows, still omitting
`initial_deposit`, unlike the dashboard and invoices) and so is every other
figure on the page. Pinned by `AnalyticsPeriodReturnTest`.
The same walk read at each day's CLOSE ships as `analytics.daily_balance`
(+ `initial_deposit`, the seed), and the Date Range card's balance is that
walk on its end date (2026-09-25). It used to print `baseline` + P&L to date —
the ALL-TIME net flow, so a range ending in August carried September's
transfers, and without `initial_deposit`. `baseline` is net flows alone and is
never a balance; Capital Flow's "Initial Deposit" tile had also been printing
it. The tab's presets (`lib/rangePresets.ts`) include one window per stretch
between transfers, in which contributed capital is constant.

**Capital comes from the exchange's LEDGER, and `initial_deposit` is only
what predates it (2026-09-25).** Binance keeps ~6 months of `/fapi/v1/income`
(every TRANSFER, REALIZED_PNL, COMMISSION, FUNDING_FEE), and on the master
11,321 rows summed to its walletBalance to the cent. So `binance_abcd/ledger.py`
computes `opening balance = wallet − Σ every income row` (0 for any account
younger than the retention), and `App\Services\Exchanges\TransferLedger` stores
every transfer the ledger lists and sets `initial_deposit` to that opening
balance minus any stored transfer older than the window. Two faults it fixed,
both on prod: `initial_deposit` was the WALLET at the first poll, which already
held the deposit the 3-day transfers poller then stored too (two customers at
~2× their capital); and the master's pre-connection transfers were never stored.
Rules:
- **A new Binance account is seeded from its ledger by the balance poller**
  (`POST /engine/{exchange}/ledger`, fills an UNSET figure only). An unreadable
  ledger leaves it unset — the deposit gate fails closed — and never falls back
  to the wallet. MEXC/Bybit still use the wallet snapshot (no ledger read yet,
  same double-count exposure: the MEXC demo row has it).
- **`initial_deposit = 0` is an answer, not "unset".** `updateBalances` fills
  only NULL; until 2026-09-25 it also refilled 0, which after a backfill would
  have overwritten 0 with the whole wallet.
- **Existing accounts are corrected by an admin**: Admin → API Keys → Actions →
  Transfer history (preview, then apply). The apply re-reads the exchange and
  409s if it no longer matches the preview; a stored transfer the exchange does
  not know, or a non-USDT balance, blocks it. Issued invoices keep their snapshot.
- **Transfers are dated when the money moved** (`created_at` = the exchange's
  `transaction_time`), not when the poller saw it — every reader buckets flows
  by `created_at`. Rows stored before this keep their poll time.

**Timestamps are UTC in the DB and rendered in the READER's zone**
(`fmtDateTime`, `lib/format.ts`). The API runs on `'timezone' => 'UTC'`, but a
bare `"2026-09-09 04:30:22"` has no zone designator and JS reads a zoneless
datetime as LOCAL — so UTC digits were printed unchanged and labelled as local
time, putting a trade seven hours from where the exchange app showed it. The
helper appends `Z` only when the string carries no zone of its own. **Day
GROUPING is still UTC server-side** (the P&L calendar, invoice months), so a
trade closing near midnight UTC can list under a different date than the
calendar cell it counts toward. The one exception is the **public track
record**, whose days are Asia/Manila calendar days since 2026-09-16
(`services.track_record.timezone`) because the Telegram recaps slice it into
"today".

**The dashboard equity curve separates SHAPE from LEVEL**
(`UserStatsService::buildDailyEquityCurve`, pure and unit-tested in
`EquityCurveTest`). One point per trading day:
- **Shape is realized P&L alone.** Deposits and withdrawals are never points on
  the line; they only move the starting base (`adjustedDeposit` =
  `initial_deposit` + net flows, the same figure `BinancePnlSource` bills on).
  The chart answers "what did trading do to the capital", so a withdrawal
  cannot draw itself as a crash — structurally, not by special-casing it.
- **Level is one constant offset**, `equity − lastCumulative`, applied to every
  point. Shifting the whole series preserves each day's move exactly while
  landing the last point on the balance the EXCHANGE reports — the only figure
  on the page that is not a reconstruction. Unseen transfers, commissions and
  funding fees all land in that offset instead of bending the line.

This replaced a replay of funding + trades accumulated from zero (2026-09-08),
which could not be made honest, because **the curve was only ever as complete as
`binance_transactions` — and the transfers poller asks Binance for the last
`TRANSFERS_LOOKBACK_DAYS` (3) only.** An account trading before it was connected
has NO early funding rows at all: the live master's first closed trade was
2026-05-11 and its first recorded deposit 2026-07-01, so the replay opened the
account at **$2.52** (that first trade's own profit) against ~1,050 of real
capital. Max Drawdown then divided by it and published **−3392.46%**. The
missing +1,050.00 deposit is still in Binance's income history — we never asked
for it — and the same probe showed commissions (hundreds of dollars) are never
captured either, by us or by the mother. Anchoring needs neither.

Two consequences worth keeping in mind:
- **Mid-period deposits no longer show as steps**, and the early curve is drawn
  at a capital level including money that had not arrived yet. Deliberate: the
  mother (`DashboardV2/selectors.ts`, `rebasedPart`) accepts the same trade-off.
- **Backfilling transfers would now DOUBLE-COUNT** unless `initial_deposit` is
  zeroed in the same operation — on the master they are the same $1,050. That is
  a billing-input migration (`adjustedDeposit` → HWM → invoices), not a data fix.

**Max Drawdown** (`maxDrawdownPct`) walks daily realized P&L from the curve's own
starting level (`equity − realized`) and divides by the peak AT THE TROUGH, not
the highest peak ever — a later run-up must not shrink a drawdown that already
happened. Never measure it on an equity curve that contains funding.

**Sharpe** (`sharpeFromCurve`) is annualized from the curve's daily fractional
RETURNS, so account size cancels; it is `null`, never 0, when there is nothing
to measure. It previously used dollar P&L divided by an unexplained 10.

**Still on `created_at`, deliberately left alone:** `PublicStatsController` (the
published track record's per-day flow buckets) and `BinancePnlSource` (which
month a deposit bills in). Both change a number someone has already been shown.

**Landing page track record (live).** _Since 2026-12-01 its days are UTC, its total and cumulative line are the days ADDED and `roc` is gone — see "One return % everywhere"; the walk / chained / `roc` bullets below are history._ The "See every trade, verified" section
(`components/landing/Performance.tsx` + `TrackRecordChart.tsx`, math in
`lib/trackRecord.ts`) is wired to `GET /api/public/track-record` — the FIRST and
only unauthenticated data endpoint (`PublicStatsController`, 5-minute server-side
cache). **Privacy rule for anything under `/api/public/*`: percentages and counts
only — never a balance, a USD amount, an account name or a uni_id**, since the
whole internet can read it (same rule as the public Telegram channel). That is
why the chart's Y axis is a percentage, not dollars. `available: false` in the
payload means nothing is published yet and the section renders its empty state
rather than inventing numbers.

Three rules decide the numbers, all learned from one incident (2026-09-04, the
page publishing **−980%** against a real +46.6%):

- **The record is scoped by `api_key`, never by the master's `uni_id`.** That
  uni_id also owned a **testnet** account (`demo=1`) and can own invoice-sandbox
  scratch accounts; their play-money trades were being published as a verified
  track record. Filter is `demo = 0` AND `is_sandbox = 0`, soft-deleted rows
  INCLUDED — a rotated key still traded real money, and excluding it would
  rewrite history every time an account is reconnected.
- **Opening capital is seeded from `binance_accounts.initial_deposit`**, then
  walked forward with net flows and realized P&L — the same figure
  `BinancePnlSource::adjustedDeposit` bills on. `binance_transactions` holds
  only transfers the poller has SEEN, and an account funded before it was
  connected has none: the live master had exactly zero. Starting the walk at
  zero divided day one's P&L by the pennies of profit that preceded it, which
  is where −1220% for a −0.73 day came from.
- **A GROSS row's commission is charged to the CAPITAL, never to its P&L**
  (2026-09-23). Pre-cutoff rows (`exchange_fee IS NULL`) keep gross
  `realized_pnl` by the 09-11 decision, but the exchange did take that
  commission — so a walk that compounds those figures accumulates money the
  account never had. On the live master it stood **1,103 above the balance
  Binance reports** (13,559 walked against 12,456), which made every published
  daily ~9% too small and impossible to reconcile with the close the channel
  had announced for the same trade (1.427% against 1.689% on 22 Sep).
  `compute()` now estimates the fee per gross row exactly as
  `TradingFee::estimate` does, at that row's own venue rate, and subtracts it
  from `$capital` only. Restated 2026-09-23: every daily/monthly percentage
  rose ~9% (22 Sep 1.427 → 1.567, the compounded total 14.13 → 17.06).
  **`roc` and `return_on_capital_pct` did NOT move** — they divide by
  `capitalContributed`, which is deposits alone — so the landing page's
  cumulative curve and its Return on Capital card are untouched. The residual
  against a close message is the ~0.02–0.05pp of POOLING: the channel's
  percentage blends every filled account's balance, the track record is the
  master's alone.
- **The total is the daily returns CHAINED, not summed** — a time-weighted
  return, which is the growth a customer can check against a balance.
  Deposits still cannot inflate it, because each day's return is already
  measured on that day's own capital. The deliberate consequence: **`avg daily ×
  trading days` no longer reconciles with the total**, since the mean is
  arithmetic and the total is compounded. Both are labelled as such
  ("Compounded return" / "Per trading day"). Monthly points compound within the
  month for the same reason.
- **The Cumulative view draws `roc`, not the chained `cumulative`** (2026-09-18).
  `roc` = realized P&L to date over ALL capital invested — the dashboard's
  equity curve as a percentage (the dollar curve over one constant), so the
  two rise and fall together and the curve ends on the Return on Capital
  card. The chained curve is still published (`cumulative`, `total_pnl_pct`)
  but no longer drawn: on the master most of the capital arrived after the
  losing May–June weeks, so chaining measured those losses against ~1k and
  every later gain against ~6k, and the landing page fell to −17% while the
  dashboard's equity climbed — the owner read that as the site being wrong.
  The accepted cost is the one `roc` always had: a new deposit rescales the
  whole curve (shape intact). **Daily and monthly views stay on the day's-
  capital basis** because those are the figures the Telegram recaps post, and
  a day must read the same on the site and in the channel; each view names its
  basis in a caption under the chart (`CHART_MODES[].note`), so a −13% day
  beside a −2% dip on the cumulative curve reads as two measures, not a bug.
  Every equity curve — hero, by-asset/strategy, landing — snaps a crosshair to
  the nearest trading day; the by-group card puts every series on ONE shared
  date axis (carried forward, one point per trading day) for that, where it
  used to space each line by its own trade count.
- **The landing page shows every coin EXCEPT the ones we no longer trade
  (2026-11-25; LTC/USDT alone 2026-09-18 -> 11-25).** `LANDING_TRACK_RECORD_SYMBOLS`
  is empty (every trade) and `LANDING_TRACK_RECORD_EXCLUDE` = BTCUSDT,
  ALGOUSDT, sent as `?exclude_symbols=` (an EXCLUDE list so a new coin
  appears by itself). The user's call, made knowing the cost: those two had
  lost -8.46%, so leaving them out publishes +44.84% where every coin reads
  +36.38%. **Because of that, the page must SAY it leaves retired coins out**
  (`recordScopeNote`: "Covers LTC, RENDER and SANTOS. Coins we no longer
  trade are left out.", on both home pages), and the live heading is "See
  our trades, verified", not "every trade". Never drop that sentence while
  the exclude list is non-empty. Retiring another coin = adding it to the
  list. Both filters drop the TRADES (P&L included, so the walk's capital is
  the deposits plus the coins shown), reduce names to `[A-Z0-9]` (one entry
  covers `LTCUSDT` and `LTC_USDT`), cap at 5 and are part of the cache key
  (the `/public/*` group is throttled 60/min per IP); the API echoes them as
  `symbols` / `excluded_symbols`. The Telegram recaps are not filtered.
- **The redesigned home page is `/` since 2026-11-27** (`pages/Landing.tsx`,
  `components/landing-next/`); the previous one stays at **`/classic`**
  (`pages/LandingClassic.tsx`, noindex, counted by Visitors) and
  `/preview/landing` redirects to `/`. Both still carry `recordScopeNote`.
- **`recent_closes` on the track record (2026-11-25)** feeds the latest-
  trades strip of the home page (`components/landing-next/`): the 5 newest closes in scope, each one's P&L
  after fees over the capital ITS venue's master started the day with (the
  Telegram exit message's basis), the pooled list merged from the per-venue
  slices. A close with no P&L yet is left out, never shown as 0%.
