// The day someone picked: its name, what it adds up to, its strip and its entries
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks'
import { nameInView, several } from '../../children.ts'
import { still } from '../../look/canvas.ts'
import { clamp } from '../../look/day.ts'
import { child, family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open, place } from '../../ui/route.ts'
import { Strip } from '../../ui/strip.tsx'
import { addTo, dateLine, dayName, fetching, nightBefore, notHere, nothing, oneFeed, toAverages, type Sum } from '../../words/days.ts'
import { gone } from '../../words/entry.ts'
import { age } from '../../words/time.ts'
import { KeepThis } from '../book/keep.tsx'
import { dateOf } from './calendar.ts'
import { average, besides, countOn, hasJoined, summed, until, usual } from './day.ts'
import { List } from './list.tsx'
import { ahead, first, isHere, lit, logOn, pick, picked, stuck, today } from './model.ts'
import { RoomLane } from './room.tsx'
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

const Sums = ({ all }: { all: readonly Sum[] }) => <>{all.map(([one, mark]) => <span key={mark} class={mark}>{one}</span>)}</>

export function Picked() {
  const n = picked.value
  const { day, drawn } = logOn(n)
  const ago = today.value - n
  const born = child.value?.born
  const swipe = useSwipe()
  const was = useRef(n)
  const from = useMemo(() => Math.sign(n - was.current) * 22, [n]) // The side the other day comes from
  // Another day starts from its top, right under its name, unless the search led to something in it.
  useLayoutEffect(() => {
    was.current = n
    if (lit.value?.day === n) return
    const page = swipe.ref.current!.parentElement!
    page.scrollTop = place.value.over.length ? 0 : Math.min(page.scrollTop, swipe.ref.current!.offsetTop) // Under a sheet, nobody sees it move.
  }, [n])
  const old = born && !family.value.paused ? age(born, day.from + 43200, local.value) : ''
  return (
    <section class="picked" {...swipe}>
      <header>
        <h2 class={!ago && ahead.value ? 'since' : ''}>{dayName(day.from, ago, ahead.value, local.value)}</h2>
        <p>{several.value && <><b>{nameInView}</b>, </>}{dateLine(day, ago, ahead.value, now.value, local.value)}</p>
        {old && <p class="old">{old}</p>}
      </header>
      <div class={`about ${from ? 'came' : ''}`} key={n} style={{ '--from': `${from}px` }}>
        {countOn(n) || isHere(n)
          ? <p class="sums">{countOn(n) ? <Sums all={summed(n)} /> : nothing}</p>
          : <p class="usual late" key={String(stuck.value)}>{stuck.value ? notHere : fetching}</p>}
        {hasJoined(n) && <p class="usual">{oneFeed}</p>}
        <Strip day={drawn} from={0} to={24} until={until(n)} mark={ago ? undefined : until(n)} />
        <RoomLane n={n}><Hours n={n} /></RoomLane>
        {!ago && [usual.value, average.value].map((one) => one && <p key={one} class="usual">{one}</p>)}
        {besides(n).map(({ name, sums }) => <div key={name} class="beside"><h3>{name}</h3><p class="sums"><Sums all={sums} /></p></div>)}
        <List n={n} />
        {!ago && n > first.value && <button class="quiet" onClick={() => pick(n - 1)}>{nightBefore(day, ahead.value, local.value)}</button>}
        <button class="wide add" onClick={() => open(ago ? `catchup/${dateOf(n)}` : 'catchup')}><Icon name="plus" size={20} width={2.2} />{addTo}</button>
        <KeepThis n={n} empty={!countOn(n)} />
        {!ago && n > first.value && <button class="quiet" onClick={() => open('doctor')}>{toAverages}</button>}
        <button class="quiet" onClick={() => open('removed')}>{gone.show}</button>
      </div>
    </section>
  )
}
