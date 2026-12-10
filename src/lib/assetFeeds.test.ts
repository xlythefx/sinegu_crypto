import { describe, expect, it } from 'vitest'
import { draftChanged, draftFrom, draftProblems, draftToInput } from './assetDraft'
import { feedsLabel, feedsOf, feedsValue } from './assetFeeds'
import { formatValue } from './assetHistory'
import type { AdminAsset } from '../types/admin'

const asset = (feeds: AdminAsset['feeds']): AdminAsset => ({
  asset_id: 18,
  ticker: 'DEXEUSDT',
  type: 'Cryptocurrency',
  broker: 'Binance',
  side: 'SHORT',
  asset_image: null,
  max_increments: 162,
  base_size: 54,
  leverage: 20,
  enabled: true,
  feeds,
  streak_sizing_enabled: false,
  streak_sizes: [],
  kill_switch_losses: 4,
  killed_at: null,
  killed_reason: null,
  kill_switch_armed_at: null,
  created_at: null,
  updated_at: null,
  pending_sizing: null,
  main_account: { balance: null, price: null },
})

describe('who trades a coin', () => {
  it('reads the API value: null or every feed is everyone, order is fixed', () => {
    expect(feedsOf(null)).toBeNull()
    expect(feedsOf(undefined)).toBeNull()
    expect(feedsOf(['test', 'submaster', 'main'])).toBeNull()
    expect(feedsOf(['submaster', 'nobody'])).toEqual(['submaster'])
    expect(feedsOf(['test', 'main'])).toEqual(['main', 'test'])
  })

  it('names the choice in plain words', () => {
    expect(feedsLabel(null)).toBeNull()
    expect(feedsLabel(['submaster'])).toBe('Sub-master only')
    expect(feedsLabel(['main', 'test'])).toBe('Master & customers and Testers only')
    expect(feedsValue(['submaster', 'main', 'test'])).toBeNull()
  })

  it('opens the edit page on the stored choice and saves it back unchanged', () => {
    const d = draftFrom(asset(['submaster']), null)
    expect(d.feeds).toEqual(['submaster'])
    expect(draftToInput(d).feeds).toEqual(['submaster'])
    expect(draftChanged(d, d)).toBe(false)

    const everyone = draftFrom(asset(null), null)
    expect(everyone.feeds).toEqual(['main', 'submaster', 'test'])
    expect(draftToInput(everyone).feeds).toBeNull()
    expect(draftChanged(everyone, { ...everyone, feeds: ['submaster'] })).toBe(true)
  })

  it('refuses a coin ticked for no one', () => {
    const d = { ...draftFrom(asset(null), null), feeds: [] }
    expect(draftProblems(d).map((p) => p.section)).toContain('trading')
  })

  it('writes the change history in plain words', () => {
    expect(formatValue('feeds', null)).toBe('everyone')
    expect(formatValue('feeds', ['submaster'])).toBe('Sub-master only')
  })
})
