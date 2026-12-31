import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { answerMistake, quizQueue } from './mistakes'
import { setContent, streak } from './progress'
import { recommend, togglePin } from './recommend'
import { dueReviews } from './reviews'
import { buildPlan } from './scheduler'
import {
  finishSession,
  focusMs,
  formatClock,
  newBlock,
  remainingMs,
  settle,
  startSession,
  stepsFor,
  stepText,
  stopSession,
  togglePause,
  unfinishedMinutes,
} from './session'
import { freshState, salvage, type AppState, type Mistake, type Session } from './state'
import { findTask, TASKS } from './tasks'

const T0 = new Date(2027, 0, 12, 16, 0).getTime()
const DAY = '2027-01-12'
const min = (n: number) => n * 60_000
const task = (id: string) => findTask(id)!
const started = (id = 'learn:1.1.1:1', s = freshState()) => startSession(s, task(id), 40, T0)
const timer = (s: AppState): Session => s.session!

describe('timer', () => {
  it('counts from timestamps, so a refresh or a sleeping tab changes nothing', () => {
    const saved = salvage(JSON.parse(JSON.stringify(started())))
    expect(saved.dropped).toBe(0)
    const s = timer(saved.state)
    expect(remainingMs(s, T0 + min(10))).toBe(min(15))
    expect(focusMs(s, T0 + min(10))).toBe(min(10))
  })
  it('leaves out pauses', () => {
    let s = togglePause(timer(started()), T0 + min(5))
    expect(remainingMs(s, T0 + min(60))).toBe(min(20))
    s = togglePause(s, T0 + min(60))
    expect(focusMs(s, T0 + min(63))).toBe(min(8))
  })
  it('runs into the break, then waits', () => {
    const s = settle(timer(started()), T0 + min(27))
    expect([s.phase, remainingMs(s, T0 + min(27)), focusMs(s, T0 + min(27))]).toEqual([
      'break',
      min(3),
      min(25),
    ])
    const later = settle(timer(started()), T0 + min(600))
    expect([later.phase, later.startedAt, focusMs(later, T0 + min(600))]).toEqual([
      'focus',
      null,
      min(25),
    ])
  })
  it('gives the same answer however often it is checked', () => {
    let often = timer(started())
    for (let m = 1; m <= 40; m++) often = settle(often, T0 + min(m))
    expect(often).toEqual(settle(timer(started()), T0 + min(40)))
  })
  it('keeps focus time when the length changes or a break is skipped', () => {
    const s = newBlock(timer(started()), T0 + min(20), { focus: 50, break: 10 })
    expect([focusMs(s, T0 + min(20)), remainingMs(s, T0 + min(20))]).toEqual([min(20), min(50)])
    const skipped = newBlock(timer(started()), T0 + min(26))
    expect([skipped.phase, focusMs(skipped, T0 + min(36))]).toEqual(['focus', min(35)])
  })
  it('never goes negative if the clock moves back', () => {
    expect(focusMs(timer(started()), T0 - min(5))).toBe(0)
  })
  it('shows the time', () => {
    expect([min(25), 61_000, 60_001, 0].map(formatClock)).toEqual(['25:00', '01:01', '01:01', '00:00'])
  })
})

describe('sessions', () => {
  it('logs time, marks the task done and schedules reviews', () => {
    let s = finishSession(started(), T0 + min(20))
    expect(s.session).toBe(null)
    expect(s.sessions).toMatchObject([{ taskId: 'learn:1.1.1:1', date: DAY, minutes: 20 }])
    expect(s.tasks['learn:1.1.1:1']).toEqual({ date: DAY, minutes: 20 })
    expect(s.progress['1.1.1']!.content).toBe('notes-done')
    s = finishSession(startSession(s, task('practise:1.1.1'), 30, T0 + min(30)), T0 + min(50))
    expect(s.progress['1.1.1']!.contentDoneOn).toBe(DAY)
    expect(dueReviews(s, addDays(DAY, 1))).toMatchObject([{ subtopicId: '1.1.1', stage: 1 }])
    const review = startSession(s, task('review:1.1.1:1'), 10, T0 + min(60 * 24))
    expect(dueReviews(finishSession(review, T0 + min(60 * 24 + 8)), addDays(DAY, 1))).toEqual([])
  })
  it('uses the planned time if the timer hardly ran', () => {
    const s = finishSession(started(), T0 + 5000)
    expect([s.sessions, s.tasks['learn:1.1.1:1']!.minutes]).toEqual([[], 40])
  })
  it('counts stopped sessions once, inside the daily limit', () => {
    let s = stopSession(started(), T0 + min(15))
    expect([s.tasks, unfinishedMinutes(s, DAY), streak(s, DAY)]).toEqual([{}, 15, 1])
    const total = buildPlan(s, DAY)
      .items.filter((i) => i.date === DAY)
      .reduce((n, i) => n + i.minutes, 0)
    expect(total + 15).toBeLessThanOrEqual(120)
    s = finishSession(startSession(s, task('learn:1.1.1:1'), 40, T0 + min(60)), T0 + min(70))
    expect([unfinishedMinutes(s, DAY), s.tasks['learn:1.1.1:1']!.minutes]).toEqual([0, 25])
  })
  it('keeps the time when switching task, and ignores starting the same one', () => {
    const s = started()
    expect(startSession(s, task('learn:1.1.1:1'), 40, T0 + min(5))).toBe(s)
    const other = startSession(s, task('paper:1:1'), 90, T0 + min(5))
    expect(other.sessions[0]!.minutes).toBe(5)
    expect(other.session).toMatchObject({ taskId: 'paper:1:1', focus: 90 })
  })
  it('has text for every step of every task', () => {
    for (const t of [...TASKS, task('review:1.1.1:1')])
      for (const step of stepsFor(t))
        for (const line of stepText(t, step)) expect(line).toMatch(/\S.*[.?]$/)
  })
})

const mistake = (patch: Partial<Mistake> = {}): Mistake => ({
  id: 'm',
  date: DAY,
  subtopicId: '4.4.3',
  question: 'Q',
  mistake: 'M',
  why: '',
  correction: '',
  nextTime: '',
  status: 'needs-review',
  lastRightOn: null,
  ...patch,
})

describe('mistakes', () => {
  it('needs two right answers on different days to resolve', () => {
    const once = answerMistake(mistake(), true, DAY)
    expect(once.status).toBe('reviewing')
    expect(answerMistake(once, true, DAY).status).toBe('reviewing')
    expect(answerMistake(once, true, addDays(DAY, 1)).status).toBe('resolved')
    expect(answerMistake(once, false, addDays(DAY, 1))).toEqual(mistake())
  })
  it('asks unresolved mistakes, Needs review first, and none twice a day', () => {
    const list = [
      mistake({ id: 'a', status: 'reviewing', date: '2027-01-01' }),
      mistake({ id: 'b' }),
      mistake({ id: 'c', status: 'resolved' }),
      mistake({ id: 'd', status: 'reviewing', lastRightOn: DAY }),
      mistake({ id: 'e', date: '2027-01-03' }),
    ]
    expect(quizQueue(list, DAY).map((m) => m.id)).toEqual(['e', 'b', 'a'])
  })
})

describe('recommendations', () => {
  it('ranks by accuracy, mistakes and time, with reasons and pins first', () => {
    let s = freshState()
    expect(recommend(s, DAY)).toEqual([])
    s = setContent(s, '1.1.1', 'content-done', '2027-01-02')
    s = setContent(s, '1.2.1', 'content-done', '2027-01-11')
    s.attempts = [
      { id: 'x', subtopicId: '2.1.1', date: DAY, marks: 3, outOf: 10 },
      { id: 'y', subtopicId: '2.1.2', date: DAY, marks: 9, outOf: 10 },
    ]
    s.mistakes = [mistake(), mistake({ id: 'n' }), mistake({ id: 'r', status: 'resolved' })]
    s = togglePin(s, '6.5.1')
    expect(recommend(s, DAY).map((r) => [r.subtopic.id, r.pinned, r.reasons])).toEqual([
      ['6.5.1', true, []],
      ['2.1.1', false, ['30% accuracy']],
      ['4.4.3', false, ['2 unresolved mistakes']],
      ['1.1.1', false, ['10 days since last review']],
    ])
    expect(togglePin(s, '6.5.1').pinned).toEqual([])
  })
})
