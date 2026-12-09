import {
  AlertTriangle,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import CardHeader from './CardHeader'
import MetricTile from './MetricTile'
import { fmtSignedMoney } from '../../lib/format'
import type { TradeQuality } from '../../types/analytics'

interface TradeQualityCardProps {
  quality: TradeQuality
}

/** "Trade Quality Metrics" — per-trade averages, extremes and edge. */
export default function TradeQualityCard({ quality }: TradeQualityCardProps) {
  const avgLossAbs = Math.abs(quality.avg_loss)

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
      data-aos-delay="50"
    >
      <CardHeader icon={Target} title="Trade Quality Metrics" subtitle="Per-trade averages, extremes, and edge" />

      <div className="grid grid-cols-1 gap-x-6 min-[700px]:max-[1100px]:grid-cols-2">
        <MetricTile
          layout="row"
          label="Avg Win"
          value={fmtSignedMoney(Math.abs(quality.avg_win))}
          tone="pos"
          icon={TrendingUp}
          iconTone="pos"
        />
        <MetricTile
          layout="row"
          label="Avg Loss"
          value={fmtSignedMoney(-avgLossAbs)}
          tone="neg"
          icon={TrendingDown}
          iconTone="neg"
        />
        <MetricTile
          layout="row"
          label="Expectancy"
          value={fmtSignedMoney(quality.expectancy)}
          tone={quality.expectancy < 0 ? 'neg' : 'pos'}
          sub="per trade"
          icon={Sparkles}
        />
        <MetricTile
          layout="row"
          label="Largest Win"
          value={fmtSignedMoney(Math.abs(quality.largest_win))}
          tone="pos"
          icon={Trophy}
          iconTone="pos"
        />
        <MetricTile
          layout="row"
          label="Largest Loss"
          value={fmtSignedMoney(-Math.abs(quality.largest_loss))}
          tone="neg"
          icon={AlertTriangle}
          iconTone="neg"
        />
      </div>
    </section>
  )
}
