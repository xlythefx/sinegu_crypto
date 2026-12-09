#!/usr/bin/env node
// Record every figure the Performance Analytics page shows on SAMPLE data, and
// compare it with an earlier recording. This is the proof a visual change left
// the numbers alone: run it before the change (--out), then after it
// (--compare). See SKILL.md beside this file.
//
//   node .claude/skills/screenshots/figures.mjs --out before.json
//   node .claude/skills/screenshots/figures.mjs --compare before.json [--out after.json]
//        [--route /admin/users/u-daniel?tab=analytics --role admin] [--url http://localhost:5191]
//
// What it reads:
// - Each state below, on the page and on each tab of the big chart card.
// - The Period Return breakdown, read from the Date Range tab.
// - Every visible text node, minus anything inside [data-axis] (chart axis
//   labels are layout, not figures).
// - Numbers per card and for the whole state. A card is the outermost
//   `.rounded-card`, keyed by its first line of text.
//
// "Same" means each state's multiset of numbers is identical. Cards may move
// and be renamed in a redesign; their numbers may not change.
// Motion is reduced, so the number tweens land on their final values at once.
import { readFileSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { ADMIN_USER, TRADER_USER } from './fixtures.mjs'
import { REPO, args, findBrowser, loadChromium, openPage, startServer } from './harness.mjs'

const argv = process.argv.slice(2)
const { option } = args(argv, new Set(['--out', '--compare', '--route', '--role', '--url', '--width']))
const ROUTE = option('route', '/dashboard/analytics')
const USER = option('role', 'user') === 'admin' ? ADMIN_USER : TRADER_USER
const WIDTH = Number(option('width', '1366'))
const OUT = option('out', null)
const COMPARE = option('compare', null)
if (!OUT && !COMPARE) {
  console.error('Give --out <file> to record, --compare <file> to check, or both.')
  process.exit(1)
}

const join = (route, query) => (query ? `${route}${route.includes('?') ? '&' : '?'}${query}` : route)
const STATES = [
  { name: 'after-fees', query: '', basis: 'net' },
  { name: 'before-fees', query: '', basis: 'gross' },
  { name: 'september', query: 'since=2026-09-01&until=2026-09-30', basis: 'net' },
  { name: 'ltc-only', query: 'coins=LTCUSDT', basis: 'net' },
]
const CHART_TABS = ['Daily P&L', 'Deposits & Withdrawals', 'Date Range']

/** Runs IN THE PAGE: every card's visible text, and its numbers. */
function readFigures() {
  const NUM = /[+\-−]?\$?\d[\d,]*(?:\.\d+)?[%x×]?/g
  const visibleText = (root) => {
    const parts = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!el || el.closest('[data-axis]')) continue
      if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true })) continue
      const t = n.textContent.replace(/\s+/g, ' ').trim()
      if (t) parts.push(t)
    }
    return parts
  }
  const root = document.querySelector('main') ?? document.body
  const cards = [...root.querySelectorAll('.rounded-card')].filter(
    (el) => !el.parentElement?.closest('.rounded-card') && el.checkVisibility?.() !== false,
  )
  const dialogs = [...document.querySelectorAll('[role="dialog"]')]
  return [...cards, ...dialogs].map((el) => {
    const parts = visibleText(el)
    const text = parts.join(' | ')
    return {
      key: (el.getAttribute('aria-label') || parts[0] || '(untitled)').slice(0, 60),
      text,
      numbers: (text.match(NUM) ?? []).map((s) => s.replace('−', '-')).sort(),
    }
  })
}

async function clickText(page, text) {
  const target = page.getByRole('button', { name: text, exact: false }).first()
  if (!(await target.count())) return false
  await target.click()
  await page.waitForTimeout(700)
  return true
}

async function record() {
  const chromium = await loadChromium()
  const server = await startServer(option('url', null))
  const browser = await chromium.launch({ executablePath: findBrowser(), headless: true })
  const states = {}
  const problems = []
  try {
    for (const s of STATES) {
      const { context, page } = await openPage(browser, server.url, join(ROUTE, s.query), {
        user: USER, vp: { viewport: { width: WIDTH, height: 900 }, scale: 1 },
        storage: { 'pixel-alpha.fee-basis': s.basis }, reducedMotion: true, problems, label: s.name,
      })
      states[s.name] = await page.evaluate(readFigures)
      for (const tab of CHART_TABS) {
        if (!(await clickText(page, tab))) {
          problems.push(`${s.name}: no "${tab}" tab`)
          continue
        }
        states[`${s.name} / ${tab}`] = await page.evaluate(readFigures)
      }
      // Still on the Date Range tab: open the Period Return breakdown.
      if (await clickText(page, 'Period Return')) {
        states[`${s.name} / Period Return`] = (await page.evaluate(readFigures)).filter((c) => c.key.includes('Period Return'))
      } else problems.push(`${s.name}: no Period Return button`)
      await context.close()
      console.log(`read ${s.name}`)
    }
  } finally {
    await browser.close()
    server.stop()
  }
  let commit = ''
  try {
    commit = execSync('git rev-parse --short HEAD', { cwd: REPO }).toString().trim()
    if (execSync('git status --porcelain', { cwd: REPO }).toString().trim()) commit += ' + uncommitted changes'
  } catch { /* not a git checkout */ }
  return { route: ROUTE, width: WIDTH, commit, at: new Date().toISOString(), problems, states }
}

/** Multiset difference: what `a` has that `b` lacks. */
function missingFrom(a, b) {
  const left = new Map()
  for (const x of b) left.set(x, (left.get(x) ?? 0) + 1)
  const out = []
  for (const x of a) {
    const n = left.get(x) ?? 0
    if (n > 0) left.set(x, n - 1)
    else out.push(x)
  }
  return out
}

function compare(before, after) {
  let failed = false
  const lines = []
  for (const [state, cardsBefore] of Object.entries(before.states)) {
    const cardsAfter = after.states[state]
    if (!cardsAfter) {
      lines.push(`✗ ${state}: not read this time`)
      failed = true
      continue
    }
    const all = (cards) => cards.flatMap((c) => c.numbers)
    const gone = missingFrom(all(cardsBefore), all(cardsAfter))
    const added = missingFrom(all(cardsAfter), all(cardsBefore))
    if (gone.length || added.length) {
      failed = true
      lines.push(`✗ ${state}`)
      if (gone.length) lines.push(`    no longer shown: ${gone.join('  ')}`)
      if (added.length) lines.push(`    newly shown:     ${added.join('  ')}`)
      // Point at the card(s) whose numbers moved, by key where keys still match.
      for (const c of cardsBefore) {
        const twin = cardsAfter.find((d) => d.key === c.key)
        if (!twin) continue
        const g = missingFrom(c.numbers, twin.numbers)
        const a = missingFrom(twin.numbers, c.numbers)
        if (g.length || a.length) lines.push(`    in "${c.key}": -[${g.join(' ')}] +[${a.join(' ')}]`)
      }
    } else {
      lines.push(`✓ ${state} (${all(cardsBefore).length} numbers)`)
    }
  }
  return { failed, lines }
}

const result = await record()
if (result.problems.length) console.log(`Problems:\n  ${result.problems.join('\n  ')}`)
if (OUT) {
  writeFileSync(OUT, JSON.stringify(result, null, 2))
  console.log(`Recorded ${Object.keys(result.states).length} states to ${OUT}`)
}
if (COMPARE) {
  const before = JSON.parse(readFileSync(COMPARE, 'utf8'))
  const { failed, lines } = compare(before, result)
  console.log(`\nCompared with ${COMPARE} (${before.commit || 'unknown commit'}):\n${lines.join('\n')}`)
  console.log(failed ? '\nFIGURES CHANGED.' : '\nEvery figure is the same.')
  process.exit(failed ? 1 : 0)
}
