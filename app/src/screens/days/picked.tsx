// The day in view: its date, its numbers, its entries, and more about it behind a row
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { nameInView } from '../../children.ts'
import { still } from '../../look/canvas.ts'
import { clamp } from '../../look/day.ts'
import { child, family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { Strip } from '../../ui/strip.tsx'
import { controls } from '../../words/controls.ts'
import { addTo, chooseDay, dayLine, dayName, fetching, hoursTitle, moreAbout, notHere, nothing, oneFeed, showHours, wasOld } from '../../words/days.ts'
import { gone } from '../../words/entry.ts'
import { age, longDate } from '../../words/time.ts'
import { KeepThis } from '../book/keep.tsx'
import { dateOf } from './calendar.ts'
import { average, countOn, figures, hasJoined, summed, until, usual } from './day.ts'
import { List } from './list.tsx'
import { dayOf, first, isHere, lit, logOn, pick, picked, stuck, today } from './model.ts'
import { RoomLine } from './room.tsx'
import { Hours } from './strip.tsx'

// A swipe across it goes to the day before or after, and it follows the finger a little on the way. A mouse has the arrows.
function useSwipe() {
  const box = useRef<HTMLElement>(null)
  const from = useRef<{ id: number; x: number; y: number } | undefined>(undefined)
  const aside = (e: PointerEvent) => {
    const one = from.current
    if (one?.id !== e.pointerId) return 0
    const [dx, dy] = [e.clientX - one.x, e.clientY - one.y]
    return Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5 ? dx : 0
  }
  const pull = (dx: number) => box.current!.style.setProperty('--aside', still() ? '0px' : `${Math.round(dx * 0.4)}px`)
  const end = (e: PointerEvent) => {
    const dx = aside(e)
    from.current = undefined
    pull(0)
    if (e.type === 'pointerup' && Math.abs(dx) > 56) pick(clamp(picked.value - Math.sign(dx), first.value, today.value))
  }
  return {
    ref: box, onPointerUp: end, onPointerCancel: end, onPointerMove: (e: PointerEvent) => { if (from.current) pull(aside(e)) },
    onPointerDown: (e: PointerEvent) => { if (e.isPrimary && e.pointerType !== 'mouse') from.current = { id: e.pointerId, x: e.clientX, y: e.clientY } },
  }
}

const Head = ({ name, on, flip }: { name: string; on: boolean; flip: () => void }) => (
  <button class="row opens" aria-expanded={on} onClick={flip}><span class="name">{name}</span><Icon name="later" size={18} width={2.2} /></button>
)
// Whoever opened these wants them for the next day too.
function More({ n, old }: { n: number; old: string }) {
  const [on, turn] = useState(false)
  const [hours, show] = useState(false)
  const { drawn } = logOn(n)
  const isToday = n === today.value
  return (
    <div class="rows about">
      <Head name={moreAbout(isToday)} on={on} flip={() => turn(!on)} />
      {on && (
        <div class="unfolded">
          {old && <p>{old}</p>}
          {summed(n).map((one) => <p key={one}>{one}</p>)}
          {isToday && [usual.value, average.value].map((one) => one && <p key={one}>{one}</p>)}
          <RoomLine n={n} />
        </div>
      )}
      {on && <Head name={showHours} on={hours} flip={() => show(!hours)} />}
      {on && hours && (
        <div class="unfolded">
          <p>{hoursTitle}</p>
          <Strip day={drawn} from={0} to={24} until={until(n)} mark={isToday ? until(n) : undefined} />
          <Hours n={n} />
        </div>
      )}
      {on && <KeepThis n={n} empty={!countOn(n)} />}
    </div>
  )
}

export function Picked() {
  const [told, tell] = useState('')
  const go = (by: number) => {
    pick(picked.value + by)
    tell(longDate(dayOf(picked.value).from, local.value))
  }
  const n = picked.value
  const { day } = logOn(n)
  const ago = today.value - n
  const born = child.value?.born
  const swipe = useSwipe()
  const was = useRef(n)
  const from = useMemo(() => Math.sign(n - was.current) * 22, [n]) // The side the other day comes from
  // Another day starts from its top, unless the search led to something in it.
  useLayoutEffect(() => {
    if (was.current !== n && lit.value?.day !== n) swipe.ref.current!.closest('.scroll')!.scrollTop = 0
    was.current = n
  }, [n])
  const old = born && !family.value.paused ? age(born, day.from + 43200, local.value) : ''
  const count = countOn(n)
  const all = figures(n)
  return (
    <section class="journal" {...swipe}>
      <div class="card thatday">
        <button aria-label={controls.dayBefore} disabled={n <= first.value} onClick={() => go(-1)}><Icon name="earlier" /></button>
        <button class="date" aria-haspopup="dialog" onClick={() => open('choose')}>
          <h2>{dayName(day.from, ago, local.value)}</h2>
          <span>{dayLine(day.from, now.value, local.value)}</span>
          <span class="unseen">{chooseDay}</span>
        </button>
        <button aria-label={controls.dayAfter} disabled={!ago} onClick={() => go(1)}><Icon name="later" /></button>
        <p class="unseen" role="status">{told}</p>
      </div>
      <div class={`oneday ${from ? 'slid' : ''}`} key={n} style={{ '--from': `${from}px` }}>
        {!count && !isHere(n)
          ? <p class="card none late" key={String(stuck.value)}>{stuck.value ? notHere : fetching}</p>
          : all.length > 0 && (
            <div class="card figures">
              <dl>{all.map(([name, figure]) => <div key={name}><dt>{name}</dt><dd>{figure.map(([number, unit]) => <span key={unit}><b>{number}</b>{unit && ` ${unit} `}</span>)}</dd></div>)}</dl>
              {hasJoined(n) && <p>{oneFeed}</p>}
            </div>
          )}
        <button class="wide add" onClick={() => open(ago ? `past/${dateOf(n)}` : 'past')}><Icon name="plus" size={20} width={2.2} />{addTo}</button>
        {!count && isHere(n) && <p class="card none">{nothing}</p>}
        <List n={n} />
      </div>
      {(count > 0 || isHere(n)) && <More n={n} old={old && wasOld(nameInView.value, old, !ago)} />}
      <button class="quiet" onClick={() => open('removed')}>{gone.title}</button>
    </section>
  )
}
