// Where the family stands: behind today's own hill in Hills, on paper in Bloom. Blocks needs no picture for it.
import { computed } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { landsBefore } from '../../day/drawn.ts'
import { drawRoom } from '../../look/bloom.ts'
import { clamp, landUntil, rolling, type Span } from '../../look/day.ts'
import { drawHills, hillOf, paints, place, type HillsScene } from '../../look/hills.ts'
import { asleep, children, drawing, expecting, hours, night, time } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { usePicture } from '../../ui/picture.ts'

const past = computed(() => landsBefore(drawing.value, 4))
const across = 11.2 // Hours from one edge to the other
const isNight = () => (night.value ? 1 : 0)

// Today's land, with this moment at its right edge. The children are lights on it, at `lights` of its width.
function sceneOf(w: number, h: number, words: number, foot: number, lights: readonly number[]): HillsScene {
  const { feeds, sleeps } = drawing.value
  const t = hours.value
  const slept = sleeps.map((one): Span => [one.from, one.to])
  const fed = feeds.map((one) => one.t)
  return {
    shine: clamp((h - foot - words) / 160, 0, 1), // On a small phone the sun stands right under the words.
    w: w / place, h, words, base: h - foot, under: 0, now: t, at: t, sky: expecting.value ? 6.75 : ((t % 24) + 24) % 24, dot: 0, night: isNight(), red: choices.value.night === 'red', rise: 1,
    land: rolling(landUntil(slept, fed, t - 48, t, !!asleep.value), slept, fed, t - 48, t), past: past.value, labels: 0, clock: () => '',
    lights: lights.map((x) => ({ t: t - (1 - x) * across, open: 1, last: 1, breath: 0 })),
  }
}

interface Props {
  lights: readonly number[]
  children: ComponentChildren
}
const watch = () => [drawing.value, hours.value, expecting.value, children.value]

export function Hills({ lights, children }: Props) {
  const scene = (canvas: HTMLCanvasElement, w: number, h: number) => {
    const part = (name: string) => canvas.parentElement!.querySelector<HTMLElement>(name)!
    const feet = part('.family')
    return sceneOf(w, h, part('.spoken').offsetHeight + 24, h - feet.offsetTop - feet.offsetHeight, lights)
  }
  const land = usePicture((canvas) => (ctx, w, h) => {
    const one = scene(canvas, w, h)
    drawHills(ctx, one)
    // What stands below goes on in the colour of this ground.
    canvas.closest<HTMLElement>('.sheet')!.style.setProperty('--ground', one.night ? '#000' : paints(one.sky).ground)
    return false
  }, { watch, beside: '.spoken' })
  const front = usePicture((canvas) => (ctx, w, h) => {
    ctx.clip(hillOf(scene(canvas, w, h)))
    ctx.drawImage(land.current!, 0, 0, w, h)
    return false
  }, { watch, beside: '.spoken' })
  return <><canvas ref={land} aria-hidden="true" />{children}<canvas ref={front} aria-hidden="true" /></>
}

export function Bloom({ children }: Props) {
  const room = usePicture(() => (ctx, w, h) => {
    drawRoom(ctx, { w, h: h + 40, top: 12, dock: h, at: hours.value, dusk: time.value === 'day' ? 0 : 1, night: isNight() })
    return false
  }, { watch })
  return <><canvas ref={room} aria-hidden="true" />{children}</>
}
