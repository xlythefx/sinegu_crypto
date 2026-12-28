import { Coins, TrendingUp, Wallet } from 'lucide-react'
import { fmtSignedMoney, fmtSignedPct } from '../../lib/format'

interface PnlOverviewProps {
  realized: number
  unrealized: number
  total: number
  /** The closed trades' return in view — the days' % added (the API's). */
  realizedPct: number | null
  /** What each box covers, when it is not the whole account (a filtered list). */
  hints?: { realized: string; unrealized: string }
}

/** The 3 PNL tiles: Realized / Unrealized / Total. Realized carries its
 *  return % (one computation, 2026-12-01); open positions have no
 *  closed-trade %, so the other two show dollars only. */
export default function PnlOverview({
  realized,
  unrealized,
  total,
  realizedPct,
  hints,
}: PnlOverviewProps) {
  const tiles: { label: string; value: number; hint: string; icon: typeof Coins; pct: number | null }[] = [
    {
      label: 'REALIZED PNL',
      value: realized,
      hint: hints?.realized ?? 'From closed positions',
      icon: Coins,
      pct: realizedPct,
    },
    {
      label: 'UNREALIZED PNL',
      value: unrealized,
      hint: hints?.unrealized ?? 'From open positions',
      icon: TrendingUp,
      pct: null,
    },
    {
      label: 'TOTAL PNL',
      value: total,
      hint: 'Realized + Unrealized',
      icon: Wallet,
      pct: null,
    },
  ]

  return (
    <div
      className="grid grid-cols-3 gap-3 mb-4 max-[900px]:grid-cols-1"
      data-aos="fade-up"
    >
      {tiles.map((t) => {
        const negative = t.value < 0
        return (
          <div
            className="rounded-card border border-border bg-surface flex items-start justify-between gap-2 p-4"
            key={t.label}
          >
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[10.5px] font-bold tracking-[0.06em] text-faint">
                {t.label}
              </span>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span
                  className={`text-[22px] font-extrabold font-mono ${negative ? 'text-red' : 'text-green'}`}
                >
                  {fmtSignedMoney(t.value)}
                </span>
                {t.pct !== null && (
                  <span
                    className={`text-[11.5px] font-bold py-0.5 px-1.5 rounded-md font-mono ${
                      t.pct < 0
                        ? 'bg-[rgba(255,90,90,0.1)] text-red'
                        : 'bg-[rgba(47,214,122,0.1)] text-green'
                    }`}
                    title="Each trade's profit over the balance it was sized on, added up"
                  >
                    {fmtSignedPct(t.pct, 2)}
                  </span>
                )}
              </div>
              <span className="text-[11.5px] text-muted">{t.hint}</span>
            </div>
            <span className="w-7 h-7 rounded-[9px] bg-accent-soft border border-accent-line flex items-center justify-center text-accent flex-none">
              <t.icon size={16} />
            </span>
          </div>
        )
      })}
    </div>
  )
}
