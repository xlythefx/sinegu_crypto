import type { ReactNode } from 'react'
import { BookOpen, Scale, Timer, Users, Wallet } from 'lucide-react'
import { InsightCard } from '../../insights/parts'
import JourneyCard from './JourneyCard'
import PriceSplitCard from './PriceSplitCard'
import WeeklyCard from './WeeklyCard'
import CoinCostCard from './CoinCostCard'
import PlaceCard from './PlaceCard'
import AccountsCard from './AccountsCard'
import GroupsCard from './GroupsCard'
import { SAME_BPS, TONE_TEXT, fmtMs, fmtNotional, fmtPctOfBps, fmtUsdShort, slipTone, slipWords } from '../../../../lib/execution'
import type { ExecutionData } from '../../../../types/execution'

const GRID = 'mb-4 grid grid-cols-2 items-start gap-4 max-[1100px]:grid-cols-1'

function Statement({
  icon: Icon,
  figure,
  tone,
  children,
}: {
  icon: typeof Timer
  figure: string
  tone?: string
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 gap-3 rounded-row border border-border bg-surface2 px-4 py-3.5">
      <Icon size={18} className="mt-1 flex-none text-accent" />
      <div className="min-w-0">
        <div className={`font-display text-[22px] font-extrabold leading-tight ${tone ?? ''}`}>{figure}</div>
        <div className="mt-1 text-[12.5px] leading-relaxed text-muted">{children}</div>
      </div>
    </div>
  )
}

/**
 * The Execution quality page explained in pictures (2026-12-13, the user:
 * "understand everything visually"): four plain sentences on top, then a
 * signal's journey in time, the master, sub-master and customers side by
 * side, where the price difference comes from, week by week, coins, place in
 * line and each account against the master. Same
 * figures as the Details tab, in % and dollars instead of basis points.
 */
export default function ExecutionOverview({ data }: { data: ExecutionData }) {
  const s = data.summary
  const split = data.split
  const splitReady = split && split.fills > 0 && split.before_bps !== null && split.ours_bps !== null

  return (
    <>
      <section className="mb-4 rounded-card border border-border bg-surface p-card" aria-label="In short">
        <div className="mb-3 font-display text-[15px] font-extrabold">In short</div>
        <div className="grid grid-cols-4 gap-2.5 max-[1300px]:grid-cols-2 max-[560px]:grid-cols-1">
          <Statement icon={Timer} figure={fmtMs(s.first_fill_ms)}>
            for a typical account to be filled once the alert reached us.
            {s.last_fill_ms !== null && ` The last account: ${fmtMs(s.last_fill_ms)}.`}
          </Statement>
          <Statement icon={Wallet} figure={slipWords(s.slip_signal_bps)} tone={TONE_TEXT[slipTone(s.slip_signal_bps)]}>
            {Math.abs(s.slip_signal_bps ?? 0) < SAME_BPS ? 'as' : 'than'} the price in the alert
            {s.cost_signal_usd !== null && Math.abs(s.cost_signal_usd) >= 0.005
              ? `: ${fmtUsdShort(s.cost_signal_usd)} ${s.cost_signal_usd > 0 ? 'lost' : 'saved'} on ${fmtNotional(s.notional_usd)} traded.`
              : '.'}
          </Statement>
          {splitReady ? (
            <Statement icon={Scale} figure={`${fmtPctOfBps(split.before_bps as number)} of it`}>
              had already happened before the alert reached us (TradingView’s delay). Our own part:{' '}
              {slipWords(split.ours_bps)}.
            </Statement>
          ) : (
            <Statement icon={Scale} figure="From 13 Dec">
              the bot notes Binance’s price when each signal arrives, so the page can split the difference into
              TradingView’s delay and our own part.
            </Statement>
          )}
          <Statement
            icon={Users}
            figure={s.customers_gap_bps === null ? 'Master only' : slipWords(s.customers_gap_bps)}
            tone={TONE_TEXT[slipTone(s.customers_gap_bps)]}
          >
            {s.customers_gap_bps === null
              ? 'no customer fills in this view to compare with the master.'
              : `${Math.abs(s.customers_gap_bps) < SAME_BPS ? 'as' : 'than'} the master’s own price, for customers on the same signals.`}
          </Statement>
        </div>
      </section>

      <div className="mb-4">
        <GroupsCard groups={data.groups} />
      </div>
      <div className={GRID}>
        <JourneyCard summary={s} buckets={data.speed_buckets} />
        <PriceSplitCard split={split} summary={s} />
      </div>
      <div className="mb-4">
        <WeeklyCard weeks={data.weekly} />
      </div>
      <div className={GRID}>
        <CoinCostCard coins={data.by_coin} />
        <PlaceCard places={data.by_place} />
      </div>
      <div className="mb-4">
        <AccountsCard accounts={data.by_account} />
      </div>
      <HowToRead />
    </>
  )
}

/** The page's words, with one worked example in real numbers. */
function HowToRead() {
  return (
    <InsightCard icon={BookOpen} title="How to read this" subtitle="One example, start to finish">
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-[12.5px] leading-relaxed max-[900px]:grid-cols-1">
        <div className="rounded-row bg-surface2 px-4 py-3">
          <div className="mb-1.5 font-semibold">An example buy</div>
          <ol className="list-decimal pl-4 text-muted">
            <li>
              TradingView’s alert says <b className="text-text">buy LTC at $100.00</b>.
            </li>
            <li>
              1.3 seconds later it reaches us. Binance’s price is now <b className="text-text">$100.03</b>: 0.03% has
              already gone. That is TradingView’s delay, not ours.
            </li>
            <li>
              Our order is filled at <b className="text-text">$100.06</b>: another 0.03%, our own part.
            </li>
            <li>
              In all <b className="text-text">0.06% worse</b> than the alert. On a $1,000 order that is 60 cents.
            </li>
          </ol>
        </div>
        <ul className="flex flex-col gap-2 text-muted">
          <li>
            <b className="text-text">Worse</b> means we paid more on a buy or got less on a sale; <b className="text-text">better</b>{' '}
            the opposite. Some difference is normal: prices move every second.
          </li>
          <li>
            <b className="text-text">Customers against the master:</b> the master’s price on the same signal is the
            yardstick. 0.03% worse = 30 cents more per $1,000 than the master paid.
          </li>
          <li>
            <b className="text-text">The sub-master</b> trades its own signals, alone: its yardstick is its own alert,
            and it is left out of place in line and of “the last account”, which need several accounts on one signal.
          </li>
          <li>
            <b className="text-text">Times</b> start when the alert reached us. A typical account is the middle one: half
            were filled faster.
          </li>
          <li>
            The <b className="text-text">Details</b> tab has every figure per day, per coin and per order size, in basis
            points: 1 bp = 0.01%, so 15 bp = 0.15%.
          </li>
        </ul>
      </div>
    </InsightCard>
  )
}
