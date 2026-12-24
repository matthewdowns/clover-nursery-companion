// Bloom: a clock that remembers. Each feed is a petal where the hour hand was, and sleep is a band around the dial.
// The petals' shapes say who fed: round for one parent, pointed for the other.
import { ease, grain, layer, type Ctx } from './canvas.ts'
import { clamp, lerp, smooth, type Span } from './day.ts'
import { byHour, fade, mix, redden } from './ink.ts'

export type Shape = 'round' | 'pointed'

const text = 'ui-rounded, "Nunito Variable", Nunito, system-ui, sans-serif'
const ring = 99
const wide = 15
export const reach = 183 // from the middle of the dial to the outside of its numbers

// Pointing up, with the middle of the dial at 0, 0. Everything inside the ring is hidden behind the face.
const leaves: Record<Shape, string> = {
  round: 'M0-52C24-70 41-104 36-131C33-148 17-156 0-156C-17-156-33-148-36-131C-41-104-24-70 0-52Z',
  pointed: 'M0-52C20-68 38-96 35-119C33-136 15-146 0-159C-15-146-33-136-35-119C-38-96-20-68 0-52Z',
}
let paths: Record<Shape, Path2D> | undefined
const leaf = (shape: Shape) => (paths ??= { round: new Path2D(leaves.round), pointed: new Path2D(leaves.pointed) })[shape]

// The wall behind, the arch's paper from its lit side to its edge, and the clay the buttons sit on
export const room = byHour([
  [6.4, { wall: ['#a9a9b8', '#a29daa'], paper: ['#efe6e1', '#e4d9d4', '#d4c7c3'], clay: ['#d2ab9b', '#c79d8b', '#bd907d'] }],
  [7.6, { wall: ['#dbd0cc', '#d2c2ba'], paper: ['#fff8f0', '#f9ede2', '#efdfd1'], clay: ['#e0b39d', '#d7a38b', '#d0977d'] }],
  [9.6, { wall: ['#cdd3c7', '#c3cabd'], paper: ['#fefbf6', '#f6f1e9', '#ece5da'], clay: ['#dcb19b', '#d3a088', '#cd977d'] }],
  [15, { wall: ['#d0d2c3', '#c8c8b7'], paper: ['#fefbf4', '#f7f0e5', '#eee3d4'], clay: ['#dcb098', '#d39e84', '#cc9478'] }],
  [17.33, { wall: ['#dccab5', '#d2b59d'], paper: ['#fff8ec', '#faeddc', '#f1dcc6'], clay: ['#dca688', '#d29474', '#ca8a69'] }],
  [18.4, { wall: ['#b9b0b6', '#afa2a6'], paper: ['#fbebdc', '#f3dfcf', '#e7cfc0'], clay: ['#d5a996', '#ca9983', '#bf8b74'] }],
  [19.6, { wall: ['#9a9dae', '#9092a3'], paper: ['#f0dccf', '#e8d0c4', '#d8bdb1'], clay: ['#d3a898', '#c89a88', '#bd8b78'] }],
])

// The same room with the lights low, whatever the hour
const low = { wall: ['#4a3c3b', '#3a2e2d'], paper: ['#69554d', '#5b4841', '#4c3b36'], clay: ['#74432f', '#653a2b', '#532f24'] }
type Room = Pick<BloomScene, 'at' | 'dusk'>
function roomAt({ at, dusk }: Room) {
  const p = room(at)
  const lit = (name: keyof typeof low) => p[name].map((one, i) => mix(one, low[name][i]!, dusk))
  return { wall: lit('wall'), paper: lit('paper'), clay: lit('clay') }
}
export const edgesAt = (s: Room): [wall: string, clay: string] => {
  const { wall, clay } = roomAt(s)
  return [wall[0]!, clay[1]!]
}

const byDay = {
  track: '#e2dace', high: '#ffffff', low: 'rgba(105,80,58,.26)', number: '#7d7064', dot: '#c3b7a9',
  petal: ['#ffe6d6', '#f4a988'], last: ['#ffcfae', '#ec7f4e'], glow: '#ee8250', glowing: 0.75, thick: 0.92, blend: 'multiply',
  face: ['#fffefb', '#f3ede4'], cast: 'rgba(138,90,60,.26)', sleep: '#7f8ac9', diaper: '#86a47d', knob: '#fffdf9', vein: '#c8583a', age: 0.55,
} as const
const byDusk = {
  track: '#735d54', high: 'rgba(255,232,216,.2)', low: 'rgba(24,12,8,.5)', number: '#d9c3b5', dot: '#94796c',
  petal: ['#9c5640', '#dc8b6b'], last: ['#ffb48c', '#ff9767'], glow: '#ff9a68', glowing: 0.5, thick: 0.92, blend: 'source-over',
  face: ['#5f4c45', '#503f39'], cast: 'rgba(24,12,8,.55)', sleep: '#a3aae2', diaper: '#a4c698', knob: '#ffe9d8', vein: '#ffd9c2', age: 0.55,
} as const
const byNight = {
  track: '#1c110a', high: '#25160c', low: '#000000', number: '#a3622f', dot: '#4a2b15',
  petal: ['#3a1d0a', '#8a4517'], last: ['#c76a24', '#f59a4c'], glow: '#e07a28', glowing: 0.6, thick: 0.95, blend: 'lighten',
  face: ['#0c0604', '#080403'], cast: 'rgba(0,0,0,.8)', sleep: '#7c4a26', diaper: '#b56c31', knob: '#ffb469', vein: '#e07a28', age: 0.68,
} as const

// `open` is how far it has opened, and `last` how much it's the latest one: 0 to 1, as one takes over from another.
export interface Petal { t: number; shape: Shape; open: number; last: number; breath: number }

export interface BloomScene {
  w: number
  h: number
  top: number // the top of the arch
  dock: number // where the clay starts
  x: number
  y: number // the middle of the dial
  size: number // 1 is the size it was drawn at. Without a size there's only the room.
  at: number // the moment in view
  knob: number // 0 to 1, for the one that marks it
  dusk: number // 0 to 1, as the evening comes
  night: number
  red: boolean // The night is red, and not amber.
  petals: readonly Petal[]
  bud: number // 1 while the flower is still closed. It opens and is gone at 0.
  sleeps: readonly Span[]
  asleep: number // 0 to 1
  diapers: readonly { t: number; open: number }[]
  timeless?: boolean // Without the hours around it, where it's a flower and tells no time
}

const turn = (t: number) => ((((t % 12) + 12) % 12) / 6 - 0.5) * Math.PI

export function drawRoom(ctx: Ctx, s: Pick<BloomScene, 'w' | 'h' | 'top' | 'dock' | 'at' | 'dusk' | 'night'>) {
  if (s.night < 1) {
    const p = roomAt(s)
    const wall = ctx.createLinearGradient(0, 0, 0, s.dock)
    wall.addColorStop(0, p.wall[0]!)
    wall.addColorStop(1, p.wall[1]!)
    ctx.fillStyle = wall
    ctx.fillRect(0, 0, s.w, s.h)

    const r = s.w / 2
    const arch = new Path2D()
    arch.moveTo(0, s.dock + 40)
    arch.lineTo(0, s.top + r)
    arch.arc(r, s.top + r, r, Math.PI, 0)
    arch.lineTo(s.w, s.dock + 40)
    arch.closePath()
    const lit = ctx.createRadialGradient(s.w * 0.32, s.top + 30, 0, s.w * 0.32, s.top + 30, Math.max(s.w, s.dock - s.top) * 1.02)
    lit.addColorStop(0, p.paper[0]!)
    lit.addColorStop(0.46, p.paper[1]!)
    lit.addColorStop(1, p.paper[2]!)
    ctx.save()
    ctx.shadowColor = fade(mix(p.wall[1]!, '#2a2018', 0.62), 0.42)
    ctx.shadowBlur = 34 * ctx.getTransform().a
    ctx.shadowOffsetY = -5 * ctx.getTransform().a
    ctx.fillStyle = lit
    ctx.fill(arch)
    ctx.restore()
    const rim = ctx.createLinearGradient(0, s.top, 0, s.top + r * 0.8)
    rim.addColorStop(0, fade('#ffffff', lerp(0.95, 0.16, s.dusk)))
    rim.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.save()
    ctx.clip(arch)
    ctx.strokeStyle = rim
    ctx.lineWidth = 3
    ctx.stroke(arch)
    const shade = ctx.createLinearGradient(0, s.dock - 22, 0, s.dock)
    shade.addColorStop(0, fade(p.clay[2]!, 0))
    shade.addColorStop(1, fade(p.clay[2]!, 0.26))
    ctx.fillStyle = shade
    ctx.fillRect(0, s.dock - 22, s.w, 22)
    ctx.restore()

    const clay = ctx.createLinearGradient(0, s.dock, 0, s.h)
    clay.addColorStop(0, p.clay[0]!)
    clay.addColorStop(0.6, p.clay[1]!)
    clay.addColorStop(1, p.clay[2]!)
    ctx.fillStyle = clay
    ctx.fillRect(0, s.dock, s.w, s.h - s.dock)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, s.dock, s.w, s.h - s.dock)
    ctx.clip()
    grain(ctx, s.w, s.h, 0.085)
    ctx.restore()
    ctx.fillStyle = fade(mix(p.clay[2]!, '#3a1c10', 0.5), 0.5)
    ctx.fillRect(0, s.dock - 1.5, s.w, 1.5)
    ctx.fillStyle = fade('#ffeee0', lerp(0.6, 0.14, s.dusk))
    ctx.fillRect(0, s.dock, s.w, 1.5)
  }
  if (s.night > 0) {
    ctx.save()
    ctx.globalAlpha = s.night
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, s.w, s.h)
    const r = s.w / 2
    ctx.beginPath()
    ctx.moveTo(0, s.dock)
    ctx.lineTo(0, s.top + r)
    ctx.arc(r, s.top + r, r, Math.PI, 0)
    ctx.lineTo(s.w, s.dock)
    ctx.closePath()
    const warm = ctx.createRadialGradient(r, s.top + r, 0, r, s.top + r, s.w * 0.72)
    warm.addColorStop(0, '#1a1009')
    warm.addColorStop(0.62, '#0b0705')
    warm.addColorStop(1, '#050302')
    ctx.fillStyle = warm
    ctx.fill()
    ctx.fillStyle = '#0d0704'
    ctx.fillRect(0, s.dock, s.w, s.h - s.dock)
    ctx.fillStyle = '#21130b'
    ctx.fillRect(0, s.dock, s.w, 1)
    ctx.restore()
  }
}

function drawDial(ctx: Ctx, s: BloomScene, c: typeof byDay | typeof byDusk | typeof byNight) {
  const px = ctx.getTransform().a
  const age = (t: number) => (s.at - t) / 12
  const faded = (t: number) => 1 - c.age * clamp(age(t))
  ctx.save()
  ctx.translate(s.x, s.y)
  ctx.scale(s.size, s.size)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${14 / Math.min(1, s.size * 1.04)}px ${text}`
  for (let i = 0; i < 12 && !s.timeless; i++) {
    const a = turn(i)
    const [x, y] = [175 * Math.cos(a), 175 * Math.sin(a)]
    if (i % 3) {
      ctx.fillStyle = c.dot
      ctx.beginPath()
      ctx.arc(x, y, 1.6, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillStyle = c.number
      ctx.fillText(String(i || 12), x, y + 0.5)
    }
  }

  const shade = ([near, far]: readonly [string, string], end = 160) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, end)
    g.addColorStop(0.62, near)
    g.addColorStop(1, far)
    return g
  }
  const [older, newest] = [shade(c.petal), shade(c.last)]
  // A flower that's still closed: two rows of petals, folded close. They open wide as it goes.
  if (s.bud > 0) {
    const closed = smooth(s.bud)
    const inner = shade([c.petal[0], mix(c.petal[1], c.last[1], 0.4)], 142)
    for (let i = 0; i < 16; i++) {
      const front = i > 7
      ctx.save()
      ctx.rotate(((i + (front ? 0 : 0.5)) * Math.PI) / 4)
      ctx.scale(lerp(1, 1.25, closed), lerp(1.06, front ? 0.83 : 0.92, closed))
      ctx.globalCompositeOperation = c.blend
      ctx.globalAlpha = c.thick * 0.82 * smooth(s.bud * 1.6)
      ctx.fillStyle = front ? inner : older
      ctx.fill(leaf('round'))
      ctx.restore()
    }
  }
  for (const one of s.petals) {
    if (one.open <= 0) continue
    // It slides out from behind the face, and widens as it comes.
    const k = ease.open(clamp(one.open))
    ctx.save()
    ctx.rotate(turn(one.t) + Math.PI / 2)
    ctx.scale(lerp(0.4, 1, k), lerp(0.62, 1, k))
    const there = clamp(one.open * 1.5)
    if (one.last < 1) {
      ctx.save()
      ctx.globalCompositeOperation = c.blend
      ctx.globalAlpha = faded(one.t) * c.thick * there * (1 - one.last)
      ctx.fillStyle = older
      ctx.fill(leaf(one.shape))
      ctx.restore()
    }
    if (one.last > 0) {
      ctx.globalAlpha = there * one.last
      ctx.fillStyle = newest
      ctx.shadowColor = fade(c.glow, Math.min(1, c.glowing * clamp(one.open) * (1 + one.breath * 0.3)))
      ctx.shadowBlur = (30 + one.breath * 16) * px * s.size
      ctx.fill(leaf(one.shape))
      ctx.shadowColor = 'transparent'
      ctx.fill(leaf(one.shape))
    }
    ctx.restore()
  }

  ctx.save()
  ctx.shadowColor = c.cast
  ctx.shadowBlur = 18 * px * s.size
  ctx.shadowOffsetY = 5 * px * s.size
  const face = ctx.createRadialGradient(-26, -54, 0, -26, -54, 195)
  face.addColorStop(0, c.face[0])
  face.addColorStop(1, c.face[1])
  ctx.fillStyle = face
  ctx.beginPath()
  ctx.arc(0, 0, ring + wide / 2 + 1, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  const loop = (r: number, width: number, style: string | CanvasGradient) => {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.lineWidth = width
    ctx.strokeStyle = style
    ctx.stroke()
  }
  const lines = (a: string, b: string) => {
    const g = ctx.createLinearGradient(0, -ring, 0, ring)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    return g
  }
  loop(ring, wide, c.track)
  loop(ring + wide / 2, 1.1, lines(c.low, c.high))
  loop(ring - wide / 2, 1.1, lines(c.high, c.low))

  const pad = 0.075 // the round end of a band
  ctx.lineCap = 'round'
  ctx.lineWidth = wide
  ctx.strokeStyle = c.sleep
  for (const [from, to] of s.sleeps) {
    const [a, b] = [Math.max(from, s.at - 11.74), Math.min(to, s.at)]
    if (b - a <= 0) continue
    const long = ((b - a) / 6) * Math.PI
    const start = turn(a) + Math.min(pad, long / 2)
    const end = turn(a) + long - (to >= s.at ? 0 : pad)
    ctx.globalAlpha = faded(b)
    ctx.beginPath()
    ctx.arc(0, 0, ring, start, Math.max(start + 0.001, end))
    ctx.stroke()
  }
  ctx.fillStyle = c.diaper
  for (const one of s.diapers) {
    if (one.open <= 0) continue
    ctx.globalAlpha = faded(one.t) * clamp(one.open)
    ctx.beginPath()
    ctx.arc(ring * Math.cos(turn(one.t)), ring * Math.sin(turn(one.t)), 4.4 * ease.open(clamp(one.open)), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = s.knob
  ctx.shadowColor = 'rgba(91,58,34,.45)'
  ctx.shadowBlur = 6 * px * s.size
  ctx.shadowOffsetY = 2 * px * s.size
  ctx.fillStyle = c.knob
  ctx.beginPath()
  ctx.arc(ring * Math.cos(turn(s.at)), ring * Math.sin(turn(s.at)), 11, 0, Math.PI * 2)
  ctx.fill()
  if (s.asleep > 0) {
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = c.sleep
    ctx.beginPath()
    ctx.arc(ring * Math.cos(turn(s.at)), ring * Math.sin(turn(s.at)), 6 * s.asleep, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

// `other` is a second flower in the same room, while one makes way for the next.
export function drawBloom(ctx: Ctx, s: BloomScene, other?: BloomScene) {
  drawRoom(ctx, s)
  const px = ctx.getTransform().a
  if (s.size) for (const [name, colours, alpha] of [['day', byDay, (1 - s.night) * (1 - s.dusk)], ['dusk', byDusk, (1 - s.night) * s.dusk], ['ember', byNight, s.night]] as const) {
    if (alpha <= 0) continue
    const one = alpha < 1 ? layer(name, 0, 0, s.w, s.dock, px) : undefined
    drawDial(one?.ctx ?? ctx, s, colours)
    if (other) drawDial(one?.ctx ?? ctx, other, colours)
    one?.onto(ctx, alpha)
  }
  if (s.red && s.night > 0) redden(ctx, s.w, s.h, s.night)
}

// How light the room is
export interface Lamp { dusk: number; night: number; red: boolean }

// The arch's paper on its own, over the whole picture
export function drawPaper(ctx: Ctx, w: number, h: number, at: number, { dusk, night, red }: Lamp) {
  const { paper } = roomAt({ at, dusk })
  const lit = ctx.createRadialGradient(w * 0.32, 30, 0, w * 0.32, 30, Math.max(w, h) * 1.02)
  ;[0, 0.46, 1].forEach((stop, i) => lit.addColorStop(stop, mix(paper[i]!, ['#120b06', '#080503', '#000000'][i]!, night)))
  ctx.fillStyle = lit
  ctx.fillRect(0, 0, w, h)
  if (red && night > 0) redden(ctx, w, h, night)
}
export const paperEdge = (s: Room) => roomAt(s).paper[0]!

// The night's colours as `redden` turns them, for a drawing that has nothing behind it
const deep = (colour: string) => `#${Math.min(255, Math.round(parseInt(colour.slice(1, 3), 16) * 1.45)).toString(16).padStart(2, '0')}0000`
const byRed = {
  ...byNight, track: deep(byNight.track), sleep: deep(byNight.sleep), face: byNight.face.map(deep), petal: byNight.petal.map(deep), last: byNight.last.map(deep),
}

// The colours for a picture that doesn't fade from one light to another
export const inkOf = ({ dusk, night, red }: Lamp) => (night > 0.5 ? red ? byRed : byNight : dusk > 0.5 ? byDusk : byDay)

// A whole day as one small flower, drawn as the large one is. It goes around once, with noon at the top.
export interface SmallFlower {
  x: number
  y: number
  size: number
  petals: readonly { t: number; shape: Shape }[]
  sleeps: readonly Span[]
  open: number // 0 to 1, as its petals come out one after another
  strong: number // 0 to 1, for the one that's picked
}

export function drawFlower(ctx: Ctx, f: SmallFlower, { dusk, night, red }: Lamp) {
  const px = ctx.getTransform().a
  const around = (t: number) => ((t - 12) / 12) * Math.PI
  const bare = !f.petals.length && !f.sleeps.length
  for (const [c, there, ink] of [[byDay, (1 - night) * (1 - dusk), '#2d2520'], [byDusk, (1 - night) * dusk, '#fbeadd'], [red ? byRed : byNight, night, red ? '#ff0000' : '#f09a4e']] as const) {
    if (there <= 0) continue
    ctx.save()
    ctx.translate(f.x, f.y)
    ctx.scale(f.size / 324, f.size / 324)
    const strength = lerp(0.42, 1, f.strong)
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 160)
    shade.addColorStop(0.55, mix(c.petal[0]!, c.last[0]!, strength))
    shade.addColorStop(1, mix(c.petal[1]!, c.last[1]!, strength))
    f.petals.forEach(({ t, shape }, i) => {
      const k = ease.open(clamp(f.open * 1.7 - (i / f.petals.length) * 0.7))
      if (k <= 0) return
      ctx.save()
      ctx.rotate(around(t))
      ctx.scale(lerp(0.4, 1, k), lerp(0.56, 1, k))
      ctx.globalCompositeOperation = c.blend
      ctx.globalAlpha = there * c.thick * clamp(k * 1.5)
      ctx.fillStyle = shade
      ctx.fill(leaf(shape))
      ctx.restore()
    })
    const round = (r: number, colour: string, alpha: number) => {
      ctx.globalAlpha = there * alpha
      ctx.fillStyle = colour
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fill()
    }
    if (!bare) {
      ctx.shadowColor = c.cast
      ctx.shadowBlur = 3 * px
      round(97, c.track, 1)
      ctx.shadowColor = 'transparent'
      ctx.strokeStyle = c.sleep
      ctx.lineWidth = 19
      for (const [from, to] of f.sleeps) {
        ctx.beginPath()
        ctx.arc(0, 0, 87.5, around(from) - Math.PI / 2, around(to) - Math.PI / 2)
        ctx.stroke()
      }
    }
    round(78, mix(c.face[0]!, ink, f.strong), bare ? f.strong : 1)
    ctx.restore()
  }
}
