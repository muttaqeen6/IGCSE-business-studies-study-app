import { Pin, PinOff } from 'lucide-react'
import { togglePin } from '../lib/recommend'
import { update, useAppState } from '../lib/store'

export function PinButton({ id, title }: { id: string; title: string }) {
  const pinned = useAppState().pinned.includes(id)
  const Icon = pinned ? PinOff : Pin
  return (
    <button className="btn px-3 text-muted" onClick={() => update((s) => togglePin(s, id))}>
      <Icon size={15} aria-hidden />
      {pinned ? 'Unpin' : 'Pin'}
      <span className="sr-only"> {title}</span>
    </button>
  )
}
