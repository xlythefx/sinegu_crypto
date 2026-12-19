/**
 * What a person's name may be: the client twin of the API's
 * `App\Services\Auth\PersonName` (the API is the rule; this only saves a
 * round trip). Letters of any alphabet, numbers, spaces and . ' - _, up to
 * 100 characters — a name, not a link or a sentence with one in it.
 */
export const NAME_MAX = 100

const NAME_PATTERN = /^[\p{L}\p{M}\p{N} .'’_-]+$/u

/** A sentence to show under the field, or null when the name is fine. */
export function nameProblem(raw: string): string | null {
  const name = raw.trim()
  if (!name) return 'Please enter your name.'
  if (name.length > NAME_MAX) return `Your name can be up to ${NAME_MAX} characters.`
  if (!NAME_PATTERN.test(name)) return "Use letters, numbers, spaces and . ' - only in your name."
  return null
}
