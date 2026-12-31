import { describe, expect, it } from 'vitest'
import { SUBTOPICS } from '../data/syllabus'
import { finishTask, isSettled, topicProgress } from './progress'
import { buildPlan, syncPlan } from './scheduler'
import { freshState } from './state'
import { TASKS } from './tasks'
import { checkRules, on, START, study, withSettings } from './testing'

describe('changes', () => {
  it('keeps finished work and makes no duplicates when dates move', () => {
    const state = study(freshState(), START, '2027-01-20')
    const done = Object.keys(state.tasks)
    expect(done.length).toBeGreaterThan(20)
    for (const patch of [
      { paper1Date: '2027-05-03' },
      { startDate: '2027-01-10' },
      { paper1Date: '2027-06-01', paper2Date: '2027-06-10' },
    ]) {
      const moved = withSettings(patch, state)
      const plan = checkRules(moved, '2027-01-20')
      expect(plan.items.filter((i) => done.includes(i.task.id))).toEqual([])
      expect(moved.tasks).toEqual(state.tasks)
    }
  })
  it('spreads a missed week over later days', () => {
    let state = study(freshState(), START, '2027-01-11')
    state = syncPlan(state, buildPlan(state, '2027-01-11'), '2027-01-11')
    const lost = Object.entries(state.lastPlan!.days).filter(([, d]) => d < '2027-01-18')
    const plan = checkRules(state, '2027-01-18')
    const after = syncPlan(state, plan, '2027-01-18')
    expect(after.missed.length).toBeGreaterThan(5)
    expect(after.missed.length).toBeLessThanOrEqual(lost.length)
    expect(after.missed.every((m) => m.movedOn === '2027-01-18' && m.date < m.movedOn)).toBe(true)
    // Rolling over again the same day records nothing twice.
    expect(syncPlan(after, buildPlan(after, '2027-01-18'), '2027-01-18').missed).toEqual(after.missed)
    expect(plan.cut).toEqual([])
  })
  it('respects busy days', () => {
    checkRules({ ...freshState(), busyDays: ['2027-01-01', '2027-01-04', '2027-03-10'] }, START)
  })
  it('keeps today steady while tasks are ticked in any order', () => {
    const day = '2027-01-12'
    const base = study(freshState(), START, day)
    const first = syncPlan(base, buildPlan(base, day), day)
    const list = on(buildPlan(first, day), day)
    expect(list.length).toBeGreaterThan(1)
    for (const order of [list, [...list].reverse()]) {
      let state = first
      order.forEach((item, n) => {
        state = finishTask(state, item.task, item.minutes, day)
        const plan = buildPlan(state, day)
        state = syncPlan(state, plan, day)
        const left = order.slice(n + 1).map((i) => i.task.id)
        expect(on(plan, day).map((i) => i.task.id).sort()).toEqual(left.sort())
      })
    }
  })
  it('completes the whole plan when followed every day', () => {
    const state = study(freshState(), START, '2027-05-21')
    expect(TASKS.filter((t) => !isSettled(state, t))).toEqual([])
    expect(state.missed).toEqual([])
    expect(SUBTOPICS.every((t) => topicProgress(state, t.id).content === 'content-done')).toBe(true)
  })
})
