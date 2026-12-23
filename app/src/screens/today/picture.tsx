// Today's canvas, and the ways to look back in time on it
import { computed } from '@preact/signals'
import { useRef } from 'preact/hooks'
import { ease, still } from '../../look/canvas.ts'
import { clamp } from '../../look/day.ts'
import { asleep, back, drawing, expecting, furthest, hours as today, night, say } from '../../state.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { press, release } from '../../ui/press.ts'
import { behind } from '../../visit.ts'
import { controls } from '../../words/controls.ts'
import { empty } from './slot.tsx'

const minute = computed(() => Math.floor(today.value * 60))

export const useTodayPicture = (make: (canvas: HTMLCanvasElement) => Paint) => usePicture(make, {
  watch: () => [drawing.value, minute.value, back.value, behind.value, empty.value, asleep.value, expecting.value],
  beside: '.picture, .slot, .dock, .words',
})

// Where the picture ends, and whether the buttons stand beside it, as on a phone that lies on its side
export function floorOf(page: HTMLElement) {
  const box = page.querySelector<HTMLElement>('.picture')!
  return { floor: box.offsetTop + box.offsetHeight, beside: box.offsetWidth < page.offsetWidth - 40 }
}

// A running feed breathes, unless it's night or the phone asks for stillness.
export const breathes = () => !night.value && !still()
export const breathAt = (time: number) => 0.5 - 0.5 * Math.cos((time / 3600) * Math.PI * 2)

// Moves the view there. Anything else that moves it wins.
let moving = 0
function glide(to: number, long: number, wait = 0, then?: () => void) {
  cancelAnimationFrame(moving)
  const from = back.value
  const start = performance.now() + wait
  let last = from
  moving = requestAnimationFrame(function step(time) {
    if (back.value !== last) return
    const k = still() ? (time >= start ? 1 : 0) : clamp((time - start) / long)
    last = back.value = k < 1 ? from + (to - from) * ease.out(k) : to
    if (k < 1) moving = requestAnimationFrame(step)
    else then?.()
  })
}
const home = (wait = 0) => glide(0, 420, wait)

const pull = (v: number) => (v * 0.35) / (1 + v * 1.4)
const stretched = (v: number) => (v < 0 ? -pull(-v) : v > furthest ? furthest + pull(v - furthest) : v)

function holds(el: Element, { clientX: x, clientY: y }: PointerEvent) {
  const { left, right, top, bottom } = el.getBoundingClientRect()
  return x >= left && x <= right && y >= top && y <= bottom
}

interface Ways {
  // How many hours a drag is worth, for a finger that was at `x`, `y`
  hours: (dx: number, dy: number, x: number, y: number) => number
  // The time of whatever was tapped
  near: (x: number, y: number) => number | undefined
  children?: preact.ComponentChildren
}

export function LookBack({ hours, near, children }: Ways) {
  const held = useRef<{ id: number; x: number; y: number; far: number; moved: number; words?: HTMLElement } | undefined>(undefined)

  const down = (e: PointerEvent) => {
    if (held.current || e.button) return
    cancelAnimationFrame(moving)
    // A tap on the words is about what they say.
    const words = (e.currentTarget as Element).parentElement!.querySelector<HTMLElement>('.opens')
    const on = words && holds(words, e)
    if (on) press(words)
    held.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: back.value, moved: 0, ...(on ? { words } : {}) }
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const one = held.current
    if (one?.id !== e.pointerId) return
    const box = (e.currentTarget as Element).getBoundingClientRect()
    const [dx, dy] = [e.clientX - one.x, e.clientY - one.y]
    one.moved += Math.hypot(dx, dy)
    one.far += hours(dx, dy, one.x - box.left, one.y - box.top)
    one.x = e.clientX
    one.y = e.clientY
    if (one.moved <= 6) return
    if (one.words) release(one.words)
    delete one.words
    back.value = stretched(one.far)
  }
  const up = (e: PointerEvent) => {
    const one = held.current
    if (one?.id !== e.pointerId) return
    held.current = undefined
    const tapped = one.moved <= 6 && e.type === 'pointerup'
    if (one.words) release(one.words, tapped)
    if (tapped && one.words) {
      one.words.click()
      return home()
    }
    const box = (e.currentTarget as Element).getBoundingClientRect()
    const t = tapped ? near(e.clientX - box.left, e.clientY - box.top) : undefined
    if (t !== undefined && t <= today.value) glide(clamp(today.value - t, 0, furthest), 520, 0, () => home(2800))
    else home()
  }
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: 0.25, ArrowDown: 0.25, ArrowRight: -0.25, ArrowUp: -0.25, PageDown: 1, PageUp: -1, Home: Infinity, End: -Infinity, Escape: -Infinity }[e.key]
    if (step === undefined) return
    e.preventDefault()
    cancelAnimationFrame(moving)
    back.value = clamp(back.value + step, 0, furthest)
  }

  const { lead, big, more } = say.value
  return (
    <div
      class="lookback" role="slider" tabIndex={0} aria-label={controls.lookBack} aria-valuemin={-furthest * 60} aria-valuemax={0}
      aria-valuenow={-Math.round(back.value * 60) || 0} aria-valuetext={[[lead, big].filter(Boolean).join(' '), more].filter(Boolean).join('. ')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} onBlur={() => back.value && home()}
    >
      {children}
    </div>
  )
}
