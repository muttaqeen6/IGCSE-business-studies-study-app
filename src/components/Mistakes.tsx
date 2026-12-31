import { ChevronRight, CircleCheck, Eye, Pencil, Plus, RotateCcw, Trash2, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { SUBTOPIC_BY_ID } from '../data/syllabus'
import { formatDate } from '../lib/dates'
import { useToday } from '../lib/hooks'
import { answerMistake, quizQueue } from '../lib/mistakes'
import { MISTAKE_STATUSES, type Mistake, type MistakeStatus } from '../lib/state'
import { update, useAppState } from '../lib/store'
import { MISTAKE_LABEL, MistakeForm } from './MistakeForm'
import { Status } from './status'

const STATUS = {
  'needs-review': { label: 'Needs review', icon: TriangleAlert, tone: 'text-red' },
  reviewing: { label: 'Reviewing', icon: RotateCcw, tone: 'text-amber' },
  resolved: { label: 'Resolved', icon: CircleCheck, tone: 'text-green' },
}

const save = (next: Mistake) =>
  update((s) => ({ ...s, mistakes: s.mistakes.map((m) => (m.id === next.id ? next : m)) }))

const topicName = (m: Mistake) => {
  const t = m.subtopicId ? SUBTOPIC_BY_ID.get(m.subtopicId) : undefined
  return t ? `${t.id} ${t.title}` : 'No single topic'
}

function Answer({ mistake }: { mistake: Mistake }) {
  return (
    <dl className="space-y-2">
      {(['mistake', 'why', 'correction', 'nextTime'] as const).map((f) => (
        <div key={f} className="gap-4 sm:flex">
          <dt className="shrink-0 text-sm text-muted sm:w-36 sm:leading-6">{MISTAKE_LABEL[f]}</dt>
          <dd className={`min-w-0 wrap-break-word whitespace-pre-wrap ${mistake[f] ? '' : 'text-muted'}`}>
            {mistake[f] || 'Not written yet'}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function MistakeRow({ mistake }: { mistake: Mistake }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  return (
    <li className="border-t">
      <button
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left -outline-offset-2 transition-colors hover:bg-raised"
      >
        <ChevronRight
          size={16}
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 wrap-break-word">{mistake.question}</span>
          <span className="flex flex-wrap gap-x-4 text-sm text-muted">
            {topicName(mistake)}
            <Status look={STATUS[mistake.status]} />
          </span>
        </span>
      </button>
      {open && (
        <div className="space-y-4 px-4 pt-1 pb-4 md:pl-11">
          {mode === 'edit' ? (
            <MistakeForm mistake={mistake} onDone={() => setMode('view')} />
          ) : (
            <>
              <Answer mistake={mistake} />
              <p className="text-sm text-muted">Logged {formatDate(mistake.date)}</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`status-${mistake.id}`}>
                  Status
                </label>
                <select
                  id={`status-${mistake.id}`}
                  className="field"
                  value={mistake.status}
                  onChange={(e) =>
                    save({ ...mistake, status: e.target.value as MistakeStatus, lastRightOn: null })
                  }
                >
                  {MISTAKE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS[s].label}
                    </option>
                  ))}
                </select>
                {mode === 'delete' ? (
                  <>
                    <button
                      className="btn border-red/60 text-red"
                      onClick={() =>
                        update((s) => ({ ...s, mistakes: s.mistakes.filter((m) => m.id !== mistake.id) }))
                      }
                    >
                      <Trash2 size={16} aria-hidden />
                      Delete for good
                    </button>
                    <button className="btn" onClick={() => setMode('view')}>
                      Keep
                    </button>
                  </>
                ) : (
                  <>
                    <button className="btn" onClick={() => setMode('edit')}>
                      <Pencil size={16} aria-hidden />
                      Edit
                    </button>
                    <button className="btn text-muted" onClick={() => setMode('delete')}>
                      <Trash2 size={16} aria-hidden />
                      Delete
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </li>
  )
}

export function MistakeLog() {
  const { mistakes } = useAppState()
  const today = useToday()
  const [filter, setFilter] = useState<MistakeStatus | 'all'>('all')
  const [adding, setAdding] = useState(false)
  const shown = mistakes
    .filter((m) => filter === 'all' || m.status === filter)
    .sort((a, b) => b.date.localeCompare(a.date))
  const waiting = quizQueue(mistakes, today).length

  return (
    <section className="panel overflow-hidden" aria-labelledby="mistakes-title">
      <div className="flex flex-wrap items-center gap-2 p-4">
        <h2 id="mistakes-title" className="mr-auto font-semibold">
          Mistake log
        </h2>
        {waiting > 0 && (
          <a href="#/review/quiz" className="btn btn-primary">
            Quiz me on {waiting === 1 ? '1 mistake' : `${waiting} mistakes`}
          </a>
        )}
        <button className="btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>
          {adding ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
          {adding ? 'Close' : 'Add mistake'}
        </button>
      </div>
      {adding && (
        <div className="border-t p-4">
          <MistakeForm />
        </div>
      )}
      {mistakes.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t p-4" role="group" aria-label="Filter by status">
          {(['all', ...MISTAKE_STATUSES] as const).map((s) => (
            <button
              key={s}
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
              className="btn px-3 text-sm text-muted aria-pressed:border-text aria-pressed:bg-raised aria-pressed:text-text"
            >
              {s === 'all' ? 'All' : STATUS[s].label}
              <span>{s === 'all' ? mistakes.length : mistakes.filter((m) => m.status === s).length}</span>
            </button>
          ))}
        </div>
      )}
      {shown.length ? (
        <ul>
          {shown.map((m) => (
            <MistakeRow key={m.id} mistake={m} />
          ))}
        </ul>
      ) : (
        <p className="border-t p-4 text-muted">
          {mistakes.length
            ? 'No mistakes with this status.'
            : 'No mistakes logged. Add one here, or during a study session, whenever you lose marks.'}
        </p>
      )}
    </section>
  )
}

export function MistakeQuiz() {
  const { mistakes } = useAppState()
  const today = useToday()
  // The list is fixed at the start so answers do not reorder it.
  const [ids] = useState(() => quizQueue(mistakes, today).map((m) => m.id))
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(false)
  const [right, setRight] = useState(0)
  const mistake = mistakes.find((m) => m.id === ids[at])

  if (!mistake)
    return (
      <section className="panel max-w-2xl p-5">
        <h2 className="text-xl font-semibold">
          {ids.length ? `${right} of ${ids.length} right` : 'Nothing to quiz today'}
        </h2>
        <p className="mt-2 text-muted">
          {ids.length
            ? 'A mistake is resolved after two right answers on different days. The rest will come back.'
            : 'Every open mistake was answered correctly today, or none are logged.'}
        </p>
        <a href="#/review" className="btn mt-5">
          Back to Review
        </a>
      </section>
    )

  const answer = (ok: boolean) => {
    save(answerMistake(mistake, ok, today))
    if (ok) setRight(right + 1)
    setShown(false)
    setAt(at + 1)
  }

  return (
    <section className="panel max-w-2xl space-y-5 p-5" aria-label="Mistake quiz">
      <div className="flex items-center justify-between gap-4 text-sm text-muted">
        <span>
          {at + 1} of {ids.length}, {topicName(mistake)}
        </span>
        <a href="#/review" className="btn px-3">
          Stop quiz
        </a>
      </div>
      <p className="text-xl font-medium wrap-break-word whitespace-pre-wrap" aria-live="polite">
        {mistake.question}
      </p>
      {shown ? (
        <>
          <Answer mistake={mistake} />
          <div className="flex flex-wrap gap-2">
            <button className="btn min-h-11" autoFocus onClick={() => answer(true)}>
              <CircleCheck size={17} className="text-green" aria-hidden />I got it right
            </button>
            <button className="btn min-h-11" onClick={() => answer(false)}>
              <TriangleAlert size={17} className="text-red" aria-hidden />
              Still wrong
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-muted">Answer it in your head or on paper first.</p>
          <button className="btn btn-primary min-h-11" autoFocus onClick={() => setShown(true)}>
            <Eye size={17} aria-hidden />
            Show the correction
          </button>
        </>
      )}
    </section>
  )
}
