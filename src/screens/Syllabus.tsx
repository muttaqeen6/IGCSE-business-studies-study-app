import { ChevronRight, Info } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Heatmap } from '../components/Heatmap'
import { PinButton } from '../components/PinButton'
import { ResultForm } from '../components/ResultForm'
import { Bar, CONTENT, MASTERY, Status } from '../components/status'
import { SUBTOPIC_BY_ID, SYLLABUS, type Subtopic } from '../data/syllabus'
import { formatDate, toISO } from '../lib/dates'
import { countDone, mastery, setContent, togglePoint, topicProgress } from '../lib/progress'
import { CONTENT_STATUSES } from '../lib/state'
import { update, useAppState } from '../lib/store'

function TopicDetail({ topic }: { topic: Subtopic }) {
  const state = useAppState()
  const { content, contentDoneOn, checked } = topicProgress(state, topic.id)
  return (
    <div className="space-y-5 px-4 pt-1 pb-5 md:pl-11">
      <fieldset>
        <legend className="mb-2 text-sm text-muted">Content status</legend>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          {CONTENT_STATUSES.map((s) => {
            const { icon: Icon, label, tone } = CONTENT[s]
            return (
              <label
                key={s}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm text-muted transition-colors hover:bg-raised has-checked:border-text has-checked:bg-raised has-checked:text-text has-focus-visible:outline-2 has-focus-visible:outline-offset-2 md:min-h-9"
              >
                <input
                  type="radio"
                  name={`content-${topic.id}`}
                  className="sr-only"
                  checked={content === s}
                  onChange={() => update((st) => setContent(st, topic.id, s, toISO(new Date())))}
                />
                <Icon size={15} className={tone} aria-hidden />
                {label}
              </label>
            )
          })}
        </div>
        {contentDoneOn && (
          <p className="mt-2 text-sm text-muted">Content done on {formatDate(contentDoneOn)}</p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm text-muted">
          Checklist, {topic.points.filter((p) => checked.includes(p.id)).length} of {topic.points.length}
        </legend>
        <div className="grid gap-x-6 sm:grid-cols-2">
          {topic.points.map((p) => (
            <label
              key={p.id}
              className="-mx-2 flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 transition-colors hover:bg-raised md:min-h-9"
            >
              <input
                type="checkbox"
                className="size-[18px] shrink-0 accent-green"
                checked={checked.includes(p.id)}
                onChange={() => update((st) => togglePoint(st, topic.id, p.id))}
              />
              {p.text}
            </label>
          ))}
        </div>
      </fieldset>

      <section>
        <h3 className="mb-2 text-sm text-muted">Practice results. These decide mastery.</h3>
        <ResultForm subtopicId={topic.id} history />
      </section>

      <PinButton id={topic.id} title={topic.title} />

      {topic.note && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Info size={15} aria-hidden />
          {topic.note}
        </p>
      )}
    </div>
  )
}

function TopicRow({ topic, open }: { topic: Subtopic; open: boolean }) {
  const state = useAppState()
  const row = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    if (!open || !row.current) return
    const { top } = row.current.getBoundingClientRect()
    if (top < 0 || top > window.innerHeight * 0.6) row.current.scrollIntoView({ block: 'start' })
  }, [open])

  return (
    <li className="border-t">
      <a
        ref={row}
        href={open ? '#/syllabus' : `#/syllabus/${topic.id}`}
        aria-expanded={open}
        className="flex min-h-12 scroll-mt-4 items-center gap-3 px-4 py-2 transition-colors hover:bg-raised"
      >
        <ChevronRight
          size={16}
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`}
          aria-hidden
        />
        <span className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-0.5">
          <span className="min-w-48 flex-1">
            <span className="mr-2 text-muted">{topic.id}</span>
            {topic.title}
          </span>
          <span className="flex gap-4 md:w-60">
            <span className="md:w-32">
              <Status look={CONTENT[topicProgress(state, topic.id).content]} />
            </span>
            <Status look={MASTERY[mastery(state.attempts, topic.id)]} />
          </span>
        </span>
      </a>
      {open && <TopicDetail topic={topic} />}
    </li>
  )
}

export function Syllabus({ selected }: { selected?: string | undefined }) {
  const state = useAppState()
  const topic = selected ? SUBTOPIC_BY_ID.get(selected) : undefined
  const sectionId = topic?.sectionId
  const [openSections, setOpenSections] = useState(() => new Set([sectionId ?? '1']))
  const [lastSelected, setLastSelected] = useState(selected)

  // Opening a topic from the map or search also opens its section.
  if (selected !== lastSelected) {
    setLastSelected(selected)
    if (sectionId) setOpenSections(new Set([...openSections, sectionId]))
  }

  const toggle = (id: string) => {
    const next = new Set(openSections)
    if (!next.delete(id)) next.add(id)
    setOpenSections(next)
  }

  return (
    <div className="space-y-4">
      <Heatmap selected={topic?.id} />
      {SYLLABUS.map((s) => {
        const done = countDone(state, s)
        const open = openSections.has(s.id)
        return (
          <section key={s.id} className="panel overflow-hidden">
            <h2>
              <button
                aria-expanded={open}
                onClick={() => toggle(s.id)}
                className="flex min-h-14 w-full items-center gap-3 px-4 text-left -outline-offset-2 transition-colors hover:bg-raised"
              >
                <ChevronRight
                  size={16}
                  className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`}
                  aria-hidden
                />
                <span className="flex-1 font-semibold">
                  {s.id}. {s.title}
                </span>
                <span className="w-24 shrink-0 text-right text-sm text-muted">
                  {done} of {s.subtopics.length} done
                  <span className="mt-1 block">
                    <Bar value={done} max={s.subtopics.length} />
                  </span>
                </span>
              </button>
            </h2>
            {open && (
              <ul>
                {s.subtopics.map((t) => (
                  <TopicRow key={t.id} topic={t} open={t.id === topic?.id} />
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
