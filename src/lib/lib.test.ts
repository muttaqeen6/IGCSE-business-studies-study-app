import { describe, expect, it } from 'vitest'
import { addDays, countStudyDays, daysBetween, isISODate, toISO, weekday } from './dates'
import { accuracy, mastery, setContent, togglePoint, topicProgress } from './progress'
import { searchSyllabus } from './search'
import {
  BACKUP_PREFIX,
  freshState,
  loadState,
  SCHEMA_VERSION,
  STORAGE_KEY,
  type Attempt,
  type Store,
} from './state'

const memory = (initial?: string) => {
  const map = new Map<string, string>(initial === undefined ? [] : [[STORAGE_KEY, initial]])
  const store: Store = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
  }
  return { map, store }
}

describe('dates', () => {
  it('does calendar arithmetic across months, leap years and clock changes', () => {
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2)
    expect(daysBetween('2027-01-01', '2027-05-12')).toBe(131)
    expect(daysBetween('2027-05-12', '2027-05-10')).toBe(-2)
  })
  it('uses the local calendar day', () => {
    expect(toISO(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01')
    expect(toISO(new Date(2027, 0, 1, 23, 55))).toBe('2027-01-01')
  })
  it('rejects impossible dates', () => {
    expect(isISODate('2027-02-30')).toBe(false)
    expect(isISODate('12/05/2027')).toBe(false)
    expect(isISODate('2027-05-12')).toBe(true)
  })
  it('counts study days without the end date', () => {
    expect(weekday('2027-01-03')).toBe(0)
    // Fri 1 Jan to Thu 7 Jan, with Sunday off.
    expect(countStudyDays('2027-01-01', '2027-01-08', [1, 2, 3, 4, 5, 6])).toBe(6)
    expect(countStudyDays('2027-01-01', '2027-01-01', [5])).toBe(0)
  })
})

describe('loading saved data', () => {
  it('starts fresh when nothing is saved', () => {
    expect(loadState(memory().store)).toEqual({ state: freshState(), problem: null })
  })
  it('returns exactly what was saved', () => {
    let state = setContent(freshState(), '1.1.1', 'content-done', '2027-01-05')
    state = togglePoint(state, '1.1.1', '1.1.1/land')
    const { map, store } = memory(JSON.stringify(state))
    expect(loadState(store)).toEqual({ state, problem: null })
    expect(map.size).toBe(1)
  })
  it.each(['{oops', 'null', '[]', '"text"', '{}'])('keeps a copy of unreadable data: %s', (bad) => {
    const { map, store } = memory(bad)
    expect(loadState(store, 7).problem).toBe('unreadable')
    expect(map.get(BACKUP_PREFIX + 7)).toBe(bad)
    // The next refresh is clean and makes no second copy.
    expect(loadState(store, 8).problem).toBe(null)
    expect(map.size).toBe(2)
  })
  it('keeps valid entries when others are damaged', () => {
    const good = { content: 'learning', contentDoneOn: null, checked: [] }
    const { store } = memory(
      JSON.stringify({
        schemaVersion: 1,
        settings: { dailyMinutes: 90, paper1Date: 'soon' },
        progress: { '1.1.1': good, '1.2.1': { content: 'banana' } },
        attempts: [{ id: 'a', subtopicId: '1.1.1', date: '2027-01-02', marks: 12, outOf: 10 }],
      }),
    )
    const { state, problem } = loadState(store)
    expect(problem).toBe('partial')
    expect(state.settings.dailyMinutes).toBe(90)
    expect(state.settings.paper1Date).toBe('2027-05-12')
    expect(state.progress).toEqual({ '1.1.1': good })
    expect(state.attempts).toEqual([])
  })
  it('never overwrites data from a newer version', () => {
    const text = JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1 })
    const { map, store } = memory(text)
    expect(loadState(store).problem).toBe('newer')
    expect([...map.values()]).toEqual([text])
  })
  it('turns saving off when no copy can be kept', () => {
    const { map, store } = memory('{oops')
    store.setItem = () => {
      throw new Error('full')
    }
    expect(loadState(store).problem).toBe('blocked')
    expect(map.get(STORAGE_KEY)).toBe('{oops')
  })
})

describe('content status', () => {
  it('records when content was done and clears it if undone', () => {
    const done = setContent(freshState(), '2.1.1', 'content-done', '2027-01-09')
    expect(topicProgress(done, '2.1.1').contentDoneOn).toBe('2027-01-09')
    expect(setContent(done, '2.1.1', 'content-done', '2027-02-01')).toBe(done)
    const undone = setContent(done, '2.1.1', 'learning', '2027-02-01')
    expect(topicProgress(undone, '2.1.1').contentDoneOn).toBe(null)
  })
  it('moves an untouched topic to Learning on the first tick only', () => {
    const one = togglePoint(freshState(), '1.1.1', '1.1.1/land')
    expect(topicProgress(one, '1.1.1')).toMatchObject({
      content: 'learning',
      checked: ['1.1.1/land'],
    })
    const noted = setContent(one, '1.1.1', 'notes-done', '2027-01-02')
    const two = togglePoint(noted, '1.1.1', '1.1.1/labour')
    expect(topicProgress(two, '1.1.1').content).toBe('notes-done')
    expect(topicProgress(togglePoint(one, '1.1.1', '1.1.1/land'), '1.1.1').checked).toEqual([])
  })
})

describe('mastery', () => {
  const at = (date: string, marks: number, outOf: number): Attempt => ({
    id: date + marks,
    subtopicId: 't',
    date,
    marks,
    outOf,
  })
  it.each<[string, Attempt[], string]>([
    ['no attempts', [], 'not-tested'],
    ['49%', [at('2027-01-01', 49, 100)], 'weak'],
    ['50%', [at('2027-01-01', 5, 10)], 'developing'],
    ['74%', [at('2027-01-01', 74, 100)], 'developing'],
    ['75% on one day', [at('2027-01-01', 15, 20)], 'developing'],
    ['same day twice', [at('2027-01-01', 9, 10), at('2027-01-01', 10, 10)], 'developing'],
    ['too few marks', [at('2027-01-01', 9, 9), at('2027-01-02', 9, 9)], 'developing'],
    ['two good days', [at('2027-01-01', 8, 10), at('2027-01-02', 8, 10)], 'secure'],
    [
      'later results fall',
      [at('2027-01-01', 8, 10), at('2027-01-02', 8, 10), at('2027-02-01', 3, 10)],
      'developing',
    ],
  ])('%s', (_, attempts, expected) => {
    expect(mastery(attempts, 't')).toBe(expected)
  })
  it('uses the latest three attempts by date and ignores other topics', () => {
    const list = [
      at('2027-01-04', 10, 10),
      at('2027-01-01', 0, 10),
      at('2027-01-03', 10, 10),
      at('2027-01-02', 10, 10),
    ]
    expect(accuracy(list, 't')).toBe(100)
    expect(accuracy(list, 'other')).toBe(null)
  })
})

describe('search', () => {
  it('finds references, titles and points', () => {
    expect(searchSyllabus('4.4.3')[0]?.subtopic.id).toBe('4.4.3')
    expect(searchSyllabus('MASLOW')[0]).toMatchObject({
      subtopic: { id: '2.4.1' },
      point: 'Maslow',
    })
    expect(searchSyllabus('hire purchase')[0]?.subtopic.id).toBe('5.1.2')
    expect(searchSyllabus('   ')).toEqual([])
    expect(searchSyllabus('zzz')).toEqual([])
  })
})
