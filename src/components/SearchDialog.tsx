import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { go, SCREENS } from '../lib/hooks'
import { searchSyllabus } from '../lib/search'

interface Result {
  path: string
  title: string
  detail: string
}

function results(query: string): Result[] {
  const q = query.trim().toLowerCase()
  const screens = SCREENS.filter((s) => s.startsWith(q)).map((s) => ({
    path: s,
    title: s.charAt(0).toUpperCase() + s.slice(1),
    detail: 'Screen',
  }))
  const topics = searchSyllabus(query).map((h) => ({
    path: `syllabus/${h.subtopic.id}`,
    title: `${h.subtopic.id} ${h.subtopic.title}`,
    detail: h.point ?? 'Topic',
  }))
  return [...screens, ...topics]
}

export function SearchDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = results(query)

  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])
  useEffect(() => {
    document.getElementById(`hit-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const open = (r: Result | undefined) => {
    if (!r) return
    go(r.path)
    onClose()
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="mx-auto mt-[12dvh] w-[min(560px,calc(100vw-32px))] rounded-md border bg-surface text-text"
    >
      <div className="flex items-center gap-3 border-b px-4">
        <Search size={18} className="text-muted" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const step = e.key === 'ArrowDown' ? 1 : -1
              if (list.length) setActive((active + step + list.length) % list.length)
            } else if (e.key === 'Enter') open(list[active])
          }}
          role="combobox"
          aria-expanded={list.length > 0}
          aria-controls="hits"
          aria-activedescendant={list.length ? `hit-${active}` : undefined}
          aria-label="Search topics and screens"
          placeholder="Search topics, such as break-even"
          className="h-13 w-full bg-transparent text-base outline-none placeholder:text-muted"
        />
      </div>
      {list.length ? (
        <ul id="hits" role="listbox" aria-label="Results" className="max-h-[50dvh] overflow-y-auto p-2">
          {list.map((r, i) => (
            <li
              key={r.path}
              id={`hit-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerMove={() => setActive(i)}
              onClick={() => open(r)}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-md px-3 aria-selected:bg-raised"
            >
              <span>{r.title}</span>
              <span className="text-right text-sm text-muted">{r.detail}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-6 text-muted">No topic matches. Try a shorter word or a reference like 4.4.3.</p>
      )}
    </dialog>
  )
}
