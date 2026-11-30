import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import {
  DEFAULT_FEE_BASIS,
  FEE_BASIS_STORAGE_KEY,
  basisLabel,
  parseFeeBasis,
  type FeeBasis,
} from '../lib/feeBasis'

const FeeBasisContext = createContext<{
  basis: FeeBasis
  setBasis: (next: FeeBasis) => void
}>({ basis: DEFAULT_FEE_BASIS, setBasis: () => {} })

function readStored(): FeeBasis {
  try {
    return parseFeeBasis(localStorage.getItem(FEE_BASIS_STORAGE_KEY))
  } catch {
    return DEFAULT_FEE_BASIS // storage blocked: the default, every visit
  }
}

/**
 * The "After fees / Before fees" switch as SHARED state: one choice per
 * device for the dashboard, Performance Analytics, Asset Performance and the
 * strategy pages, so flipping it on one page is the same on the next. Mounted
 * in App above the routes (same reason as the exchange filter's provider: a
 * provider below its reader would hand it the default).
 */
export function FeeBasisProvider({ children }: { children: ReactNode }) {
  const [basis, setState] = useState<FeeBasis>(readStored)

  const setBasis = useCallback((next: FeeBasis) => {
    setState(next)
    try {
      localStorage.setItem(FEE_BASIS_STORAGE_KEY, next)
    } catch {
      /* session-only */
    }
  }, [])

  return (
    <FeeBasisContext.Provider value={{ basis, setBasis }}>{children}</FeeBasisContext.Provider>
  )
}

/** The basis in view, its label ('after fees'), and `afterFees` for the common test. */
// eslint-disable-next-line react-refresh/only-export-components
export function useFeeBasis() {
  const { basis, setBasis } = useContext(FeeBasisContext)
  return { basis, setBasis, afterFees: basis === 'net', label: basisLabel(basis) }
}
