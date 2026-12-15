import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PAGE_SIZES, pageWindow } from '../../lib/paginate'

interface PaginationProps {
  page: number
  pages: number
  total: number
  /** 1-based positions of the first and last row on screen (`paginate`). */
  first: number
  last: number
  onPage: (page: number) => void
  size?: number
  onSize?: (size: number) => void
  sizes?: readonly number[]
  /** What the rows are, plural: "fills". */
  noun: string
}

const BTN =
  'inline-flex h-9 min-w-9 items-center justify-center rounded-btn border px-2 font-mono text-[12px] font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40'
const OFF = 'border-border bg-surface2 text-muted hover:border-accent hover:text-text'
const ON = 'border-accent-line bg-accent-soft text-accent'

/**
 * Under a long list: where we are ("51–75 of 1,271 fills"), previous / next,
 * the page numbers around this one (just "Page 3 of 51" on a phone) and how
 * many rows a page shows. Draws nothing for an empty list.
 */
export default function Pagination({
  page,
  pages,
  total,
  first,
  last,
  onPage,
  size,
  onSize,
  sizes = PAGE_SIZES,
  noun,
}: PaginationProps) {
  if (total === 0) return null
  return (
    <nav
      aria-label={`Pages of ${noun}`}
      className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t border-hair pt-3"
    >
      <div className="text-[12.5px] text-muted">
        <span className="font-mono text-text">
          {first.toLocaleString()}–{last.toLocaleString()}
        </span>{' '}
        of <span className="font-mono text-text">{total.toLocaleString()}</span> {noun}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          className={`${BTN} ${OFF}`}
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="px-1.5 font-mono text-[12px] text-muted min-[520px]:hidden">
          Page {page} of {pages}
        </span>
        <div className="hidden items-center gap-1.5 min-[520px]:flex">
          {pageWindow(page, pages).map((p, i) =>
            p === 'gap' ? (
              <span key={`gap-${i}`} className="px-0.5 text-faint" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                className={`${BTN} ${p === page ? ON : OFF}`}
                onClick={() => onPage(p)}
                aria-current={p === page ? 'page' : undefined}
                aria-label={`Page ${p}`}
              >
                {p}
              </button>
            ),
          )}
        </div>
        <button
          type="button"
          className={`${BTN} ${OFF}`}
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>

        {onSize && size !== undefined && (
          <label className="ml-1.5 inline-flex items-center gap-2 text-[12px] text-muted">
            <span className="hidden sm:inline">Per page</span>
            <select
              value={size}
              onChange={(e) => onSize(Number(e.target.value))}
              aria-label="Rows per page"
              className="h-9 cursor-pointer rounded-btn border border-border bg-surface2 px-2 font-mono text-[12px] text-text outline-none focus:border-accent"
            >
              {sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </nav>
  )
}
