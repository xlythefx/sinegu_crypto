import { useCallback, useEffect, useState } from 'react'
import ConfirmModal from '../ui/ConfirmModal'
import KeyBlockedModal, { type RecheckResult } from '../exchanges/KeyBlockedModal'
import { exchangeOf } from '../exchanges/meta'
import {
  deleteExchangeAccount,
  getExchangeAccountsWithMeta,
  refreshAccountBalance,
} from '../../services/exchanges'
import { ApiError, getApiErrorMessage } from '../../services/api'
import type { ExchangeAccount } from '../../types/exchanges'

/**
 * Raises the "your API key is being refused" modal on the dashboard, because
 * that is the page people actually land on — an account that takes no trades
 * must not wait to be noticed on a settings screen.
 *
 * Dismissible per session, not permanently: the account is on a clock (it gets
 * disconnected once the grace period runs out), so the warning has to come
 * back on the next visit if it is still broken. Silence would be the same
 * failure this whole feature exists to end.
 */
export default function KeyBlockedGate() {
  const [account, setAccount] = useState<ExchangeAccount | null>(null)
  const [serverIp, setServerIp] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  useEffect(() => {
    let cancelled = false
    getExchangeAccountsWithMeta()
      .then(({ accounts, serverIp: ip }) => {
        if (cancelled) return
        const blocked = accounts.find((a) => a.key_status === 'blocked')
        if (!blocked) return
        setAccount(blocked)
        setServerIp(ip)
        setOpen(true)
      })
      .catch(() => {
        // A dashboard must still render if this lookup fails — the Exchange
        // Accounts page carries the same warning on the card itself.
      })
    return () => {
      cancelled = true
    }
  }, [])

  const recheck = useCallback(async (): Promise<RecheckResult | void> => {
    if (!account) return
    try {
      const { account: fresh } = await refreshAccountBalance(account)
      setAccount(fresh)
      // Fixed: the exchange answered, so the flag is gone — close and get out
      // of the way rather than making them dismiss a solved problem.
      const fixed = fresh.key_status !== 'blocked'
      if (fixed) setOpen(false)
      return { fixed }
    } catch (err) {
      // Still broken, or on the one-minute cooldown: say which, in the modal.
      if (err instanceof ApiError && err.status === 429) {
        const wait = Math.max(1, Number((err.payload as { retry_after?: number } | undefined)?.retry_after) || 60)
        return { fixed: false, message: `Please wait ${wait} seconds before checking again.` }
      }
      return { fixed: false, message: getApiErrorMessage(err, 'Could not check the key. Please try again.') }
    }
  }, [account])

  const disconnect = useCallback(async () => {
    if (!account) return
    try {
      await deleteExchangeAccount(account)
    } finally {
      setConfirmDisconnect(false)
      setOpen(false)
      // Reload so the dashboard reflects having no connected exchange.
      window.location.reload()
    }
  }, [account])

  if (!account) return null

  return (
    <>
      <KeyBlockedModal
        open={open && !confirmDisconnect}
        account={account}
        exchange={exchangeOf(account)}
        serverIp={serverIp}
        onClose={() => setOpen(false)}
        onRecheck={recheck}
        onDisconnect={() => setConfirmDisconnect(true)}
      />
      <ConfirmModal
        open={confirmDisconnect}
        title={`Disconnect ${account.name}?`}
        message="Your API keys are removed and the bot stops using this account. You can connect a new key straight away."
        confirmLabel="Disconnect"
        cancelLabel="Keep it"
        danger
        onConfirm={disconnect}
        onCancel={() => setConfirmDisconnect(false)}
      />
    </>
  )
}
