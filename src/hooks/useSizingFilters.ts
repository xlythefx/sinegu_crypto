import { useMemo } from 'react'
import { useUrlFilters } from './useUrlFilters'
import { MONTH_DATE_PRESETS, rangeFor, type DatePreset } from '../lib/dateRange'
import type { SizingScope } from '../types/strategySizing'

/**
 * Strategies → Sizing's choices, kept in the URL so a link opens the same
 * view. Their own keys (`coin`, `who`, `strat`, `range`, `since`, `until`,
 * `ifsize`) — the Strategies tab's filter bar owns `coins`, `exchange`,
 * `date`, `from` and `to`.
 *
 * `coin` = "binance:RENDERUSDT" ('' = the most traded coin). `ifsize` = the
 * "what if" size: '' = the coin's size now, 'off' = no comparison line.
 */
const DEFAULTS = { coin: '', who: 'master', strat: '', range: 'all', since: '', until: '', ifsize: '' }
const RANGES = MONTH_DATE_PRESETS.map((p) => p.value)

export interface SizingFilters {
  coin: string
  who: SizingScope
  strat: string
  range: DatePreset
  /** The window in UTC days ('' = open end). */
  from: string
  to: string
  /** The two date boxes exactly as typed; `from` / `to` are the days they mean. */
  typed: { from: string; to: string }
  ifsize: string
  rangeActive: boolean
  setCoin: (v: string) => void
  setWho: (v: SizingScope) => void
  setStrat: (v: string) => void
  setRange: (v: { preset: DatePreset; from: string; to: string }) => void
  resetRange: () => void
  setIfSize: (v: string) => void
}

export function useSizingFilters(): SizingFilters {
  const u = useUrlFilters(DEFAULTS, { allowed: { who: ['master', 'all'], range: RANGES } })
  const f = u.filters

  return useMemo(() => {
    const range = f.range as DatePreset
    const window = rangeFor(range, { from: f.since, to: f.until })
    return {
      coin: f.coin,
      who: f.who as SizingScope,
      strat: f.strat,
      range,
      from: window.from,
      to: window.to,
      typed: { from: f.since, to: f.until },
      ifsize: f.ifsize,
      rangeActive: range !== 'all',
      // A new coin has its own strategies and sizes: those choices go back.
      setCoin: (v) => u.setMany({ coin: v, strat: '', ifsize: '' }),
      setWho: (v) => u.set('who', v),
      setStrat: (v) => u.set('strat', v),
      setRange: ({ preset, from, to }) =>
        u.setMany(preset === 'custom' ? { range: preset, since: from, until: to } : { range: preset, since: '', until: '' }),
      resetRange: () => u.setMany({ range: 'all', since: '', until: '' }),
      setIfSize: (v) => u.set('ifsize', v),
    }
  }, [f, u])
}
