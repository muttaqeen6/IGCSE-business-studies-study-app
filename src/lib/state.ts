// The shape of everything saved in LocalStorage, and how it is loaded safely.
import { z } from 'zod'
import { isISODate } from './dates'

export const STORAGE_KEY = 'business-hq'
export const BACKUP_PREFIX = 'business-hq:damaged:'
export const SCHEMA_VERSION = 1

const isoDate = z.string().refine(isISODate)

export const CONTENT_STATUSES = ['not-started', 'learning', 'notes-done', 'content-done'] as const
export type ContentStatus = (typeof CONTENT_STATUSES)[number]

const settingsShape = {
  startDate: isoDate,
  paper1Date: isoDate,
  paper2Date: isoDate,
  /** Weekdays to study, 0 is Sunday. Any other day is a rest day. */
  studyDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  dailyMinutes: z.number().int().min(15).max(720),
  theme: z.enum(['dark', 'light']),
}
const settingsSchema = z.object(settingsShape)
export type Settings = z.infer<typeof settingsSchema>

const topicProgressSchema = z.object({
  content: z.enum(CONTENT_STATUSES),
  /** The day content became done. Review dates count from here. */
  contentDoneOn: isoDate.nullable(),
  checked: z.array(z.string()),
})
export type TopicProgress = z.infer<typeof topicProgressSchema>

const attemptSchema = z
  .object({
    id: z.string().min(1),
    subtopicId: z.string().min(1),
    date: isoDate,
    marks: z.number().min(0),
    outOf: z.number().positive(),
  })
  .refine((a) => a.marks <= a.outOf)
export type Attempt = z.infer<typeof attemptSchema>

const taskDoneSchema = z.object({ date: isoDate, minutes: z.number().min(0) })
export type TaskDone = z.infer<typeof taskDoneSchema>

const missedSchema = z.object({
  taskId: z.string().min(1),
  /** The day it was planned for. */
  date: isoDate,
  /** The day the app noticed and moved it. */
  movedOn: isoDate,
})
export type Missed = z.infer<typeof missedSchema>

const lastPlanSchema = z.object({ date: isoDate, days: z.record(z.string(), isoDate) })
export type LastPlan = z.infer<typeof lastPlanSchema>

const timerShape = {
  /** Lengths in minutes. */
  focus: z.number().int().min(1).max(180),
  break: z.number().int().min(1).max(60),
}
const timerSchema = z.object(timerShape)
export type Timer = z.infer<typeof timerSchema>

const sessionSchema = z.object({
  taskId: z.string().min(1),
  planned: z.number().min(0),
  ...timerShape,
  phase: z.enum(['focus', 'break']),
  /** When the clock last started, or null while paused. */
  startedAt: z.number().nullable(),
  /** Time in this block before the last pause. */
  elapsedMs: z.number().min(0),
  /** Focus time from earlier blocks. */
  bankedMs: z.number().min(0),
  steps: z.array(z.string()),
})
export type Session = z.infer<typeof sessionSchema>

const sessionLogSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  date: isoDate,
  minutes: z.number().min(0),
})
export type SessionLog = z.infer<typeof sessionLogSchema>

export const MISTAKE_STATUSES = ['needs-review', 'reviewing', 'resolved'] as const
export type MistakeStatus = (typeof MISTAKE_STATUSES)[number]
const mistakeSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  subtopicId: z.string().nullable(),
  question: z.string().min(1),
  mistake: z.string().min(1),
  why: z.string(),
  correction: z.string(),
  nextTime: z.string(),
  status: z.enum(MISTAKE_STATUSES),
  lastRightOn: isoDate.nullable(),
})
export type Mistake = z.infer<typeof mistakeSchema>

export const DEFAULT_TIMER: Timer = { focus: 25, break: 5 }

export interface AppState {
  schemaVersion: number
  settings: Settings
  progress: Record<string, TopicProgress>
  attempts: Attempt[]
  /** Finished tasks by task ID, including reviews. */
  tasks: Record<string, TaskDone>
  /** Days with no study, on top of the weekly rest days. */
  busyDays: string[]
  missed: Missed[]
  /** The plan as last shown. Used to notice missed tasks and keep today steady. */
  lastPlan: LastPlan | null
  /** The timer lengths last chosen. */
  timer: Timer
  /** The session in progress. */
  session: Session | null
  sessions: SessionLog[]
  mistakes: Mistake[]
  /** Subtopic IDs the student marked as priorities. */
  pinned: string[]
}

export const DEFAULT_SETTINGS: Settings = {
  startDate: '2027-01-01',
  paper1Date: '2027-05-12',
  paper2Date: '2027-05-21',
  studyDays: [1, 2, 3, 4, 5, 6],
  dailyMinutes: 120,
  theme: 'dark',
}

export const freshState = (): AppState => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { ...DEFAULT_SETTINGS, studyDays: [...DEFAULT_SETTINGS.studyDays] },
  progress: {},
  attempts: [],
  tasks: {},
  busyDays: [],
  missed: [],
  lastPlan: null,
  timer: { ...DEFAULT_TIMER },
  session: null,
  sessions: [],
  mistakes: [],
  pinned: [],
})

export type LoadProblem =
  | 'unreadable' // Not usable at all: started fresh, original kept.
  | 'partial' // Some entries were damaged: the rest was kept.
  | 'newer' // Saved by a later version of the app: saving is off.
  | 'blocked' // Damaged, and no copy could be kept: saving is off.
  | null

export interface LoadResult {
  state: AppState
  problem: LoadProblem
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Keeps every valid entry and counts the ones that had to be dropped.
 * An absent field is normal (an older save), so only bad values count.
 */
export function salvage(raw: Record<string, unknown>): { state: AppState; dropped: number } {
  const state = freshState()
  let dropped = 0

  if (isRecord(raw.settings)) {
    const good: Record<string, unknown> = {}
    for (const [key, schema] of Object.entries(settingsShape)) {
      if (raw.settings[key] === undefined) continue
      const r = schema.safeParse(raw.settings[key])
      if (r.success) good[key] = r.data
      else dropped++
    }
    state.settings = { ...state.settings, ...good }
  } else if (raw.settings !== undefined) dropped++

  const record = <T>(value: unknown, schema: z.ZodType<T>): Record<string, T> => {
    const out: Record<string, T> = {}
    if (isRecord(value)) {
      for (const [id, item] of Object.entries(value)) {
        const r = schema.safeParse(item)
        if (r.success) out[id] = r.data
        else dropped++
      }
    } else if (value !== undefined) dropped++
    return out
  }
  const list = <T>(value: unknown, schema: z.ZodType<T>): T[] => {
    const out: T[] = []
    if (Array.isArray(value)) {
      for (const item of value) {
        const r = schema.safeParse(item)
        if (r.success) out.push(r.data)
        else dropped++
      }
    } else if (value !== undefined) dropped++
    return out
  }

  state.progress = record(raw.progress, topicProgressSchema)
  state.attempts = list(raw.attempts, attemptSchema)
  state.tasks = record(raw.tasks, taskDoneSchema)
  state.busyDays = list(raw.busyDays, isoDate)
  state.missed = list(raw.missed, missedSchema)
  state.sessions = list(raw.sessions, sessionLogSchema)
  state.mistakes = list(raw.mistakes, mistakeSchema)
  state.pinned = list(raw.pinned, z.string())

  const one = <T>(value: unknown, schema: z.ZodType<T>, fallback: T): T => {
    if (value === undefined || value === null) return fallback
    const r = schema.safeParse(value)
    if (r.success) return r.data
    dropped++
    return fallback
  }
  state.lastPlan = one<LastPlan | null>(raw.lastPlan, lastPlanSchema, null)
  state.session = one<Session | null>(raw.session, sessionSchema, null)
  state.timer = one(raw.timer, timerSchema, state.timer)

  return { state, dropped }
}

export type Store = Pick<Storage, 'getItem' | 'setItem'>

export function loadState(storage: Store, now = Date.now()): LoadResult {
  const text = storage.getItem(STORAGE_KEY)
  if (text === null) return { state: freshState(), problem: null }

  // The damaged original is copied aside before anything replaces it.
  const recover = (state: AppState, problem: LoadProblem): LoadResult => {
    try {
      storage.setItem(BACKUP_PREFIX + now, text)
      storage.setItem(STORAGE_KEY, JSON.stringify(state))
      return { state, problem }
    } catch {
      return { state, problem: 'blocked' }
    }
  }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return recover(freshState(), 'unreadable')
  }
  if (!isRecord(raw) || typeof raw.schemaVersion !== 'number')
    return recover(freshState(), 'unreadable')
  if (raw.schemaVersion > SCHEMA_VERSION) return { state: freshState(), problem: 'newer' }

  // When SCHEMA_VERSION rises, upgrade older data here before salvaging it.
  const { state, dropped } = salvage(raw)
  return dropped > 0 ? recover(state, 'partial') : { state, problem: null }
}
