// What happened while somebody was away, or in the night
import { useEffect, useState } from 'preact/hooks'
import { several, whose } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { sinceThen } from '../../day/us.ts'
import { drawing, entries, items, line, local, me, nameOf, now, quiet } from '../../state.ts'
import { open, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Strip } from '../../ui/strip.tsx'
import { details, title } from '../../words/entries.ts'
import { counts } from '../../words/news.ts'
import { clockTime, when } from '../../words/time.ts'
import { away as say, heartFor } from '../../words/us.ts'
import { askWho, others } from './who.ts'

const most = 6

export function Away({ id }: { id: string }) {
  const from = Number(id) || now.value
  const [all, show] = useState(false)
  useEffect(() => void askWho(), [])
  const since = sinceThen(from, { entries: entries.value, me: me.value, now: now.value, quiet: quiet.value, zone: local.value.zone })
  const names = [...new Set(since.entries.map((one) => nameOf(one.by)).filter(Boolean))]
  const itemOf = (one: Entry) => (one.kind === 'custom' ? items.value.find((each) => each.id === one.d.what) : undefined)
  const shown = all ? since.entries : since.entries.slice(0, most)
  const left = since.entries.length - shown.length
  const [other, ...more] = others.value
  const alone = !!other && !more.length && since.entries.length > 0 && since.entries.every((one) => one.by === other.number)
  const foot = !since.night ? <button class="wide chief" onClick={() => swap('catchup')}>{say.add}</button>
    : alone && <button class="wide chief" onClick={() => swap('heart')}>{heartFor([])}</button>
  const [a, b] = [line.value.hours(from), line.value.hours(since.night ? Math.max(from, ...since.entries.map((one) => one.end ?? one.at)) : now.value)]
  return (
    <Sheet title={since.night ? say.night : say.title} kind="away" foot={foot}>
      <p class="gist">
        {counts(since.entries, (one) => itemOf(one)?.name ?? '') || say.nothing}
        <small>{say.since(when(from, now.value, local.value), names)}</small>
      </p>
      {!several.value && <Strip day={drawing.value} from={a} to={b} until={b} />}
      <ol class="story">
        {shown.map((one) => {
          const item = itemOf(one)
          const more = [whose(one), details(one, now.value, local.value, item?.unit), names.length > 1 && nameOf(one.by)].filter(Boolean).join(', ')
          return <li key={one.id}><button onClick={() => open(`entry/${one.id}`)}><time>{clockTime(one.at, local.value)}</time><b>{title(one, item?.name)}{more && <small>{more}</small>}</b></button></li>
        })}
      </ol>
      {left > 0 && <button class="quiet" onClick={() => show(true)}>{say.more(left)}</button>}
    </Sheet>
  )
}
