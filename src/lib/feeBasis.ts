import type { PnlBasis } from './strategyStats'

/**
 * Which basis a P&L figure leads with on the customer's pages (2026-11-30,
 * the user: "after fees on everything by default, with a flip for before
 * fees"). 'net' = AFTER exchange fees — what landed in the account, the
 * default; 'gross' = BEFORE them — the strategy's result on price alone.
 * The other basis is always one hover away (`components/ui/PnlBreakdown`).
 *
 * One choice per device for every page, held by `FeeBasisProvider`
 * (`context/FeeBasisContext`) and set with `components/ui/FeeBasisSwitch`.
 */
export type FeeBasis = PnlBasis

export const DEFAULT_FEE_BASIS: FeeBasis = 'net'

export const FEE_BASIS_STORAGE_KEY = 'pixel-alpha.fee-basis'

/** 'after fees' / 'before fees' — the words a figure's label carries. */
export function basisLabel(basis: FeeBasis): string {
  return basis === 'net' ? 'after fees' : 'before fees'
}

/** The label of the OTHER basis, capitalised: what a hover line names. */
export function otherBasisTitle(basis: FeeBasis): string {
  return basis === 'net' ? 'Before fees' : 'After fees'
}

/**
 * The figure for the basis in view. `net` may be missing from an older API
 * answer; the before-fees figure is then the only one there is.
 */
export function onBasis<T>(basis: FeeBasis, gross: T, net: T | undefined): T {
  return basis === 'net' && net !== undefined ? net : gross
}

/** A stored value, or the default when storage is empty, unreadable or stale. */
export function parseFeeBasis(raw: string | null): FeeBasis {
  return raw === 'gross' || raw === 'net' ? raw : DEFAULT_FEE_BASIS
}
