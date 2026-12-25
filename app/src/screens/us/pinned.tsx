// Everything somebody wrote as a note, those that stand at the top of More first. Each is changed on its own page.
import { useEffect, useState } from 'preact/hooks'
import { whose } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { pinnedIn } from '../../day/news.ts'
import { clover, entries, local, me, nameOf } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Group, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { note } from '../../words/entry.ts'
import { noteFrom, notes as say } from '../../words/news.ts'
import { recent } from '../../words/log.ts'

export function Notes() {
  const [looked, setLooked] = useState(false)
  useEffect(() => void clover.loadKinds('note').finally(() => setLooked(true)), [])
  const pinned = pinnedIn(entries.value)
  const others = entries.value.filter((one): one is Entry<'note'> => one.kind === 'note' && !!one.note && !one.d.pinned)
  const row = (one: Entry<'note'>) => (
    <Row
      key={one.id} name={one.note} act={recent.edit} onClick={() => open(`entry/${one.id}`)}
      note={[noteFrom(one, { nameOf, me: me.value, whose, local: local.value, now: 0 }), one.d.question && say.asks].filter(Boolean).join(', ')}
    />
  )
  return (
    <Sheet page title={say.title}>
      <button class="wide chief" onClick={() => open('note')}><Icon name="plus" size={20} />{note.add}</button>
      {pinned.length > 0 && <Group title={say.pinned}>{pinned.map(row)}</Group>}
      {others.length > 0 && <Group title={pinned.length ? say.others : undefined}>{others.map(row)}</Group>}
      {looked && !pinned.length && !others.length && <p class="card none">{say.none}</p>}
    </Sheet>
  )
}
