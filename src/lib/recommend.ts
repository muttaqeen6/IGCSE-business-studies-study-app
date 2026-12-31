import { SUBTOPICS, type Subtopic } from '../data/syllabus'
import { daysBetween, type ISODate } from './dates'
import { accuracy } from './progress'
import type { AppState } from './state'

export interface Recommendation {
  subtopic: Subtopic
  pinned: boolean
  reasons: string[]
  score: number
}

const STALE_DAYS = 7

/** The last day a topic was finished, reviewed or tested. */
function lastTouched(state: AppState, id: string): ISODate | undefined {
  return [
    state.progress[id]?.contentDoneOn,
    ...Object.entries(state.tasks)
      .filter(([key]) => key.startsWith(`review:${id}:`))
      .map(([, t]) => t.date),
    ...state.attempts.filter((a) => a.subtopicId === id).map((a) => a.date),
  ]
    .filter((d) => d != null)
    .sort()
    .at(-1)
}

/**
 * Pinned topics first, then the highest score: one point for each percent of
 * accuracy below 75, 10 for each unresolved mistake (up to 5), and one for each
 * day since the last review once that passes a week (up to 30).
 */
export function recommend(state: AppState, today: ISODate): Recommendation[] {
  return SUBTOPICS.map((subtopic): Recommendation => {
    const { id } = subtopic
    const reasons: string[] = []
    let score = 0
    const acc = accuracy(state.attempts, id)
    if (acc !== null && acc < 75) {
      score += 75 - acc
      reasons.push(`${Math.round(acc)}% accuracy`)
    }
    const open = state.mistakes.filter((m) => m.subtopicId === id && m.status !== 'resolved').length
    if (open) {
      score += Math.min(open, 5) * 10
      reasons.push(`${open} unresolved ${open === 1 ? 'mistake' : 'mistakes'}`)
    }
    const last = lastTouched(state, id)
    const days = last ? daysBetween(last, today) : 0
    if (days >= STALE_DAYS) {
      score += Math.min(days, 30)
      reasons.push(`${days} days since last review`)
    }
    return { subtopic, pinned: state.pinned.includes(id), reasons, score }
  })
    .filter((r) => r.pinned || r.reasons.length)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.score - a.score)
}

export const togglePin = (state: AppState, id: string): AppState => ({
  ...state,
  pinned: state.pinned.includes(id) ? state.pinned.filter((p) => p !== id) : [...state.pinned, id],
})
