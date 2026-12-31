import { ArrowLeft, Check, Coffee, Pause, Play, SkipForward, Square } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MistakeForm } from '../components/MistakeForm'
import { ResultForm } from '../components/ResultForm'
import { dayLabel, Minutes } from '../components/tasks'
import { toISO } from '../lib/dates'
import { go } from '../lib/hooks'
import { pendingStages } from '../lib/reviews'
import {
  finishSession,
  focusMs,
  formatClock,
  newBlock,
  remainingMs,
  STEPS,
  stepsFor,
  stepText,
  stopSession,
  togglePause,
} from '../lib/session'
import type { Session, Timer } from '../lib/state'
import { getState, update, useAppState } from '../lib/store'
import { findTask, type Task } from '../lib/tasks'
import { getPlan } from '../lib/usePlan'
import { openSession, useClock } from '../lib/useSession'

const change = (fn: (s: Session) => Session) =>
  update((st) => (st.session ? { ...st, session: fn(st.session) } : st))
const pause = () => change((s) => togglePause(s, Date.now()))

function TimerPicker({ session }: { session: Session }) {
  const presets: Timer[] = [
    { focus: 25, break: 5 },
    { focus: 50, break: 10 },
  ]
  const matches = (t: Timer) => t.focus === session.focus && t.break === session.break
  const [custom, setCustom] = useState(!presets.some(matches))
  const [focus, setFocus] = useState(String(session.focus))
  const [rest, setRest] = useState(String(session.break))
  const [error, setError] = useState(false)

  const choose = (timer: Timer) =>
    update((st) =>
      st.session ? { ...st, timer, session: newBlock(st.session, Date.now(), timer) } : st,
    )
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const timer = { focus: Number(focus), break: Number(rest) }
    const valid =
      Number.isInteger(timer.focus) && timer.focus >= 1 && timer.focus <= 180 &&
      Number.isInteger(timer.break) && timer.break >= 1 && timer.break <= 60
    setError(!valid)
    if (valid) choose(timer)
  }
  const style = 'btn px-3 text-muted aria-pressed:border-text aria-pressed:bg-raised aria-pressed:text-text'

  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Timer length">
        {presets.map((t) => (
          <button
            key={t.focus}
            className={style}
            aria-pressed={!custom && matches(t)}
            onClick={() => {
              setCustom(false)
              if (!matches(t)) choose(t)
            }}
          >
            {t.focus}/{t.break}
          </button>
        ))}
        <button className={style} aria-pressed={custom} onClick={() => setCustom(true)}>
          Custom
        </button>
      </div>
      {custom && (
        <form noValidate onSubmit={submit} className="mt-3 flex flex-wrap items-end justify-center gap-2">
          {(
            [
              ['Focus minutes', focus, setFocus],
              ['Break minutes', rest, setRest],
            ] as const
          ).map(([label, value, set]) => (
            <label key={label} className="text-left text-sm text-muted">
              {label}
              <input
                type="number"
                inputMode="numeric"
                value={value}
                onChange={(e) => set(e.target.value)}
                className="field mt-1 block w-28"
              />
            </label>
          ))}
          <button className="btn">Set</button>
          {error && (
            <p role="alert" className="w-full text-sm text-red">
              Focus can be 1 to 180 minutes and a break 1 to 60.
            </p>
          )}
        </form>
      )}
    </div>
  )
}

function Clock({ session, now }: { session: Session; now: number }) {
  const running = session.startedAt !== null
  const resting = session.phase === 'break'
  const done = Math.floor(focusMs(session, now) / 60_000)
  return (
    <section className="py-4 text-center" aria-label="Timer">
      <p className="flex items-center justify-center gap-2 text-muted">
        {resting ? <Coffee size={16} aria-hidden /> : null}
        {resting ? 'Break' : 'Focus'}
        {!running && ', paused'}
      </p>
      <p role="timer" className="my-1 text-7xl font-semibold tracking-tight md:text-8xl">
        {formatClock(remainingMs(session, now))}
      </p>
      <p className="mb-5 text-sm text-muted">{done} min of focus so far</p>
      <div className="mb-4 flex flex-wrap justify-center gap-2">
        <button className="btn min-w-32 md:min-h-11" onClick={pause}>
          {running ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}
          {running ? 'Pause' : 'Resume'}
          <kbd className="font-sans text-xs text-muted max-md:hidden">Space</kbd>
        </button>
        {resting && (
          <button
            className="btn md:min-h-11"
            onClick={() => change((s) => ({ ...newBlock(s, Date.now()), startedAt: Date.now() }))}
          >
            <SkipForward size={17} aria-hidden />
            Skip break
          </button>
        )}
      </div>
      <TimerPicker session={session} />
    </section>
  )
}

function Steps({ task, session }: { task: Task; session: Session }) {
  const steps = stepsFor(task)
  const current = steps.find((s) => !session.steps.includes(s))
  return (
    <section className="panel overflow-hidden" aria-labelledby="steps-title">
      <h2 id="steps-title" className="p-4 font-semibold">
        Steps
      </h2>
      <ol>
        {steps.map((step) => {
          const done = session.steps.includes(step)
          return (
            <li key={step} className="border-t">
              <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 transition-colors hover:bg-raised">
                <input
                  type="checkbox"
                  className="size-[18px] shrink-0 accent-green"
                  checked={done}
                  onChange={() =>
                    change((s) => ({
                      ...s,
                      steps: done ? s.steps.filter((x) => x !== step) : [...s.steps, step],
                    }))
                  }
                />
                <span className={step === current ? 'font-medium' : 'text-muted'}>{STEPS[step]}</span>
              </label>
              {step === current && (
                <div className="space-y-2 px-4 pb-4 pl-[46px]">
                  {stepText(task, step).map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                  {step === 'learn' && task.covers.length > 0 && (
                    <ul className="grid gap-x-6 text-muted sm:grid-cols-2">
                      {task.covers.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

interface Summary {
  title: string
  minutes: number
  finished: boolean
  review: string | null
}

export function SessionScreen() {
  const state = useAppState()
  const now = useClock()
  const [summary, setSummary] = useState<Summary | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const { session } = state
  const task = session ? findTask(session.taskId) : undefined
  const clock = session
    ? `${formatClock(remainingMs(session, now))} ${session.phase === 'break' ? 'Break' : 'Focus'}`
    : 'Session saved'

  useEffect(() => {
    document.title = `${clock} | Business HQ`
  }, [clock])

  useEffect(() => {
    heading.current?.focus()
    window.scrollTo(0, 0)
  }, [session?.taskId, summary])

  useEffect(() => {
    if (!session && !summary) go('today')
  }, [session, summary])

  const active = session !== null
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      // Space keeps its normal job on controls and in text boxes.
      const busy = (e.target as Element).closest?.('input,textarea,select,button,a,summary')
      if (e.code !== 'Space' || e.repeat || busy) return
      e.preventDefault()
      pause()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  const end = (finished: boolean) => {
    const t = Date.now()
    const minutes = session ? Math.round(focusMs(session, t) / 60_000) : 0
    update((s) => (finished ? finishSession(s, t) : stopSession(s, t)))
    const topic = task?.subtopicId
    const review = topic ? pendingStages(getState(), topic)[0] : undefined
    setSummary({
      title: task?.title ?? 'Session',
      minutes,
      finished,
      review: review ? dayLabel(review.due) : null,
    })
  }

  if (!session) {
    if (!summary) return null
    const today = toISO(new Date())
    const next = getPlan(state, today).items.find((i) => i.date === today)
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 ref={heading} tabIndex={-1} className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
          {summary.finished && <Check className="shrink-0 text-green" aria-hidden />}
          {summary.finished ? 'Task done' : 'Session stopped'}
        </h1>
        <p className="mt-2 text-lg">{summary.title}</p>
        <ul className="mt-4 space-y-1 text-muted">
          <li>
            {summary.minutes
              ? `${summary.minutes} min of focus logged.`
              : 'Under a minute, so no time was logged.'}
          </li>
          {!summary.finished && <li>The task stays on your plan.</li>}
          {summary.review && <li>Next review of this topic: {summary.review}.</li>}
        </ul>
        <div className="mt-8 flex flex-wrap gap-2">
          {next && summary.finished && (
            <button
              className="btn btn-primary min-h-11"
              onClick={() => {
                setSummary(null)
                openSession(next)
              }}
            >
              <Play size={17} aria-hidden />
              Start next: {next.task.title}
            </button>
          )}
          <a href="#/today" className="btn min-h-11">
            Back to Today
          </a>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pt-3 pb-12 md:pt-8">
      <a href="#/today" className="btn border-transparent px-2 text-muted">
        <ArrowLeft size={17} aria-hidden />
        Back to Today{session.startedAt !== null && ', timer keeps going'}
      </a>
      <div className="text-center">
        <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold tracking-tight md:text-2xl">
          {task?.title ?? 'Session'}
        </h1>
        <p className="mt-1 flex justify-center gap-4 text-sm text-muted">
          {task?.ref}
          <Minutes value={session.planned} />
        </p>
      </div>
      <Clock session={session} now={now} />
      {task && <Steps task={task} session={session} />}
      {task?.subtopicId && task.kind !== 'learn' && (
        <section className="panel p-4">
          <h2 className="mb-3 font-semibold">Practice result</h2>
          <ResultForm subtopicId={task.subtopicId} />
        </section>
      )}
      <section className="panel p-4">
        <h2 className="mb-3 font-semibold">Log a mistake</h2>
        <MistakeForm key={session.taskId} quick subtopicId={task?.subtopicId ?? null} />
      </section>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button className="btn btn-primary min-h-12 flex-1" onClick={() => end(true)}>
          <Check size={17} aria-hidden />
          Finish task
        </button>
        <button className="btn min-h-12 flex-1" onClick={() => end(false)}>
          <Square size={15} aria-hidden />
          Stop for now
        </button>
      </div>
    </main>
  )
}

/** Shown on other screens while a session is open. */
export function SessionBar() {
  const { session } = useAppState()
  const now = useClock()
  if (!session) return null
  return (
    <a href="#/session" className="panel mb-4 flex min-h-12 items-center gap-3 px-4 transition-colors hover:bg-raised">
      <span className="font-semibold">{formatClock(remainingMs(session, now))}</span>
      <span className="min-w-0 flex-1 truncate text-muted">
        {session.phase === 'break' ? 'Break' : 'Focus'}
        {session.startedAt === null && ', paused'}: {findTask(session.taskId)?.title}
      </span>
      <span className="font-medium">Return</span>
    </a>
  )
}
