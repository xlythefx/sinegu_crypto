/**
 * Words for Admin → Bot Engine → Settings (2026-12-13): one value per unit
 * the engine reports (binance_abcd/settings_view.py). Pure, no React.
 */

import { fmtNum } from './format'
import type { EngineSettingItem } from '../types/engineSettings'

const VENUES: Record<string, string> = { binance: 'Binance', mexc: 'MEXC', bybit: 'Bybit' }

const venue = (v: string) => VENUES[v.toLowerCase()] ?? v

/** "20 s", "3 min", "1.5 h", "2.5 s". */
export function fmtSeconds(s: number): string {
  if (!Number.isFinite(s)) return '—'
  if (s >= 3600 && s % 360 === 0) return `${Number((s / 3600).toFixed(1))} h`
  if (s >= 60 && s % 60 === 0) return `${s / 60} min`
  return `${Number(s.toFixed(2))} s`
}

export type SettingTone = 'on' | 'off' | 'plain'

/** A setting's value in words, and whether it reads as switched on or off. */
export function fmtSetting(item: Pick<EngineSettingItem, 'key' | 'unit' | 'value'>): { text: string; tone: SettingTone } {
  const v = item.value
  const num = typeof v === 'number' ? v : Number.NaN
  switch (item.unit) {
    case 'bool':
      return v ? { text: 'On', tone: 'on' } : { text: 'Off', tone: 'off' }
    case 'set':
      return v ? { text: 'Set', tone: 'on' } : { text: 'Not set', tone: 'off' }
    case 'seconds':
      return { text: fmtSeconds(num), tone: 'plain' }
    case 'usd':
      return { text: Number.isFinite(num) ? `$${fmtNum(num, num % 1 === 0 ? 0 : 2)}` : '—', tone: 'plain' }
    case 'count':
      return { text: Number.isFinite(num) ? String(num) : '—', tone: 'plain' }
    case 'leverage':
      return { text: num > 0 ? `${num}×` : 'the account’s own', tone: 'plain' }
    case 'leverage_list': {
      const list = Array.isArray(v) ? v : []
      return list.length ? { text: list.map((x) => `${x}×`).join(', '), tone: 'plain' } : { text: 'None', tone: 'off' }
    }
    case 'list': {
      const list = Array.isArray(v) ? v.map(String) : []
      if (!list.length) return { text: 'None', tone: 'off' }
      return { text: (item.key === 'exchanges' ? list.map(venue) : list).join(', '), tone: 'plain' }
    }
    case 'rate_map': {
      const map = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
      const parts = Object.entries(map).map(([k, r]) => `${venue(k)} ${typeof r === 'number' ? `${Number((r * 100).toFixed(4))}%` : String(r)}`)
      return { text: parts.length ? parts.join(' · ') : '—', tone: 'plain' }
    }
    case 'text':
    default:
      if (v === null || v === undefined || v === '') return { text: '—', tone: 'plain' }
      return { text: typeof v === 'object' ? JSON.stringify(v) : String(v), tone: 'plain' }
  }
}
