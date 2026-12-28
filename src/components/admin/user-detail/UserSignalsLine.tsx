import { useCallback } from 'react'
import { ArrowRight, Radio } from 'lucide-react'
import { useApiData } from '../../../hooks/useApiData'
import { getAdminUserSignals } from '../../../services/admin'

/**
 * One line at the foot of Overview: what the bot did with this account's
 * signals in the last 7 days, and the way to the full list (Activity →
 * Signals). The list itself used to sit in the middle of Overview. Full
 * admins only. Renders nothing until the tally is in, and nothing if the
 * read fails: the Activity tab is where a failure is shown.
 */
export default function UserSignalsLine({ uniId, version, onOpen }: { uniId: string; version: number; onOpen: () => void }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` (the page's Refresh) is the re-read trigger
  const fetchTally = useCallback(() => getAdminUserSignals(uniId, 1), [uniId, version])
  const { data } = useApiData(fetchTally, [fetchTally])
  const t = data?.last_7_days
  if (!t) return null

  return (
    <button
      type="button"
      className="mb-stack flex min-h-11 w-full cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-1 rounded-row border border-border bg-surface px-4 py-2.5 text-left text-[12.5px] transition-colors duration-150 hover:border-accent-line hover:bg-accent-soft"
      onClick={onOpen}
    >
      <Radio size={14} className="flex-none text-accent" aria-hidden="true" />
      <span className="text-muted">Signals, last 7 days:</span>
      <span className="font-semibold text-green">{t.filled} filled</span>
      <span className="text-faint">·</span>
      <span className="font-semibold text-text">{t.skipped} skipped</span>
      <span className="text-faint">·</span>
      <span className={`font-semibold ${t.failed > 0 ? 'text-red' : 'text-text'}`}>{t.failed} failed</span>
      <span className="ml-auto inline-flex items-center gap-1 font-bold text-accent">
        See each signal <ArrowRight size={13} aria-hidden="true" />
      </span>
    </button>
  )
}
