import type { ISODate } from './dates'
import type { Mistake } from './state'

/** Mistakes to ask about now: unresolved, and not already right today. */
export const quizQueue = (mistakes: Mistake[], today: ISODate): Mistake[] =>
  mistakes
    .filter((m) => m.status !== 'resolved' && m.lastRightOn !== today)
    .sort(
      (a, b) =>
        Number(a.status !== 'needs-review') - Number(b.status !== 'needs-review') ||
        a.date.localeCompare(b.date),
    )

/**
 * Right once moves a mistake to Reviewing. Right again on a later day resolves
 * it. A wrong answer sends it back to Needs review.
 */
export function answerMistake(m: Mistake, right: boolean, today: ISODate): Mistake {
  if (!right) return { ...m, status: 'needs-review', lastRightOn: null }
  const again = m.status === 'reviewing' && m.lastRightOn !== null && m.lastRightOn < today
  return { ...m, status: again ? 'resolved' : 'reviewing', lastRightOn: today }
}
