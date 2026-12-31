import { addDays, daysBetween, type ISODate } from './dates'
import type { AppState, Settings } from './state'

const OFFSETS = [1, 3, 7, 14, 30]

export interface Stage {
  stage: number
  due: ISODate
}

/**
 * Reviews fall 1, 3, 7, 14 and 30 days after content is done. When the exam is
 * closer than that, the gaps shrink so the last review is the day before it.
 * Reviews that still cannot get a day of their own are left out.
 */
export function reviewStages(doneOn: ISODate, settings: Settings): Stage[] {
  const exam = doneOn < settings.paper1Date ? settings.paper1Date : settings.paper2Date
  const room = daysBetween(doneOn, exam) - 1
  const scale = Math.min(1, room / OFFSETS.at(-1)!)
  const out: Stage[] = []
  let previous = 0
  OFFSETS.forEach((offset, i) => {
    const day = Math.max(previous + 1, Math.round(offset * scale))
    if (day <= room) out.push({ stage: i + 1, due: addDays(doneOn, day) })
    previous = day
  })
  return out
}

const lastStageDone = (state: AppState, id: string): number =>
  Math.max(0, ...OFFSETS.map((_, i) => (state.tasks[`review:${id}:${i + 1}`] ? i + 1 : 0)))

/** Reviews still to do for a topic. A later review also covers earlier ones. */
export function pendingStages(state: AppState, id: string): Stage[] {
  const doneOn = state.progress[id]?.contentDoneOn
  if (!doneOn) return []
  const last = lastStageDone(state, id)
  return reviewStages(doneOn, state.settings).filter((s) => s.stage > last)
}

export interface DueReview {
  subtopicId: string
  /** The latest stage that is due. Doing it settles the earlier ones too. */
  stage: number
  /** When the topic first became due. */
  since: ISODate
}

export function dueFrom(id: string, stages: Stage[], day: ISODate): DueReview | null {
  const due = stages.filter((s) => s.due <= day)
  return due.length ? { subtopicId: id, stage: due.at(-1)!.stage, since: due[0]!.due } : null
}

export const dueReviews = (state: AppState, day: ISODate): DueReview[] =>
  Object.keys(state.progress)
    .map((id) => dueFrom(id, pendingStages(state, id), day))
    .filter((r) => r !== null)
    .sort((a, b) => a.since.localeCompare(b.since))
