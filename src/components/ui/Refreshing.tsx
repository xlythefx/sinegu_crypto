import type { ReactNode } from 'react'

interface RefreshingProps {
  /** True while the figures inside belong to the previous filter. */
  on: boolean
  children: ReactNode
  className?: string
}

/**
 * Figures waiting for their replacement: faded, with an "Updating…" pill on
 * top. A filter change keeps the current figures on screen until the new ones
 * arrive, so without this the old exchange's money sat under the new
 * exchange's button looking final. Pair it with `useApiData().stale`.
 */
export default function Refreshing({ on, children, className = '' }: RefreshingProps) {
  return (
    <div
      className={`relative transition-opacity duration-200 ${on ? 'opacity-60' : ''} ${className}`}
      aria-busy={on || undefined}
    >
      {on && (
        <span
          role="status"
          className="pointer-events-none absolute left-1/2 -top-2 z-10 -translate-x-1/2 inline-flex items-center gap-2 rounded-pill border border-accent-line bg-surface px-3 py-1 text-[11.5px] font-bold text-accent shadow-[0_6px_20px_rgba(0,0,0,0.35)]"
        >
          <span className="h-3 w-3 rounded-full border-2 border-accent-line border-t-accent animate-spin" />
          Updating…
        </span>
      )}
      {children}
    </div>
  )
}
