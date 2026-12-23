// Hills: the day as a landscape. Each stretch awake is a hill, sleep is the valley floor, and feeds are lights on it.
// The four days before stand behind in the haze, at the same hours. The sky is the time of day.
import { ease, grain, layer, type Ctx } from './canvas.ts'
import { clamp, lerp, random, smooth, type Land } from './day.ts'
import { byHour, fade, mix, ramp, redden } from './ink.ts'

const sunUp = 7.2
const sunDown = 17.7
const span = 11.2 // hours from the left edge to now
export const place = 318 / 390 // where now stands across the screen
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

export interface HillsScene {
  w: number
  h: number
  words: number // where the words end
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

const size = (s: { base: number; words: number }) => clamp((s.base - s.words) / 250, 0.3, 1.2)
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

function glow(ctx: Ctx, x: number, y: number, r: number, stops: readonly (readonly [at: number, colour: string])[]) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, colour] of stops) light.addColorStop(at, colour)
  ctx.fillStyle = light
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// Light that thins out with no edge to it
const fall = (colour: string, alpha: number) =>
  [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((at) => [at, fade(colour, alpha * (1 - at) ** 2.4)] as const)

function disc(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = colour
  ctx.fill()
}

// A disc of radius `r` with another one of nearly the same size taken out of it
function crescent(ctx: Ctx, x: number, y: number, r: number, colour: string) {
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

// The moon goes up on the left after sunset and down on the right before the sun comes back.
function moonAt(s: HillsScene, k: number) {
  const m = ((hourOf(s.sky) - 17.7 + 24) % 24) / 13.6
  if (m > 1) return undefined
  const low = s.base - 128 * k
  const high = Math.min(low - 16, s.words + 34)
  return { x: s.w * lerp(0.1, 0.93, m), y: low - Math.sin(Math.PI * m) ** 0.6 * (low - high), m }
}

const stars = (() => {
  const next = random(41)
  return Array.from({ length: 34 }, () => ({ x: next(), y: next() ** 1.3, r: 0.5 + next() * 0.7, a: 0.25 + next() * 0.6 }))
})()

function skyOf(ctx: Ctx, s: HillsScene, sky: readonly string[]) {
  // It stays deep as far down as the words go, so they're easy to read at noon too.
  const w = clamp(s.words / s.base, 0.3, 0.74)
  const down = ctx.createLinearGradient(0, 0, 0, s.base)
  const stops = [0, 0.48 * w, w, lerp(w, 1, 0.352), lerp(w, 1, 0.587), lerp(w, 1, 0.794), 1]
  stops.forEach((at, i) => down.addColorStop(at, sky[i]!))
  ctx.fillStyle = down
  ctx.fillRect(0, 0, s.w, s.h)
}

function byDay(ctx: Ctx, s: HillsScene) {
  const p = paints(s.sky)
  const k = size(s)
  const hour = hourOf(s.sky)
  const now = s.w * place
  const step = now / span
  const x = (t: number) => now - (s.at - t) * step

  skyOf(ctx, s, p.sky)

  const dark = Math.max(smooth((hour - 18) / 1.4), 1 - smooth((hour - 5) / 1.5)) * (hour > 12 || hour < 7 ? 1 : 0)
  if (dark > 0) {
    ctx.fillStyle = '#fff'
    for (const one of stars) {
      ctx.globalAlpha = one.a * dark
      ctx.beginPath()
      ctx.arc(one.x * s.w, one.y * (s.base - 150 * k), one.r, 0, Math.PI * 2)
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
    glow(ctx, sun.x, sun.y, wide, fall(p.halo, lerp(0.42, 0.8, near) * lit))
    if (up > -0.08 && up < 1.08) disc(ctx, sun.x, sun.y, r, p.disc)
  }
  const moon = moonAt(s, k)
  if (moon && dark > 0) {
    const r = 17 * clamp(k, 0.75, 1)
    glow(ctx, moon.x, moon.y, r * 5.4, fall('#ffe9c9', 0.34 * dark))
    ctx.globalAlpha = dark
    crescent(ctx, moon.x, moon.y, r, '#fff0d6')
    ctx.globalAlpha = 1
  }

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

  // Today's own hill. After now it goes into the mist.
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
    const mist = front.ctx.createLinearGradient(end + 2, 0, end + 74, 0)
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

function lamp(ctx: Ctx, one: Light, x: number, y: number, alpha: number, bright: string, core: string) {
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
  const moon = moonAt(s, k)
  if (moon) crescent(ctx, moon.x, moon.y, 19 * clamp(k, 0.75, 1), '#c67631')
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
  line.addColorStop(1, x(s.now) > s.w ? '#e08a42' : 'rgba(224,138,66,0)')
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

export function drawHills(ctx: Ctx, s: HillsScene) {
  if (s.night < 1) byDay(ctx, s)
  if (s.night >= 1) byNight(ctx, s)
  else if (s.night > 0) {
    const over = layer('night', 0, 0, s.w, s.h, ctx.getTransform().a)
    byNight(over.ctx, s)
    over.onto(ctx, s.night)
  }
  if (s.red && s.night > 0) redden(ctx, s.w, s.h, s.night)
}

export interface WeekScene {
  w: number
  h: number
  top: number
  bottom: number // where the last day meets the ground
  hour: number
  night: number
  rise: number
  picked: number
  rows: readonly { name: string; land: Land; lights: readonly number[] }[]
}

// White or the darkest colour, whichever is easier to read on this one
const readable = (on: string, dark: string) => {
  const n = parseInt(on.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? dark : '#fff'
}

// The last few days as ridges, the oldest far away and today in front. The ground is flat under their names.
export function drawWeek(ctx: Ctx, s: WeekScene) {
  const p = paints(s.hour)
  const dark = s.night > 0.5
  const gap = (s.bottom - s.top) / s.rows.length
  const [left, wide] = [84, s.w - 94]
  const across = (t: number) => left + (t / 24) * wide
  if (dark) {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, s.w, s.h)
  } else {
    const down = ctx.createLinearGradient(0, 0, 0, s.top + 40)
    ;[0, 0.23, 0.47, 0.67, 0.83, 1].forEach((at, i) => down.addColorStop(at, p.sky[i]!))
    ctx.fillStyle = down
    ctx.fillRect(0, 0, s.w, s.h)
  }
  const tones = [...p.ridge, p.front[0]!, mix(p.front[0]!, p.ground, 0.4)]
  s.rows.forEach((row, i) => {
    const base = s.top + gap * (i + 1)
    const high = gap * 0.98 * smooth(s.rise * 1.6 - i * 0.075)
    const k = i / (s.rows.length - 1)
    const tone = ramp(tones, k)
    const foot = i === s.rows.length - 1 ? p.ground : mix(tone, p.haze[0]!, 0.46 - i * 0.035)
    const picked = i === s.picked
    const y = (t: number) => base - row.land(t) * high * smooth(t + 1)
    ctx.beginPath()
    for (let x = -4; x <= s.w + 5; x += 1.5) ctx.lineTo(x, y(((x - left) / wide) * 24))
    if (dark || picked) {
      ctx.strokeStyle = dark ? fade('#e08a42', picked ? 1 : 0.2 + 0.4 * k) : fade('#fff4e2', 0.95)
      ctx.lineWidth = picked ? 3.4 : 1.4
      ctx.stroke()
    }
    ctx.lineTo(s.w + 6, s.h)
    ctx.lineTo(-6, s.h)
    ctx.closePath()
    if (dark) ctx.fillStyle = '#000'
    else {
      const down = ctx.createLinearGradient(0, base - gap, 0, base + gap)
      down.addColorStop(0, tone)
      down.addColorStop(1, foot)
      ctx.fillStyle = down
    }
    ctx.fill()
    ctx.globalAlpha = clamp(s.rise * 2 - 1)
    for (const t of row.lights) {
      const at = { x: across(t), y: y(t) + (dark ? 0 : high * 0.2) }
      glow(ctx, at.x, at.y, 10, [[0, dark ? 'rgba(255,180,105,.7)' : 'rgba(255,224,176,.9)'], [1, 'rgba(255,164,104,0)']])
      disc(ctx, at.x, at.y, 2.8, dark ? '#ffb469' : '#fff6e2')
    }
    ctx.globalAlpha = 1
    ctx.textAlign = 'left'
    ctx.font = `${picked ? 700 : 600} 15px ${text}`
    if (picked && !dark) {
      ctx.fillStyle = '#fff4e2'
      ctx.beginPath()
      ctx.roundRect(14, base + gap / 2 - 13, ctx.measureText(row.name).width + 20, 26, 13)
      ctx.fill()
    }
    ctx.fillStyle = dark ? (picked ? '#ef9a50' : '#b87039') : picked ? p.ground : readable(mix(tone, foot, 0.75), p.ground)
    ctx.fillText(row.name, 24, base + gap / 2 + 5.5)
  })
  if (!dark) grain(ctx, s.w, s.h, 0.05)
  ctx.font = `500 14px ${text}`
  ctx.fillStyle = dark ? '#b87039' : mix(p.ground, '#fbeef0', 0.8)
  for (const [t, name] of [[0, '12 am'], [6, '6 am'], [12, 'Noon'], [18, '6 pm']] as const) {
    ctx.textAlign = t ? 'center' : 'left'
    ctx.fillText(name, across(t), s.bottom + gap / 2 + 5.5)
  }
}
