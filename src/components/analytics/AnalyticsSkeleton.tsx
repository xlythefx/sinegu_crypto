/**
 * The Performance Analytics page's outline while its first payload loads —
 * the same grid the real cards land in, so nothing jumps when they arrive.
 */
const CARD = 'rounded-card border border-border bg-surface p-card'
const BAR = 'rounded-[6px] bg-surface2 animate-pulse'

function CardSkeleton({ height, lines = 2 }: { height: string; lines?: number }) {
  return (
    <div className={`${CARD} flex flex-col gap-3`} style={{ minHeight: height }}>
      <div className="flex items-center gap-2.5">
        <span className={`${BAR} h-7 w-7`} />
        <div className="flex flex-col gap-1.5">
          <span className={`${BAR} h-3.5 w-36`} />
          <span className={`${BAR} h-2.5 w-52 max-w-full`} />
        </div>
      </div>
      <span className={`${BAR} flex-1 min-h-[60px] mt-1`} />
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={`${BAR} h-2.5`} style={{ width: `${70 - i * 18}%` }} />
      ))}
    </div>
  )
}

/** Same two columns as the page (2026-12-09): charts on the left, the
 *  Total Return hero, four small figures and the ratio cards on the right;
 *  one column, figures first, under 1100px. */
export default function AnalyticsSkeleton() {
  return (
    <div
      className="grid grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)] items-start gap-stack max-[1100px]:flex max-[1100px]:flex-col"
      aria-busy="true"
      aria-label="Loading analytics"
    >
      <div className="flex min-w-0 flex-col gap-stack max-[1100px]:order-2">
        <CardSkeleton height="420px" />
        <CardSkeleton height="300px" />
        <CardSkeleton height="320px" />
      </div>
      <div className="flex min-w-0 flex-col gap-stack max-[1100px]:order-1">
        <div className={`${CARD} flex flex-col gap-3 min-h-[170px]`}>
          <span className={`${BAR} h-2.5 w-24`} />
          <span className={`${BAR} h-8 w-36 mt-2`} />
          <span className={`${BAR} h-2.5 w-44 max-w-full`} />
        </div>
        <div className="grid grid-cols-2 gap-3 min-[700px]:max-[1100px]:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={`${CARD} flex flex-col gap-2.5 min-h-[104px] !p-4`}>
              <span className={`${BAR} h-2.5 w-20`} />
              <span className={`${BAR} h-5 w-24 mt-1`} />
              <span className={`${BAR} h-2.5 w-28 max-w-full`} />
            </div>
          ))}
        </div>
        <CardSkeleton height="320px" lines={3} />
      </div>
    </div>
  )
}
