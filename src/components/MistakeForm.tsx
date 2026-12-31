import { Save } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { SYLLABUS } from '../data/syllabus'
import { toISO } from '../lib/dates'
import type { Mistake } from '../lib/state'
import { update } from '../lib/store'

const TEXT = ['question', 'mistake', 'why', 'correction', 'nextTime'] as const
type Field = (typeof TEXT)[number]
export const MISTAKE_LABEL: Record<Field, string> = {
  question: 'Question',
  mistake: 'What I got wrong',
  why: 'Why it happened',
  correction: 'Correct answer',
  nextTime: 'Next time I will',
}

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

/** Adds a mistake, or edits one. Quick mode asks only for the essentials. */
export function MistakeForm({
  mistake,
  subtopicId = null,
  quick = false,
  onDone,
}: {
  mistake?: Mistake
  subtopicId?: string | null
  quick?: boolean
  onDone?: () => void
}) {
  const id = useId()
  const blank = { question: '', mistake: '', why: '', correction: '', nextTime: '' }
  const [text, setText] = useState<Record<Field, string>>(mistake ?? blank)
  const [topic, setTopic] = useState(mistake ? mistake.subtopicId : subtopicId)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean = Object.fromEntries(TEXT.map((f) => [f, text[f].trim()])) as Record<Field, string>
    if (!clean.question || !clean.mistake)
      return setMessage({ error: true, text: 'Fill in the question and what you got wrong.' })
    update((s) => ({
      ...s,
      mistakes: mistake
        ? s.mistakes.map((m) => (m.id === mistake.id ? { ...m, ...clean, subtopicId: topic } : m))
        : [
            ...s.mistakes,
            {
              ...clean,
              id: newId(),
              date: toISO(new Date()),
              subtopicId: topic,
              status: 'needs-review',
              lastRightOn: null,
            },
          ],
    }))
    if (!mistake) setText(blank)
    setMessage({ error: false, text: 'Mistake saved. You will find it on the Review screen.' })
    onDone?.()
  }

  const area = (f: Field) => (
    <label key={f} className="block text-sm text-muted">
      {MISTAKE_LABEL[f]}
      <textarea
        rows={2}
        value={text[f]}
        onChange={(e) => {
          setText({ ...text, [f]: e.target.value })
          setMessage(null)
        }}
        className="field mt-1 block field-sizing-content w-full py-2"
      />
    </label>
  )

  return (
    <form noValidate onSubmit={submit} className="space-y-3" aria-label={mistake ? 'Edit mistake' : 'Add a mistake'}>
      {area('question')}
      {area('mistake')}
      {quick ? (
        <details>
          <summary className="flex min-h-11 items-center text-sm text-muted">
            Add the reason and correction now, or later in Review
          </summary>
          <div className="space-y-3">{TEXT.slice(2).map(area)}</div>
        </details>
      ) : (
        TEXT.slice(2).map(area)
      )}
      <label htmlFor={id} className="block text-sm text-muted">
        Topic
      </label>
      <select
        id={id}
        value={topic ?? ''}
        onChange={(e) => setTopic(e.target.value || null)}
        className="field -mt-2 block w-full"
      >
        <option value="">No single topic</option>
        {SYLLABUS.map((s) => (
          <optgroup key={s.id} label={`${s.id}. ${s.title}`}>
            {s.subtopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} {t.title}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn">
          <Save size={16} aria-hidden />
          Save mistake
        </button>
        {mistake && (
          <button type="button" className="btn text-muted" onClick={onDone}>
            Cancel
          </button>
        )}
        {message && (
          <p role={message.error ? 'alert' : 'status'} className={`text-sm ${message.error ? 'text-red' : 'text-green'}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  )
}
