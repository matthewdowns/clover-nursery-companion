// Drawing on a canvas, and only when something has changed.
import { clamp, random } from './day.ts'

export type Ctx = CanvasRenderingContext2D
export type Id = string | number
// Whether anything is still moving. A glow that swells over seconds looks the same with a few pictures a second, and
// takes a fifth of the battery.
export type Moving = boolean | 'slowly'

export class Painter {
  readonly #canvas: HTMLCanvasElement
  readonly #paint: (ctx: Ctx, w: number, h: number, time: number) => Moving
  #asked = 0
  #later: ReturnType<typeof setTimeout> | undefined

  // If nothing moves after `paint`, nothing runs until the next kick.
  constructor(canvas: HTMLCanvasElement, paint: (ctx: Ctx, w: number, h: number, time: number) => Moving) {
    this.#canvas = canvas
    this.#paint = paint
  }

  kick = () => {
    this.#asked ||= requestAnimationFrame(this.#run)
  }

  // Right away, so there's never an empty frame
  draw() {
    cancelAnimationFrame(this.#asked)
    this.#run(performance.now())
  }

  stop() {
    cancelAnimationFrame(this.#asked)
    clearTimeout(this.#later)
    this.#asked = 0
  }

  #run = (time: number) => {
    this.#asked = 0
    clearTimeout(this.#later)
    const { offsetWidth: w, offsetHeight: h } = this.#canvas
    if (!w || !h) return
    const scale = Math.min(3, window.devicePixelRatio || 1)
    const [wide, high] = [Math.round(w * scale), Math.round(h * scale)]
    if (this.#canvas.width !== wide || this.#canvas.height !== high) {
      this.#canvas.width = wide
      this.#canvas.height = high
    }
    const ctx = this.#canvas.getContext('2d')!
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const moving = this.#paint(ctx, w, h, time)
    if (moving === 'slowly') this.#later = setTimeout(this.kick, 70)
    else if (moving) this.kick()
  }
}

export const ease = {
  out: (k: number) => 1 - (1 - k) ** 3,
  both: (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2),
  // Goes a little past the end and settles back
  open: (k: number) => 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2,
}

export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// A tap ends whatever takes longer than a second. The small movements that answer a tap go on.
let ended = -Infinity
export const endAll = () => { ended = performance.now() }
interface Move {
  from: number
  to: number
  start: number
  long: number
  ease: (k: number) => number
}
const isOver = ({ start, long }: Move, time: number) => time >= start + long || (long > 1000 && start < ended)

// Named values on their way somewhere
export class Moves {
  #all = new Map<string, Move>()

  go(name: string, from: number, to: number, long: number, easing = ease.out, wait = 0) {
    this.#all.set(name, { from, to, start: performance.now() + wait, long: still() ? 1 : long, ease: easing })
  }

  at(name: string, time: number, otherwise: number) {
    const one = this.#all.get(name)
    if (!one) return otherwise
    return isOver(one, time) ? one.to : one.from + (one.to - one.from) * one.ease(clamp((time - one.start) / one.long))
  }

  // The value itself. Whenever its target changes, it sets off from where it is.
  follow(name: string, target: number, time: number, long: number, easing = ease.both) {
    const one = this.#all.get(name)
    if (!one) this.#all.set(name, { from: target, to: target, start: -Infinity, long: 1, ease: easing })
    else if (one.to !== target) this.go(name, this.at(name, time, target), target, long, easing)
    return this.at(name, time, target)
  }

  busy(time: number) {
    for (const one of this.#all.values()) if (!isOver(one, time)) return true
    return false
  }
}

// Numbers that glide to wherever they're told to be
export class Glide {
  #all = new Map<Id, number>()
  #now = 0
  #last = 0 // how long the last frame took
  #far = false

  // Once for each frame, before any `to`
  begin(time: number) {
    this.#last = clamp(time - this.#now, 0, 50) // A frame's time can lie before that of a picture drawn right away.
    this.#now = time
    this.#far = false
  }

  to(id: Id, target: number, near: number) {
    const had = this.#all.get(id)
    let v = had === undefined || still() ? target : target + (had - target) * Math.exp(-this.#last / 90)
    if (Math.abs(v - target) < near) v = target
    else this.#far = true
    this.#all.set(id, v)
    return v
  }

  get busy() {
    return this.#far
  }
}

// Things that come and go. Each takes a moment to arrive, and as long to leave after it's gone from the list.
export class Crowd<T extends { id: Id }> {
  readonly #long: number
  readonly #gap: number
  #all = new Map<Id, { item: T; here: boolean; start: number }>()
  #met = false

  // The ones there at first come one after another, `gap` apart. Without a gap they're simply there.
  constructor(long: number, gap = 0) {
    this.#long = still() ? 1 : long
    this.#gap = gap
  }

  see(items: readonly T[], time: number) {
    const ids = new Set(items.map((one) => one.id))
    items.forEach((item, i) => {
      const one = this.#all.get(item.id)
      if (!one) this.#all.set(item.id, { item, here: true, start: this.#met ? time : this.#gap && !still() ? time + i * this.#gap : -Infinity })
      else {
        one.item = item
        if (!one.here) this.#turn(one, time)
      }
    })
    for (const [id, one] of this.#all) {
      if (one.here && !ids.has(id)) this.#turn(one, time)
      if (!one.here && time > one.start + this.#long) this.#all.delete(id)
    }
    this.#met = true
  }

  // From 0, not here yet, to 1
  *[Symbol.iterator](): Generator<{ item: T; k: (time: number) => number }> {
    for (const one of this.#all.values()) yield { item: one.item, k: (time) => this.#at(one, time) }
  }

  busy(time: number) {
    for (const one of this.#all.values()) if (time < one.start + this.#long) return true
    return false
  }

  #at(one: { here: boolean; start: number }, time: number) {
    const k = clamp((time - one.start) / this.#long)
    return one.here ? k : 1 - k
  }

  // Turning back halfway starts from where it is.
  #turn(one: { here: boolean; start: number }, time: number) {
    const k = this.#at(one, time)
    one.here = !one.here
    one.start = time - (one.here ? k : 1 - k) * this.#long
  }
}

const spare = new Map<string, HTMLCanvasElement>()

// An empty canvas to work on the side, with its top left corner at `x`, `y`
export function layer(name: string, x: number, y: number, w: number, h: number, scale: number) {
  let canvas = spare.get(name)
  if (!canvas) spare.set(name, (canvas = document.createElement('canvas')))
  const [wide, high] = [Math.ceil(w * scale), Math.ceil(h * scale)]
  if (canvas.width !== wide || canvas.height !== high) {
    canvas.width = wide
    canvas.height = high
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, wide, high)
  ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale)
  const onto = (to: Ctx, alpha = 1) => {
    to.save()
    to.globalAlpha = alpha
    to.setTransform(scale, 0, 0, scale, 0, 0)
    to.drawImage(canvas, x, y, wide / scale, high / scale)
    to.restore()
  }
  return { ctx, onto }
}

let tile: HTMLCanvasElement | undefined

// A fine grain. It gives the skies some tooth, and hides the bands that a phone's screen makes of a slow gradient.
export function grain(ctx: Ctx, w: number, h: number, alpha: number) {
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = tile.height = 192
    const on = tile.getContext('2d')!
    const dots = on.createImageData(192, 192)
    const next = random(7)
    for (let i = 0; i < dots.data.length; i += 4) {
      dots.data[i] = dots.data[i + 1] = dots.data[i + 2] = 128 + (next() + next() - 1) * 127
      dots.data[i + 3] = 255
    }
    on.putImageData(dots, 0, 0)
  }
  const scale = ctx.getTransform().a
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = 'overlay'
  ctx.scale(1 / scale, 1 / scale)
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!
  ctx.fillRect(0, 0, w * scale, h * scale)
  ctx.restore()
}
