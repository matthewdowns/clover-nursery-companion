// The notes that stand on Today. Each is unpinned on its own page.
import { whose } from '../../children.ts'
import { dayAt } from '../../core/index.ts'
import { pinnedIn } from '../../day/news.ts'
import { entries, local, me, nameOf, now } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { noteFrom, pinned as say } from '../../words/news.ts'
import { clockTime, monthAndDay } from '../../words/time.ts'

export function Pinned() {
  const day = (at: number) => dayAt(at, local.value.zone, 0).date
  const notes = pinnedIn(entries.value)
  return (
    <Sheet title={say.title} kind="away">
      {!notes.length && <p class="aside">{say.none}</p>}
      <ol class="story">
        {notes.map((one) => (
          <li key={one.id}>
            <button aria-haspopup="dialog" onClick={() => open(`entry/${one.id}`)}>
              <time>{day(one.at) === day(now.value) ? clockTime(one.at, local.value) : monthAndDay(day(one.at), local.value, 'short')}</time>
              <b>{one.note}<small>{noteFrom(one, { nameOf, me: me.value, whose, local: local.value })}</small></b>
            </button>
          </li>
        ))}
      </ol>
    </Sheet>
  )
}
