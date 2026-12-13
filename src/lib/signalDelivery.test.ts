import { describe, expect, it } from 'vitest'
import { ordersLabel, queuedNote } from './signalDelivery'
import type { TradeLogDelivery } from '../types/tradeLogs'

const base: TradeLogDelivery = {
  sentAt: null,
  receivedAt: '2026-12-13T14:15:02.000Z',
  transitMs: null,
  ackMs: 1.4,
  slow: false,
  firstOrderMs: null,
  lastOrderMs: null,
  queuedMs: null,
}

describe('ordersLabel', () => {
  it('names the first and the last order', () => {
    expect(ordersLabel({ ...base, firstOrderMs: 182.4, lastOrderMs: 391.1 })).toBe('182 ms – 391 ms later')
  })

  it('reads one time when every order left together', () => {
    expect(ordersLabel({ ...base, firstOrderMs: 182.4, lastOrderMs: 182.2 })).toBe('182 ms later')
  })

  it('says nothing when no order was sent', () => {
    expect(ordersLabel(base)).toBeNull()
  })
})

describe('queuedNote', () => {
  it('explains a wait for the signal ahead on the same coin', () => {
    expect(queuedNote({ ...base, queuedMs: 640 }, 'LTCUSDT')).toMatch(/^Waited 640 ms for the signal before it on LTCUSDT/)
  })

  it('stays quiet for no wait or a trivial one', () => {
    expect(queuedNote(base, 'LTCUSDT')).toBeNull()
    expect(queuedNote({ ...base, queuedMs: 12 }, 'LTCUSDT')).toBeNull()
  })
})
