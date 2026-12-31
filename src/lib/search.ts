import { SUBTOPICS, type Subtopic } from '../data/syllabus'

export interface SearchHit {
  subtopic: Subtopic
  /** The checklist point that matched, when the title did not. */
  point?: string
}

/** Every word must match. Reference and title matches come before points. */
export function searchSyllabus(query: string, limit = 12): SearchHit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const matches = (text: string) => {
    const t = text.toLowerCase()
    return words.every((w) => t.includes(w))
  }
  const top: SearchHit[] = []
  const rest: SearchHit[] = []
  for (const subtopic of SUBTOPICS) {
    if (matches(`${subtopic.id} ${subtopic.title}`)) top.push({ subtopic })
    else {
      const point = subtopic.points.find((p) => matches(`${subtopic.title} ${p.text}`))
      if (point) rest.push({ subtopic, point: point.text })
    }
  }
  return [...top, ...rest].slice(0, limit)
}
