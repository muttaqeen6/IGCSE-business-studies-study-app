import { describe, expect, it } from 'vitest'
import { daysBetween } from './dates'
import { finishTask, isSettled, setContent, streak, topicProgress, undoTask } from './progress'
import { dueReviews, reviewStages } from './reviews'
import { buildPlan } from './scheduler'
import { DEFAULT_SETTINGS, freshState, salvage, type AppState } from './state'
import { TOPIC_TASKS } from './tasks'
import { on, START, study } from './testing'

describe('reviews', () => {
  const offsets = (done: string) =>
    reviewStages(done, DEFAULT_SETTINGS).map((s) => daysBetween(done, s.due))
  it('uses 1, 3, 7, 14 and 30 days, squeezed before the exam', () => {
    expect(offsets('2027-01-05')).toEqual([1, 3, 7, 14, 30])
    expect(offsets('2027-05-01')).toEqual([1, 2, 3, 5, 10])
    expect(offsets('2027-05-08')).toEqual([1, 2, 3])
    expect(offsets('2027-05-11')).toEqual([])
    expect(offsets('2027-05-12')).toEqual([1, 2, 3, 4, 8])
  })
  it('keeps overdue reviews visible, one per topic, until done', () => {
    let state = setContent(freshState(), '1.1.1', 'content-done', '2027-01-05')
    expect(dueReviews(state, '2027-01-05')).toEqual([])
    expect(dueReviews(state, '2027-01-13')).toEqual([
      { subtopicId: '1.1.1', stage: 3, since: '2027-01-06' },
    ])
    const item = on(buildPlan(state, '2027-01-13'), '2027-01-13')[0]!
    expect(item.task.id).toBe('review:1.1.1:3')
    state = finishTask(state, item.task, 10, '2027-01-13')
    expect(dueReviews(state, '2027-01-13')).toEqual([])
    expect(dueReviews(state, '2027-01-19')[0]!.stage).toBe(4)
  })
})

describe('tasks and topic status', () => {
  const own = TOPIC_TASKS.get('1.3.1')!
  const finish = (s: AppState, i: number) => finishTask(s, own[i]!, 30, '2027-01-05')
  it('moves the topic forward, and back again on undo', () => {
    expect(own.map((t) => t.kind)).toEqual(['learn', 'learn', 'practise'])
    const status = (s: AppState) => topicProgress(s, '1.3.1').content
    let s = finish(freshState(), 0)
    expect(status(s)).toBe('learning')
    s = finish(s, 1)
    expect(status(s)).toBe('notes-done')
    s = finish(s, 2)
    expect(topicProgress(s, '1.3.1').contentDoneOn).toBe('2027-01-05')
    const undone = undoTask(s, own[2]!)
    expect(status(undone)).toBe('notes-done')
    expect(status(undoTask(s, own[0]!))).toBe('learning')
    expect(finish(undone, 2)).toEqual(s)
  })
  it('treats a status set by hand as finished work, and reopens it if moved back', () => {
    const done = setContent(freshState(), '1.3.1', 'content-done', '2027-01-05')
    expect(own.every((t) => isSettled(done, t))).toBe(true)
    let all = freshState()
    for (const i of [0, 1, 2]) all = finish(all, i)
    const back = setContent(all, '1.3.1', 'learning', '2027-01-06')
    expect(own.some((t) => isSettled(back, t))).toBe(false)
  })
})

describe('streak', () => {
  const did = (dates: string[], busyDays: string[] = []): AppState => ({
    ...freshState(),
    busyDays,
    tasks: Object.fromEntries(dates.map((date, i) => [`t${i}`, { date, minutes: 10 }])),
  })
  it('skips rest and busy days and forgives an unfinished today', () => {
    // 3 January 2027 is a Sunday, the rest day.
    expect(streak(did(['2027-01-01', '2027-01-02', '2027-01-04']), '2027-01-04')).toBe(3)
    expect(streak(did(['2027-01-01', '2027-01-02']), '2027-01-04')).toBe(2)
    expect(streak(did(['2027-01-01', '2027-01-02']), '2027-01-05')).toBe(0)
    expect(streak(did(['2027-01-01', '2027-01-02'], ['2027-01-04']), '2027-01-05')).toBe(2)
    expect(streak(freshState(), '2027-01-05')).toBe(0)
  })
})

describe('saved data', () => {
  it('loads phase 1 saves and round-trips phase 2 data', () => {
    const { settings, progress, attempts } = freshState()
    expect(salvage({ schemaVersion: 1, settings, progress, attempts })).toEqual({
      state: freshState(),
      dropped: 0,
    })
    const state = { ...study(freshState(), START, '2027-01-09'), busyDays: ['2027-01-15'] }
    expect(salvage(JSON.parse(JSON.stringify(state)))).toEqual({ state, dropped: 0 })
  })
  it('drops only damaged entries', () => {
    const { state, dropped } = salvage({
      tasks: { ok: { date: START, minutes: 5 }, bad: { date: 'x' } },
      busyDays: [START, 4],
      lastPlan: 'no',
    })
    expect(dropped).toBe(3)
    expect(state.tasks).toEqual({ ok: { date: START, minutes: 5 } })
    expect(state.busyDays).toEqual([START])
  })
})
