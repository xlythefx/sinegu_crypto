import { useSearchParams } from 'react-router-dom'
import { Layers, Ruler } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import StrategyListView from '../../components/admin/strategies/StrategyListView'
import SizingTab from '../../components/admin/strategies/sizing/SizingTab'
import Tabs, { type TabItem } from '../../components/ui/Tabs'
import { useSessionUser } from '../../hooks/useSessionUser'
import { isCollaborator } from '../../lib/roles'

type TabKey = 'list' | 'sizing'

const TABS: TabItem<TabKey>[] = [
  { key: 'list', label: 'Strategies', Icon: Layers },
  { key: 'sizing', label: 'Sizing', Icon: Ruler },
]

/**
 * Admin → Strategies. Two tabs (`?tab=`): every strategy's card, and Sizing
 * (2026-12-11) — one coin's size changes beside what each size earned.
 * Sizing is for full admins (base sizes are Trading Assets material), so a
 * read-only collaborator sees the list alone, without the tab row.
 */
export default function AdminStrategies() {
  const readOnly = isCollaborator(useSessionUser()?.type)
  const [params, setParams] = useSearchParams()
  const tab: TabKey = !readOnly && params.get('tab') === 'sizing' ? 'sizing' : 'list'

  const select = (next: TabKey) =>
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev)
        if (next === 'list') out.delete('tab')
        else out.set('tab', next)
        return out
      },
      { replace: true },
    )

  return (
    <AdminLayout title="Strategies" subtitle="Performance per trading strategy.">
      {!readOnly && (
        <div className="mb-stack">
          <Tabs tabs={TABS} active={tab} onChange={select} label="Strategies sections" />
        </div>
      )}
      {/* Keyed by tab: the reveal replays on a switch. */}
      <div key={tab} className="animate-[fadeup_0.35s_ease-out]">
        {tab === 'sizing' ? <SizingTab /> : <StrategyListView readOnly={readOnly} />}
      </div>
    </AdminLayout>
  )
}
