/**
 * One page of a list, and the page numbers to show under it. Pure, no React;
 * the `Pagination` component (components/ui) draws it.
 */

export interface Page<T> {
  rows: T[]
  /** 1-based, clamped into range (a filter that shrinks the list never leaves an empty page). */
  page: number
  pages: number
  total: number
  /** 1-based position of the first and last row shown; 0 when empty. */
  first: number
  last: number
}

export const PAGE_SIZES = [25, 50, 100] as const

export function paginate<T>(items: T[], page: number, size: number): Page<T> {
  const per = Math.max(1, Math.floor(size) || 1)
  const total = items.length
  const pages = Math.max(1, Math.ceil(total / per))
  const p = Math.min(pages, Math.max(1, Math.floor(page) || 1))
  const start = (p - 1) * per
  const rows = items.slice(start, start + per)
  return { rows, page: p, pages, total, first: total === 0 ? 0 : start + 1, last: start + rows.length }
}

/**
 * Page numbers around the current one, with the first and last always there
 * and a gap where pages are skipped: 1 … 4 5 6 … 20.
 */
export function pageWindow(page: number, pages: number, around = 1): (number | 'gap')[] {
  const keep = new Set<number>([1, pages])
  for (let p = page - around; p <= page + around; p++) if (p >= 1 && p <= pages) keep.add(p)
  const sorted = [...keep].sort((a, b) => a - b)
  const out: (number | 'gap')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : 'gap')
    out.push(p)
  })
  return out
}
