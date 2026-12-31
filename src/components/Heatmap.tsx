import { SYLLABUS } from '../data/syllabus'
import { mastery, topicProgress } from '../lib/progress'
import { CONTENT_STATUSES } from '../lib/state'
import { useAppState } from '../lib/store'
import { CONTENT, MASTERY } from './status'

export function Heatmap({ selected }: { selected?: string | undefined }) {
  const state = useAppState()
  return (
    <section className="panel p-4" aria-labelledby="heatmap-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="heatmap-title" className="font-semibold">
          Mastery map
        </h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {Object.values(MASTERY).map(({ label, icon: Icon, tone }) => (
            <li key={label} className="flex items-center gap-1.5">
              <Icon size={14} className={tone} aria-hidden />
              {label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-text" aria-hidden />
            Content progress
          </li>
        </ul>
      </div>
      <div className="space-y-3 lg:space-y-1.5">
        {SYLLABUS.map((section) => (
          <div key={section.id} className="lg:flex lg:items-center lg:gap-3">
            <h3 className="mb-1.5 text-sm text-muted lg:mb-0 lg:w-36 lg:shrink-0 lg:leading-tight">
              {section.id}. {section.title}
            </h3>
            <ul className="grid flex-1 grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5 lg:grid-cols-13">
              {section.subtopics.map((t) => {
                const look = MASTERY[mastery(state.attempts, t.id)]
                const { content } = topicProgress(state, t.id)
                const Icon = look.icon
                const label = `${t.id} ${t.title}. ${look.label}. ${CONTENT[content].label}.`
                return (
                  <li key={t.id}>
                    <a
                      href={`#/syllabus/${t.id}`}
                      aria-label={label}
                      aria-current={selected === t.id ? 'true' : undefined}
                      title={label}
                      className={`relative flex h-11 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-md border text-xs transition-colors hover:border-text aria-[current]:border-text ${look.cell}`}
                    >
                      <span>{t.id}</span>
                      <Icon size={12} className={look.tone} aria-hidden />
                      <span
                        className="absolute bottom-0 left-0 h-[3px] bg-text"
                        style={{ width: `${(CONTENT_STATUSES.indexOf(content) / 3) * 100}%` }}
                      />
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
