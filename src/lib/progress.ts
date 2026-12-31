import type { Section } from '../data/syllabus'
import { addDays, weekday, type ISODate } from './dates'
import {
  CONTENT_STATUSES,
  type AppState,
  type Attempt,
  type ContentStatus,
  type TopicProgress,
} from './state'
import { TOPIC_TASKS, type Task } from './tasks'

export type Mastery = 'not-tested' | 'weak' | 'developing' | 'secure'

export const NO_PROGRESS: TopicProgress = {
  content: 'not-started',
  contentDoneOn: null,
  checked: [],
}

const RECENT_ATTEMPTS = 3
const percent = (list: Attempt[]) =>
  (list.reduce((n, a) => n + a.marks, 0) / list.reduce((n, a) => n + a.outOf, 0)) * 100

/** Accuracy over the latest three attempts, or null if never tested. */
export function accuracy(attempts: Attempt[], subtopicId: string): number | null {
  const own = attempts
    .filter((a) => a.subtopicId === subtopicId)
    .sort((a, b) => a.date.localeCompare(b.date))
  return own.length ? percent(own.slice(-RECENT_ATTEMPTS)) : null
}

/**
 * Secure needs current accuracy of 75% or more, plus two different days that
 * each reached 75% on at least 10 marks.
 */
export function mastery(attempts: Attempt[], subtopicId: string): Mastery {
  const current = accuracy(attempts, subtopicId)
  if (current === null) return 'not-tested'
  if (current < 50) return 'weak'
  if (current < 75) return 'developing'
  const days = Map.groupBy(
    attempts.filter((a) => a.subtopicId === subtopicId),
    (a) => a.date,
  )
  const goodDays = [...days.values()].filter(
    (day) => day.reduce((n, a) => n + a.outOf, 0) >= 10 && percent(day) >= 75,
  )
  return goodDays.length >= 2 ? 'secure' : 'developing'
}

export const topicProgress = (state: AppState, id: string): TopicProgress =>
  state.progress[id] ?? NO_PROGRESS

export const countDone = (state: AppState, section: Section): number =>
  section.subtopics.filter((t) => topicProgress(state, t.id).content === 'content-done').length

function patchTopic(state: AppState, id: string, patch: Partial<TopicProgress>): AppState {
  return {
    ...state,
    progress: { ...state.progress, [id]: { ...topicProgress(state, id), ...patch } },
  }
}

const level = (c: ContentStatus) => CONTENT_STATUSES.indexOf(c)
const NOTES = level('notes-done')
const DONE = level('content-done')

/** True when a task needs no more work, by finishing it or by topic status. */
export function isSettled(state: AppState, task: Task): boolean {
  if (state.tasks[task.id]) return true
  if (!task.subtopicId) return false
  const status = level(topicProgress(state, task.subtopicId).content)
  return status >= (task.kind === 'learn' ? NOTES : DONE)
}

function forget(state: AppState, id: string, kinds: string[]): AppState {
  const tasks = Object.fromEntries(
    Object.entries(state.tasks).filter(([key]) => {
      const [kind, topic] = key.split(':')
      return !(topic === id && kinds.includes(kind!))
    }),
  )
  return { ...state, tasks }
}

/**
 * Sets a topic's status by hand. Moving it back also reopens the matching tasks
 * and restarts its reviews, so the plan schedules that work again.
 */
export function setContent(
  state: AppState,
  id: string,
  content: ContentStatus,
  today: ISODate,
): AppState {
  const before = topicProgress(state, id)
  if (before.content === content) return state
  let next = state
  if (level(content) < level(before.content)) {
    next = forget(next, id, ['practise', 'review'])
    if (level(content) < NOTES) next = forget(next, id, ['learn'])
  }
  return patchTopic(next, id, {
    content,
    contentDoneOn: content === 'content-done' ? today : null,
  })
}

/** Marks a task done and moves its topic forward to match. */
export function finishTask(
  state: AppState,
  task: Task,
  minutes: number,
  today: ISODate,
): AppState {
  if (state.tasks[task.id]) return state
  const next = { ...state, tasks: { ...state.tasks, [task.id]: { date: today, minutes } } }
  const id = task.subtopicId
  if (!id || task.kind === 'review') return next
  const own = TOPIC_TASKS.get(id) ?? []
  const learned = own.filter((t) => t.kind === 'learn').every((t) => isSettled(next, t))
  const earned: ContentStatus = own.every((t) => isSettled(next, t))
    ? 'content-done'
    : learned
      ? 'notes-done'
      : 'learning'
  return level(earned) > level(topicProgress(state, id).content)
    ? setContent(next, id, earned, today)
    : next
}

/** Reverses finishTask, moving the topic back if it depended on this task. */
export function undoTask(state: AppState, task: Task): AppState {
  const { [task.id]: removed, ...tasks } = state.tasks
  if (!removed) return state
  const next = { ...state, tasks }
  const id = task.subtopicId
  if (!id || task.kind === 'review') return next
  const cap = task.kind === 'learn' ? 'learning' : 'notes-done'
  if (level(topicProgress(state, id).content) <= level(cap)) return next
  return patchTopic(forget(next, id, ['review']), id, { content: cap, contentDoneOn: null })
}

/** Study days in a row with a finished task or a logged session. Rest and busy days are skipped. */
export function streak(state: AppState, today: ISODate): number {
  const active = new Set([...Object.values(state.tasks), ...state.sessions].map((t) => t.date))
  const first = [...active].sort()[0]
  if (!first) return 0
  let count = active.has(today) ? 1 : 0
  for (let d = addDays(today, -1); d >= first; d = addDays(d, -1)) {
    if (active.has(d)) count++
    else if (state.settings.studyDays.includes(weekday(d)) && !state.busyDays.includes(d)) break
  }
  return count
}

/** Ticking the first point of an untouched topic also moves it to Learning. */
export function togglePoint(state: AppState, id: string, pointId: string): AppState {
  const { checked, content } = topicProgress(state, id)
  const ticking = !checked.includes(pointId)
  return patchTopic(state, id, {
    checked: ticking ? [...checked, pointId] : checked.filter((p) => p !== pointId),
    content: ticking && content === 'not-started' ? 'learning' : content,
  })
}
