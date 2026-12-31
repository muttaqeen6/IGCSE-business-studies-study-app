import { describe, expect, it } from 'vitest'
import { checkRules, START, withSettings } from './testing'

describe('when the work does not fit', () => {
  it('shortens tasks before cutting any', () => {
    const plan = checkRules(withSettings({ dailyMinutes: 90 }), START)
    expect(plan.scale).toBeLessThan(1)
    expect(plan.cut.filter((c) => c.reason !== 'Dropped to make room')).toEqual([])
  })
  it('reports papers longer than the daily limit', () => {
    const plan = checkRules(withSettings({ dailyMinutes: 60 }), START)
    expect(plan.cut.find((c) => c.task.id === 'paper:1:1')!.reason).toBe(
      'Needs 90 minutes in one sitting',
    )
  })
  it.each([
    [{ startDate: '2027-04-20' }, '2027-04-20'],
    [{ startDate: '2027-05-11' }, '2027-05-11'],
    [{ dailyMinutes: 15 }, START],
    [{ studyDays: [0] }, START],
    [{ paper1Date: '2027-05-21' }, START],
    [{}, '2027-05-12'],
    [{}, '2027-05-20'],
    [{}, '2027-06-01'],
  ])('still follows the rules: %o from %s', (patch, today) => {
    checkRules(withSettings(patch), today)
  })
})
