// A picture on a page of the Book. It's drawn when it comes near, a few days at a time, and let go when it's far away.
import { useEffect, useRef, useState } from 'preact/hooks'
import type { RefObject } from 'preact'
import { drawBouquet, turnOf } from '../../look/bouquet.ts'
import { ease, still, type Ctx } from '../../look/canvas.ts'
import { clamp } from '../../look/day.ts'
import { allHere, wholly, type Come, type Drawing, type PlateDay } from '../../look/plate.ts'
import { drawRange, skyOver } from '../../look/range.ts'
import { drawWeave, numberFont, type WeaveInk } from '../../look/weave.ts'
import { local, look, night, time, untouched } from '../../state.ts'
import { choices, type LookName } from '../../ui/choices.ts'
import { Means } from '../../ui/means.tsx'
import { goBeyond, open } from '../../ui/route.ts'
import { book } from '../../words/book.ts'
import { hourSay } from '../../words/time.ts'
import { dateOf } from '../days/calendar.ts'
import { today } from '../days/model.ts'

// The days in one picture, and what it says besides
export interface Plated {
  days: readonly PlateDay[]
  number: string // Blocks prints it over the days
  rows: number // How many days Blocks has room for
  month: number // Which one it's from, for the sky in Hills and the flowers in Bloom. 0 is the whole first year.
}

export interface Room {
  x: number
  y: number
  w: number
  h: number
  words: number // How far down the words on the sky go
}
export interface Air { dusk: number; night: number; red: boolean; ground: string; label: string; words: string; ink: WeaveInk } // `label` is the font of small words, and `words` is their colour.

// A flower by itself says which way its day goes around. The one on Today goes around twice a day.
function atPoles(ctx: Ctx, x: number, y: number, h: number, { label, words }: Air) {
  Object.assign(ctx, { font: label, fillStyle: words, textAlign: 'center', textBaseline: 'top' })
  ctx.fillText(hourSay(720, local.value), x, y + 2)
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(hourSay(0, local.value), x, y + h - 4)
}

export const drawings: Record<LookName, (ctx: Ctx, of: Plated, at: Room, air: Air, come: Come) => Drawing> = {
  hills: (ctx, { days, month }, { w, h, words }, air, come) => drawRange(ctx, { w, h, words, top: Math.max(h * 0.35, words + w * 0.1), sky: skyOver(month), night: !!air.night, red: air.red, ground: air.ground, days, come }),
  bloom: (ctx, { days, month }, { x, y, w, h }, light, come) => {
    const alone = days.length === 1
    if (alone) atPoles(ctx, x + w / 2, y, h, light)
    return drawBouquet(ctx, { x: x + w / 2, y: y + h / 2, wide: Math.min(w, h - (alone ? 38 : 0)), light, month, days, come })
  },
  blocks: (ctx, { days, number, rows }, at, { ink }, come) => drawWeave(ctx, { ...at, rows, number, ink, days, come }),
}

// Every font that a drawing writes these words with. A canvas doesn't ask for them by itself, and letters such as é have a file of
// their own.
export const fontsReady = (words: string, ...fonts: string[]) => Promise.all(fonts.map((one) => document.fonts.load(one, words))).catch(() => {})

// Draws a few days in each frame, so that the phone can do other things in between. False if it was stopped.
export async function slowly(drawing: Drawing, on: () => boolean): Promise<boolean> {
  let [since, count] = [performance.now(), 0]
  for (const _ of drawing) {
    if (++count % 5 && performance.now() - since < 8) continue
    await new Promise(requestAnimationFrame)
    if (!on()) return false
    since = performance.now()
  }
  return true
}

// Whether something is on the screen, or a page away from it
export function useNear<E extends Element>(): [RefObject<E | null>, boolean] {
  const box = useRef<E>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = box.current!
    const eye = new IntersectionObserver(([one]) => setNear(one!.isIntersecting), { root: el.closest('.place, .body'), rootMargin: '110% 0px' })
    eye.observe(el)
    return () => eye.disconnect()
  }, [])
  return [box, near]
}

export function airNow(canvas: Element): Air {
  const style = getComputedStyle(canvas)
  const [ground, slept, fed, number] = ['--sheet', '--slept', '--fed', '--print'].map((name) => style.getPropertyValue(name).trim()) as [string, string, string, string]
  return {
    dusk: time.value === 'evening' ? 1 : 0, night: night.value ? 1 : 0, red: night.value && choices.value.night === 'red', ground,
    label: `600 ${Math.max(13, parseFloat(style.fontSize) * 0.85)}px ${style.fontFamily}`, words: style.color,
    ink: { slept, fed, number, over: time.value === 'day' ? 'multiply' : 'screen' },
  }
}

const [apart, long] = [40, 440] // Milliseconds between two days, and until one has settled

interface PlateProps {
  of: Plated | undefined
  near?: boolean
  comes?: boolean // Its days come in one after another, once.
}
export function Plate({ of, near = true, comes = false }: PlateProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const came = useRef(!comes || still())
  useEffect(() => {
    const el = canvas.current!
    if (!near) el.width = el.height = 0
    if (!near || !of) return
    let run = 0
    const paint = async () => {
      const mine = ++run
      const on = () => mine === run
      const { offsetWidth: w, offsetHeight: h, width: before } = el
      if (!w || !h) return
      if (look.value === 'blocks') await fontsReady('0', `700 condensed 40px ${numberFont}`)
      if (!on()) return
      const above = el.parentElement!.querySelector('header')?.offsetHeight ?? 0
      const draw = (to: HTMLCanvasElement, scale: number, come: Come) => {
        Object.assign(to, { width: Math.round(w * scale), height: Math.round(h * scale) })
        const ctx = to.getContext('2d')!
        ctx.scale(scale, scale)
        return drawings[look.value](ctx, of, { x: 0, y: 0, w, h, words: above }, airNow(el), come)
      }
      const start = performance.now()
      for (let t = 0; !came.current; t = performance.now() - start) {
        came.current = t > of.days.length * apart + long || untouched() < t
        wholly(draw(el, 1.5, (i) => ease.out(clamp((t - i * apart) / long))))
        await new Promise(requestAnimationFrame)
        if (!on()) return
      }
      // Out of sight, so that nobody sees half a picture and the page changes only once
      const behind = document.createElement('canvas')
      if (await slowly(draw(behind, Math.min(3, devicePixelRatio), allHere), on)) {
        Object.assign(el, { width: behind.width, height: behind.height })
        el.getContext('2d')!.drawImage(behind, 0, 0)
        if (!before && !still()) el.animate({ opacity: [0, 1] }, 250)
      }
      behind.width = 0 // Safari keeps the room for it otherwise.
    }
    const sized = new ResizeObserver(() => void paint())
    sized.observe(el)
    return () => { run = -1; sized.disconnect() }
  }, [of, near, look.value, time.value, choices.value.night])
  return <canvas ref={canvas} width={0} height={0} aria-hidden="true" />
}

// A picture on a sheet, with how to read it. A tap makes a poster of it.
export const Proof = ({ of, what, each, span }: { of: Plated | undefined; what: string; each?: string; span?: string }) => (
  <button class="proof" style={{ '--turn': turnOf(of?.month ?? 0) }} onClick={() => open(`poster/${what}`)}>
    <Plate of={of} />
    <Means {...each && { each }} {...span && { span }} />
    <span>{book.takeOut}</span>
  </button>
)

// What a picture shows is in Days too, in words. `to` is the day after its last one.
export function InDays({ show, to }: { show: keyof typeof book.inDays; to: number }) {
  const go = () => {
    goBeyond(dateOf(Math.min(today.value, to - 1)))
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.day[aria-pressed=true]')?.focus({ preventScroll: true })) // The sheet has shut by then.
  }
  return <button class="quiet" onClick={go}>{book.inDays[show]}</button>
}
