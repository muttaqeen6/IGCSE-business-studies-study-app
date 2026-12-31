// The study timer. Only timestamps are stored, so the time is right after a
// refresh, in a background tab, or when the app was closed for a while.
import { toISO, type ISODate } from './dates'
import { finishTask } from './progress'
import type { AppState, Session } from './state'
import { findTask, type Task } from './tasks'

const MINUTE = 60_000
export const STEPS = {
  learn: 'Learn',
  explain: 'Explain in own words',
  recall: 'Recall',
  practise: 'Practise',
  correct: 'Correct',
} as const
export type Step = keyof typeof STEPS

/** Tasks that test you start at Recall, because reading first would spoil them. */
export function stepsFor(task: Task): Step[] {
  return ['practise', 'review', 'diagnostic', 'paper', 'extra-paper'].includes(task.kind)
    ? ['recall', 'practise', 'correct']
    : ['learn', 'explain', 'recall', 'practise', 'correct']
}

export function stepText(task: Task, step: Step): string[] {
  switch (step) {
    case 'learn':
      return [`${task.resource}.`, task.method, `Notes: ${task.notes}`]
    case 'explain':
      return [task.goal, 'Say it aloud or write it as if teaching someone new to business.']
    case 'recall':
      return [task.recall]
    case 'practise':
      return [`Question type: ${task.questions}.`, `Use: ${task.resource}.`]
    case 'correct':
      return ['Check every answer and rewrite the weak ones. Log each mistake below.']
  }
}

const length = (s: Session) => (s.phase === 'focus' ? s.focus : s.break) * MINUTE
const elapsed = (s: Session, now: number) =>
  s.elapsedMs + (s.startedAt === null ? 0 : Math.max(0, now - s.startedAt))

/**
 * Applies any phase change that has happened by now. A finished focus block runs
 * into its break. After the break the timer waits, so time away is never logged.
 */
export function settle(s: Session, now: number): Session {
  while (s.startedAt !== null && elapsed(s, now) >= length(s)) {
    const over = elapsed(s, now) - length(s)
    s =
      s.phase === 'focus'
        ? { ...s, phase: 'break', bankedMs: s.bankedMs + length(s), elapsedMs: 0, startedAt: now - over }
        : { ...s, phase: 'focus', elapsedMs: 0, startedAt: null }
  }
  return s
}

export const remainingMs = (s: Session, now: number): number =>
  Math.max(0, length(s) - elapsed(s, now))

/** Focus time so far. Breaks and pauses do not count. */
export const focusMs = (s: Session, now: number): number =>
  s.bankedMs + (s.phase === 'focus' ? Math.min(elapsed(s, now), length(s)) : 0)

export function togglePause(s: Session, now: number): Session {
  const at = settle(s, now)
  return at.startedAt === null
    ? { ...at, startedAt: now }
    : { ...at, elapsedMs: elapsed(at, now), startedAt: null }
}

/** Starts a new focus block. Focus time already done is kept. */
export function newBlock(s: Session, now: number, timer = { focus: s.focus, break: s.break }): Session {
  const at = settle(s, now)
  return {
    ...at,
    ...timer,
    phase: 'focus',
    bankedMs: focusMs(at, now),
    elapsedMs: 0,
    startedAt: at.startedAt === null ? null : now,
  }
}

export const formatClock = (ms: number): string => {
  const total = Math.ceil(ms / 1000)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function startSession(state: AppState, task: Task, planned: number, now: number): AppState {
  if (state.session?.taskId === task.id) return state
  // Time on a session already open is kept before switching.
  const base = stopSession(state, now)
  const timer = task.id.startsWith('paper:') ? { focus: 90, break: 10 } : state.timer
  return {
    ...base,
    session: {
      taskId: task.id,
      planned,
      ...timer,
      phase: 'focus',
      startedAt: now,
      elapsedMs: 0,
      bankedMs: 0,
      steps: [],
    },
  }
}

/** Ends the session and logs its time. The task stays open. */
export function stopSession(state: AppState, now: number): AppState {
  if (!state.session) return state
  const s = settle(state.session, now)
  const minutes = Math.round(focusMs(s, now) / MINUTE)
  return {
    ...state,
    session: null,
    sessions: minutes
      ? [
          ...state.sessions,
          { id: `${now}-${s.taskId}`, taskId: s.taskId, date: toISO(new Date(now)), minutes },
        ]
      : state.sessions,
  }
}

/** Ends the session, marks its task done and so schedules any reviews. */
export function finishSession(state: AppState, now: number): AppState {
  if (!state.session) return state
  const { taskId, planned } = state.session
  const task = findTask(taskId)
  const next = stopSession(state, now)
  if (!task) return next
  const today = toISO(new Date(now))
  const timed = next.sessions
    .filter((s) => s.taskId === taskId && s.date === today)
    .reduce((n, s) => n + s.minutes, 0)
  return finishTask(next, task, timed || planned, today)
}

/** Time logged on a day for tasks that were not finished that day. */
export const unfinishedMinutes = (state: AppState, day: ISODate): number =>
  state.sessions
    .filter((s) => s.date === day && state.tasks[s.taskId]?.date !== day)
    .reduce((n, s) => n + s.minutes, 0)
