import type { ReactNode } from 'react'
import { Clock, Crosshair, Hourglass, Radio, Users, Zap, type LucideIcon } from 'lucide-react'
import { TONE_TEXT, fmtBps, fmtCost, fmtMs, slipTone } from '../../../lib/execution'
import type { ExecutionData } from '../../../types/execution'

function Tile({
  icon: Icon,
  label,
  value,
  sub,
  delay,
}: {
  icon: LucideIcon
  label: string
  value: ReactNode
  sub: ReactNode
  delay: number
}) {
  return (
    <div
      className="flex min-w-0 flex-col gap-1.5 rounded-card border border-border bg-surface p-4"
      data-aos="fade-up"
      data-aos-delay={delay}
    >
      <div className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">
        <Icon size={14} className="flex-none text-accent" />
        <span className="truncate">{label}</span>
      </div>
      <div className="font-mono text-[22px] font-extrabold leading-tight">{value}</div>
      <div className="text-[12px] leading-snug text-muted">{sub}</div>
    </div>
  )
}

function Bps({ value }: { value: number | null }) {
  return <span className={value === null ? 'text-muted' : TONE_TEXT[slipTone(value)]}>{fmtBps(value)}</span>
}

/**
 * The six headline figures: speed (first account, last account), slippage
 * against the signal and against the market when it arrived, how far the
 * market had moved before we had the signal, and customers against the
 * master. Positive bp = worse for us.
 */
export default function ExecutionSummary({ data }: { data: ExecutionData }) {
  const s = data.summary
  const quoted = s.fills_with_quote > 0
  return (
    <div className="mb-4 grid grid-cols-3 gap-3 max-[1100px]:grid-cols-2 max-[480px]:grid-cols-1">
      <Tile
        icon={Zap}
        label="First fill"
        delay={0}
        value={fmtMs(s.first_fill_ms)}
        sub={
          s.first_fill_p90_ms !== null
            ? `Half the accounts filled within this; 9 in 10 within ${fmtMs(s.first_fill_p90_ms)}`
            : 'No fills measured yet'
        }
      />
      <Tile
        icon={Clock}
        label="Last account filled"
        delay={40}
        value={fmtMs(s.last_fill_ms)}
        sub="After the signal reached us, on a typical signal"
      />
      <Tile
        icon={Crosshair}
        label="Vs the signal's price"
        delay={80}
        value={<Bps value={s.slip_signal_bps} />}
        sub={
          <>
            {fmtCost(s.cost_signal_usd)} on {s.fills} {s.fills === 1 ? 'fill' : 'fills'}. Includes the time the alert
            spent reaching us.
          </>
        }
      />
      <Tile
        icon={Hourglass}
        label="Moved before it reached us"
        delay={120}
        value={<Bps value={s.move_before_bps} />}
        sub={
          s.transit_ms !== null
            ? `Typical signal: the alert took ${fmtMs(s.transit_ms)} to arrive`
            : quoted
              ? 'Market on arrival vs the signal, typical signal'
              : 'Needs Binance’s price on arrival (signals from 13 Dec)'
        }
      />
      <Tile
        icon={Radio}
        label="Vs the market on arrival"
        delay={160}
        value={<Bps value={s.slip_arrival_bps} />}
        sub={
          quoted
            ? `Our own part: ${fmtCost(s.cost_arrival_usd)} on ${s.fills_with_quote} ${s.fills_with_quote === 1 ? 'fill' : 'fills'}`
            : 'Measured from signals after the 13 Dec update'
        }
      />
      <Tile
        icon={Users}
        label="Customers vs master"
        delay={200}
        value={<Bps value={s.customers_gap_bps} />}
        sub="A customer’s fill against the master’s on the same signal"
      />
    </div>
  )
}
