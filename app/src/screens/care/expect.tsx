// The first two weeks, a day at a time: what was logged, without a target, and what the doctors say about that day
import { useEffect, useState } from 'preact/hooks'
import { nameOfChild, several } from '../../children.ts'
import { dayAt } from '../../core/index.ts'
import { countFeeds, type Log } from '../../day/log.ts'
import { child, children, clover, family, local, logFor, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { Unreviewed } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { diaperCard, lastFirstDay, whatToExpect } from '../../words/health.ts'
import { ageAt } from '../../words/time.ts'
import { noon } from './sizes.tsx'
import { CallDoctor, From, HealthCard } from './told.tsx'

const DAY = 86400

export function Expect({ id }: { id: string }) {
  // With an older one in the family, it's about whoever is new.
  const fresh = children.value.filter((one) => one.born && ageAt(one.born, now.value, local.value).days <= lastFirstDay)
  const { born = null, due = null, name = '', number = 1 } = fresh.find((one) => one.id === child.value?.id) ?? fresh[0] ?? child.value ?? {}
  const named = several.value && fresh.length < 2
  const today = born ? Math.max(0, ageAt(born, now.value, local.value).days) : 0
  const [day, setDay] = useState(Math.min(lastFirstDay, /^\d+$/.test(id) ? Number(id) : today))
  const [way, setWay] = useState('')
  // The phone only has the last two weeks at hand, so older days wait for their entries.
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { if (born) void clover.loadFrom(noon(born) - DAY / 2).then(setLoaded) }, [born])
  const turn = (days: number) => {
    setDay(day + days)
    setWay(days > 0 ? 'on' : 'back')
  }
  const { country, feeds } = family.value
  const early = !!born && !!due && noon(due) - noon(born) > 20.5 * DAY // Three weeks, also across a clock change
  const said = whatToExpect(country, day, { name, feeds, early })
  const card = diaperCard(country, name, day)

  return (
    <Sheet page title={words.whatToExpect} kind="care expect" foot={<CallDoctor alone />}>
      <Unreviewed />
      <InView among={fresh} />
      <div class="day">
        <p class={`big ${named || !day ? 'named' : ''}`} aria-live="polite">{named ? words.dayNumberOf(nameOfChild(number), day) : words.dayNumber(day)}</p>
        <button class="turn" disabled={!day} aria-label={words.dayNumber(day - 1)} onClick={() => turn(-1)}><Icon name="earlier" /></button>
        <button class="turn" disabled={day === lastFirstDay} aria-label={words.dayNumber(day + 1)} onClick={() => turn(1)}><Icon name="later" /></button>
      </div>
      {born && day <= today && (loaded || today - day < 13) && <Marks log={logFor(number)} born={born} day={day} isToday={day === today} />}
      <div key={day} class={`parts ${way}`}>
        {said.early && <p class="early">{said.early}</p>}
        {said.parts.map((one) => <section key={one.title}><h3>{one.title}</h3><p>{one.words}</p></section>)}
        <From from={said.from} />
      </div>
      <HealthCard told={said.call} marked><button class="wide" onClick={() => open('signs')}>{words.signs}</button></HealthCard>
      <HealthCard told={card} marked />
    </Sheet>
  )
}

// One mark for each feed and diaper. Today counts back 24 hours, so there's something to see at 2 am too.
function Marks({ log, born, day, isToday }: { log: Log; born: string; day: number; isToday: boolean }) {
  const { from, to } = isToday ? { from: now.value - DAY, to: now.value + 1 } : dayAt(noon(born) + day * DAY, local.value.zone, 0)
  const inside = (one: { at: number }) => one.at >= from && one.at < to
  const diapers = log.diapers.filter(inside)
  const all = [
    ['feeds', countFeeds(log.feeds.filter(inside))],
    ['wet', diapers.filter(({ d }) => d.what === 'wet' || d.what === 'both').length],
    ['dirty', diapers.filter(({ d }) => d.what === 'dirty' || d.what === 'both').length],
  ] as const
  // An empty day says nothing about the baby, only about who had time to write.
  if (!all.some(([, count]) => count)) return null
  return (
    <section class="marks">
      <h3>{isToday ? words.pastDay : words.thatDay}</h3>
      <ul key={day}>
        {all.map(([kind, count]) => (
          <li key={kind} class={kind}>
            {words.loggedOf[kind](count)}
            <span class="dots" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} style={{ animationDelay: `${i * 28}ms` }} />)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
