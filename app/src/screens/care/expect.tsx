// The first two weeks, a day at a time: what was logged, without a target, and what the doctors say about that day
import { useState } from 'preact/hooks'
import { child, clover, family, local, log, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import * as words from '../../words/care.ts'
import { diaperCard, lastFirstDay, whatToExpect } from '../../words/health.ts'
import { ageAt } from '../../words/time.ts'
import { noon } from './sizes.tsx'
import { CallDoctor, From, HealthCard } from './told.tsx'

const DAY = 86400

export function Expect({ id }: { id: string }) {
  const { born = null, due = null, name = '' } = child.value ?? {}
  const today = born ? Math.max(0, ageAt(born, now.value, local.value).days) : 0
  const [day, setDay] = useState(Math.min(lastFirstDay, /^\d+$/.test(id) ? Number(id) : today))
  const [way, setWay] = useState('')
  const turn = (days: number) => {
    setDay(day + days)
    setWay(days > 0 ? 'on' : 'back')
  }
  const { country, feeds } = family.value
  const early = !!born && !!due && noon(due) - noon(born) >= 21 * DAY
  const said = whatToExpect(country, day, { name, feeds, early })
  const card = diaperCard(country)

  return (
    <Sheet title={words.whatToExpect} kind="care expect" foot={<CallDoctor alone />}>
      <div class="day">
        <p class="big" aria-live="polite">{words.dayNumber(day)}</p>
        <button class="turn" disabled={!day} aria-label={words.dayNumber(day - 1)} onClick={() => turn(-1)}><Icon name="earlier" /></button>
        <button class="turn" disabled={day === lastFirstDay} aria-label={words.dayNumber(day + 1)} onClick={() => turn(1)}><Icon name="later" /></button>
      </div>
      {born && day <= today && <Marks born={born} day={day} isToday={day === today} />}
      <div key={day} class={`parts ${way}`}>
        {said.early && <p class="early">{said.early}</p>}
        {said.parts.map((one) => <section key={one.title}><h3>{one.title}</h3><p>{one.words}</p></section>)}
        <From from={said.from} />
      </div>
      <HealthCard told={said.call} />
      <HealthCard told={card} />
    </Sheet>
  )
}

// One mark for each feed and diaper. Today counts back 24 hours, so there's something to see at 2 am too.
function Marks({ born, day, isToday }: { born: string; day: number; isToday: boolean }) {
  const start = noon(born) - DAY / 2 + day * DAY
  const [from, to] = isToday ? [now.value - DAY, now.value + 1] : [start, start + DAY]
  const inside = (one: { at: number }) => one.at >= from && one.at < to
  const diapers = log.value.diapers.filter(inside)
  const all = [
    ['feeds', words.rows.feeds, log.value.feeds.filter(inside).length],
    ['wet', words.rows.wet, diapers.filter(({ d }) => d.what === 'wet' || d.what === 'both').length],
    ['dirty', words.rows.dirty, diapers.filter(({ d }) => d.what === 'dirty' || d.what === 'both').length],
  ] as const
  if (!all.some(([, , count]) => count) && !clover.whole.value) return null
  return (
    <section class="marks">
      <h3>{isToday ? words.pastDay : words.thatDay}</h3>
      <ul key={day}>
        {all.map(([kind, name, count]) => (
          <li key={kind} class={kind} aria-label={`${name}: ${count}`}>
            <span>{name}</span><span class="dots" aria-hidden="true">{count ? Array.from({ length: count }, (_, i) => <i key={i} style={{ animationDelay: `${i * 28}ms` }} />) : <small>{words.noneLogged}</small>}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
