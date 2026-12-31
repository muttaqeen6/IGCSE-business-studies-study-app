import { CalendarOff, Download, Moon, Sun, X } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { PlanWarning } from '../components/tasks'
import { addDays, countStudyDays, formatDate, isISODate } from '../lib/dates'
import { useToday } from '../lib/hooks'
import { BACKUP_PREFIX, type Settings } from '../lib/state'
import { update, useAppState } from '../lib/store'
import { PHASE_LABEL } from '../lib/tasks'
import { usePlan } from '../lib/usePlan'

const save = (patch: Partial<Settings>) =>
  update((s) => ({ ...s, settings: { ...s.settings, ...patch } }))

/** Keeps what is typed, and saves it only once it is valid. */
function CheckedField({
  label,
  type,
  value,
  check,
  onSave,
}: {
  label: string
  type: 'date' | 'number'
  value: string
  check: (v: string) => string | null
  onSave: (v: string) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const error = draft === null ? null : check(draft)
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-muted">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={draft ?? value}
        aria-invalid={error !== null}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => {
          const v = e.target.value
          if (check(v) === null) {
            onSave(v)
            setDraft(null)
          } else setDraft(v)
        }}
        className="field w-full aria-invalid:border-red"
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red">
          {error} Not saved.
        </p>
      )}
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel space-y-4 p-4">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  )
}

// Monday first. The numbers match Date.getDay().
const DAYS = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [0, 'Sun'],
] as const

function BusyDays() {
  const { busyDays, settings } = useAppState()
  const today = useToday()
  const [date, setDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const coming = busyDays.filter((d) => d >= today).sort()

  const add = () => {
    if (!isISODate(date)) return setError('Choose a date.')
    if (date < today) return setError('That day has passed.')
    if (date > settings.paper2Date) return setError('That is after Paper 2.')
    if (busyDays.includes(date)) return setError('Already on the list.')
    update((s) => ({ ...s, busyDays: [...s.busyDays, date] }))
    setDate('')
    setError(null)
  }

  return (
    <Panel title="Busy days">
      <p className="text-muted">No study is planned on these days. The work moves to other days.</p>
      <form
        noValidate
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <label className="text-sm text-muted">
          Date
          <input
            type="date"
            value={date}
            min={today}
            max={settings.paper2Date}
            onChange={(e) => setDate(e.target.value)}
            className="field mt-1 block"
          />
        </label>
        <button className="btn">
          <CalendarOff size={16} aria-hidden />
          Add busy day
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      {coming.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {coming.map((d) => (
            <li key={d}>
              <button
                className="btn px-3"
                aria-label={`Remove busy day ${formatDate(d)}`}
                onClick={() => update((s) => ({ ...s, busyDays: s.busyDays.filter((x) => x !== d) }))}
              >
                {formatDate(d)}
                <X size={15} className="text-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Phases() {
  const { phases } = usePlan(useToday())
  return (
    <ol className="divide-y">
      {phases.map((p) => (
        <li key={p.phase} className="flex flex-wrap justify-between gap-x-4 py-2">
          <span>{PHASE_LABEL[p.phase]}</span>
          <span className="text-sm text-muted">
            {p.start < p.end
              ? `${formatDate(p.start)} to ${formatDate(addDays(p.end, -1))}`
              : 'No days available'}
          </span>
        </li>
      ))}
    </ol>
  )
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function DamagedCopies() {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(BACKUP_PREFIX))
  if (!keys.length) return null
  return (
    <Panel title="Data">
      <p className="text-muted">
        These are the originals of saved data that could not be fully read. Nothing was thrown away.
      </p>
      <ul className="space-y-2">
        {keys.map((k) => {
          const time = Number(k.slice(BACKUP_PREFIX.length))
          return (
            <li key={k} className="flex flex-wrap items-center justify-between gap-3">
              <span>Copy from {new Date(time).toLocaleString('en-GB')}</span>
              <button
                className="btn"
                onClick={() => download(`business-hq-damaged-${time}.txt`, localStorage.getItem(k) ?? '')}
              >
                <Download size={16} aria-hidden />
                Download
              </button>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

export function SettingsScreen() {
  const { settings } = useAppState()
  const { startDate, paper1Date, paper2Date, studyDays, dailyMinutes, theme } = settings
  const plan = usePlan(useToday())
  const days = countStudyDays(startDate, paper1Date, studyDays)
  const date = (rule: (v: string) => string | null) => (v: string) =>
    isISODate(v) ? rule(v) : 'Enter a full date.'

  return (
    <div className="max-w-2xl space-y-4">
      <PlanWarning plan={plan} />
      <Panel title="Dates">
        <div className="grid gap-4 sm:grid-cols-3">
          <CheckedField
            label="Start date"
            type="date"
            value={startDate}
            check={date((v) =>
              v < '2026-01-01'
                ? 'Choose a date from 2026 onwards.'
                : v >= paper1Date
                  ? 'Must be before Paper 1.'
                  : null,
            )}
            onSave={(v) => save({ startDate: v })}
          />
          <CheckedField
            label="Paper 1"
            type="date"
            value={paper1Date}
            check={date((v) =>
              v <= startDate
                ? 'Must be after the start date.'
                : v > paper2Date
                  ? 'Must not be after Paper 2.'
                  : null,
            )}
            onSave={(v) => save({ paper1Date: v })}
          />
          <CheckedField
            label="Paper 2"
            type="date"
            value={paper2Date}
            check={date((v) =>
              v < paper1Date ? 'Must not be before Paper 1.' : v > '2030-12-31' ? 'Too far away.' : null,
            )}
            onSave={(v) => save({ paper2Date: v })}
          />
        </div>
        <Phases />
      </Panel>

      <Panel title="Study time">
        <fieldset>
          <legend className="mb-1 text-sm text-muted">Study days. Any day left off is a rest day.</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DAYS.map(([n, label]) => {
              const on = studyDays.includes(n)
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  disabled={on && studyDays.length === 1}
                  onClick={() =>
                    save({ studyDays: on ? studyDays.filter((d) => d !== n) : [...studyDays, n].sort() })
                  }
                  className="min-h-11 rounded-md border text-muted transition-colors hover:bg-raised aria-pressed:border-text aria-pressed:bg-raised aria-pressed:text-text"
                >
                  {label}
                  <span className="block text-xs">{on ? 'Study' : 'Rest'}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="max-w-48">
          <CheckedField
            label="Minutes a day"
            type="number"
            value={String(dailyMinutes)}
            check={(v) =>
              /^\d+$/.test(v) && Number(v) >= 45 && Number(v) <= 720 ? null : 'Enter 45 to 720.'
            }
            onSave={(v) => save({ dailyMinutes: Number(v) })}
          />
        </div>
        <p className="text-sm text-muted" role="status">
          {days} study days before Paper 1, about {Math.round((days * dailyMinutes) / 60)} hours in total.
        </p>
      </Panel>

      <BusyDays />

      <Panel title="Theme">
        <div className="flex gap-2">
          {(
            [
              ['dark', 'Dark', Moon],
              ['light', 'Light', Sun],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={theme === id}
              onClick={() => save({ theme: id })}
              className="btn text-muted aria-pressed:border-text aria-pressed:bg-raised aria-pressed:text-text"
            >
              <Icon size={16} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </Panel>

      <DamagedCopies />
    </div>
  )
}
