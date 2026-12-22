// Shared plumbing for shots.mjs and figures.mjs:
// - find a browser;
// - start a Vite dev server, or reuse one;
// - open a page whose every /api/ call is answered from fixtures.mjs.
//
// Safety: every request to an /api/ path is answered here, on any host, since
// the dev build may point at the LIVE API. Any other request to
// pixel-alpha.com is aborted, so nothing these scripts do can reach prod.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { answer } from './fixtures.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..', '..', '..')
const TITLE_MARK = 'Pixel Alpha' // proves the server is THIS app (5173 is often another project)

/** Small argv reader shared by both scripts. */
export function args(argv, valued) {
  const flag = (name) => argv.includes(`--${name}`)
  const option = (name, fallback) => {
    const i = argv.indexOf(`--${name}`)
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback
  }
  const positional = argv.filter((a, i) => !a.startsWith('--') && !valued.has(argv[i - 1]))
  return { flag, option, positional }
}

export async function loadChromium() {
  try {
    return (await import('playwright-core')).chromium
  } catch {
    console.error('playwright-core is missing: run `npm install` in the repo root (it is a devDependency).')
    process.exit(1)
  }
}

// Playwright's own bundled browser does not match its version on this box
// (blank screenshots), so drive an installed Chrome or Edge.
export function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ]
  const found = candidates.find((p) => p && existsSync(p))
  if (!found) {
    console.error('No Chrome or Edge found. Set CHROME_PATH to a Chromium-based browser.')
    process.exit(1)
  }
  return found
}

function freePort(start) {
  return new Promise((resolvePort) => {
    const probe = createServer()
    probe.once('error', () => resolvePort(freePort(start + 1)))
    probe.once('listening', () => probe.close(() => resolvePort(start)))
    probe.listen(start, 'localhost')
  })
}

async function isThisApp(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) })
    return res.ok && (await res.text()).includes(TITLE_MARK)
  } catch {
    return false
  }
}

/** Reuse `given` (after a title check), or start a Vite server of our own. */
export async function startServer(given) {
  if (given) {
    if (!(await isThisApp(given))) throw new Error(`${given} is not serving Pixel Alpha (title check failed).`)
    return { url: given.replace(/\/$/, ''), stop: () => {} }
  }
  const port = await freePort(5191)
  // One command string: shell + an args array is deprecated (DEP0190). `port` is a number we chose.
  const child = spawn(`npx vite --port ${port} --strictPort --host localhost`, {
    cwd: REPO, shell: true, stdio: 'ignore', windowsHide: true,
  })
  const url = `http://localhost:${port}`
  for (let i = 0; i < 60; i++) {
    if (await isThisApp(url)) break
    if (i === 59) throw new Error(`The dev server did not come up on ${url}.`)
    await new Promise((r) => setTimeout(r, 1000))
  }
  const stop = () => {
    // npx/shell wrap the real server; kill the whole tree.
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill('SIGTERM')
  }
  return { url, stop }
}

/**
 * Open `route` signed in as `user` (null = signed out) on sample data.
 * `answerAs` is the user the fixtures answer for (signed out still needs one,
 * so a stray authenticated call cannot crash).
 * `storage` adds localStorage entries; `reducedMotion` skips the number
 * tweens, so a read sees each figure's final value.
 * Returns the context (the caller closes it) and the page.
 */
export async function openPage(browser, base, route, {
  user, answerAs = user, theme = 'dark', vp, storage = {}, reducedMotion = false, unanswered, problems, label = route,
}) {
  const context = await browser.newContext({
    viewport: vp.viewport, deviceScaleFactor: vp.scale, isMobile: !!vp.mobile, hasTouch: !!vp.mobile,
    colorScheme: theme, reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  })
  await context.addInitScript(([u, t, extra]) => {
    if (u) {
      localStorage.setItem('sinegu-token', 'sample-token')
      localStorage.setItem('sinegu-user', JSON.stringify(u))
    }
    localStorage.setItem('sinegu-theme', t)
    localStorage.setItem('pixel-alpha-consent', JSON.stringify({ v: 2, choice: 'essential', at: new Date().toISOString() }))
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v)
  }, [user, theme, storage])

  await context.route((u) => u.hostname.endsWith('pixel-alpha.com') && !u.pathname.startsWith('/api/'), (r) => r.abort())
  await context.route((u) => u.pathname.startsWith('/api/'), async (r) => {
    const req = r.request()
    const url = new URL(req.url())
    const path = url.pathname.replace(/^\/api/, '')
    const body = answer(req.method(), path, answerAs ?? {}, url.searchParams)
    if (body === null) return r.fulfill({ status: 204, body: '' })
    if (body === undefined) {
      unanswered?.add(`${req.method()} ${path}`)
      // A write is never forwarded anywhere; it just "succeeds" here.
      return req.method() === 'GET'
        ? r.fulfill({ status: 404, contentType: 'application/json', body: '{"success":false}' })
        : r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' })
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })

  const page = await context.newPage()
  page.on('pageerror', (e) => problems?.push(`${label}: ${e.message}`))
  await page.goto(base + route, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
  // AOS hides below-the-fold cards until they are scrolled to.
  // Transitions off too: a color/outline caught mid-transition reads as a faded frame.
  // And every CSS animation ends at once: a full-page capture resizes the
  // window, which can remount a re-keyed region and restart its fade-in
  // (`animate-[fadeup…]`), so the Strategies coin row was caught 22px low and
  // nearly see-through on every run (2026-12-22).
  await page.addStyleTag({
    content:
      '[data-aos]{opacity:1!important;transform:none!important} *{transition:none!important}' +
      ' *,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important}',
  })
  // The dev build's "LIVE PROD DATA" badge would label sample data as real.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('div,span')) {
      if (el.textContent.trim() === 'LIVE PROD DATA' && getComputedStyle(el).position === 'fixed') el.style.display = 'none'
    }
  })
  await page.waitForTimeout(2000)
  return { context, page }
}
