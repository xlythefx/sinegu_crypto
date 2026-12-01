/**
 * Which build of the site a page is running, read off its entry script.
 *
 * Every build gives the main bundle a new hashed name
 * (`/assets/index-<hash>.js`), and `index.html` — served `no-cache` by nginx
 * — always names the newest one. So "a new version is out" is simply: the
 * entry script the live `index.html` names is not the one this tab loaded.
 * No version file, no build step: the hash IS the version.
 *
 * Built 2026-12-01 after Dima read a Total Return % from a tab still running
 * the previous build, a day after the fix had shipped.
 *
 * Pure — no React, no fetch.
 */

const ENTRY = /src="(\/assets\/index-[A-Za-z0-9_-]+\.js)"/

/** The entry bundle an `index.html` names, or null (a dev build, an error page). */
export function entryScriptOf(html: string): string | null {
  return ENTRY.exec(html)?.[1] ?? null
}

/** True when the live page names a different build than the one running. */
export function isNewerBuild(running: string | null, live: string | null): boolean {
  return running !== null && live !== null && running !== live
}
