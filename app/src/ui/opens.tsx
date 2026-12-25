// A closed row on a page, for what few people need. A tap shows what's in it, right there.
import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { Icon } from './icons.tsx'

export function Opens({ name, note, isOpen = false, children }: { name: string; note?: ComponentChildren; isOpen?: boolean; children: ComponentChildren }) {
  const [is, setIs] = useState(isOpen)
  return (
    <section class="card unfolds">
      <button class="row" aria-expanded={is} onClick={() => setIs(!is)}>
        <span class="name">{name}{note && <small>{note}</small>}</span><Icon name={is ? 'minus' : 'plus'} size={20} width={2.2} />
      </button>
      {is && <div class="inside">{children}</div>}
    </section>
  )
}
