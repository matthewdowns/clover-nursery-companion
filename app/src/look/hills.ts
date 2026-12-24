// Hills: the day as a landscape. Each stretch awake is a hill, sleep is the valley floor, and feeds are lights on it.
// The four days before stand behind in the haze, at the same hours. The sky is the time of day.
import { ease, grain, layer, type Ctx } from './canvas.ts'
import { clamp, lerp, random, smooth, type Land } from './day.ts'
import { byHour, fade, mix, ramp, redden } from './ink.ts'

const sunUp = 7.2
const sunDown = 17.7
export const beforeSunrise = 6.75 // The hour it is for a moment when the baby is there
const span = 11.2 // hours from the left edge to now
export const place = 318 / 390 // where now stands across the screen
const ending = 22 // pixels in which today's hill fades out after now
export const hoursAcross = (px: number, w: number) => (px * span) / (w * place)
const text = 'system-ui, -apple-system, sans-serif'

// `sky` runs from the top to the horizon, `ridge` from far to near. Each ridge sinks into its `haze`.
export const paints = byHour([
  [5, {
    sky: ['#04050f', '#080a1f', '#10112f', '#1d1a40', '#2d2349', '#3c2c4c', '#46324a'],
    ridge: ['#30223f', '#241b36', '#1a152c', '#121024'],
    haze: ['#3f2d48', '#30233f', '#231b34', '#191529'],
    front: ['#0d0b1d', '#060510'], ground: '#070612', halo: '#c9a08c', disc: '#f3d9c0', rim: '#8d6a72',
  }],
  [6.3, {
    sky: ['#0c102e', '#191d4c', '#30316c', '#584a86', '#92698f', '#c88b8b', '#eab18e'],
    ridge: ['#ad8194', '#7d638c', '#574c7d', '#3a3868'],
    haze: ['#d59d90', '#a07a91', '#725d87', '#4e4870'],
    front: ['#1c1d46', '#0f102a'], ground: '#10112d', halo: '#ffc79d', disc: '#ffe9cd', rim: '#eab18e',
  }],
  [7.4, {
    sky: ['#232c62', '#3a4482', '#625fa1', '#9f7db1', '#dd9da5', '#fdc29a', '#ffe4b1'],
    ridge: ['#e9b1a8', '#ba8aa6', '#896a9b', '#5d5286'],
    haze: ['#ffd1a4', '#e0a5a5', '#b1849f', '#83688f'],
    front: ['#2f2d61', '#191a3c'], ground: '#1b1c40', halo: '#ffe3a8', disc: '#fffbea', rim: '#ffe0b4',
  }],
  [9.4, {
    sky: ['#21509a', '#2b5fa7', '#3d70b2', '#76a3d0', '#aecbdf', '#dbe3dc', '#f8ead0'],
    ridge: ['#b3cdd4', '#86adbd', '#5f8aa1', '#426a80'],
    haze: ['#e6e3d2', '#bdd1cf', '#90b3bb', '#6691a0'],
    front: ['#1f4a5c', '#10303c'], ground: '#113240', halo: '#fff4cf', disc: '#ffffff', rim: '#fff3d4',
  }],
  [12.5, {
    sky: ['#17509b', '#1f5caa', '#2d6cb8', '#5795d2', '#93bfe4', '#c4dcea', '#e7ede4'],
    ridge: ['#a9cbd6', '#7bacbd', '#5389a0', '#35697e'],
    haze: ['#d3e4e3', '#abced3', '#81b0bb', '#588f9d'],
    front: ['#1b4b58', '#0d2f39'], ground: '#0e313c', halo: '#fffbe6', disc: '#ffffff', rim: '#f2fbf4',
  }],
  [15.4, {
    sky: ['#1f4a95', '#2f5da7', '#496fb0', '#8a9dc2', '#cbbdbb', '#f0d0a9', '#fde1ac'],
    ridge: ['#dac0ae', '#a9a0aa', '#78809c', '#516489'],
    haze: ['#f7d5ae', '#d0b7ab', '#9d99a6', '#6d7a97'],
    front: ['#273f69', '#152543'], ground: '#172846', halo: '#ffeebd', disc: '#fffdf2', rim: '#ffeecb',
  }],
  [17.33, {
    sky: ['#272c69', '#41418a', '#7455a3', '#bd6d9c', '#f18d84', '#ffb983', '#ffdca6'],
    ridge: ['#f0a59f', '#cf7f9c', '#a7649b', '#7c4f92'],
    haze: ['#f7af97', '#e39798', '#c67f97', '#965f93'],
    front: ['#352660', '#1c1535'], ground: '#1e1639', halo: '#ffdf9f', disc: '#fffaea', rim: '#ffd9ac',
  }],
  [18.3, {
    sky: ['#11143e', '#22255e', '#433577', '#7a4782', '#b85f7b', '#e4856f', '#f6ad79'],
    ridge: ['#bd7180', '#8a557e', '#604071', '#402f5f'],
    haze: ['#e19178', '#ad697c', '#7b4e75', '#533c67'],
    front: ['#241b4c', '#130f2b'], ground: '#14102e', halo: '#ffb68a', disc: '#ffe3bd', rim: '#f0a184',
  }],
  [19.4, {
    sky: ['#05071b', '#0c0f30', '#191a49', '#2f235b', '#532f63', '#7a4060', '#96535b'],
    ridge: ['#60385b', '#442b50', '#2f2146', '#201938'],
    haze: ['#7f4a5d', '#5a3657', '#3f2a4e', '#2b2141'],
    front: ['#130f2d', '#090718'], ground: '#0a081b', halo: '#c98a80', disc: '#f3d9c0', rim: '#8f5c6c',
  }],
  [21, {
    sky: ['#03040d', '#06081a', '#0c0e28', '#151437', '#211a40', '#2e2243', '#382841'],
    ridge: ['#2a1e39', '#1f1831', '#171328', '#100e20'],
    haze: ['#38283f', '#2a2038', '#1f192e', '#161325'],
    front: ['#0b0919', '#05040d'], ground: '#06050f', halo: '#c98a80', disc: '#f3d9c0', rim: '#5a4458',
  }],
])

// `open` is how far it has arrived, and `last` how much it's the latest one: 0 to 1, as one takes over from another.
export interface Light { t: number; open: number; last: number; breath: number }

export interface Box { left: number; top: number; right: number; bottom: number }

export interface HillsScene {
  w: number
  h: number
  words: number // where the words end
  shine?: number // how bright the sun's light around it is, 1 if it isn't said
  clear?: () => readonly Box[] // where words are, asked only when there are stars, or when the sky is low
  base: number // where the land meets the ground
  now: number
  at: number // the moment in view. It's earlier than `now` while someone looks back
  sky: number // the hour of the sky, which may be another one
  dot: number // 0 to 1, for the dot that marks the moment
  night: number // 0 by day, 1 by night
  red: boolean // The night is red, and not amber.
  rise: number // 0 to 1, as the land comes up
  land: Land
  past: readonly Land[]
  lights: readonly Light[]
  labels: number
  under: number // where the feeds' times are written
  clock: (t: number) => string
}

type Sky = Pick<HillsScene, 'w' | 'words' | 'base' | 'sky' | 'clear' | 'shine'>
const size = (s: Pick<HillsScene, 'base' | 'words'>) => clamp((s.base - s.words) / 250, 0.3, 1.2)
const hourOf = (t: number) => ((t % 24) + 24) % 24

function crest(ctx: Ctx, s: HillsScene, land: Land, base: number, high: number) {
  const now = s.w * place
  const step = now / span
  ctx.beginPath()
  for (let x = -4; x <= s.w + 5; x += 1.5) ctx.lineTo(x, base - land(s.at + (x - now) / step) * high)
}

function closed(ctx: Ctx, s: HillsScene, bottom: number) {
  ctx.lineTo(s.w + 6, bottom)
  ctx.lineTo(-6, bottom)
  ctx.closePath()
}

export function glow(ctx: Ctx, x: number, y: number, r: number, stops: readonly (readonly [at: number, colour: string])[]) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, colour] of stops) light.addColorStop(at, colour)
  ctx.fillStyle = light
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// Light that thins out with no edge to it
export const fall = (colour: string, alpha: number) =>
  [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((at) => [at, fade(colour, alpha * (1 - at) ** 2.4)] as const)

export function disc(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = colour
  ctx.fill()
}

// A disc of radius `r` with another one of nearly the same size taken out of it
export function crescent(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  const [dx, dy, cut] = [-r * 0.47, -r * 0.31, r * 0.94]
  const away = Math.hypot(dx, dy)
  const turn = Math.atan2(dy, dx)
  const a = Math.acos((away ** 2 + r ** 2 - cut ** 2) / (2 * away * r))
  const b = Math.acos((away ** 2 + cut ** 2 - r ** 2) / (2 * away * cut))
  ctx.beginPath()
  ctx.arc(x, y, r, turn + a, turn - a + Math.PI * 2)
  ctx.arc(x + dx, y + dy, cut, turn - (Math.PI - b), turn + (Math.PI - b), true)
  ctx.closePath()
  ctx.fillStyle = colour
  ctx.fill()
}

// In a low sky, the sun and the moon stand behind the ridge rather than behind the words, or right beside or below one.
const underWords = (s: Sky, x: number, y: number, r: number) =>
  (y - r - 5 > s.words ? [] : s.clear?.() ?? []).reduce((at, box) => (x > box.left - r - 12 && x < box.right + r + 12 && at > box.top - r && at < box.bottom + r + 5 ? box.bottom + r + 5 : at), y)

// The moon goes up on the left after sunset and down on the right before the sun comes back.
export function moonAt(s: Sky, k: number, r = 0) {
  const m = ((hourOf(s.sky) - 17.7 + 24) % 24) / 13.6
  if (m > 1) return undefined
  const low = s.base - 128 * k
  const high = Math.min(low - 16, s.words + 34)
  const [x, up] = [s.w * lerp(0.1, 0.93, m), low - Math.sin(Math.PI * m) ** 0.6 * (low - high)]
  const y = underWords(s, x, up, r)
  return y - up > r / 2 ? undefined : { x, y } // Without room it isn't there, rather than only its tip.
}

const stars = (() => {
  const next = random(41)
  return Array.from({ length: 34 }, () => ({ x: next(), y: next() ** 1.3, r: 0.5 + next() * 0.7, a: 0.25 + next() * 0.6 }))
})()

export function skyOf(ctx: Ctx, s: Pick<HillsScene, 'w' | 'h' | 'words' | 'base'>, sky: readonly string[]) {
  // It stays deep as far down as the words go, so they're easy to read at noon too.
  const w = clamp(s.words / s.base, 0.3, 0.84)
  const down = ctx.createLinearGradient(0, 0, 0, s.base)
  const stops = [0, 0.48 * w, w, lerp(w, 1, 0.352), lerp(w, 1, 0.587), lerp(w, 1, 0.794), 1]
  stops.forEach((at, i) => down.addColorStop(at, sky[i]!))
  ctx.fillStyle = down
  ctx.fillRect(0, 0, s.w, s.h)
}

// Everything in the sky. Says where the sun is.
export function heaven(ctx: Ctx, s: Sky, k: number) {
  const p = paints(s.sky)
  const hour = hourOf(s.sky)
  const dark = Math.max(smooth((hour - 18) / 1.4), 1 - smooth((hour - 5) / 1.5)) * (hour > 12 || hour < 7 ? 1 : 0)
  if (dark > 0) {
    // Right beside a word a star looks like a full stop.
    const words = s.clear?.() ?? []
    ctx.fillStyle = '#fff'
    for (const one of stars) {
      const [x, y] = [one.x * s.w, one.y * (s.base - 150 * k)]
      if (words.some((box) => x > box.left - 9 && x < box.right + 9 && y > box.top - 9 && y < box.bottom + 9)) continue
      ctx.globalAlpha = one.a * dark
      ctx.beginPath()
      ctx.arc(x, y, one.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // The sun crosses under the words and goes down behind the far ridge.
  const up = (hour - sunUp) / (sunDown - sunUp)
  const low = s.base - 138 * k
  const high = Math.min(low - 14, s.words + 46)
  const sun = {
    x: s.w * lerp(0.13, 0.842, up),
    y: up < 0 || up > 1 ? low + Math.min(0.2, up < 0 ? -up : up - 1) * 700 * k : low - Math.sin(Math.PI * up) * (low - high),
  }
  const lit = 1 - smooth((Math.max(-up, up - 1) - 0.02) / 0.14)
  if (lit > 0) {
    // It looks larger when it's low, and spreads its light further.
    const near = 1 - clamp(Math.sin(Math.PI * clamp(up)) * 1.6)
    const [r, wide] = [lerp(21, 29, near) * clamp(k, 0.72, 1), lerp(88, 190, near) * clamp(k, 0.8, 1.1)]
    sun.y = underWords(s, sun.x, sun.y, r)
    glow(ctx, sun.x, sun.y, wide, fall(p.halo, lerp(0.42, 0.8, near) * lit * (s.shine ?? 1)))
    if (up > -0.08 && up < 1.08) disc(ctx, sun.x, sun.y, r, p.disc)
  }
  const r = 17 * clamp(k, 0.75, 1)
  const moon = dark > 0 && moonAt(s, k, r)
  if (moon) {
    glow(ctx, moon.x, moon.y, r * 5.4, fall('#ffe9c9', 0.34 * dark))
    ctx.globalAlpha = dark
    crescent(ctx, moon.x, moon.y, r, '#fff0d6')
    ctx.globalAlpha = 1
  }
  return sun
}

function byDay(ctx: Ctx, s: HillsScene) {
  const p = paints(s.sky)
  const k = size(s)
  const now = s.w * place
  const step = now / span
  const x = (t: number) => now - (s.at - t) * step

  skyOf(ctx, s, p.sky)

  const sun = heaven(ctx, s, k)

  s.past.forEach((land, i) => {
    const base = s.base - (122 - 29 * i) * k
    crest(ctx, s, land, base, (50 + 5 * i) * k * smooth(s.rise * 1.5 - i * 0.12))
    closed(ctx, s, s.base + 40)
    const down = ctx.createLinearGradient(0, base - 50 * k, 0, base + 36 * k)
    down.addColorStop(0, p.ridge[i]!)
    down.addColorStop(1, p.haze[i]!)
    ctx.fillStyle = down
    ctx.fill()
  })

  // Today's own hill. It ends now, with a soft edge: nobody knows yet what comes after.
  const tall = 82 * k * smooth(s.rise * 1.3)
  const top = s.base - 104 * k
  const scale = ctx.getTransform().a
  const front = layer('front', 0, top, s.w, s.base + 32 - top, scale)
  crest(front.ctx, s, s.land, s.base, tall)
  const edge = front.ctx.createRadialGradient(sun.x, sun.y + 38, 0, sun.x, sun.y + 38, 250)
  edge.addColorStop(0, fade(p.rim, 0.95))
  edge.addColorStop(1, fade(p.rim, 0.06))
  front.ctx.strokeStyle = edge
  front.ctx.lineWidth = 3
  front.ctx.stroke()
  closed(front.ctx, s, s.base + 40)
  const body = front.ctx.createLinearGradient(0, s.base - 80 * k, 0, s.base + 90)
  body.addColorStop(0, p.front[0]!)
  body.addColorStop(1, p.front[1]!)
  front.ctx.fillStyle = body
  front.ctx.fill()
  const end = x(s.now)
  if (end < s.w) {
    const mist = front.ctx.createLinearGradient(end, 0, end + ending, 0)
    mist.addColorStop(0, '#000')
    mist.addColorStop(1, 'rgba(0,0,0,0)')
    front.ctx.globalCompositeOperation = 'destination-in'
    front.ctx.fillStyle = mist
    front.ctx.fillRect(-10, top, s.w + 20, s.base + 40 - top)
  }
  front.onto(ctx)

  const settle = ctx.createLinearGradient(0, s.base - 64 * k, 0, s.base + 22)
  settle.addColorStop(0, fade(p.ground, 0))
  settle.addColorStop(1, p.ground)
  ctx.fillStyle = settle
  ctx.fillRect(0, s.base - 64 * k, s.w, s.h - s.base + 64 * k)
  ctx.fillStyle = p.ground
  ctx.fillRect(0, s.base + 21.5, s.w, s.h - s.base)
  grain(ctx, s.w, s.base + 60, 0.055)

  const there = clamp(s.rise * 2.2 - 1.2)
  for (const one of s.lights) lamp(ctx, one, x(one.t), s.base - s.land(one.t) * tall + lerp(14, 17, one.last) * k, there, '255,217,166', '#fff0d6')
  ctx.globalAlpha = 1
  label(ctx, s, x, '#ffffff', mix(p.ground, '#fbeef0', 0.82))
  dot(ctx, s, now, tall, '#fff')
}

function dot(ctx: Ctx, s: HillsScene, x: number, tall: number, colour: string) {
  ctx.globalAlpha = s.dot
  disc(ctx, x, s.base - s.land(s.at) * tall, 5.5, colour)
  ctx.globalAlpha = 1
}

export function lamp(ctx: Ctx, one: Light, x: number, y: number, alpha: number, bright: string, core: string) {
  if (one.open <= 0) return
  ctx.globalAlpha = alpha * one.open
  const r = lerp(15, 27, one.last) * lerp(1.7, 1, one.open) * (1 + 0.5 * one.breath)
  glow(ctx, x, y, r, [[0, `rgba(${bright},.95)`], [0.3, 'rgba(255,176,112,.4)'], [1, 'rgba(255,154,92,0)']])
  disc(ctx, x, y, lerp(3.8, 6, one.last) * lerp(0.4, 1, ease.open(one.open)), core)
}

// The time of each feed under it. The newest wins where two would touch.
function label(ctx: Ctx, s: HillsScene, x: (t: number) => number, last: string, rest: string) {
  if (s.labels <= 0) return
  let edge = Infinity
  ctx.textAlign = 'center'
  for (const one of s.lights.toReversed()) {
    const at = x(one.t)
    if (at > edge || at < 24 || at > s.w - 24) continue
    edge = at - 40
    ctx.font = `${one.last > 0.5 ? 650 : 500} 14px ${text}`
    ctx.fillStyle = mix(rest, last, one.last)
    ctx.globalAlpha = s.labels * one.open * clamp((at - 24) / 20) * clamp((s.w - 24 - at) / 20)
    ctx.fillText(s.clock(one.t), at, s.under)
  }
  ctx.globalAlpha = 1
}

// By night the same land is a thin warm line on black.
function byNight(ctx: Ctx, s: HillsScene) {
  const k = size(s)
  const now = s.w * place
  const x = (t: number) => now - (s.at - t) * (now / span)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, s.w, s.h)
  const r = 19 * clamp(k, 0.75, 1)
  const moon = moonAt(s, k, r)
  if (moon) crescent(ctx, moon.x, moon.y, r, '#c67631')
  s.past.forEach((land, i) => {
    const base = s.base - (132 - 33 * i) * k
    crest(ctx, s, land, base, 34 * k * smooth(s.rise * 1.5 - i * 0.12))
    ctx.strokeStyle = fade('#8a4a1c', 0.28 + i * 0.13)
    ctx.lineWidth = 1.2
    ctx.stroke()
    closed(ctx, s, s.base + 40)
    ctx.fillStyle = '#000'
    ctx.fill()
  })
  const tall = 66 * k * smooth(s.rise * 1.3)
  crest(ctx, s, s.land, s.base, tall)
  const end = clamp((x(s.now) + 2) / s.w, 0, 0.999)
  const line = ctx.createLinearGradient(0, 0, s.w, 0)
  line.addColorStop(0, '#e08a42')
  line.addColorStop(end, '#e08a42')
  line.addColorStop(clamp(end + ending / s.w), x(s.now) > s.w ? '#e08a42' : 'rgba(224,138,66,0)')
  ctx.strokeStyle = line
  ctx.lineWidth = 2.2
  ctx.lineJoin = 'round'
  ctx.stroke()
  closed(ctx, s, s.h)
  ctx.fillStyle = '#000'
  ctx.fill()
  for (const one of s.lights) lamp(ctx, one, x(one.t), s.base - s.land(one.t) * tall, 1, '255,180,105', '#ffb469')
  ctx.globalAlpha = 1
  label(ctx, s, x, '#dd8a45', '#b87039')
  dot(ctx, s, now, tall, '#ef9a50')
}

// The shape of today's own hill, for whatever stands behind it
export function hillOf(s: HillsScene): Path2D {
  const now = s.w * place
  const tall = (s.night > 0.5 ? 66 : 82) * size(s)
  const hill = new Path2D()
  for (let x = -4; x <= s.w + 5; x += 1.5) hill.lineTo(x, s.base - 1.5 - s.land(s.at + ((x - now) * span) / now) * tall)
  hill.lineTo(s.w + 6, s.h)
  hill.lineTo(-6, s.h)
  return hill
}

// The night comes over the day, and is red for whoever chose that.
export const nightOver = <S extends Pick<HillsScene, 'w' | 'h' | 'night' | 'red'>>(byDay: (ctx: Ctx, s: S) => void, byNight: (ctx: Ctx, s: S) => void) => (ctx: Ctx, s: S) => {
  if (s.night < 1) byDay(ctx, s)
  if (s.night >= 1) byNight(ctx, s)
  else if (s.night > 0) {
    const over = layer('night', 0, 0, s.w, s.h, ctx.getTransform().a)
    byNight(over.ctx, s)
    over.onto(ctx, s.night)
  }
  if (s.red && s.night > 0) redden(ctx, s.w, s.h, s.night)
}
export const drawHills = nightOver<HillsScene>(byDay, byNight)

// One of many days. Its hours count from its own start.
export interface Ridge {
  name: string
  land: Land
  lights: readonly number[]
  until: number // Nothing is known after this hour.
  on: number // 0 to 1, for the one that's picked
}

export interface WeekScene {
  w: number
  h: number
  words: number // where the words above the land end
  ground: number // where the newest day meets the ground
  gap: number // from one day to the next
  letters: number // the size of the names
  sky: number // the hour of the sky
  night: number
  red: boolean
  rise: number
  count: number // how many days there's room for
  away: number // how many days ago the one in front was. It's in between two of them while the page turns.
  ridge: (ago: number) => Ridge | undefined
  hours: readonly (readonly [at: number, name: string])[]
}

// White or the darkest colour, whichever is easier to read on this one
const readable = (on: string, dark: string) => {
  const n = parseInt(on.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? dark : '#fff'
}

// The days as ridges, the oldest far away and the newest in front. Each begins flat, and there its name stands.
function week(ctx: Ctx, s: WeekScene, dark: boolean) {
  const p = paints(s.sky)
  const horizon = s.ground - s.gap * (s.count - 0.55)
  const sky = { ...s, base: horizon + 138 * 0.72, words: s.words - 20, shine: 0.4 } // Between the words, which are small and close to it, and the farthest ridge
  if (dark) {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, s.w, s.h)
    const moon = moonAt(sky, 0.72)
    if (moon) crescent(ctx, moon.x, moon.y, 13, '#c67631')
  } else {
    skyOf(ctx, { ...s, base: horizon }, p.sky)
    heaven(ctx, sky, 0.72)
  }

  ctx.font = `700 ${s.letters}px ${text}`
  const left = 44 + ctx.measureText('Wed 30').width
  const wide = s.w - left - 14
  const x = (t: number) => left + (t / 24) * wide
  const tones = [...p.ridge, p.front[0]!, mix(p.front[0]!, p.ground, 0.4)]
  const names: (() => void)[] = []
  const bodyAt = (back: number) => {
    const k = 1 - clamp(back / Math.max(3, s.count - 1))
    const tone = ramp(tones, k)
    return { k, tone, foot: mix(mix(tone, p.haze[0]!, lerp(0.46, 0.2, k)), p.ground, smooth(1 - back)) }
  }
  ctx.textAlign = 'left'
  for (let ago = Math.ceil(s.away + s.count); ago > s.away - 1; ago--) {
    const one = s.ridge(ago)
    const back = ago - s.away // How far back it stands. In front it's 0, and below that it has gone by.
    const there = clamp(1 + back) * clamp(s.count - back)
    if (!one || there <= 0) continue
    const { k, tone, foot } = bodyAt(back)
    const { on } = one
    const base = s.ground - s.gap * back
    const high = s.gap * 1.12 * smooth(s.rise * 1.6 - (0.6 * k * s.count) / 8)
    const y = (t: number) => base - one.land(t) * high * smooth(t + 1)

    ctx.globalAlpha = there
    ctx.beginPath()
    for (let at = -4; at <= s.w + 5; at += 1.5) ctx.lineTo(at, y(((at - left) / wide) * 24))
    const rim = ctx.createLinearGradient(0, 0, s.w, 0)
    const [bright, faint] = dark ? ['#e08a42', 0.2 + 0.3 * k] : ['#fff4e2', 0.1]
    const end = clamp(x(one.until) / s.w)
    rim.addColorStop(0, fade(bright, lerp(faint, 0.4, on)))
    rim.addColorStop(left / s.w, fade(bright, lerp(faint, 0.95, on)))
    rim.addColorStop(end, fade(bright, lerp(faint, 0.95, on)))
    rim.addColorStop(Math.min(1, end + 0.08), fade(bright, one.until < 24 ? faint : lerp(faint, 0.95, on)))
    ctx.strokeStyle = rim
    ctx.lineWidth = lerp(1.4, 3.6, on)
    ctx.stroke()
    const under = back > 0 ? base + s.gap + 2 : s.h // The next one hides the rest.
    ctx.lineTo(s.w + 6, under)
    ctx.lineTo(-6, under)
    ctx.closePath()
    const body = ctx.createLinearGradient(0, base - s.gap, 0, base + s.gap)
    body.addColorStop(0, tone)
    body.addColorStop(1, foot)
    ctx.fillStyle = dark ? '#000' : body
    ctx.fill()

    const shine = there * clamp(s.rise * 2 - 1)
    for (const t of one.lights) {
      const [at, up] = [x(t), y(t) + (dark ? 0 : high * 0.2)]
      ctx.globalAlpha = shine * lerp(0.4 + 0.4 * k, 1, on)
      glow(ctx, at, up, lerp(8, 15, on), [[0, dark ? 'rgba(255,180,105,.75)' : 'rgba(255,222,172,.9)'], [1, 'rgba(255,164,104,0)']])
      disc(ctx, at, up, lerp(2.1, 3.6, on), dark ? '#ffb469' : '#fff6e2')
    }
    // A name stands on the flat start of its own ridge, so what's behind it is the day before, or the sky.
    const behind = back + 1 < s.count ? bodyAt(back + 1) : undefined
    names.push(() => {
      const middle = base - s.letters * 0.9 - 5
      const write = (weight: number, colour: string, alpha: number) => {
        ctx.globalAlpha = there * alpha
        ctx.font = `${weight} ${s.letters}px ${text}`
        ctx.fillStyle = colour
        ctx.fillText(one.name, 24, middle + s.letters * 0.36)
      }
      write(600, dark ? '#b87039' : readable(behind ? mix(behind.tone, behind.foot, 0.8) : p.sky[5]!, p.ground), 1 - on)
      if (!on) return
      ctx.globalAlpha = there * on
      ctx.fillStyle = dark ? '#ef9a50' : '#fff4e2'
      ctx.beginPath()
      ctx.roundRect(13, middle - s.letters * 0.9, ctx.measureText(one.name).width + 23, s.letters * 1.8, s.letters)
      ctx.fill()
      write(700, dark ? '#160b05' : p.ground, on)
    })
  }
  ctx.globalAlpha = 1
  if (!dark) {
    const settle = ctx.createLinearGradient(0, s.ground - 2, 0, s.ground + s.gap * 0.5)
    settle.addColorStop(0, fade(p.ground, 0))
    settle.addColorStop(1, p.ground)
    ctx.fillStyle = settle
    ctx.fillRect(0, s.ground - 2, s.w, s.h)
    grain(ctx, s.w, s.h, 0.05)
  }

  for (const write of names) write()
  ctx.globalAlpha = 1
  ctx.font = `500 ${s.letters - 1}px ${text}`
  ctx.fillStyle = dark ? '#b87039' : mix(p.ground, '#fbeef0', 0.8)
  let end = 0 // Where the last one ended. One that would touch it isn't written.
  for (const [t, words] of s.hours) {
    const long = ctx.measureText(words).width
    const from = x(t) - (t && long / 2)
    if (from < end) continue
    ctx.fillText(words, from, s.ground + s.gap / 2 + s.letters * 0.36)
    end = from + long + 8
  }
}

export const drawWeek = nightOver<WeekScene>((ctx, s) => week(ctx, s, false), (ctx, s) => week(ctx, s, true))
