import { expect, it } from 'vitest'
import { SUBTOPICS, SYLLABUS } from './syllabus'

// Written out by hand from the brief so a missing or repeated topic fails.
const EXPECTED = `
1.1.1 1.2.1 1.3.1 1.3.2 1.3.3 1.3.4 1.4.1 1.5.1 1.5.2
2.1.1 2.1.2 2.1.3 2.2.1 2.2.2 2.2.3 2.2.4 2.2.5 2.3.1 2.3.2 2.4.1 2.4.2
3.1.1 3.1.2 3.1.3 3.1.4 3.2.1 3.3.1 3.3.2 3.3.3 3.3.4 3.3.5 3.3.6 3.3.7 3.4.1
4.1.1 4.1.2 4.2.1 4.3.1 4.4.1 4.4.2 4.4.3 4.5.1 4.6.1
5.1.1 5.1.2 5.2.1 5.3.1 5.3.2 5.4.1 5.5.1 5.5.2 5.5.3
6.1.1 6.1.2 6.2.1 6.2.2 6.2.3 6.2.4 6.3.1 6.4.1 6.5.1`
  .trim()
  .split(/\s+/)

it('contains every subtopic exactly once, in order', () => {
  expect(EXPECTED).toHaveLength(61)
  expect(SUBTOPICS.map((t) => t.id)).toEqual(EXPECTED)
})

it('files each subtopic under its own section', () => {
  for (const s of SYLLABUS) for (const t of s.subtopics) expect(t.sectionId).toBe(s.id)
})

it('gives every point a unique ID and some text', () => {
  const points = SUBTOPICS.flatMap((t) => t.points)
  expect(new Set(points.map((p) => p.id)).size).toBe(points.length)
  for (const p of points) {
    expect(p.id).toMatch(/^\d\.\d\.\d\/[a-z0-9-]+$/)
    expect(p.text.trim()).not.toBe('')
  }
  for (const t of SUBTOPICS) {
    expect(t.points.length).toBeGreaterThan(1)
    expect(new Set(t.points.map((p) => p.text)).size).toBe(t.points.length)
  }
})

it('gives every subtopic a distinct title', () => {
  expect(new Set(SUBTOPICS.map((t) => t.title)).size).toBe(SUBTOPICS.length)
})
