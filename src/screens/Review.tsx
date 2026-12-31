import { Pin } from 'lucide-react'
import { useState } from 'react'
import { MistakeLog, MistakeQuiz } from '../components/Mistakes'
import { PinButton } from '../components/PinButton'
import { CONTENT, MASTERY, Status } from '../components/status'
import { SUBTOPICS } from '../data/syllabus'
import { useToday } from '../lib/hooks'
import { mastery, topicProgress } from '../lib/progress'
import { recommend } from '../lib/recommend'
import { useAppState } from '../lib/store'

const FIRST = 6

function Recommended() {
  const state = useAppState()
  const today = useToday()
  const [all, setAll] = useState(false)
  const list = recommend(state, today)
  return (
    <section className="panel overflow-hidden" aria-labelledby="recommended-title">
      <h2 id="recommended-title" className="p-4 font-semibold">
        Work on these topics
      </h2>
      {list.length ? (
        <ul>
          {(all ? list : list.slice(0, FIRST)).map(({ subtopic: t, pinned, reasons }) => (
            <li key={t.id} className="flex items-center gap-2 border-t pr-3">
              <a
                href={`#/syllabus/${t.id}`}
                className="min-w-0 flex-1 py-2 pl-4 -outline-offset-2 transition-colors hover:bg-raised"
              >
                <span className="mr-2 text-muted">{t.id}</span>
                {t.title}
                <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                  {pinned && (
                    <span className="inline-flex items-center gap-1.5 text-text">
                      <Pin size={14} aria-hidden />
                      Pinned by you
                    </span>
                  )}
                  {reasons.length > 0 && <span>{reasons.join(', ')}</span>}
                  <Status look={MASTERY[mastery(state.attempts, t.id)]} />
                </span>
              </a>
              <PinButton id={t.id} title={t.title} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t p-4 text-muted">
          Nothing stands out yet. Topics appear here when marks are under 75%, a mistake is open, or a
          finished topic has had no review for a week. You can also pin any topic in the syllabus.
        </p>
      )}
      {list.length > FIRST && (
        <div className="border-t p-2">
          <button className="btn w-full border-transparent text-muted" onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : `Show all ${list.length}`}
          </button>
        </div>
      )}
    </section>
  )
}

function Started() {
  const state = useAppState()
  const started = SUBTOPICS.filter((t) =>
    ['learning', 'notes-done'].includes(topicProgress(state, t.id).content),
  )
  if (!started.length) return null
  return (
    <section className="panel overflow-hidden" aria-labelledby="started-title">
      <h2 id="started-title" className="p-4 font-semibold">
        Started but not finished
      </h2>
      <ul>
        {started.map((t) => (
          <li key={t.id} className="border-t">
            <a
              href={`#/syllabus/${t.id}`}
              className="flex min-h-12 items-center gap-3 px-4 py-2 -outline-offset-2 transition-colors hover:bg-raised"
            >
              <span className="flex-1">
                <span className="mr-2 text-muted">{t.id}</span>
                {t.title}
              </span>
              <Status look={CONTENT[topicProgress(state, t.id).content]} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Review({ view }: { view?: string | undefined }) {
  if (view === 'quiz') return <MistakeQuiz />
  return (
    <div className="space-y-4">
      <Recommended />
      <MistakeLog />
      <Started />
    </div>
  )
}
