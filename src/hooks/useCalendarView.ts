import { useCallback, useState } from 'react'

export type CalendarView = 'daily' | 'weekly' | 'monthly'

/** One choice per device for every P&L calendar, like the $ / % switch. It
 *  also survives the trader calendar's remount on a filter change. */
const VIEW_KEY = 'pixel-alpha.calendar.view'

function read(): CalendarView {
  try {
    const raw = window.localStorage.getItem(VIEW_KEY)
    return raw === 'weekly' || raw === 'monthly' ? raw : 'daily'
  } catch {
    return 'daily'
  }
}

/** Whether a P&L calendar shows its month by day, by week or as a whole. */
export function useCalendarView(): [CalendarView, (next: CalendarView) => void] {
  const [view, setView] = useState(read)
  const set = useCallback((next: CalendarView) => {
    setView(next)
    try {
      window.localStorage.setItem(VIEW_KEY, next)
    } catch {
      // Not remembered; fine.
    }
  }, [])
  return [view, set]
}
