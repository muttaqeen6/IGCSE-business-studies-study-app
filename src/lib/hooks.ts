import { useEffect, useState, useSyncExternalStore } from 'react'
import { toISO, type ISODate } from './dates'

export const SCREENS = ['today', 'syllabus', 'practice', 'review', 'settings'] as const
export type Screen = (typeof SCREENS)[number]

const onHash = (fn: () => void) => {
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}

/** Reads '#/syllabus/1.1.1' as { screen: 'syllabus', param: '1.1.1' }. */
export function useRoute(): { screen: Screen; param: string | undefined; session: boolean } {
  const hash = useSyncExternalStore(onHash, () => window.location.hash)
  const [name, param] = hash.replace(/^#\/?/, '').split('/')
  const screen = SCREENS.find((s) => s === name) ?? 'today'
  return { screen, param, session: name === 'session' }
}

export const go = (path: string) => {
  window.location.hash = `/${path}`
}

/** Today's date, updated when midnight passes or the tab wakes up. */
export function useToday(): ISODate {
  const [today, setToday] = useState(() => toISO(new Date()))
  useEffect(() => {
    const check = () => setToday(toISO(new Date()))
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
