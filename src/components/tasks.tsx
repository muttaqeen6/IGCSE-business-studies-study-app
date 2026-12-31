import { Check, ChevronRight, Clock, Play, TriangleAlert, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { formatDate, toISO } from '../lib/dates'
import { finishTask, undoTask } from '../lib/progress'
import type { Plan, PlanItem } from '../lib/scheduler'
import { update, useAppState } from '../lib/store'
import type { Task } from '../lib/tasks'
import { openSession } from '../lib/useSession'
import { ResultForm } from './ResultForm'

export const finish = (item: { task: Task; minutes: number }) =>
  update((s) => finishTask(s, item.task, item.minutes, toISO(new Date())))
export const undo = (task: Task) => update((s) => undoTask(s, task))

export function StartButton({ item, primary = false }: { item: PlanItem; primary?: boolean }) {
  const { session } = useAppState()
  return (
    <button
      className={primary ? 'btn btn-primary min-h-12 px-6 text-base max-md:w-full' : 'btn'}
      onClick={() => openSession(item)}
    >
      <Play size={17} aria-hidden />
      {session?.taskId === item.task.id ? 'Resume session' : 'Start session'}
    </button>
  )
}

export function Minutes({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-muted">
      <Clock size={14} aria-hidden />
      {value} min
    </span>
  )
}

export function TaskDetails({ task }: { task: Task }) {
  const rows: [string, string][] = [
    ['Goal', task.goal],
    ['Use', task.resource],
    ['Read or watch', task.method],
    ['Notes to make', task.notes],
    ['Recall', task.recall],
    ['Question type', task.questions],
  ]
  return (
    <div className="space-y-4">
      <dl className="space-y-2">
        {rows.map(([label, text]) => (
          <div key={label} className="gap-4 sm:flex">
            <dt className="shrink-0 text-sm text-muted sm:w-28 sm:leading-6">{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
        {task.covers.length > 0 && (
          <div className="gap-4 sm:flex">
            <dt className="shrink-0 text-sm text-muted sm:w-28 sm:leading-6">Covers</dt>
            <dd>{task.covers.join('; ')}</dd>
          </div>
        )}
      </dl>
      {task.subtopicId && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-t pt-4">
          {task.kind !== 'learn' && <ResultForm subtopicId={task.subtopicId} />}
          <a href={`#/syllabus/${task.subtopicId}`} className="btn">
            Open {task.subtopicId} checklist
          </a>
        </div>
      )}
    </div>
  )
}

/** A task that opens to show its details, with a button to finish it. */
export function TaskRow({ item, note }: { item: PlanItem; note?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const { task, minutes } = item
  return (
    <li className="border-t">
      <div className="flex items-center gap-1 pr-2">
        <button
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-13 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left -outline-offset-2 transition-colors hover:bg-raised"
        >
          <ChevronRight
            size={16}
            className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`}
            aria-hidden
          />
          <span className="min-w-0 flex-1">
            <span className="block">{task.title}</span>
            <span className="flex flex-wrap gap-x-3 text-sm text-muted">
              {task.ref}
              {note ?? <Minutes value={minutes} />}
            </span>
          </span>
        </button>
        <button
          onClick={() => finish(item)}
          aria-label={`Mark done: ${task.title}`}
          title="Mark done"
          className="grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-raised hover:text-green"
        >
          <span className="grid size-6 place-items-center rounded-full border border-current">
            <Check size={14} aria-hidden />
          </span>
        </button>
      </div>
      {open && (
        <div className="space-y-4 px-4 pt-2 pb-4">
          <StartButton item={item} />
          <TaskDetails task={task} />
        </div>
      )}
    </li>
  )
}

export function DoneRow({ task, minutes }: { task: Task; minutes: number }) {
  return (
    <li className="flex min-h-12 items-center gap-3 border-t py-1 pr-2 pl-4">
      <Check size={16} className="shrink-0 text-green" aria-hidden />
      <span className="min-w-0 flex-1 text-muted">{task.title}</span>
      <Minutes value={minutes} />
      <button className="btn border-transparent px-3 text-muted" onClick={() => undo(task)}>
        <Undo2 size={15} aria-hidden />
        Undo<span className="sr-only">: {task.title}</span>
      </button>
    </li>
  )
}

export function PlanWarning({ plan }: { plan: Plan }) {
  if (plan.scale === 1 && !plan.cut.length) return null
  const n = plan.cut.length
  return (
    <div className="rounded-md border border-amber/60 bg-amber/10 p-4">
      <p className="flex items-start gap-3">
        <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber" aria-hidden />
        <span>
          <strong className="font-semibold">The work does not fit before your exams.</strong>{' '}
          {plan.scale < 1 && `Study tasks are shortened to about ${plan.scale * 100}% of their length. `}
          {n > 0 && `${n} ${n === 1 ? 'task is' : 'tasks are'} left out. `}
          More minutes, more study days or fewer busy days in{' '}
          <a href="#/settings" className="underline underline-offset-2">
            Settings
          </a>{' '}
          would help.
        </span>
      </p>
      {n > 0 && (
        <details className="mt-3 pl-[30px]">
          <summary className="flex min-h-11 items-center font-medium md:min-h-9">
            Show what is left out
          </summary>
          <ul className="max-h-72 overflow-y-auto">
            {plan.cut.map(({ task, reason }) => (
              <li key={task.id} className="py-1">
                {task.title} <span className="text-sm text-muted">{reason}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

export const dayLabel = (date: string) => formatDate(date).replace(/ \d{4}$/, '')
