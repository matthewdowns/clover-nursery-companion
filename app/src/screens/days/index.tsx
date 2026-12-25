// Days: many of them at once, and the picked one under them
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { clamp } from '../../look/day.ts'
import { local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Means } from '../../ui/means.tsx'
import { InView } from '../../ui/whose.tsx'
import { earlier, goToDay, later, pageName, search, topName } from '../../words/days.ts'
import { longDate } from '../../words/time.ts'
import { dateOf, numberOf } from './calendar.ts'
import { Garden } from './garden.tsx'
import { dayOf, first, followDays, pages, pick, picked, room, today, turn } from './model.ts'
import { page, passing } from './pages.tsx'
import { Picked } from './picked.tsx'
import { Search, startSearch } from './search.tsx'
import type { Sheets } from '../everyone.ts'

// As many weeks as there's room for, with enough left for the picked one if it's under them, not beside them
function fit(box: HTMLElement) {
  const [leaves, sheet] = ['.pages', '.picked'].map((one) => box.querySelector<HTMLElement>(one)!) as [HTMLElement, HTMLElement]
  const { paddingTop, paddingBottom } = getComputedStyle(box)
  const [w, h] = [leaves.clientWidth, box.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)]
  const beside = sheet.offsetLeft > 0
  const free = h - (beside ? 0 : clamp(h * 0.415, 190, 430)) - leaves.offsetTop - 12
  const cell = (w - 12) / 7
  room.value = clamp(Math.round(free / cell), 4, w > 480 ? 7 : 5)
  box.style.setProperty('--row', `${Math.floor(clamp(free / room.value, 44, cell * 1.08))}px`)
}

// The month of the day in view. Once there are many pages, the phone's own calendar lies over it.
function Month() {
  const touched = useRef(false)
  const [ringed, ring] = useState(false)
  const far = pages.value > 3
  return (
    <>
      <h1 class={ringed ? 'ringed' : ''}>
        {topName(dayOf(passing.value).from, now.value, local.value)}{far && <Icon name="earlier" size={18} width={2.4} />}
      </h1>
      {far && (
        <input
          type="date" aria-label={goToDay} min={dateOf(first.value)} max={dateOf(today.value)} value={dateOf(picked.value)}
          onChange={(e) => { if (e.currentTarget.value) pick(numberOf(e.currentTarget.value)) }}
          onPointerDown={() => { touched.current = true }} onFocus={() => ring(!touched.current)} onBlur={() => { touched.current = false; ring(false) }}
        />
      )}
    </>
  )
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
  }, [])
  const [told, tell] = useState('')
  const go = (by: number) => {
    turn(by)
    tell(longDate(dayOf(picked.value).from, local.value))
  }
  return (
    <section class="place days" aria-label={pageName} ref={box}>
      {/* The picked day may have slid over what a key leads to. */}
      <div class="picture" onKeyUp={(e) => { if (e.key === 'Tab') box.current!.scrollTop = 0 }}>
        <header>
          <Month />
          <button aria-label={earlier} disabled={page.value >= pages.value - 1} onClick={() => go(1)}><Icon name="earlier" /></button>
          <button aria-label={later} disabled={!page.value} onClick={() => go(-1)}><Icon name="later" /></button>
          <button aria-label={search} aria-haspopup="dialog" onClick={startSearch}><Icon name="search" /></button>
          <p class="unseen" role="status">{told}</p>
        </header>
        <InView />
        <Means />
        <Garden />
      </div>
      <Picked />
    </section>
  )
}

export const daysSheets: Sheets = { search: Search }
