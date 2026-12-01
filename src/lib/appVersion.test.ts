import { describe, expect, it } from 'vitest'
import { entryScriptOf, isNewerBuild } from './appVersion'

describe('which build a page runs', () => {
  it('reads the entry bundle off the built index.html', () => {
    const html =
      '<head><script type="module" crossorigin src="/assets/index-DOrZTzWu.js"></script>' +
      '<link rel="modulepreload" crossorigin href="/assets/vendor-AbC123.js"></head>'
    expect(entryScriptOf(html)).toBe('/assets/index-DOrZTzWu.js')
  })

  it('finds nothing on a dev page or an error page', () => {
    expect(entryScriptOf('<script type="module" src="/src/main.tsx"></script>')).toBeNull()
    expect(entryScriptOf('<h1>502 Bad Gateway</h1>')).toBeNull()
  })

  it('only calls it new when both builds are known and differ', () => {
    expect(isNewerBuild('/assets/index-a.js', '/assets/index-b.js')).toBe(true)
    expect(isNewerBuild('/assets/index-a.js', '/assets/index-a.js')).toBe(false)
    // An unreadable live page (deploy mid-way, offline) is never "new".
    expect(isNewerBuild('/assets/index-a.js', null)).toBe(false)
    expect(isNewerBuild(null, '/assets/index-b.js')).toBe(false)
  })
})
