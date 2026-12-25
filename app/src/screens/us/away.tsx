// What happened while somebody was away, or in the night
import { useEffect, useState } from 'preact/hooks'
import { whose } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { sinceThen } from '../../day/us.ts'
import { entries, items, local, me, nameOf, now, quiet } from '../../state.ts'
import { open, shut, swap } from '../../ui/route.ts'
import { Card, Main, Row } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { details, title } from '../../words/entries.ts'
import { counts } from '../../words/news.ts'
import { clockTime, when } from '../../words/time.ts'
import { away as say, heartFor } from '../../words/us.ts'
import { signs } from '../today/front.tsx'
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
  const [other, ...more] = others.value
  const alone = !!other && !more.length && since.entries.length > 0 && since.entries.every((one) => one.by === other.number)
  const foot = (
    <>
      <Main onClick={shut}>{say.done}</Main>
      {!since.night ? <button class="quiet" onClick={() => swap('catchup')}>{say.add}</button>
        : alone && <button class="quiet" onClick={() => swap('heart')}>{heartFor([])}</button>}
    </>
  )
  return (
    <Sheet page title={since.night ? say.night : say.title} kind="away" foot={foot}>
      <Card>
        <p><b>{counts(since.entries, (one) => itemOf(one)?.name ?? '').replace(/(\d) /g, '$1\u00a0') || say.nothing}</b></p>
        <p>{say.since(when(from, now.value, local.value), names)}</p>
      </Card>
      {shown.length > 0 && (
        <Card>
          {shown.map((one) => {
            const item = itemOf(one)
            const more = [clockTime(one.at, local.value), whose(one), details(one, now.value, local.value, item?.unit), names.length > 1 && nameOf(one.by)].filter(Boolean).join(', ')
            return <Row key={one.id} name={title(one, item?.name)} note={more} icon={signs[one.kind] ?? 'note'} tone={one.kind} onClick={() => open(`entry/${one.id}`)} />
          })}
        </Card>
      )}
      {shown.length < since.entries.length && <button class="quiet" onClick={() => show(true)}>{say.all(since.entries.length)}</button>}
    </Sheet>
  )
}
