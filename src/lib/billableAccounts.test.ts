import { describe, expect, it } from 'vitest'
import { billableAccountLabel, billableAccounts, defaultBillableAccount } from './billableAccounts'
import type { AdminUserAccount } from '../types/admin'

const acc = (id: number, over: Partial<AdminUserAccount> = {}) =>
  ({ id, name: 'Main', exchange: 'binance', demo: false, deleted_at: null, ...over }) as AdminUserAccount
const GONE = { deleted_at: '2026-11-10T08:00:00Z' }

describe('accounts that can be billed by hand', () => {
  it('offers disconnected ones too, after the connected ones, Binance only', () => {
    const list = billableAccounts([acc(1, GONE), acc(2), acc(3, { exchange: 'mexc' })])
    expect(list.map((a) => a.id)).toEqual([2, 1])
    expect(billableAccounts(undefined)).toEqual([])
  })

  it('says which one is disconnected', () => {
    expect(billableAccountLabel(acc(1, GONE))).toBe('Main · #1 · disconnected')
    expect(billableAccountLabel(acc(2, { demo: true }))).toBe('Main · #2 · demo')
  })

  it('picks the only connected account, or the only one there is', () => {
    expect(defaultBillableAccount([acc(2), acc(1, GONE)])?.id).toBe(2)
    expect(defaultBillableAccount([acc(1, GONE)])?.id).toBe(1)
    expect(defaultBillableAccount([acc(1, GONE), acc(4, GONE)])).toBeUndefined()
    expect(defaultBillableAccount([acc(2), acc(3)])).toBeUndefined()
  })
})
