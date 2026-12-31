import type { ISODate } from './dates'
import { buildPlan, type Plan } from './scheduler'
import type { AppState } from './state'
import { useAppState } from './store'

let cached: { state: AppState; today: ISODate; plan: Plan } | undefined

/** The plan for this state, worked out once and shared by every screen. */
export function getPlan(state: AppState, today: ISODate): Plan {
  if (cached?.state !== state || cached.today !== today)
    cached = { state, today, plan: buildPlan(state, today) }
  return cached.plan
}

export const usePlan = (today: ISODate): Plan => getPlan(useAppState(), today)
