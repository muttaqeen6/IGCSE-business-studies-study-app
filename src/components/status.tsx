import {
  BookOpen,
  Circle,
  CircleCheck,
  CircleDashed,
  NotebookPen,
  ShieldCheck,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { Mastery } from '../lib/progress'
import type { ContentStatus } from '../lib/state'

interface Look {
  label: string
  icon: LucideIcon
  tone: string
}

export const CONTENT: Record<ContentStatus, Look> = {
  'not-started': { label: 'Not started', icon: Circle, tone: 'text-muted' },
  learning: { label: 'Learning', icon: BookOpen, tone: 'text-amber' },
  'notes-done': { label: 'Notes done', icon: NotebookPen, tone: 'text-amber' },
  'content-done': { label: 'Content done', icon: CircleCheck, tone: 'text-green' },
}

export const MASTERY: Record<Mastery, Look & { cell: string }> = {
  'not-tested': {
    label: 'Not tested',
    icon: CircleDashed,
    tone: 'text-muted',
    cell: 'bg-raised border-line',
  },
  weak: {
    label: 'Weak',
    icon: TriangleAlert,
    tone: 'text-red',
    cell: 'bg-red/20 border-red/60',
  },
  developing: {
    label: 'Developing',
    icon: TrendingUp,
    tone: 'text-amber',
    cell: 'bg-amber/20 border-amber/60',
  },
  secure: {
    label: 'Secure',
    icon: ShieldCheck,
    tone: 'text-green',
    cell: 'bg-green/20 border-green/60',
  },
}

export function Status({ look }: { look: Look }) {
  const Icon = look.icon
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm whitespace-nowrap ${look.tone}`}>
      <Icon size={15} aria-hidden />
      {look.label}
    </span>
  )
}

export function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1 overflow-hidden rounded-full bg-raised" aria-hidden>
      <div className="h-full bg-green" style={{ width: `${(value / max) * 100}%` }} />
    </div>
  )
}
