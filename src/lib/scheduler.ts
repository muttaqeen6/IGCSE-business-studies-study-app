// Builds the study plan. The plan is always worked out from the syllabus, the
// settings and what is finished, so moving a date can never duplicate a task.
import { addDays, daysBetween, weekday, type ISODate } from './dates'
import { isSettled } from './progress'
import { unfinishedMinutes } from './session'
import { dueFrom, pendingStages, reviewStages, type Stage } from './reviews'
import type { AppState, Missed, Settings } from './state'
import {
  findTask,
  PHASES,
  REVIEW_MINUTES,
  reviewTask,
  TASKS,
  type Phase,
  type Task,
  type TaskKind,
} from './tasks'

export interface PhaseWindow {
  phase: Phase
  start: ISODate
  /** The first day after the phase. */
  end: ISODate
}
export interface PlanItem {
  task: Task
  date: ISODate
  /** May be shorter than task.minutes when the plan is compressed. */
  minutes: number
}
export interface Cut {
  task: Task
  reason: string
}
export interface Plan {
  items: PlanItem[]
  phases: PhaseWindow[]
  /** 1 means full length. 0.75 means tasks were shortened to 75%. */
  scale: number
  cut: Cut[]
}

// Weeks out of 19.25: about 1, 58%, 3 and 4.
const WEIGHTS = [1, 11.25, 3, 4]

export function phaseWindows({ startDate, paper1Date, paper2Date }: Settings): PhaseWindow[] {
  const days = daysBetween(startDate, paper1Date)
  const total = WEIGHTS.reduce((a, b) => a + b)
  let sum = 0
  const ends = WEIGHTS.map((w) => addDays(startDate, Math.round((days * (sum += w)) / total)))
  return PHASES.map((phase, i) =>
    phase === 'paper2'
      ? { phase, start: addDays(paper1Date, 1), end: paper2Date }
      : { phase, start: i === 0 ? startDate : ends[i - 1]!, end: ends[i]! },
  )
}

export const isStudyDay = (state: AppState, day: ISODate): boolean =>
  state.settings.studyDays.includes(weekday(day)) &&
  !state.busyDays.includes(day) &&
  day !== state.settings.paper1Date &&
  day !== state.settings.paper2Date

const NEVER_SHORTENED = new Set<TaskKind>(['paper', 'extra-paper', 'review'])
const minutesAt = (task: Task, scale: number) =>
  NEVER_SHORTENED.has(task.kind) || scale === 1
    ? task.minutes
    : Math.max(15, Math.round((task.minutes * scale) / 5) * 5)

// First shorten tasks, then drop the least important kinds, one at a time.
const DROP_ORDER: TaskKind[] = [
  'cumulative',
  'diagnostic',
  'weak',
  'extra-paper',
  'skill',
  'mixed',
  'calculation',
  'practise',
]
const ATTEMPTS: { scale: number; drop: TaskKind[] }[] = [
  { scale: 1, drop: [] },
  { scale: 0.75, drop: [] },
  { scale: 0.6, drop: [] },
  ...DROP_ORDER.map((_, i) => ({ scale: 0.6, drop: DROP_ORDER.slice(0, i + 1) })),
]

/** Slightly ahead of an even pace, which leaves room for a bad day. */
const HEAD_START = 1.15
/** Reviews and gaps between tasks usually leave about this much of a day. */
const USABLE = 0.65
const LOOK_AHEAD = 3

export function buildPlan(state: AppState, today: ISODate): Plan {
  const { settings } = state
  const phases = phaseWindows(settings)
  const from = today > settings.startDate ? today : settings.startDate
  const pending = TASKS.filter(
    (t) => !isSettled(state, t) && (t.phase === 'paper2' || from < settings.paper1Date),
  )
  if (from >= settings.paper2Date) return { items: [], phases, scale: 1, cut: [] }

  let result: Plan | undefined
  for (const { scale, drop } of ATTEMPTS) {
    const cut: Cut[] = []
    const queue = pending.filter((task) => {
      const reason =
        minutesAt(task, scale) > settings.dailyMinutes
          ? `Needs ${minutesAt(task, scale)} minutes in one sitting`
          : drop.includes(task.kind)
            ? 'Dropped to make room'
            : null
      if (reason) cut.push({ task, reason })
      return !reason
    })
    const { items, left } = layOut(state, today, from, phases, queue, scale)
    for (const task of left) cut.push({ task, reason: 'No time left before the exam' })
    result = { items, phases, scale, cut }
    if (left.length === 0) break
  }
  return result!
}

/** Walks forward one day at a time, placing due reviews and then new tasks. */
function layOut(
  state: AppState,
  today: ISODate,
  from: ISODate,
  phases: PhaseWindow[],
  tasks: Task[],
  scale: number,
): { items: PlanItem[]; left: Task[] } {
  const { settings } = state
  const window = new Map(phases.map((p) => [p.phase, p]))
  const items: PlanItem[] = []
  let queue = tasks.map((task) => ({ task, minutes: minutesAt(task, scale) }))

  const reviews = new Map<string, Stage[]>()
  for (const id of Object.keys(state.progress)) reviews.set(id, pendingStages(state, id))

  // How many tasks each topic still needs before its content counts as done.
  const remaining = new Map<string, number>()
  for (const { subtopicId } of tasks)
    if (subtopicId) remaining.set(subtopicId, (remaining.get(subtopicId) ?? 0) + 1)

  const doneToday = Object.entries(state.tasks).filter(([, d]) => d.date === today)
  const partial = unfinishedMinutes(state, today)
  const keepToday = state.lastPlan?.date === today ? state.lastPlan.days : {}

  // Study days left in the current phase, today included.
  let daysLeft = 0
  let countedTo = ''

  for (let day = from; day < settings.paper2Date; day = addDays(day, 1)) {
    if (!isStudyDay(state, day)) continue
    const isToday = day === today
    const alreadyUsed = isToday ? doneToday.reduce((n, [, d]) => n + d.minutes, partial) : 0
    let room = settings.dailyMinutes - alreadyUsed

    const open = queue.filter(({ task }) => {
      const w = window.get(task.phase)!
      return w.start <= day && (task.phase === 'paper2') === day > settings.paper1Date
    })
    const end = phases.find((p) => p.start <= day && day < p.end)?.end ?? settings.paper1Date
    if (end !== countedTo) {
      countedTo = end
      daysLeft = 0
      for (let d = day; d < end; d = addDays(d, 1)) if (isStudyDay(state, d)) daysLeft++
    } else daysLeft--
    const usedOnTasks = isToday
      ? doneToday.reduce((n, [id, d]) => n + (id.startsWith('review:') ? 0 : d.minutes), partial)
      : 0
    const openMinutes = open.reduce((n, t) => n + t.minutes, 0)
    const perDay = (openMinutes + usedOnTasks) / Math.max(1, daysLeft)
    // When the phase is tight, fill each day. Otherwise spread the work evenly.
    const tight = perDay > settings.dailyMinutes * USABLE * 0.85
    const pace = tight ? Infinity : perDay * HEAD_START

    // A full paper needs one long sitting, so it gets its space before reviews.
    const head = open[0]
    const reserved =
      head && NEVER_SHORTENED.has(head.task.kind) && head.minutes <= room ? head.minutes : 0

    const due = [...reviews]
      .map(([id, stages]) => dueFrom(id, stages, day))
      .filter((r) => r !== null)
      .sort((a, b) => a.since.localeCompare(b.since))
    for (const r of due) {
      if (room - reserved < REVIEW_MINUTES) break
      items.push({ task: reviewTask(r.subtopicId, r.stage), date: day, minutes: REVIEW_MINUTES })
      reviews.set(
        r.subtopicId,
        reviews.get(r.subtopicId)!.filter((s) => s.stage > r.stage),
      )
      room -= REVIEW_MINUTES
    }

    let used = usedOnTasks
    const placed = new Set<string>()
    const place = (task: Task, minutes: number) => {
      items.push({ task, date: day, minutes })
      placed.add(task.id)
      used += minutes
      room -= minutes
      const id = task.subtopicId
      if (!id) return
      remaining.set(id, remaining.get(id)! - 1)
      if (remaining.get(id) === 0) reviews.set(id, reviewStages(day, settings))
    }

    // Tasks already shown today stay put while you work through them.
    if (isToday)
      for (const { task, minutes } of open)
        if (keepToday[task.id] === today && minutes <= room) place(task, minutes)
    // If the next task is too long for what is left of the day, a slightly later
    // one may fill the gap, but never out of order within a topic.
    const waiting = new Set<string>()
    for (const { task, minutes } of open) {
      if (placed.has(task.id)) continue
      if (used + minutes / 2 > pace || waiting.size > LOOK_AHEAD) break
      if (minutes > room || (task.subtopicId && waiting.has(task.subtopicId)))
        waiting.add(task.subtopicId ?? task.id)
      else if (!waiting.size || task.phase === 'content') place(task, minutes)
      else break
    }
    if (placed.size) queue = queue.filter(({ task }) => !placed.has(task.id))
  }
  return { items, left: queue.map((q) => q.task) }
}

/**
 * Saves the plan as shown. On a new day it first records what was planned for
 * earlier days and not finished. Returns the same object if nothing changed.
 */
export function syncPlan(state: AppState, plan: Plan, today: ISODate): AppState {
  const days = Object.fromEntries(plan.items.map((i) => [i.task.id, i.date]))
  const old = state.lastPlan
  let missed: Missed[] = []
  if (old && old.date < today) {
    missed = Object.entries(old.days)
      .filter(([id, date]) => date < today && wasMissed(state, id))
      .map(([taskId, date]) => ({ taskId, date, movedOn: today }))
  }
  if (old?.date === today && !missed.length) {
    const keys = Object.keys(days)
    if (keys.length === Object.keys(old.days).length && keys.every((k) => old.days[k] === days[k]))
      return state
  }
  return { ...state, missed: [...state.missed, ...missed], lastPlan: { date: today, days } }
}

function wasMissed(state: AppState, id: string): boolean {
  const task = findTask(id)
  if (!task) return false
  if (task.kind !== 'review') return !isSettled(state, task)
  // A review only counts once its topic was really done.
  const stage = Number(id.split(':')[2])
  return pendingStages(state, task.subtopicId!).some((s) => s.stage === stage)
}

