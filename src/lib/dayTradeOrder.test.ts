import { describe, expect, it } from 'vitest'
import { masterFirst, type DetailTrade } from './strategyStats'
import { fmtCoinSize } from './assetSizing'

function close(owner: string, at: string, p: Partial<DetailTrade> = {}): DetailTrade {
  return {
    symbol: 'LTCUSDT',
    owner,
    ownerRole: owner === 'Master' ? 'master' : 'user',
    pnl: 1,
    pnlGross: 1.2,
    fee: 0.2,
    closed_at: `2026-12-01 ${at}`,
    day: '2026-12-01',
    side: 'LONG',
    exchange: 'binance',
    size: 1,
    ...p,
  }
}

const names = (list: DetailTrade[]) => list.map((t) => `${t.owner} ${t.symbol} ${t.closed_at.slice(11, 16)}`)

describe('masterFirst — the strategy day list', () => {
  it('puts each master close first, the accounts that closed the same coin under it', () => {
    const day = [
      close('Lena', '03:00:20'),
      close('Alex', '09:14:05', { symbol: 'SANTOSUSDT' }),
      close('Master', '09:14:00', { symbol: 'SANTOSUSDT' }),
      close('Mia', '03:00:40'),
      close('Master', '03:00:00'),
    ]
    expect(names(masterFirst(day))).toEqual([
      'Master LTCUSDT 03:00',
      'Lena LTCUSDT 03:00',
      'Mia LTCUSDT 03:00',
      'Master SANTOSUSDT 09:14',
      'Alex SANTOSUSDT 09:14',
    ])
  })

  it('files a close under the NEAREST master close of the same coin, side and exchange', () => {
    const day = [
      close('Master', '03:00:00'),
      close('Master', '15:00:00'),
      close('Lena', '14:59:00'),
      close('Mia', '03:01:00'),
      // Another side, another venue: no master close explains these.
      close('Noah', '03:00:10', { side: 'SHORT' }),
      close('Omar', '03:00:05', { exchange: 'mexc' }),
    ]
    expect(names(masterFirst(day))).toEqual([
      'Master LTCUSDT 03:00',
      'Mia LTCUSDT 03:01',
      'Master LTCUSDT 15:00',
      'Lena LTCUSDT 14:59',
      'Omar LTCUSDT 03:00',
      'Noah LTCUSDT 03:00',
    ])
  })

  it('is plain time order on a day with no master close', () => {
    const day = [close('Mia', '10:00:00'), close('Lena', '08:00:00')]
    expect(names(masterFirst(day))).toEqual(['Lena LTCUSDT 08:00', 'Mia LTCUSDT 10:00'])
  })
})

describe('fmtCoinSize — sizes in the day list', () => {
  it('drops padded decimals and names the coin', () => {
    expect(fmtCoinSize(8.5, 'LTCUSDT')).toBe('8.5 LTC')
    expect(fmtCoinSize(-1250, 'SANTOSUSDT')).toBe('1,250 SANTOS')
    expect(fmtCoinSize(0.0015, 'BTCUSDT')).toBe('0.0015 BTC')
    expect(fmtCoinSize(3, 'LTC_USDT')).toBe('3 LTC')
    expect(fmtCoinSize(8.500000004, 'LTCUSDT')).toBe('8.5 LTC')
  })
})
