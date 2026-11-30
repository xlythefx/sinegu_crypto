import { describe, expect, it } from 'vitest'
import { XS, buildXlsx, colName, crc32 } from './xlsx'

describe('xlsx writer', () => {
  it('names columns like a spreadsheet', () => {
    expect([colName(0), colName(25), colName(26), colName(27), colName(701)]).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ'])
  })

  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })

  it('writes a ZIP holding the workbook parts, text and numbers as typed', () => {
    const bytes = buildXlsx([
      { name: 'Earnings', rows: [[{ v: 'User', s: XS.header }, { v: 'A & B <x>' }], [{ v: 12.5, s: XS.money }, 3]] },
    ])
    // Local file header signature, and the end-of-central-directory record.
    expect([bytes[0], bytes[1], bytes[2], bytes[3]]).toEqual([0x50, 0x4b, 0x03, 0x04])
    const tail = bytes.slice(bytes.length - 22)
    expect([tail[0], tail[1], tail[2], tail[3]]).toEqual([0x50, 0x4b, 0x05, 0x06])
    const text = new TextDecoder().decode(bytes)
    expect(text).toContain('xl/worksheets/sheet1.xml')
    expect(text).toContain('<sheet name="Earnings"')
    expect(text).toContain('A &amp; B &lt;x&gt;') // escaped
    expect(text).toContain('<c r="A2" s="2"><v>12.5</v></c>') // a number stays a number
  })
})
