/**
 * Copy text to the clipboard and say whether it really got there.
 *
 * Several copy buttons used to call `navigator.clipboard.writeText` without
 * waiting and tick "Copied" regardless — so a refused write (no permission,
 * an in-app browser) still claimed success, and on a page served over plain
 * http, where `navigator.clipboard` does not exist, the handler threw.
 *
 * Tries the modern API first, then a hidden text box with the old
 * `execCommand('copy')`, which still works in those places. Never throws.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Refused: fall through to the older way.
  }

  if (typeof document === 'undefined') return false

  const box = document.createElement('textarea')
  box.value = text
  box.setAttribute('readonly', '')
  // Off-screen but still selectable; never display:none (nothing to select).
  box.style.position = 'fixed'
  box.style.top = '0'
  box.style.left = '-9999px'
  box.style.opacity = '0'
  document.body.appendChild(box)
  try {
    box.select()
    box.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    box.remove()
  }
}
