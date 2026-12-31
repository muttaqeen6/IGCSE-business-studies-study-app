import { Plus, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { formatDate, toISO } from '../lib/dates'
import { accuracy } from '../lib/progress'
import { update, useAppState } from '../lib/store'

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

/** Records marks from real practice. These results decide mastery. */
export function ResultForm({ subtopicId, history = false }: { subtopicId: string; history?: boolean }) {
  const { attempts } = useAppState()
  const id = useId()
  const [marks, setMarks] = useState('')
  const [outOf, setOutOf] = useState('')
  const [error, setError] = useState<string | null>(null)
  const own = attempts
    .filter((a) => a.subtopicId === subtopicId)
    .sort((a, b) => b.date.localeCompare(a.date))
  const current = accuracy(attempts, subtopicId)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const got = Number(marks)
    const total = Number(outOf)
    if (!marks.trim() || !outOf.trim() || !(total > 0) || !(got >= 0))
      return setError('Enter your marks and the total.')
    if (got > total) return setError('Your marks cannot be more than the total.')
    update((s) => ({
      ...s,
      attempts: [
        ...s.attempts,
        { id: newId(), subtopicId, date: toISO(new Date()), marks: got, outOf: total },
      ],
    }))
    setMarks('')
    setOutOf('')
    setError(null)
  }

  return (
    <div>
      <form onSubmit={submit} noValidate aria-label="Add a practice result" className="flex flex-wrap items-end gap-2">
        {(
          [
            ['Marks', marks, setMarks],
            ['Out of', outOf, setOutOf],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label} className="text-sm text-muted">
            {label}
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={value}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(e) => set(e.target.value)}
              className="field mt-1 block w-24"
            />
          </label>
        ))}
        <button className="btn">
          <Plus size={16} aria-hidden />
          Add result
        </button>
      </form>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red">
          {error}
        </p>
      )}
      {current !== null && (
        <p className="mt-2 text-sm text-muted" role="status">
          {Math.round(current)}% over your latest {Math.min(3, own.length)}{' '}
          {own.length === 1 ? 'result' : 'results'}
        </p>
      )}
      {history && own.length > 0 && (
        <ul className="mt-2 max-w-md">
          {own.map((a) => (
            <li key={a.id} className="flex items-center gap-4 border-t">
              <span className="flex-1 text-sm text-muted">{formatDate(a.date)}</span>
              <span>
                {a.marks}/{a.outOf}
              </span>
              <button
                aria-label={`Delete result ${a.marks} out of ${a.outOf} from ${formatDate(a.date)}`}
                className="grid size-11 place-items-center rounded-md text-muted transition-colors hover:text-red md:size-9"
                onClick={() =>
                  update((s) => ({ ...s, attempts: s.attempts.filter((x) => x.id !== a.id) }))
                }
              >
                <Trash2 size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
