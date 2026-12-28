import type { AdminUserAccount } from '../types/admin'

type Billable = Pick<AdminUserAccount, 'id' | 'name' | 'exchange' | 'demo' | 'deleted_at'>

/**
 * The accounts an admin can bill by hand: Binance only (the API's rule),
 * connected ones first. A DISCONNECTED account is offered too, because it can
 * still owe for a month it traded in (the user, 2026-12-29).
 */
export function billableAccounts<T extends Billable>(accounts: T[] | undefined): T[] {
  const binance = (accounts ?? []).filter((a) => a.exchange === 'binance')
  return [...binance.filter((a) => !a.deleted_at), ...binance.filter((a) => a.deleted_at)]
}

/** "Main · #11 · disconnected", so two accounts of one name stay apart. */
export function billableAccountLabel(a: Billable): string {
  return `${a.name} · #${a.id}${a.demo ? ' · demo' : ''}${a.deleted_at ? ' · disconnected' : ''}`
}

/** The account to pick for a user without asking: the only one it could be. */
export function defaultBillableAccount<T extends Billable>(accounts: T[]): T | undefined {
  const connected = accounts.filter((a) => !a.deleted_at)
  if (connected.length === 1) return connected[0]
  return connected.length === 0 && accounts.length === 1 ? accounts[0] : undefined
}
