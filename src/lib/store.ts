import { useSyncExternalStore } from 'react'
import { loadState, STORAGE_KEY, type AppState, type LoadProblem } from './state'

interface Snapshot {
  state: AppState
  problem: LoadProblem
  saveFailed: boolean
}

let snapshot: Snapshot = { ...loadState(localStorage), saveFailed: false }
const listeners = new Set<() => void>()

function publish(next: Snapshot) {
  snapshot = next
  for (const fn of listeners) fn()
}

export function update(change: (s: AppState) => AppState) {
  const state = change(snapshot.state)
  if (state === snapshot.state) return
  let saveFailed = false
  if (snapshot.problem === 'newer' || snapshot.problem === 'blocked') saveFailed = true
  else {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      saveFailed = true
    }
  }
  publish({ ...snapshot, state, saveFailed })
}

export const dismissProblem = () => publish({ ...snapshot, problem: null })

// A change in another tab replaces this tab's copy, so the two never fight.
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY || e.key === null)
    publish({ ...loadState(localStorage), saveFailed: false })
})

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const useSnapshot = () => useSyncExternalStore(subscribe, () => snapshot)
export const getState = () => snapshot.state
export const useAppState = () => useSnapshot().state
