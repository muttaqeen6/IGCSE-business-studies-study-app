import { Check, Flame, History, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import {
  dayLabel,
  DoneRow,
  finish,
  Minutes,
  PlanWarning,
  StartButton,
  TaskDetails,
  TaskRow,
} from '../components/tasks'
import { SUBTOPICS } from '../data/syllabus'
import { daysBetween, formatDate, type ISODate } from '../lib/dates'
import { useToday } from '../lib/hooks'
import { isSettled, mastery, streak, topicProgress } from '../lib/progress'
import { dueReviews } from '../lib/reviews'
import { isStudyDay, type PlanItem } from '../lib/scheduler'
import type { AppState } from '../lib/state'
import { unfinishedMinutes } from '../lib/session'
import { useAppState } from '../lib/store'
import { findTask, reviewTask } from '../lib/tasks'
import { usePlan } from '../lib/usePlan'

const total = (items: { minutes: number }[]) => items.reduce((n, i) => n + i.minutes, 0)
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Countdown({ name, date, today }: { name: string; date: ISODate; today: ISODate }) {
  const days = daysBetween(today, date)
  return (
    <div className="panel p-4">
      <h2 className="text-sm text-muted">{name}</h2>
      <p className="mt-1 text-2xl font-semibold tracking-tight">
        {days < 0 ? 'Finished' : days === 0 ? 'Today' : count(days, 'day')}
      </p>
      <p className="text-sm text-muted">{dayLabel(date)}, PM</p>
    </div>
  )
}

function CurrentTask({ item, label }: { item: PlanItem; label: string }) {
  return (
    <section className="panel p-5" aria-labelledby="current-title">
      <h2 className="text-sm text-muted">{label}</h2>
      <p id="current-title" className="mt-1 text-xl font-semibold tracking-tight md:text-2xl">
        {item.task.title}
      </p>
      <p className="mt-1 mb-4 flex gap-4 text-sm text-muted">
        {item.task.ref}
        <Minutes value={item.minutes} />
      </p>
      <div className="mb-5 flex flex-wrap gap-2">
        <StartButton item={item} primary />
        <button className="btn min-h-12 max-md:w-full" onClick={() => finish(item)}>
          <Check size={17} aria-hidden />
          Mark done
        </button>
      </div>
      <TaskDetails key={item.task.id} task={item.task} />
    </section>
  )
}

function Reviews({ state, items, today }: { state: AppState; items: PlanItem[]; today: ISODate }) {
  const due = dueReviews(state, today)
  return (
    <section className="panel overflow-hidden" aria-labelledby="due-title">
      <h2 id="due-title" className="flex items-center gap-2 p-4 font-semibold">
        <RotateCcw size={16} aria-hidden />
        Due reviews
        {due.length > 0 && <span className="ml-auto text-sm font-normal text-muted">{due.length}</span>}
      </h2>
      {due.length ? (
        <ul>
          {due.map((r) => {
            const task = reviewTask(r.subtopicId, r.stage)
            const late = daysBetween(r.since, today)
            const planned = items.find((i) => i.task.kind === 'review' && i.task.subtopicId === r.subtopicId)
            return (
              <TaskRow
                key={r.subtopicId}
                item={{ task, date: today, minutes: task.minutes }}
                note={
                  <>
                    {late > 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-red">
                        <History size={14} aria-hidden />
                        {count(late, 'day')} overdue
                      </span>
                    ) : (
                      <span>Due today</span>
                    )}
                    {planned && planned.date > today && <span>Planned {dayLabel(planned.date)}</span>}
                  </>
                }
              />
            )
          })}
        </ul>
      ) : (
        <p className="border-t p-4 text-muted">
          Nothing is due. Reviews start the day after you finish a topic.
        </p>
      )}
    </section>
  )
}

function ComingUp({ items }: { items: PlanItem[] }) {
  const [shown, setShown] = useState(5)
  const days = [...Map.groupBy(items, (i) => i.date)]
  if (!days.length) return null
  return (
    <section className="panel overflow-hidden" aria-labelledby="coming-title">
      <h2 id="coming-title" className="p-4 font-semibold">
        Coming up
      </h2>
      {days.slice(0, shown).map(([date, list]) => (
        <details key={date} className="border-t">
          <summary className="flex min-h-12 items-center justify-between gap-4 px-4 -outline-offset-2 transition-colors hover:bg-raised">
            {dayLabel(date)}
            <span className="text-sm text-muted">
              {count(list.length, 'task')}, {total(list)} min
            </span>
          </summary>
          <ul className="px-4 pb-3">
            {list.map((i) => (
              <li key={i.task.id} className="flex justify-between gap-4 py-1 text-muted">
                <span>{i.task.title}</span>
                <Minutes value={i.minutes} />
              </li>
            ))}
          </ul>
        </details>
      ))}
      {days.length > shown && (
        <div className="border-t p-2">
          <button className="btn w-full border-transparent text-muted" onClick={() => setShown(shown + 14)}>
            Show more days
          </button>
        </div>
      )}
    </section>
  )
}

export function Today() {
  const state = useAppState()
  const today = useToday()
  const plan = usePlan(today)
  const { startDate, paper1Date, paper2Date, dailyMinutes } = state.settings

  const todays = plan.items.filter((i) => i.date === today)
  const study = todays.filter((i) => i.task.kind !== 'review')
  const done = Object.entries(state.tasks)
    .filter(([, d]) => d.date === today)
    .flatMap(([id, d]) => {
      const task = findTask(id)
      return task ? [{ task, minutes: d.minutes }] : []
    })
  const spent = total(done) + unfinishedMinutes(state, today)
  const focusTotal = total(state.sessions)
  // Study tasks come first. Once they are done, the next due review takes over.
  const current = study[0] ?? todays[0]
  const later = plan.items.filter((i) => i.date > today)
  // With nothing left today, offer the next planned task so there is always an answer.
  const nextUp = later.find((i) => i.task.kind !== 'review')
  const moved = state.missed.filter((m) => {
    const task = findTask(m.taskId)
    return m.movedOn === today && task && !isSettled(state, task)
  })
  const days = streak(state, today)
  const contentDone = SUBTOPICS.filter(
    (t) => topicProgress(state, t.id).content === 'content-done',
  ).length
  const secure = SUBTOPICS.filter((t) => mastery(state.attempts, t.id) === 'secure').length

  const status =
    today >= paper2Date
      ? today === paper2Date
        ? 'Paper 2 is today. Good luck.'
        : 'Both papers are finished.'
      : today === paper1Date
        ? 'Paper 1 is today. Good luck.'
        : today < startDate
          ? `Your plan starts ${formatDate(startDate)}.`
          : todays.length
            ? `${total(todays)} min left today, ${spent} min done. Your limit is ${dailyMinutes} min.`
            : done.length
              ? `Today is finished: ${spent} min done.`
              : isStudyDay(state, today)
                ? 'Nothing is planned for today.'
                : 'Today is a rest day.'

  return (
    <div className="space-y-4">
      <p className="text-muted">{status}</p>
      <PlanWarning plan={plan} />
      {moved.length > 0 && (
        <p className="panel flex items-start gap-3 p-4" role="status">
          <History size={18} className="mt-0.5 shrink-0 text-amber" aria-hidden />
          {count(moved.length, 'missed task')} moved into the coming days. Your daily limit stays the same.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:grid-rows-[auto_1fr]">
        <div className="space-y-4">
          {current ? (
            <CurrentTask item={current} label="Do this now" />
          ) : (
            nextUp &&
            today !== paper1Date && (
              <CurrentTask
                item={nextUp}
                label={`Next, planned for ${dayLabel(nextUp.date)}`}
              />
            )
          )}
          {study.length > 1 && (
            <section className="panel overflow-hidden" aria-labelledby="then-title">
              <h2 id="then-title" className="p-4 font-semibold">
                Then today
              </h2>
              <ul>
                {study.slice(1).map((i) => (
                  <TaskRow key={i.task.id} item={i} />
                ))}
              </ul>
            </section>
          )}
          {done.length > 0 && (
            <section className="panel overflow-hidden" aria-labelledby="done-title">
              <h2 id="done-title" className="p-4 font-semibold">
                Done today
              </h2>
              <ul>
                {done.map((d) => (
                  <DoneRow key={d.task.id} {...d} />
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-4 lg:row-span-2">
          <div className="grid grid-cols-2 gap-4">
            <Countdown name="Paper 1" date={paper1Date} today={today} />
            <Countdown name="Paper 2" date={paper2Date} today={today} />
          </div>
          <Reviews state={state} items={plan.items} today={today} />
          <section className="panel p-4" aria-labelledby="progress-title">
            <h2 id="progress-title" className="mb-2 font-semibold">
              Progress
            </h2>
            <dl className="space-y-1.5">
              <div className="flex justify-between">
                <dt className="flex items-center gap-2 text-muted">
                  <Flame size={15} aria-hidden />
                  Streak
                </dt>
                <dd>{count(days, 'study day')}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Timed study</dt>
                <dd>
                  {Math.floor(focusTotal / 60)} h {focusTotal % 60} min
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Content done</dt>
                <dd>
                  {contentDone} of {SUBTOPICS.length}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Secure topics</dt>
                <dd>
                  {secure} of {SUBTOPICS.length}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <ComingUp items={later} />
      </div>
    </div>
  )
}
