/**
 * "Who trades it" per coin (owner, 2026-12-10: "let DEXE and SANTOS be
 * received by the submaster and turned off at everyone").
 *
 * A coin's `feeds` names the signal feeds that may OPEN trades on it; null =
 * every feed. The on/off switch stays the coin's master switch: a coin that is
 * off trades for no one, whatever this says. Exits never read it — an open
 * position always closes. The API (Asset::normalizeFeeds) and the engine
 * (assets_api.feed_allowed) read the same list; the names are the feeds of
 * the API's WebhookPaths::FEEDS.
 */

export type SignalFeed = 'main' | 'submaster' | 'test'

/** Page order: the master & customers first, as on every listing. */
export const SIGNAL_FEEDS: readonly SignalFeed[] = ['main', 'submaster', 'test']

export const FEED_CHOICES: { feed: SignalFeed; label: string; hint: string }[] = [
  { feed: 'main', label: 'Master & customers', hint: 'The main signals' },
  { feed: 'submaster', label: 'Sub-master', hint: 'Its own signals' },
  { feed: 'test', label: 'Testers', hint: 'Test signals' },
]

const SHORT: Record<SignalFeed, string> = {
  main: 'Master & customers',
  submaster: 'Sub-master',
  test: 'Testers',
}

/** The API's value as the page holds it: null = every feed, else a list in page order. */
export function feedsOf(raw: unknown): SignalFeed[] | null {
  if (!Array.isArray(raw)) return null
  const names = new Set(raw.map((f) => String(f).trim().toLowerCase()))
  const kept = SIGNAL_FEEDS.filter((f) => names.has(f))
  return kept.length === SIGNAL_FEEDS.length ? null : kept
}

/** A ticked list as the API stores it: every feed = null. */
export function feedsValue(ticked: readonly SignalFeed[]): SignalFeed[] | null {
  const kept = SIGNAL_FEEDS.filter((f) => ticked.includes(f))
  return kept.length === SIGNAL_FEEDS.length ? null : kept
}

/** The boxes to tick for a stored value. */
export const tickedFeeds = (feeds: SignalFeed[] | null): SignalFeed[] => (feeds === null ? [...SIGNAL_FEEDS] : feeds)

/** "Sub-master only" — null when the coin trades for everyone (nothing to say). */
export function feedsLabel(feeds: SignalFeed[] | null): string | null {
  if (feeds === null) return null
  if (feeds.length === 0) return 'No one'
  const words = feeds.map((f) => SHORT[f])
  const list = words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
  return `${list} only`
}

export const sameFeeds = (a: SignalFeed[] | null | undefined, b: SignalFeed[] | null | undefined): boolean =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
