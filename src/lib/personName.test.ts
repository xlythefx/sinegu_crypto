import { describe, expect, it } from 'vitest'
import { NAME_MAX, nameProblem } from './personName'

describe('a name is a name', () => {
  it('accepts real names in any alphabet', () => {
    for (const name of ['Maria Santos', "José María O'Neil-Smith", 'Nguyễn Văn An', '李小龙', 'John 2', 'a_b']) {
      expect(nameProblem(name), name).toBeNull()
    }
  })

  it('refuses a link or a sentence with one', () => {
    expect(nameProblem('Visit https://evil.example/login')).not.toBeNull()
    expect(nameProblem('<b>Admin</b>')).not.toBeNull()
    expect(nameProblem('me@example.com')).not.toBeNull()
  })

  it('refuses an empty or over-long name', () => {
    expect(nameProblem('   ')).toBe('Please enter your name.')
    expect(nameProblem('a'.repeat(NAME_MAX + 1))).not.toBeNull()
    expect(nameProblem('a'.repeat(NAME_MAX))).toBeNull()
  })
})
