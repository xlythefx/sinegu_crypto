/**
 * A tiny CSV writer — no React, no dependency.
 *
 * Numbers stay numbers (no thousands separator, so a spreadsheet can sum
 * them); text is quoted when it needs to be. Text that a spreadsheet would
 * run as a formula (=, +, -, @, tab, return first) gets a leading
 * apostrophe: names are typed by users, and "=HYPERLINK(…)" in a name must
 * stay text in whoever opens the file.
 */

export type CsvValue = string | number | null | undefined

const FORMULA_START = /^[=+\-@\t\r]/

function field(v: CsvValue): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''
  const text = FORMULA_START.test(v) ? `'${v}` : v
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Rows → CSV text, CRLF line ends (what Excel writes). */
export function toCsv(rows: CsvValue[][]): string {
  return rows.map((r) => r.map(field).join(',')).join('\r\n') + '\r\n'
}

/**
 * Save CSV text as a file. The byte-order mark makes Excel read the file as
 * UTF-8, so names with accents open correctly.
 */
export function downloadCsv(filename: string, text: string): void {
  const blob = new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
