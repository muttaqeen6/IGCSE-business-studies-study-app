import { describe, expect, it } from 'vitest'
import { SUBTOPICS } from '../data/syllabus'
import { daysBetween } from './dates'
import { phaseWindows } from './scheduler'
import { DEFAULT_SETTINGS, freshState } from './state'
import { TASK_BY_ID, TASKS, TOPIC_TASKS } from './tasks'
import { checkRules, START, studyTasks } from './testing'

describe('task catalogue', () => {
  it('has unique IDs, full details and every checklist point', () => {
    expect(TASK_BY_ID.size).toBe(TASKS.length)
    for (const t of TASKS)
      for (const v of [t.title, t.ref, t.goal, t.resource, t.method, t.notes, t.recall, t.questions])
        expect(v.trim()).not.toBe('')
    for (const s of SUBTOPICS) {
      const own = TOPIC_TASKS.get(s.id)!
      expect(own.flatMap((t) => t.covers)).toEqual(s.points.map((p) => p.text))
      expect(own.at(-1)!.kind).toBe('practise')
    }
  })
})

describe('phases', () => {
  it('fills the time from the start date to Paper 1 in proportion', () => {
    const w = phaseWindows(DEFAULT_SETTINGS)
    const len = w.map((p) => daysBetween(p.start, p.end))
    expect(w[0]!.start).toBe(START)
    expect(w[3]!.end).toBe('2027-05-12')
    expect(len[0]).toBe(7)
    expect(len[1]! / 131).toBeCloseTo(0.6, 1)
    expect(Math.abs(len[2]! - 21)).toBeLessThanOrEqual(2)
    expect(Math.abs(len[3]! - 28)).toBeLessThanOrEqual(2)
    expect([w[4]!.start, w[4]!.end]).toEqual(['2027-05-13', '2027-05-21'])
  })
})

describe('default plan', () => {
  const plan = checkRules(freshState(), START)
  it('fits everything at full length', () => {
    expect(plan.scale).toBe(1)
    expect(plan.cut).toEqual([])
  })
  it('keeps each phase close to its window', () => {
    for (const w of plan.phases) {
      const dates = studyTasks(plan)
        .filter((i) => i.task.phase === w.phase)
        .map((i) => i.date)
      expect(dates[0]! >= w.start).toBe(true)
      expect(daysBetween(w.end, dates.at(-1)!)).toBeLessThanOrEqual(3)
    }
  })
  it('teaches in syllabus order and starts Paper 2 work on 13 May', () => {
    const learn = studyTasks(plan).filter((i) => i.task.phase === 'content')
    const order = TASKS.filter((t) => t.phase === 'content').map((t) => t.id)
    const planned = learn.map((i) => i.task.id)
    // A short task may move up a little to fill a gap, but only a little.
    planned.forEach((id, i) => expect(Math.abs(order.indexOf(id) - i)).toBeLessThanOrEqual(8))
    for (const t of SUBTOPICS)
      expect(planned.filter((id) => id.split(':')[1] === t.id)).toEqual(
        TOPIC_TASKS.get(t.id)!.map((x) => x.id),
      )
    expect(plan.items.find((i) => i.task.phase === 'paper2')!.date).toBe('2027-05-13')
  })
  it('plans nothing before the start date', () => {
    const early = checkRules(freshState(), '2026-12-31')
    expect(early.items[0]!.date).toBe(START)
  })
})
