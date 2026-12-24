// What was removed in the last 30 days, to put back. This phone may not have heard of all of it, so Clover is asked.
import { useEffect, useState } from 'preact/hooks'
import { whose } from '../../children.ts'
import { membersOf, type Entry } from '../../core/index.ts'
import { clover, items, local, nameOf, now } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { forOne } from '../../words/children.ts'
import { foot, gone, headline, plain } from '../../words/entry.ts'
import { when } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'

const month = 30 * 86400
const page = 500

export function Removed() {
  const [all, setAll] = useState<Entry[]>()
  const [away, setAway] = useState(false)
  const [back, setBack] = useState<ReadonlySet<string>>(new Set())
  const [wrong, setWrong] = useState('')
  useEffect(() => {
    // Backwards through what was changed, until it's older than a month
    const look = async () => {
      let found: Entry[] = []
      for (let to = clover.state.value.now?.seq ?? 0; to > 0; to -= page) {
        const { entries } = await clover.api.changes(Math.max(0, to - page), page)
        found = [...entries.filter((one) => one.removed && !one.textDropped && (one.seq ?? 0) <= to), ...found]
        const [first] = entries
        if (first && (first.editedAt ?? first.loggedAt ?? first.at) < now.value - month) break
      }
      setAll(found.filter((one) => (one.removedAt ?? one.editedAt ?? 0) > now.value - month).sort((a, b) => (b.removedAt ?? 0) - (a.removedAt ?? 0)))
    }
    look().catch(() => setAway(true))
  }, [])
  const putBack = async (one: Entry) => {
    const done = await clover.putBack(one.id)
    if (done.ok) setBack(new Set([...back, one.id]))
    else setWrong(refused(done))
  }
  return (
    <Sheet kind="removed" title={gone.title}>
      {away ? <p class="aside">{gone.away}</p> : all?.length === 0 ? <p class="aside">{gone.none}</p> : null}
      {wrong && <p class="wrong" role="alert">{wrong}</p>}
      <ul>
        {all?.map((one) => {
          const of = gone.of[one.kind]
          return (
            <li key={one.id}>
              <span>
                {/* What was still going when it was deleted has no length. */}
                <b>{of ? `${(one.kind === 'item' ? one.d.name : membersOf(one).name) || gone.noName} (${of})` : forOne(plain(headline({ ...one, running: false }, now.value, local.value, one.kind === 'custom' ? items.value.find((item) => item.id === one.d.what) : undefined)), whose(one))}</b>
                {!of && (one.running ? gone.started : gone.from)(when(one.at, now.value, local.value))}
                <small>{gone.removed(nameOf(one.editedBy), one.removedAt ? when(one.removedAt, now.value, local.value) : '', of)}</small>
              </span>
              {back.has(one.id) ? <em>{gone.back}</em> : <button onClick={() => void putBack(one)}>{foot.putBack}</button>}
            </li>
          )
        })}
      </ul>
      {!!all?.length && <p class="aside">{gone.after}</p>}
    </Sheet>
  )
}
