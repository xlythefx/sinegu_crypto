import { Fingerprint, History, Radio } from 'lucide-react'
import Tabs, { type TabItem } from '../../ui/Tabs'
import UserSignalsCard from './UserSignalsCard'
import UserSignupTab from './UserSignupTab'
import UserTimelineTab from './UserTimelineTab'
import type { ActivitySection } from '../../../lib/userScoreboard'

const SECTIONS: TabItem<ActivitySection>[] = [
  { key: 'signals', label: 'Signals', Icon: Radio },
  { key: 'timeline', label: 'Timeline', Icon: History },
  { key: 'signup', label: 'Sign-up info', Icon: Fingerprint },
]

interface UserActivityTabProps {
  uniId: string
  name: string
  /** `?section=` — which of the three is shown. */
  section: ActivitySection
  onSection: (next: ActivitySection) => void
  /** Bumped by the page's Refresh. */
  version: number
  /** A read-only collaborator reads sign-up info only (the API refuses the rest). */
  readOnly: boolean
}

/**
 * What happened on this account, in one tab (2026-12-28): the bot's last
 * signals and why it skipped any, the timeline of everything that happened
 * to the person, and how they signed up and sign in. Timeline and Sign-up
 * info each had a tab of their own; the signals sat in the middle of Overview.
 */
export default function UserActivityTab({ uniId, name, section, onSection, version, readOnly }: UserActivityTabProps) {
  if (readOnly) return <UserSignupTab uniId={uniId} version={version} />

  return (
    <div className="flex flex-col gap-stack">
      <Tabs tabs={SECTIONS} active={section} onChange={onSection} label="Activity" />
      <div key={section} className="animate-[fadeup_0.35s_ease-out]">
        {section === 'timeline' ? (
          <UserTimelineTab uniId={uniId} version={version} name={name} />
        ) : section === 'signup' ? (
          <UserSignupTab uniId={uniId} version={version} />
        ) : (
          <UserSignalsCard uniId={uniId} version={version} name={name} />
        )}
      </div>
    </div>
  )
}
