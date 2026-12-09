import { Info } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

interface InfoTipProps {
  /** The figure it explains: the button reads "What is {label}?". */
  label: string
  text: string
  className?: string
}

/**
 * A tap-able ⓘ (2026-12-09). The analytics cards explained their ratios in a
 * `title=` tooltip, which a phone cannot open at all. This one opens on hover
 * and on keyboard focus, and a tap (or click) pins it open until a tap
 * elsewhere or Escape. The visible button is 22px; an invisible ring takes
 * the hit area to 44px (DESIGN.md, "Touch").
 *
 * Portaled to <body> and placed from the button's rect, like `PnlBreakdown`,
 * because the cards animate with a transform (AOS) and some clip overflow.
 * The popover is deliberately not a `.rounded-card`: the figures check reads
 * cards, and an explanation is not a figure.
 */
export default function InfoTip({ label, text, className = '' }: InfoTipProps) {
  const [hover, setHover] = useState(false)
  const [pinned, setPinned] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const id = useId()
  const visible = hover || pinned

  useLayoutEffect(() => {
    if (!visible) return
    const anchor = anchorRef.current?.getBoundingClientRect()
    const pop = popRef.current?.getBoundingClientRect()
    if (!anchor || !pop) return
    const gutter = 8
    let top = anchor.bottom + 8
    if (top + pop.height > window.innerHeight - gutter) top = anchor.top - pop.height - 8
    // Centred on the button, kept inside the screen.
    let left = anchor.left + anchor.width / 2 - pop.width / 2
    if (left + pop.width > window.innerWidth - gutter) left = window.innerWidth - gutter - pop.width
    if (left < gutter) left = gutter
    setPos({ top, left })
  }, [visible, text])

  useEffect(() => {
    if (!visible) return
    const away = (e: PointerEvent) => {
      if (anchorRef.current?.contains(e.target as Node)) return
      if (popRef.current?.contains(e.target as Node)) return
      setPinned(false)
      setHover(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setPinned(false)
      setHover(false)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [visible])

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label={`What is ${label}?`}
        aria-expanded={visible}
        aria-describedby={visible ? id : undefined}
        className={`relative inline-flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full border border-hair text-faint transition-colors before:absolute before:-inset-[11px] before:content-[''] hover:border-border hover:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          pinned ? 'border-accent-line text-accent' : ''
        } ${className}`}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') setHover(true)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setHover(false)
        }}
        // Keyboard focus opens it; the focus a tap gives does not, or the
        // second tap could never close it.
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) setHover(true)
        }}
        onBlur={() => setHover(false)}
        onClick={() => setPinned((p) => !p)}
      >
        <Info size={12} aria-hidden="true" />
      </button>
      {visible &&
        createPortal(
          <div
            ref={popRef}
            id={id}
            role="tooltip"
            className={`fixed z-[70] max-w-[min(300px,calc(100vw-16px))] rounded-[12px] border border-accent-line bg-surface2 px-3.5 py-3 text-[12.5px] leading-[1.5] text-text shadow-[0_14px_36px_rgba(0,0,0,0.28)] animate-[fadeup_0.18s_ease-out]${
              pinned ? '' : ' pointer-events-none'
            }`}
            style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }}
          >
            {text}
          </div>,
          document.body,
        )}
    </>
  )
}
