import { useState } from 'react'
import { AlertTriangle, Info, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { CARD, CARD_SUB, CARD_TITLE, HEAD, HEAD_L, ICON_CHIP, NOTE_EMPTY, NOTE_WARN } from './classes'
import DataState from '../../dashboard/DataState'
import { useApiData } from '../../../hooks/useApiData'
import { getEngineSettings } from '../../../services/admin'
import { fmtSetting, type SettingTone } from '../../../lib/engineSettings'
import { fmtDateTime } from '../../../lib/format'
import type { EngineSettingCheck } from '../../../types/engineSettings'

const BTN =
  'inline-flex min-h-[36px] items-center gap-1.5 rounded-pill border border-border bg-surface2 px-3 text-[12px] font-bold text-muted transition-[border-color,color] duration-150 hover:border-accent hover:text-text disabled:opacity-50'
const NOTE_INFO = 'flex items-start gap-2 rounded-row border border-border bg-surface2 px-3.5 py-2.5 text-[12.5px] text-muted'

const TONE_CLASS: Record<SettingTone, string> = {
  on: 'text-green',
  off: 'text-muted',
  plain: 'text-text',
}

function Check({ check }: { check: EngineSettingCheck }) {
  const warn = check.level === 'warning'
  const Icon = warn ? AlertTriangle : Info
  return (
    <div className={warn ? NOTE_WARN : NOTE_INFO}>
      <Icon size={15} className="mt-0.5 flex-none" aria-hidden="true" />
      <div className="min-w-0">
        <div className={warn ? '' : 'font-semibold text-text'}>{check.title}</div>
        <div className={`mt-0.5 text-[12px] leading-relaxed ${warn ? 'font-normal text-text' : ''}`}>{check.detail}</div>
      </div>
    </div>
  )
}

/**
 * What the bot is running with right now, read from the bot itself
 * (2026-12-13), and where it disagrees with the website. Read-only: a
 * setting changes in the bot's .env plus a restart, never from here.
 * Credentials show only whether they are set.
 */
export default function EngineSettingsCard() {
  const { data, loading, error, reload } = useApiData(getEngineSettings)
  const [showKeys, setShowKeys] = useState(false)

  return (
    <section className={CARD} data-aos="fade-up">
      <div className={HEAD}>
        <div className={HEAD_L}>
          <span className={ICON_CHIP}>
            <SlidersHorizontal size={16} />
          </span>
          <div>
            <div className={CARD_TITLE}>Settings</div>
            <div className={CARD_SUB}>
              What the bot runs with, read from the bot
              {data?.started_at ? ` (started ${fmtDateTime(data.started_at)})` : ''}. Changed in its .env, then a restart.
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {data?.reachable && (
            <button type="button" className={BTN} onClick={() => setShowKeys((s) => !s)} aria-pressed={showKeys}>
              {showKeys ? 'Hide .env names' : 'Show .env names'}
            </button>
          )}
          <button type="button" className={BTN} onClick={reload} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : undefined} />
            Re-read
          </button>
        </div>
      </div>

      {!data ? (
        <DataState loading={loading} error={error} onRetry={reload} label="bot settings" />
      ) : !data.reachable ? (
        <div className={NOTE_EMPTY}>The bot did not answer, so its settings cannot be read right now.</div>
      ) : (
        <>
          {data.checks.length > 0 ? (
            <div className="mb-4 flex flex-col gap-2">
              {data.checks.map((c) => (
                <Check key={c.key} check={c} />
              ))}
            </div>
          ) : (
            <p className="mb-4 text-[12.5px] text-green">The bot and the website agree on every setting checked.</p>
          )}

          <div className="grid grid-cols-3 items-start gap-3 max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
            {data.groups.map((g) => (
              <div key={g.id} className="min-w-0 rounded-row border border-hair bg-surface2 p-3">
                <div className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">{g.title}</div>
                <dl className="m-0 flex flex-col gap-2">
                  {g.items.map((item) => {
                    const { text, tone } = fmtSetting(item)
                    return (
                      <div key={item.key} className="flex min-w-0 items-baseline justify-between gap-3">
                        <dt className="min-w-0 text-[12.5px] leading-snug text-muted">
                          {item.label}
                          {showKeys && (
                            <span className="mt-0.5 block break-all font-mono text-[10.5px] text-muted">
                              {item.env ?? 'set in the code'}
                            </span>
                          )}
                        </dt>
                        <dd className={`m-0 max-w-[55%] flex-none break-words text-right font-mono text-[12.5px] font-semibold ${TONE_CLASS[tone]}`}>
                          {text}
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
