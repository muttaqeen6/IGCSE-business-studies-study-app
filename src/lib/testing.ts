// Shared by the scheduler tests.
import { expect } from 'vitest'
import { addDays, weekday } from './dates'
import { finishTask, isSettled } from './progress'
import { buildPlan, syncPlan, type Plan } from './scheduler'
import { freshState, type AppState } from './state'
import { TASKS } from './tasks'

export const START = '2027-01-01'
export const withSettings = (patch: Partial<AppState['settings']>, s = freshState()): AppState => ({
  ...s,
  settings: { ...s.settings, ...patch },
})
export const on = (plan: Plan, day: string) => plan.items.filter((i) => i.date === day)
export const studyTasks = (plan: Plan) => plan.items.filter((i) => i.task.kind !== 'review')

/** Rules that every plan must follow, whatever the settings. */
export function checkRules(state: AppState, today: string) {
  const plan = buildPlan(state, today)
  const { settings } = state
  const ids = plan.items.map((i) => i.task.id)
  expect(new Set(ids).size).toBe(ids.length)

  const perDay = new Map<string, number>()
  for (const i of plan.items) perDay.set(i.date, (perDay.get(i.date) ?? 0) + i.minutes)
  for (const [day, minutes] of perDay) {
    const done = Object.values(state.tasks).filter((t) => t.date === day)
    expect(minutes + done.reduce((n, t) => n + t.minutes, 0)).toBeLessThanOrEqual(
      settings.dailyMinutes,
    )
    expect(settings.studyDays).toContain(weekday(day))
    expect(state.busyDays).not.toContain(day)
    expect(day >= today && day >= settings.startDate && day < settings.paper2Date).toBe(true)
    expect(day).not.toBe(settings.paper1Date)
  }
  // Every open task is either planned or reported as cut, never lost.
  const cut = plan.cut.map((c) => c.task.id)
  const open = TASKS.filter(
    (t) =>
      today < settings.paper2Date &&
      !isSettled(state, t) &&
      (t.phase === 'paper2' || today < settings.paper1Date),
  )
  expect([...studyTasks(plan).map((i) => i.task.id), ...cut].sort()).toEqual(
    open.map((t) => t.id).sort(),
  )
  return plan
}

/** Finishes everything planned for each day in [from, to). */
export function study(state: AppState, from: string, to: string): AppState {
  for (let d = from; d < to; d = addDays(d, 1)) {
    const plan = buildPlan(state, d)
    state = syncPlan(state, plan, d)
    for (const i of on(plan, d)) state = finishTask(state, i.task, i.minutes, d)
  }
  return state
}
