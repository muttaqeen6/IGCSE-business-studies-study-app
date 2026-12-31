import { useEffect, useState } from 'react'
import { go } from './hooks'
import { settle, startSession } from './session'
import type { AppState } from './state'
import { update } from './store'
import type { Task } from './tasks'

const settleState = (now: number) => (s: AppState): AppState => {
  if (!s.session) return s
  const session = settle(s.session, now)
  return session === s.session ? s : { ...s, session }
}

/** The current time, refreshed twice a second, with timer changes applied. */
export function useClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => {
      const t = Date.now()
      update(settleState(t))
      setNow(t)
    }
    tick()
    const timer = setInterval(tick, 500)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return now
}

/** Starts a session on a task, or returns to it if it is already open. */
export function openSession(item: { task: Task; minutes: number }) {
  update((s) => startSession(s, item.task, item.minutes, Date.now()))
  go('session')
}
