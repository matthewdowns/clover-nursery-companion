// Days: many of them at once, and the picked one under them
import { useLayoutEffect, useRef } from 'preact/hooks'
import { clamp } from '../../look/day.ts'
import { local, look, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { earlier, later, monthName, pageName, search } from '../../words/days.ts'
import { BlocksDays } from './blocks.tsx'
import { BloomDays } from './bloom.tsx'
import { HillsDays } from './hills.tsx'
import { dayOf, followDays, pages, room, turn } from './model.ts'
import { page, passing } from './pages.tsx'
import { Picked } from './picked.tsx'
import { Search, startSearch } from './search.tsx'
import type { Sheets } from '../rest.ts'

const pictures = { hills: HillsDays, bloom: BloomDays, blocks: BlocksDays }

// As many days as there's room for, with enough left for the picked one if it's under them, not beside them
function fit(box: HTMLElement) {
  const [leaves, sheet] = ['.pages', '.picked'].map((one) => box.querySelector<HTMLElement>(one)!) as [HTMLElement, HTMLElement]
  const [w, h] = [leaves.clientWidth, box.clientHeight - parseFloat(getComputedStyle(box).paddingBottom)]
  const free = h - (sheet.offsetLeft ? 0 : clamp(h * 0.38, 190, 430)) - leaves.offsetTop - 12
  const bloom = look.value === 'bloom'
  const cell = w / 7
  room.value = bloom ? clamp(Math.round(free / cell), 4, w > 480 ? 7 : 5) : clamp(Math.floor(free / 44), 5, 14)
  box.style.setProperty('--row', `${Math.floor(clamp(free / room.value, 44, bloom ? cell * 1.08 : 50))}px`)
}

export function Days() {
  const box = useRef<HTMLElement>(null)
  useLayoutEffect(followDays, [])
  useLayoutEffect(() => {
    const el = box.current!
    const sized = new ResizeObserver(() => fit(el))
    sized.observe(el)
    sized.observe(el.querySelector('.picture > header')!)
    fit(el)
    return () => sized.disconnect()
  }, [look.value])
  const Picture = pictures[look.value]
  const [month, year] = monthName(dayOf(passing.value).from, now.value, local.value)
  return (
    <section class="place days" aria-label={pageName} ref={box}>
      <div class="picture" key={look.value}>
        <header>
          <h1>{month}{year && <small>{year}</small>}</h1>
          <button aria-label={earlier} disabled={page.value >= pages.value - 1} onClick={() => turn(1)}><Icon name="earlier" /></button>
          <button aria-label={later} disabled={!page.value} onClick={() => turn(-1)}><Icon name="later" /></button>
          <button aria-label={search} aria-haspopup="dialog" onClick={startSearch}><Icon name="search" /></button>
        </header>
        <Picture />
      </div>
      <Picked />
    </section>
  )
}

export const daysSheets: Sheets = { search: Search }
