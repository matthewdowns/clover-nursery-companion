// Every look as a live picture of the same example day, which goes by once and then rests. Settings uses it too.
import { useSignal, type Signal } from '@preact/signals'
import type { ComponentType } from 'preact'
import { useEffect, useId, useLayoutEffect, useRef } from 'preact/hooks'
import type { Drawn } from '../../day/drawn.ts'
import { drawBloom } from '../../look/bloom.ts'
import { Crowd, ease, still } from '../../look/canvas.ts'
import { clamp, landOf, landUntil, lerp, type Span } from '../../look/day.ts'
import { drawHills } from '../../look/hills.ts'
import { night, time as light } from '../../state.ts'
import { choices, looks, type LookName } from '../../ui/choices.ts'
import { pickLook } from '../../ui/looks.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { Strip } from '../../ui/strip.tsx'
import { howLook } from '../../words/join.ts'
import { exampleWords, lookWords } from '../../words/looks.ts'

const [morning, evening] = [6.4, 17.35]
const feeds = [-6.4, -3.6, -0.9, 1.9, 4.8, 7.4, 9.9, 12.6, 14.7, 16]
const sleeps: Span[] = [[-5.9, -4], [-3.2, -1.2], [-0.4, 1.7], [2.4, 4.6], [5.3, 7.1], [8.4, 9.6], [10.8, 12.3], [13.2, 14.5]]
const diapers = [-3.3, 0.9, 4.95, 7.8, 10.1, 12.8, 15.1]
const day: Drawn = {
  feeds: feeds.map((t, i) => ({ id: `f${i}`, t, to: t + 0.3, by: 1 })), sleeps: sleeps.map(([from, to], i) => ({ id: `s${i}`, from, to })), diapers: diapers.map((t, i) => ({ id: `d${i}`, t })),
}
const before = [2.9, -2.1, 1.2, -0.8].map((off) => landOf([-14, -10.4, -7.2, -3.4, 0, 3.6, 6.6, 10.2, 13.6, 16.8].map((t) => [t + off, t + off + 2.4 + Math.abs(off) / 4] as const)))

// Drawn as wide as on a phone, and made smaller
const wide = 390
const shrunk = (paint: Paint): Paint => (ctx, w, h, time) => {
  ctx.scale(w / wide, w / wide)
  return paint(ctx, wide, (h * wide) / w, time)
}

const hills = (at: Signal<number>) => () => {
  const lights = new Crowd<Drawn['feeds'][number]>(420)
  return shrunk((ctx, w, h, time) => {
    const t = at.value
    lights.see(day.feeds.filter((one) => one.t <= t), time)
    const last = day.feeds.findLast((one) => one.t <= t)
    drawHills(ctx, {
      w, h, words: 190, base: h - 34, under: h, now: t, at: t, sky: t, dot: 1, night: night.value ? 1 : 0, red: choices.value.night === 'red', rise: 1,
      land: landUntil(sleeps.filter(([a]) => a < t), feeds, t - 30, t, sleeps.some(([a, b]) => a < t && b > t)), past: before, labels: 0, clock: () => '',
      lights: [...lights].map(({ item, k }) => ({ t: item.t, open: ease.out(k(time)), last: item === last ? 1 : 0, breath: 0 })),
    })
    return lights.busy(time)
  })
}

const bloom = (at: Signal<number>) => () => {
  const petals = new Crowd<Drawn['feeds'][number]>(520)
  return shrunk((ctx, w, h, time) => {
    const t = at.value
    const live = day.feeds.filter((one) => one.t <= t && t - one.t < 11.8)
    petals.see(live, time)
    drawBloom(ctx, {
      w, h, top: 24, dock: h - 84, x: w / 2, y: (h - 60) / 2, size: 1.02, at: t, knob: 1, dusk: light.value === 'day' ? 0 : 1, night: night.value ? 1 : 0, red: choices.value.night === 'red',
      bud: 0, asleep: 0, petals: [...petals].map(({ item, k }) => ({ t: item.t, shape: 'round', open: k(time), last: item.id === live.at(-1)?.id ? 1 : 0, breath: 0 })),
      sleeps: sleeps.filter(([a, b]) => a < t && b > t - 12).map(([a, b]) => [a, Math.min(b, t)] as const), diapers: diapers.filter((one) => one <= t && t - one < 11.8).map((one) => ({ t: one, open: 1 })),
    })
    return petals.busy(time)
  })
}

function sinceLast(at: number) {
  const minutes = Math.floor(((at - Math.max(...feeds.filter((one) => one <= at))) * 60) / 5) * 5
  return [String(Math.floor(minutes / 60)), String(minutes % 60).padStart(2, '0')] as const
}
const Since = ({ at }: { at: Signal<number> }) => {
  const [h, m] = sinceLast(at.value)
  return <p class="since">{h !== '0' && <span>{h}<small>h</small></span>}<span>{h === '0' ? Number(m) : m}<small>min</small></span></p>
}

const Canvas = ({ make, at }: { make: () => Paint; at: Signal<number> }) => <canvas ref={usePicture(make, { watch: () => at.value })} />

const pictures: Record<LookName, ComponentType<{ at: Signal<number> }>> = {
  hills: ({ at }) => <><Canvas make={hills(at)} at={at} /><Since at={at} /></>,
  bloom: ({ at }) => <><Canvas make={bloom(at)} at={at} /><Since at={at} /></>,
  blocks: ({ at }) => (
    <>
      <div class="one"><Since at={at} /><div class="ago"><Strip day={day} from={at.value - 24} to={at.value} until={at.value} mark={at.value} /></div></div>
      <div class="two"><small>{exampleWords.awake}</small><b>{Math.max(5, Math.floor((at.value % 2.3) * 12) * 5)}<small>min</small></b></div><div class="three"><small>{exampleWords.diaper}</small><b>{Math.max(5, Math.floor((at.value % 1.9) * 12) * 5)}<small>min</small></b></div>
    </>
  ),
}

// The day goes by in four seconds.
function useDay() {
  const at = useSignal(still() ? evening : morning)
  useEffect(() => {
    if (still()) return
    const start = performance.now() + 500
    let asked = requestAnimationFrame(function step(time) {
      const k = clamp((time - start) / 4000)
      at.value = lerp(morning, evening, ease.both(k))
      if (k < 1) asked = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(asked)
  }, [])
  return at
}

// Whichever picture is in the middle is the one: `near` hears of it. The page follows, once someone has touched them.
export function LookChooser({ near }: { near?: (look: LookName) => void }) {
  const at = useDay()
  const box = useRef<HTMLDivElement>(null)
  const name = useId()
  const finger = useRef<{ x: number; y: number }>(undefined)
  const settled = useRef<ReturnType<typeof setTimeout>>(undefined)
  const middle = useSignal<LookName>(choices.value.look ?? looks[Math.floor(looks.length / 2)]!)
  const card = (one: LookName) => box.current!.querySelector<HTMLElement>(`[data-look=${one}]`)!
  const sent = useRef(0) // Where they were made to scroll to. Only a finger that leaves them elsewhere has chosen.
  const centre = (one: LookName, behavior: ScrollBehavior) => {
    const [el, all] = [card(one), box.current!]
    sent.current = clamp(el.offsetLeft + el.offsetWidth / 2 - all.clientWidth / 2, 0, all.scrollWidth - all.clientWidth)
    all.scrollTo({ left: sent.current, behavior })
  }
  const pick = (one: LookName, from?: { x: number; y: number }) => {
    middle.value = one
    near?.(one)
    centre(one, still() ? 'instant' : 'smooth')
    pickLook(one, from)
  }
  useLayoutEffect(() => {
    centre(middle.value, 'instant')
    near?.(middle.value)
    const sized = new ResizeObserver(() => centre(middle.value, 'instant'))
    sized.observe(box.current!)
    return () => { sized.disconnect(); clearTimeout(settled.current) }
  }, [])
  const scrolled = () => {
    clearTimeout(settled.current)
    settled.current = setTimeout(() => {
      if (!box.current || Math.abs(box.current.scrollLeft - sent.current) < 2) return
      const at = box.current.scrollLeft + box.current.clientWidth / 2
      const off = (one: LookName) => Math.abs(card(one).offsetLeft + card(one).offsetWidth / 2 - at)
      const one = [...looks].sort((a, b) => off(a) - off(b))[0]!
      if (one === middle.value) return
      const { left, top, width, height } = card(one).getBoundingClientRect()
      pick(one, { x: left + width / 2, y: top + height / 2 })
    }, 140)
  }
  return (
    <div class="looks" ref={box} onScroll={scrolled} role="radiogroup" aria-label={howLook}>
      {looks.map((one) => {
        const Picture = pictures[one]
        return (
          <label key={one} class="look" data-look={one} data-time={light.value} data-amber={choices.value.night} onClick={(e) => { if (e.clientX) finger.current = { x: e.clientX, y: e.clientY } }}>
            <input
              type="radio" name={name} value={one} checked={middle.value === one} aria-label={`${lookWords[one].name}. ${lookWords[one].note}`}
              onChange={() => pick(one, finger.current)} onClick={() => { if (middle.value === one) pick(one, finger.current) }}
            />
            <span class="picture" aria-hidden="true"><Picture at={at} /></span>
          </label>
        )
      })}
    </div>
  )
}
