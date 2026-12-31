import {
  CalendarCheck,
  LayoutGrid,
  PenLine,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { SearchDialog } from './components/SearchDialog'
import { useRoute, useToday, type Screen } from './lib/hooks'
import { syncPlan } from './lib/scheduler'
import type { LoadProblem } from './lib/state'
import { dismissProblem, update, useSnapshot } from './lib/store'
import { getPlan } from './lib/usePlan'
import { Practice } from './screens/Practice'
import { Review } from './screens/Review'
import { SessionBar, SessionScreen } from './screens/SessionScreen'
import { SettingsScreen } from './screens/Settings'
import { Syllabus } from './screens/Syllabus'
import { Today } from './screens/Today'

const NAV: Record<Screen, { label: string; icon: LucideIcon; view: (p?: string) => ReactElement }> = {
  today: { label: 'Today', icon: CalendarCheck, view: () => <Today /> },
  syllabus: { label: 'Syllabus', icon: LayoutGrid, view: (p) => <Syllabus selected={p} /> },
  practice: { label: 'Practice', icon: PenLine, view: () => <Practice /> },
  review: { label: 'Review', icon: RotateCcw, view: (p) => <Review view={p} /> },
  settings: { label: 'Settings', icon: SettingsIcon, view: () => <SettingsScreen /> },
}
const isMac = navigator.userAgent.includes('Mac')

const PROBLEMS: Record<Exclude<LoadProblem, null>, string> = {
  unreadable:
    'Your saved data could not be read, so the app started fresh. The original is kept in Settings, under Data.',
  partial:
    'Some saved entries were damaged and left out. Everything else is safe. The original is kept in Settings, under Data.',
  newer:
    'This data was saved by a newer version of Business HQ. It is untouched, and changes made here will not be saved.',
  blocked:
    'Your saved data is damaged and there is no room to keep a copy. It is untouched, and changes made here will not be saved.',
}

function Problems() {
  const { problem, saveFailed } = useSnapshot()
  const readOnly = problem === 'newer' || problem === 'blocked'
  const text = problem
    ? PROBLEMS[problem]
    : saveFailed
      ? 'Your last change could not be saved. Browser storage may be full or turned off.'
      : null
  if (!text) return null
  return (
    <div role="alert" className="mb-6 flex items-start gap-3 rounded-md border border-amber/60 bg-amber/10 p-4">
      <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber" aria-hidden />
      <p className="flex-1">{text}</p>
      {problem && !readOnly && (
        <button className="btn" onClick={dismissProblem}>
          Dismiss
        </button>
      )}
    </div>
  )
}

export default function App() {
  const { screen, param, session } = useRoute()
  const { state } = useSnapshot()
  const { theme } = state.settings
  const today = useToday()
  const [searching, setSearching] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  // Remembers the plan as shown, and notices missed tasks when a new day starts.
  useEffect(() => {
    update((s) => syncPlan(s, getPlan(s, today), today))
  }, [state, today])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    if (session) return
    document.title = `${NAV[screen].label} | Business HQ`
    // Moving focus tells screen readers that the page changed.
    if (!firstRender.current) {
      if (!window.location.hash.startsWith('#/syllabus/')) window.scrollTo(0, 0)
      heading.current?.focus({ preventScroll: true })
    }
    firstRender.current = false
  }, [screen, session])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (window.location.hash === '#/session') return
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearching((s) => !s)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (session)
    return (
      <>
        <div className="mx-auto max-w-2xl px-4 pt-3 empty:hidden">
          <Problems />
        </div>
        <SessionScreen />
      </>
    )

  return (
    <div className="md:flex">
      <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col gap-6 border-r p-3 md:flex">
        <p className="px-3 pt-2 font-semibold">Business HQ</p>
        <button className="btn w-full justify-start px-3 text-muted" onClick={() => setSearching(true)}>
          <Search size={16} aria-hidden />
          Search
          <kbd className="ml-auto font-sans text-xs">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <nav aria-label="Main">
          <ul className="space-y-1">
            {Object.entries(NAV).map(([id, { label, icon: Icon }]) => (
              <li key={id}>
                <a
                  href={`#/${id}`}
                  aria-current={id === screen ? 'page' : undefined}
                  className="flex h-9 items-center gap-3 rounded-md px-3 text-muted transition-colors hover:bg-surface hover:text-text aria-[current]:bg-raised aria-[current]:font-medium aria-[current]:text-text"
                >
                  <Icon size={17} aria-hidden />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-4 pt-3 pb-[calc(88px+env(safe-area-inset-bottom))] md:px-8 md:py-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-4 flex items-center justify-between md:mb-6">
            <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold tracking-tight md:text-2xl">
              {NAV[screen].label}
            </h1>
            <button
              className="grid size-11 place-items-center rounded-md text-muted md:hidden"
              aria-label="Search"
              onClick={() => setSearching(true)}
            >
              <Search size={20} aria-hidden />
            </button>
          </div>
          <Problems />
          <SessionBar />
          {NAV[screen].view(param)}
        </div>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-5">
          {Object.entries(NAV).map(([id, { label, icon: Icon }]) => (
            <li key={id}>
              <a
                href={`#/${id}`}
                aria-current={id === screen ? 'page' : undefined}
                className="flex h-14 flex-col items-center justify-center gap-1 text-xs text-muted -outline-offset-2 aria-[current]:font-medium aria-[current]:text-text"
              >
                <Icon size={20} aria-hidden />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {searching && <SearchDialog onClose={() => setSearching(false)} />}
    </div>
  )
}
