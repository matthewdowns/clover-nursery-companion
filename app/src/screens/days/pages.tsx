// The days in view. A swipe or the arrows turn the page, and the phone itself does the moving.
import { computed, signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { still } from '../../look/canvas.ts'
import { clamp } from '../../look/day.ts'
import { local } from '../../state.ts'
import { dayLabel } from '../../words/days.ts'
import { countOn, summed } from './day.ts'
import { ahead, dayOf, daysOn, first, onPage, pageOf, pages, pick, picked, rows, today, turn } from './model.ts'

export const flow = signal(0) // The page in view. It's in between two of them while one turns.
export const nearest = computed(() => Math.round(flow.value))
export const page = computed(() => pageOf(picked.value))
export const resting = computed(() => Math.abs(flow.value - page.value) < 0.02)

// While the page turns, the day that passes where the picked one was
export const passing = computed(() => {
  return clamp(picked.value - Math.round(flow.value - page.value) * onPage.value, first.value, today.value)
})

let byKey = false // The focus goes with the picked day.

export function Pages({ children }: { children: (days: number[], page: number) => ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null)
  const settling = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const led = useRef(false) // The picked day leads the page, until it's there or a finger takes it.
  const at = page.value
  const wide = () => box.current!.getBoundingClientRect().width // To the last fraction, as it adds up over many pages

  const settle = () => {
    clearTimeout(settling.current)
    const to = nearest.value
    if (Math.abs(flow.value - to) >= 0.02) return
    // What's told of a page's last move can come after the next one has begun, and would lead to another day.
    if (to === page.value) led.current = false
    else if (!led.current) turn(to - page.value)
  }
  const scrolled = () => {
    if (!box.current) return // It comes with the next frame, and by then somebody may have gone elsewhere.
    flow.value = Math.max(0, -box.current.scrollLeft / wide())
    clearTimeout(settling.current)
    settling.current = setTimeout(settle, 140)
  }
  useLayoutEffect(() => {
    const el = box.current!
    const to = -at * wide()
    const far = Math.abs(el.scrollLeft - to)
    if (far <= 1) return
    led.current = true
    el.scrollTo({ left: to, behavior: far > wide() * 1.5 || still() ? 'instant' : 'smooth' })
  }, [at])
  useLayoutEffect(() => {
    flow.value = page.value
    const el = box.current!
    const sized = new ResizeObserver(() => el.scrollTo({ left: -page.value * wide(), behavior: 'instant' }))
    sized.observe(el)
    return () => {
      sized.disconnect()
      clearTimeout(settling.current)
    }
  }, [])

  const key = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -onPage.value, PageDown: onPage.value, Home: -Infinity, End: Infinity }[e.key]
    if (by === undefined || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const to = clamp(picked.value + by, first.value, today.value)
    byKey = to !== picked.value
    if (byKey) pick(to)
  }
  const take = () => { led.current = false }
  return (
    <div class={`pages ${resting.value ? '' : 'turning'}`} ref={box} style={{ '--rows': rows.value }} onScroll={scrolled} onScrollEnd={settle} onTouchStart={take} onWheel={take} onKeyDown={key}>
      {Array.from({ length: pages.value }, (_, i) => (
        <div class="leaf" key={i} inert={i !== at}>{Math.abs(i - nearest.value) < 2 || i === at ? children(daysOn(i), i) : null}</div>
      ))}
    </div>
  )
}

export function DayButton({ n, children }: { n: number; children?: ComponentChildren }) {
  const box = useRef<HTMLButtonElement>(null)
  const on = n === picked.value
  useLayoutEffect(() => {
    if (on && byKey) box.current!.focus({ preventScroll: true })
    if (on) byKey = false
  }, [on])
  return (
    <button
      ref={box} class={`day ${countOn(n) ? '' : 'bare'}`} aria-pressed={on} tabIndex={on ? 0 : -1} onClick={() => pick(n)}
      aria-label={dayLabel(dayOf(n).from, today.value - n, summed(n).map(([one]) => one), countOn(n), ahead.value, local.value)}
    ><span class="face" aria-hidden="true">{children}</span></button>
  )
}
