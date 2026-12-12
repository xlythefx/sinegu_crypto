import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, GraduationCap, X } from 'lucide-react'
import { useDialogFocus } from '../../../../hooks/useDialogFocus'
import { useElementWidth } from '../../../../hooks/useElementWidth'
import { displaySymbol } from '../../../../lib/chart'
import { fmtDateTimeUtc, fmtMediumDate, fmtShortDate, fmtSignedPct } from '../../../../lib/format'
import { changeLabel, fmtSize, summarize, whatIfExample } from '../../../../lib/strategySizing'
import type { SizingChange, SizingScope, SizingTrade } from '../../../../types/strategySizing'
import { GUIDE_SEEN_KEY, GUIDE_STEPS, WHAT_IF_COLOR, type GuideStep } from './sizingShared'

interface SizingGuideModalProps {
  open: boolean
  /** The step it opens on ("What is this?" beside the teal line opens `whatif`). */
  startAt: GuideStep
  onClose: () => void
  /** The view on screen, so every step can show it on the real coin. */
  ticker: string
  who: SizingScope
  trades: SizingTrade[]
  changes: SizingChange[]
  /** The "what if" size on screen, else the size now. */
  size: number | null
  historySince: string | null
}

const BODY = 'text-[13.5px] leading-[1.65] text-muted'
const B = ({ children }: { children: ReactNode }) => <b className="font-semibold text-text">{children}</b>

/**
 * "How to read this" for Strategies → Sizing (2026-12-12, the owner: "what
 * is compare with every entry at size, add some tutorials"): four short
 * steps, each with a drawing and, under it, the same idea on the coin on
 * screen, worked out from its own closes.
 */
export default function SizingGuideModal(props: SizingGuideModalProps) {
  const { open, startAt, onClose } = props
  const panelRef = useDialogFocus<HTMLDivElement>(open)
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!open) return
    setStep(Math.max(0, GUIDE_STEPS.indexOf(startAt)))
    try {
      localStorage.setItem(GUIDE_SEEN_KEY, '1')
    } catch {
      // Private mode: the dot simply stays.
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setStep((s) => Math.min(GUIDE_STEPS.length - 1, s + 1))
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, startAt, onClose])

  const content = useStepContent(props)
  if (!open) return null

  const last = step === GUIDE_STEPS.length - 1
  const s = content[GUIDE_STEPS[step]]

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-[rgba(0,0,0,0.55)] backdrop-blur-[3px] animate-[fadeup_0.2s_ease_both] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sizing-guide-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full flex-col rounded-t-[20px] border border-border bg-surface shadow-[0_30px_80px_rgba(0,0,0,0.35)] outline-none animate-[fadeup_0.25s_cubic-bezier(0.2,0.7,0.2,1)_both] sm:max-h-[min(90vh,780px)] sm:max-w-[600px] sm:rounded-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b border-hair px-5 pb-3.5 pt-5 sm:px-6">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[11px] border border-accent-line bg-accent-soft text-accent">
            <GraduationCap size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="sizing-guide-title" className="font-display text-[18px] font-extrabold tracking-[-0.01em]">
              How to read the Sizing tab
            </h2>
            <p className="mt-0.5 font-mono text-[11.5px] text-muted">
              Step {step + 1} of {GUIDE_STEPS.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 flex-none cursor-pointer place-items-center rounded-btn border border-border text-muted transition-colors duration-150 hover:border-accent-line hover:text-text"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div key={step} className="flex flex-col gap-4 overflow-y-auto px-5 py-5 animate-[fadeup_0.3s_ease-out] sm:px-6">
          <div className="overflow-hidden rounded-row border border-border bg-surface2" aria-hidden="true">
            {s.art}
          </div>
          <h3 className="font-display text-[17px] font-extrabold leading-snug text-text">{s.title}</h3>
          <div className="flex flex-col gap-3">{s.body}</div>
          {s.live && (
            <div className="rounded-row border border-accent-line bg-accent-soft px-4 py-3">
              <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-accent">
                On {displaySymbol(props.ticker)} right now
              </div>
              <div className="mt-1 text-[13.5px] leading-[1.6] text-text">{s.live}</div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-hair px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-1" role="tablist" aria-label="Steps">
            {GUIDE_STEPS.map((k, i) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`Step ${i + 1}: ${content[k].title}`}
                onClick={() => setStep(i)}
                className="grid h-8 w-8 cursor-pointer place-items-center"
              >
                <span
                  className={`block h-2 rounded-full transition-all duration-200 ${i === step ? 'w-5 bg-accent' : 'w-2 bg-border'}`}
                />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-pill border border-border bg-surface2 px-4 text-[13px] font-semibold text-text transition-colors hover:border-accent-line"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (last ? onClose() : setStep(step + 1))}
              className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-pill bg-accent px-5 text-[13px] font-bold text-on-accent shadow-[0_10px_24px_var(--glow)]"
            >
              {last ? 'Got it' : 'Next'}
              {!last && <ArrowRight size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

interface StepContent {
  title: string
  art: ReactNode
  body: ReactNode
  live: ReactNode | null
}

/** Each step's words, and the live line worked out from the coin on screen. */
function useStepContent({ who, trades, changes, size, historySince }: SizingGuideModalProps) {
  return useMemo<Record<GuideStep, StepContent>>(() => {
    const total = summarize(trades, size)
    const firstClose = trades[0]?.closed_at
    const whose = who === 'master' ? 'the master account' : 'everyone'
    const example = whatIfExample(trades, size)
    const logChange = changes.find((c) => c.source === 'signal_log' && c.after)
    const anyChange = logChange ?? changes[0]
    const pct = (v: number | null) => (v === null ? '—' : fmtSignedPct(v, 2))

    return {
      line: {
        title: 'The gold line: what the coin made',
        art: <ArtLine />,
        body: (
          <>
            <p className={BODY}>
              Every closed trade on the coin, <B>added up day by day</B>, after exchange fees. It is the same % every
              other page shows, so it matches the calendar and Performance Analytics.
            </p>
            <p className={BODY}>
              <B>Master account</B> is the strategy’s own result. <B>Everyone</B> adds every real-money account, each
              weighted by the money it holds, so a big account counts more than a small one. The <B>% / $</B> switch
              shows the same line in dollars.
            </p>
          </>
        ),
        live:
          total.pct !== null && firstClose ? (
            <>
              {whose[0].toUpperCase() + whose.slice(1)}: <B>{pct(total.pct)}</B> from {total.trades.toLocaleString()}{' '}
              {total.trades === 1 ? 'close' : 'closes'} since {fmtMediumDate(firstClose)}.
            </>
          ) : null,
      },
      changes: {
        title: 'Dashed lines: when the size changed',
        art: <ArtChanges />,
        body: (
          <>
            <p className={BODY}>
              Each dashed line is a moment an admin changed the coin’s <B>base size</B> (the size of one entry) or its{' '}
              <B>max position size</B>. The label says from what to what, and when (UTC). The shaded stretch between
              two lines all traded at one size, written at its foot.
            </p>
            {historySince && (
              <p className={BODY}>
                Changes before {fmtMediumDate(historySince)} were not recorded yet. Those are worked out from the
                Signal Log and marked <B>≈</B>: the line sits on the first trade at the new size, and the change itself
                was made some time between the last trade at the old size and that one.
              </p>
            )}
          </>
        ),
        live: anyChange ? (
          anyChange.source === 'signal_log' && anyChange.after ? (
            <>
              <B>{changeLabel(anyChange)}</B> was made between {fmtDateTimeUtc(anyChange.after)} and{' '}
              {fmtDateTimeUtc(anyChange.at)} UTC. The line sits on the second time.
            </>
          ) : (
            <>
              <B>{changeLabel(anyChange)}</B>
              {anyChange.by ? ` by ${anyChange.by}` : ''}, live {fmtDateTimeUtc(anyChange.at)} UTC.
            </>
          )
        ) : (
          <>No size change in these dates: the whole line traded at one size.</>
        ),
      },
      whatif: {
        title: 'The teal line: what if every entry had been one size?',
        art: <ArtWhatIf />,
        body: (
          <>
            <p className={BODY}>
              It takes <B>the very same closes</B> and resizes each one to the size you pick: its result × (that size ÷
              the size it was opened at). A trade opened at 120 counts half at 60. One opened at 40 after a loss streak
              counts 1.5× at 60.
            </p>
            <p className={BODY}>
              The gap between the two lines is what the size changes <B>added or cost</B>. Teal above gold: the
              changes cost money. Teal below gold: they paid off.
            </p>
            <p className={BODY}>
              Pick the size under the chart: <B>Off</B> hides the line, the chips are every size the coin has had, and
              you can type any other size and press <B>Show</B>.
            </p>
            <ul className="flex flex-col gap-1.5">
              {[
                'Same balance and same fill prices as what really happened.',
                'The same number of entries per trade: the max position size is not re-checked.',
                'Loss and win streak steps are ignored: every entry at the size you pick.',
              ].map((line) => (
                <li key={line} className={`flex items-start gap-2 ${BODY}`}>
                  <span className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full" style={{ background: WHAT_IF_COLOR }} />
                  {line}
                </li>
              ))}
            </ul>
          </>
        ),
        live:
          size !== null && total.pct !== null ? (
            <>
              {example ? (
                <>
                  The {fmtShortDate(example.trade.closed_at)} {example.trade.side?.toLowerCase() ?? 'trade'} was opened
                  at <B>{fmtSize(example.used)}</B> and closed <B>{pct(example.actual)}</B>. At {fmtSize(size)} it reads{' '}
                  <B>{pct(example.whatIf)}</B>.{' '}
                </>
              ) : (
                <>Every close here was opened at {fmtSize(size)}, so the two lines are the same. </>
              )}
              In total: <B>{pct(total.pct)}</B> as it happened, <B>{pct(total.whatIfPct)}</B> at size {fmtSize(size)}.
            </>
          ) : null,
      },
      cards: {
        title: 'The cards under the chart',
        art: <ArtCards />,
        body: (
          <ul className="flex flex-col gap-3">
            {[
              [
                'Size before vs size now',
                'The last size beside the one live now: %, $, closes, win rate and the % per close. Per close is the fair one when a size ran much longer than the other.',
              ],
              ['Your dates', 'Pick dates at the top (UTC days): what the coin made between them, split by strategy.'],
              ['Every size the coin has had', 'One row per size, with the same figures, and the teal size beside them.'],
              ['Share a view', 'The coin, the dates and the teal size are in the page’s address: copy the link to show someone the same view.'],
            ].map(([t, d]) => (
              <li key={t} className="flex items-start gap-2.5">
                <span className="mt-[8px] h-1.5 w-1.5 flex-none rounded-full bg-accent" aria-hidden="true" />
                <span className={BODY}>
                  <B>{t}.</B> {d}
                </span>
              </li>
            ))}
          </ul>
        ),
        live: null,
      },
    }
  }, [who, trades, changes, size, historySince])
}

/* ── Drawings: fixed shapes, not data, in the chart's own colours ─────── */

/*
 * Drawn in a 520-wide design space and stretched to the box's REAL width:
 * shapes scale sideways (strokes and dashes kept with non-scaling-stroke),
 * labels are placed at the scaled x in pixels, so they stay readable on a
 * phone instead of shrinking with a fixed viewBox.
 */
const W = 520
const H = 112
type Sx = (x: number) => number

function Frame({ children }: { children: (sx: Sx) => ReactNode }) {
  const [ref, width] = useElementWidth(520)
  const k = width / W
  const sx: Sx = (x) => x * k
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${width} ${H}`} className="block w-full" style={{ height: H }}>
        <line x1={sx(16)} y1="84" x2={sx(W - 16)} y2="84" stroke="var(--border)" strokeDasharray="4 4" />
        {children(sx)}
      </svg>
    </div>
  )
}

/** A polyline given in design units, drawn at the box's width. */
const pts = (sx: Sx, list: [number, number][]) => list.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${y}`).join(' ')

const GOLD_LINE: [number, number][] = [[16, 84], [70, 74], [120, 62], [170, 58], [220, 40], [270, 36], [320, 50], [370, 44], [420, 30], [470, 26], [504, 22]]
const GOLD_DROP: [number, number][] = [[16, 84], [70, 72], [120, 62], [170, 52], [200, 46], [240, 80], [270, 92], [310, 88], [360, 76], [420, 64], [504, 52]]
const TEAL_DROP: [number, number][] = [[200, 46], [240, 63], [270, 69], [310, 65], [360, 53], [420, 41], [504, 29]]

const Label = ({ x, y, anchor = 'middle', children }: { x: number; y: number; anchor?: 'start' | 'middle' | 'end'; children: string }) => (
  <text x={x} y={y} textAnchor={anchor} className="fill-muted font-mono text-[11px]">
    {children}
  </text>
)

function ArtLine() {
  return (
    <Frame>
      {(sx) => (
        <>
          <path d={pts(sx, GOLD_LINE)} fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={sx(504)} cy="22" r="4.5" fill="var(--accent)" />
          <Label x={sx(16)} y={102} anchor="start">day by day, added up</Label>
        </>
      )}
    </Frame>
  )
}

function Band({ sx }: { sx: Sx }) {
  return <rect x={sx(200)} y="10" width={sx(310) - sx(200)} height="80" fill="var(--text)" opacity="0.06" />
}

function ArtChanges() {
  return (
    <Frame>
      {(sx) => (
        <>
          <Band sx={sx} />
          <path d={pts(sx, GOLD_DROP)} fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinejoin="round" />
          {[200, 310].map((x) => (
            <line key={x} x1={sx(x)} y1="10" x2={sx(x)} y2="90" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="5 4" />
          ))}
          <Label x={sx(108)} y={104}>size 60</Label>
          <Label x={sx(255)} y={104}>size 120</Label>
          <Label x={sx(407)} y={104}>size 60</Label>
        </>
      )}
    </Frame>
  )
}

function ArtWhatIf() {
  return (
    <Frame>
      {(sx) => (
        <>
          <Band sx={sx} />
          <path d={pts(sx, TEAL_DROP)} fill="none" stroke={WHAT_IF_COLOR} strokeWidth="2.2" strokeDasharray="7 5" strokeLinejoin="round" />
          <path d={pts(sx, GOLD_DROP)} fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinejoin="round" />
          <line x1={sx(200)} y1="10" x2={sx(200)} y2="90" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="5 4" />
          <line x1={sx(504)} y1="31" x2={sx(504)} y2="50" stroke="var(--muted)" strokeWidth="1.4" />
          <Label x={sx(496)} y={44} anchor="end">the gap</Label>
          <Label x={sx(16)} y={104} anchor="start">gold = what happened · teal = one size</Label>
        </>
      )}
    </Frame>
  )
}

function ArtCards() {
  const names = ['BEFORE VS NOW', 'YOUR DATES', 'EVERY SIZE']
  const bars = [[0.64, 0.8, 0.47], [0.53, 0.73, 0.4], [0.8, 0.67, 0.57]]
  return (
    <Frame>
      {(sx) => {
        const gap = sx(12)
        const w = (sx(W - 32) - gap * 2) / 3
        return names.map((label, i) => {
          const x = sx(16) + i * (w + gap)
          return (
            <g key={label}>
              <rect x={x} y="10" width={w} height="92" rx="10" fill="var(--surface)" stroke="var(--border)" />
              <text x={x + 10} y="30" className="fill-muted font-mono text-[10px]">
                {w > 110 ? label : label.split(' ')[0]}
              </text>
              {bars[i].map((f, j) => (
                <rect key={j} x={x + 10} y={44 + j * 16} width={(w - 20) * f} height="7" rx="3.5" fill={j === 0 ? 'var(--accent)' : 'var(--border)'} />
              ))}
            </g>
          )
        })
      }}
    </Frame>
  )
}
