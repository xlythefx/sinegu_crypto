#!/usr/bin/env node
// Screenshot Pixel Alpha pages at desktop and phone width on SAMPLE data, then
// open a gallery in the default browser. See SKILL.md beside this file.
//
//   node .claude/skills/screenshots/shots.mjs [route ...] [--role admin|user]
//        [--theme dark|light] [--only desktop|phone] [--url http://localhost:5191] [--no-open]
//
// Safety: every request to an /api/ path (any host — the dev build may point
// at the LIVE API) is answered here from fixtures.mjs, and any other request
// to pixel-alpha.com is aborted. Nothing this script does can reach prod.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ADMIN_USER, DEFAULT_ROUTES, TRADER_USER } from './fixtures.mjs'
import { args, findBrowser, loadChromium, openPage, startServer } from './harness.mjs'

// ---------------------------------------------------------------- arguments
const argv = process.argv.slice(2)
const { flag, option, positional: routes } = args(argv, new Set(['--role', '--theme', '--only', '--url']))
const ROUTES = routes.length ? routes.map((r) => (r.startsWith('/') ? r : `/${r}`)) : DEFAULT_ROUTES
const ROLE = option('role', 'admin')
// `guest` = signed out (the public pages as a visitor sees them). Fixtures
// still get a user to answer with, so a stray authenticated call cannot crash.
const GUEST = ROLE === 'guest'
const USER = ROLE === 'user' ? TRADER_USER : ADMIN_USER
const THEME = option('theme', 'dark')
const ONLY = option('only', null)
const VIEWPORTS = [
  { name: 'desktop', viewport: { width: 1366, height: 900 }, scale: 1 },
  { name: 'phone', viewport: { width: 390, height: 844 }, scale: 2, mobile: true },
].filter((v) => !ONLY || v.name === ONLY)

const chromium = await loadChromium()

// ---------------------------------------------------------------- capture
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)
const OUT = join(tmpdir(), 'pixel-alpha-shots', stamp)
mkdirSync(OUT, { recursive: true })

const unanswered = new Set()
const problems = []

async function capture(browser, base, route, vp) {
  const { context, page } = await openPage(browser, base, route, {
    user: GUEST ? null : USER, answerAs: USER, theme: THEME, vp, unanswered, problems, label: `${route} (${vp.name})`,
  })

  const landed = new URL(page.url()).pathname
  if (!route.startsWith(landed)) problems.push(`${route} (${vp.name}) redirected to ${landed}`)
  const file = `${route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}-${vp.name}.png`
  await page.screenshot({ path: join(OUT, file), fullPage: true, animations: 'disabled' })
  await context.close()
  return file
}

function gallery(shots) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const groups = ROUTES.map((route) => {
    const imgs = shots.filter((s) => s.route === route)
      .map((s) => `<figure class="${s.vp}"><figcaption>${s.vp}</figcaption><a href="${s.file}" target="_blank"><img src="${s.file}" alt="${esc(route)} at ${s.vp} width" loading="lazy"></a></figure>`)
      .join('')
    return `<section><h2>${esc(route)}</h2><div class="row">${imgs}</div></section>`
  }).join('')
  const notes = [
    unanswered.size ? `<p><b>No sample data for:</b> ${[...unanswered].map(esc).join(', ')}. Add them to <code>fixtures.mjs</code>.</p>` : '',
    problems.length ? `<p><b>Problems:</b></p><ul>${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : '',
  ].join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pixel Alpha screenshots</title><style>
:root{color-scheme:dark}body{margin:0;padding:24px 16px 48px;background:#0b0d12;color:#e8e6e1;font:14px/1.5 system-ui,sans-serif}
header{max-width:1500px;margin:0 auto 20px}h1{font-size:20px;margin:0 0 4px}header p{margin:4px 0;color:#9a9284}
section{max-width:1500px;margin:0 auto 28px;padding:16px;border:1px solid #232733;border-radius:14px;background:#11141b}
h2{font:600 15px ui-monospace,monospace;margin:0 0 12px;color:#d9b45a}.row{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}
figure{margin:0}figure.desktop{flex:1 1 640px;min-width:0}figure.phone{flex:0 0 280px}figcaption{color:#9a9284;font-size:12px;margin-bottom:6px}
img{display:block;width:100%;border:1px solid #232733;border-radius:10px}code{color:#d9b45a}
</style></head><body><header><h1>Pixel Alpha screenshots</h1>
<p>${shots.length} captures · ${esc(GUEST ? 'signed-out' : USER.type)} view · ${esc(THEME)} theme · ${esc(new Date().toLocaleString())}</p>
<p>Sample data only: every API answer came from <code>.claude/skills/screenshots/fixtures.mjs</code>; nothing reached the live site. Click an image for full size.</p>${notes}
</header>${groups}</body></html>`
}

function openInBrowser(file) {
  const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [file]]
    : process.platform === 'darwin' ? ['open', [file]] : ['xdg-open', [file]]
  spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref()
}

const executablePath = findBrowser()

const server = await startServer(option('url', null))
const shots = []
try {
  const browser = await chromium.launch({ executablePath, headless: true })
  try {
    for (const route of ROUTES) {
      for (const vp of VIEWPORTS) {
        shots.push({ route, vp: vp.name, file: await capture(browser, server.url, route, vp) })
        console.log(`captured ${route} (${vp.name})`)
      }
    }
  } finally {
    await browser.close()
  }
} finally {
  server.stop()
}

const index = join(OUT, 'index.html')
writeFileSync(index, gallery(shots))
console.log(`\nGallery: ${index}`)
if (unanswered.size) console.log(`No sample data for: ${[...unanswered].join(', ')}`)
if (problems.length) console.log(`Problems:\n  ${problems.join('\n  ')}`)
if (!flag('no-open')) openInBrowser(index)
