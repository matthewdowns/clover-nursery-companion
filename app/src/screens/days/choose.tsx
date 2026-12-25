// Choose a day: a month at a time, each day that has entries with its flower
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { local } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { chooseDay, earlier, goToDay, later, monthTitle, whatFlowers } from '../../words/days.ts'
import { dateOf, numberOf } from './calendar.ts'
import { Garden } from './garden.tsx'
import { aim, dayOf, first, followDays, pages, pick, picked, today, turn } from './model.ts'
import { nearest, page, passing } from './pages.tsx'

// The month in view. Once there are many of them, the phone's own calendar lies over its name.
function Month() {
  const touched = useRef(false)
  const [ringed, ring] = useState(false)
  const far = pages.value > 3
  return (
    <div class={`month ${ringed ? 'ringed' : ''}`}>
      <span role="status">{monthTitle(dayOf(passing.value).from, local.value)}</span>
      {far && <Icon name="earlier" size={18} width={2.4} />}
      {far && (
        <input
          type="date" aria-label={goToDay} min={dateOf(first.value)} max={dateOf(today.value)} value={dateOf(picked.value)}
          onChange={(e) => { if (e.currentTarget.value) pick(numberOf(e.currentTarget.value)) }}
          onPointerDown={() => { touched.current = true }} onFocus={() => ring(!touched.current)} onBlur={() => { touched.current = false; ring(false) }}
        />
      )}
    </div>
  )
}

export function ChooseDay() {
  // It opens on the month of the day in view.
  useState(() => { aim.value = picked.value })
  useLayoutEffect(followDays, [])
  void nearest.value
  return (
    <Sheet kind="choose" title={chooseDay}>
      <div class="turns">
        <button aria-label={earlier} disabled={page.value >= pages.value - 1} onClick={() => turn(1)}><Icon name="earlier" /></button>
        <Month />
        <button aria-label={later} disabled={!page.value} onClick={() => turn(-1)}><Icon name="later" /></button>
      </div>
      <Garden choose={(n) => (n === picked.value ? shut() : pick(n))} />
      <p class="aside">{whatFlowers}</p>
    </Sheet>
  )
}
