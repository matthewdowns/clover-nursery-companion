// Today's canvas, and the ways to look back in time on it
import { computed, signal } from '@preact/signals'
import { useRef } from 'preact/hooks'
import { nameOfChild, numberInView, turnTo } from '../../children.ts'
import { during } from '../../day/log.ts'
import { ease, still } from '../../look/canvas.ts'
import { clamp } from '../../look/day.ts'
import { asleep, back, children, drawing, drawingOf, expecting, feeding, furthest, hereOf, hours as today, logFor, look, night, now, say, sentence } from '../../state.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { press, release } from '../../ui/press.ts'
import { behind } from '../../visit.ts'
import { controls } from '../../words/controls.ts'
import { pictureWords, type Mark } from '../../words/looks.ts'
import { lookBackOf } from '../../words/shelf.ts'
import { empty } from './slot.tsx'

// The children stand side by side, in the order they were born, and one of them is in the picture. With one child there's
// one place.
const places = computed(() => (children.value.length ? children.value.map(({ number }) => number || 1) : [1]))
export const inPicture = computed(() => Math.max(0, places.value.indexOf(numberInView.value)))
export const turning = 320 // how long it takes to turn from one to the next, in milliseconds
export function pictureOf(nth: number) {
  const number = places.value[nth] ?? numberInView.value
  if (number === numberInView.value) return { number, day: drawing.value, asleep: asleep.value, feeding: feeding.value }
  const { feeds, sleeps } = logFor(number)
  return { number, day: drawingOf(number), asleep: during(sleeps, now.value), feeding: during(feeds, now.value) }
}

const minute = computed(() => Math.floor(today.value * 60))

export const useTodayPicture = (make: (canvas: HTMLCanvasElement) => Paint) => usePicture(make, {
  watch: () => [inPicture.value, drawing.value, minute.value, back.value, behind.value, empty.value, asleep.value, expecting.value],
  beside: '.picture, .slot, .dock, .words',
})

// Where the picture ends, and whether the buttons stand beside it, as on a phone that lies on its side. If they're
// shelves, what was just written down stands in the picture, and that's where it ends.
export function floorOf(page: HTMLElement) {
  const [box, slot] = ['.picture', '.slot'].map((one) => page.querySelector<HTMLElement>(one)!) as [HTMLElement, HTMLElement]
  const [ends, beside] = [box.offsetTop + box.offsetHeight, box.offsetWidth < page.offsetWidth - 40]
  const within = beside && slot.offsetHeight > 0 && slot.offsetLeft < box.offsetWidth
  return { ends, beside, within, floor: within ? slot.offsetTop : ends, foot: slot.offsetTop + slot.offsetHeight }
}

// A running feed breathes, unless it's night or the phone asks for stillness.
export const breathes = () => !night.value && !still()
export const breathAt = (time: number) => 0.5 - 0.5 * Math.cos((time / 3600) * Math.PI * 2)

// Whoever touches the picture gets to know what's in it.
const touched = signal(false)
let untouched: ReturnType<typeof setTimeout>
const lookAtIt = (still = false) => {
  clearTimeout(untouched)
  touched.value = true
  if (!still) untouched = setTimeout(() => { touched.value = false }, 3600)
}
const marks: Record<Mark, string> = {
  up: 'M1 12.5C5 12.5 5 4 8 4s3 8.5 7 8.5', down: 'M1 4C5 4 5 12.5 8 12.5S11 4 15 4', dot: 'M8 4.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 1 0 0-6.8',
  petal: 'M8 15C3.5 11 3.5 4.5 8 1c4.5 3.5 4.5 10 0 14', arc: 'M2 12.5a7 7 0 0 1 12 0', bar: 'M2 4.5h12v7H2z', line: 'M8 2.5v11',
}
export const Key = () => (
  <p class={`key ${touched.value && !expecting.value ? 'on' : ''}`} aria-hidden="true">
    {pictureWords[look.value].marks.map(([mark, words]) => <span key={mark}><svg viewBox="0 0 16 16" data-mark={mark}><path d={marks[mark]} /></svg>{words}</span>)}
  </p>
)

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

export interface Look {
  // How many hours a drag is worth, for a finger that was at `x`, `y`
  hours: (dx: number, dy: number, x: number, y: number) => number
  // The time of whatever was tapped
  near: (x: number, y: number) => number | undefined
  number?: number // Whose day it is, where that isn't always whoever is in view
  children?: preact.ComponentChildren
}

export function LookBack({ hours, near, number, children }: Look) {
  const held = useRef<{ id: number; x: number; y: number; far: number; moved: number; words?: HTMLElement } | undefined>(undefined)

  // The words open what they're about at the click that follows. A sheet that's there before gets that click on its backdrop,
  // and shuts again.
  const words = useRef<HTMLElement | undefined>(undefined)
  const click = () => {
    const one = words.current
    words.current = undefined
    one?.click()
  }

  const down = (e: PointerEvent) => {
    if (held.current || e.button) return
    words.current = undefined
    if (number) turnTo(number)
    lookAtIt(true)
    cancelAnimationFrame(moving)
    // A tap on the words is about what they say.
    const says = (e.currentTarget as Element).parentElement!.querySelector<HTMLElement>('.opens')
    const on = says && holds(says, e)
    if (on) press(says)
    held.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: back.value, moved: 0, ...(on ? { words: says } : {}) }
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
    lookAtIt()
    const tapped = one.moved <= 6 && e.type === 'pointerup'
    if (one.words) release(one.words, tapped)
    if (tapped && one.words) {
      words.current = one.words
      return home()
    }
    const box = (e.currentTarget as Element).getBoundingClientRect()
    const t = tapped ? near(e.clientX - box.left, e.clientY - box.top) : undefined
    if (t !== undefined && t <= today.value) glide(clamp(today.value - t, 0, furthest), 520, 0, () => home(2800))
    // Where a finger let go, there's time to read it and to open the entry.
    else home(back.value > 0.01 && back.value <= furthest ? 2400 : 0)
  }
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: 0.25, ArrowDown: 0.25, ArrowRight: -0.25, ArrowUp: -0.25, PageDown: 1, PageUp: -1, Home: Infinity, End: -Infinity, Escape: -Infinity }[e.key]
    if (step === undefined) return
    e.preventDefault()
    if (number) turnTo(number)
    lookAtIt()
    cancelAnimationFrame(moving)
    back.value = clamp(back.value + step, 0, furthest)
  }

  const elsewhere = number && number !== numberInView.value
  const { lead, big, more } = elsewhere ? sentence(hereOf(number)) : say.value
  return (
    <div
      class="lookback" role="slider" tabIndex={0} aria-label={number ? lookBackOf(nameOfChild(number)) : controls.lookBack} aria-valuemin={-furthest * 60} aria-valuemax={0}
      aria-valuenow={(!elsewhere && -Math.round(back.value * 60)) || 0} aria-valuetext={[[lead, big].filter(Boolean).join(' '), more].filter(Boolean).join('. ')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={click} onKeyDown={key} onBlur={() => back.value && home()}
    >
      {children}
    </div>
  )
}
