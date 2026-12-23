// The land behind the page: the app's Hills, from before dawn to a bright morning. The sun comes up as Clover is written
// to the board, and each part that's done leaves a light on its hill.
import { ease, grain, Moves, Painter, still, type Ctx } from '../../app/src/look/canvas.ts'
import { clamp, landOf, lerp, random, smooth, type Land, type Span } from '../../app/src/look/day.ts'
import { crescent, disc, fall, glow, lamp, paints, skyOf } from '../../app/src/look/hills.ts'
import { fade } from '../../app/src/look/ink.ts'

export interface Scene {
  hour: number
  sun: number // How far it's up: 0 is behind the hills, 1 clear of them, and more than that goes on into the day
  done: number // How many places have their light
  floor: number // Where the land meets the ground
  words: number // How far down the words go. The sky stays deep behind them.
  beside: number // The left edge of the paper. The moon stands beside it, and then the sun comes up there.
  clear: [number, number] // On a narrow window, the sky between what's to read and what's to press. The sun keeps to it, or stays behind the hills.
}

const places = 5
const apart = 3.2 // hours from one place to the next
const middle = (i: number) => (i + 0.5) * apart

// One hill for each place, and the last one is the highest
const own = landOf([1.75, 2.15, 1.6, 2, 2.6].map((long, i): Span => [middle(i) - long * 0.42, middle(i) + long * 0.58]))
const far: Land[] = [[2.9, 0.75], [-2.1, 0.8], [1.2, 0.9], [-0.8, 0.95]].map(([off, by]) =>
  landOf([-3.4, 0, 3.6, 6.6, 10.2, 13.6, 16.8].map((t): Span => [t + off!, t + off! + 2.3 * by! + Math.abs(off!) / 4])))

const next = random(41)
const stars = Array.from({ length: 70 }, () => ({ x: next(), y: next() ** 1.4, r: 0.5 + next() * 0.8, a: 0.25 + next() * 0.6 }))

function ridge(ctx: Ctx, land: Land, w: number, base: number, high: number, bottom: number) {
  ctx.beginPath()
  for (let x = -4; x <= w + 5; x += 2) ctx.lineTo(x, base - land((x / w) * places * apart) * high)
  ctx.lineTo(w + 6, bottom)
  ctx.lineTo(-6, bottom)
  ctx.closePath()
}

function draw(ctx: Ctx, w: number, h: number, s: Scene, shine: (i: number) => number) {
  const p = paints(s.hour)
  const wide = w >= 900
  const k = clamp(h / 800, 0.62, 1.25) * clamp(w / 900, 0.62, 1)
  const steep = k * clamp(w / 700, 0.62, 1)
  const between = s.beside - 62 * k
  const horizon = s.floor
  skyOf(ctx, { w, h, base: horizon, words: s.words }, p.sky)

  const dark = 1 - smooth((s.hour - 5.5) / 1.3)
  if (dark > 0) {
    ctx.fillStyle = '#fff'
    for (const one of stars) {
      ctx.globalAlpha = one.a * dark
      disc(ctx, one.x * w, one.y * (horizon - 160 * k), one.r, '#fff')
    }
    const [x, y, r] = wide ? [between, h * 0.16, 20 * k] : [w - 48, 44, 14]
    ctx.globalAlpha = 1
    glow(ctx, x, y, r * 6, fall('#ffe9c9', 0.34 * dark))
    ctx.globalAlpha = dark
    crescent(ctx, x, y, r, '#fff0d6')
    ctx.globalAlpha = 1
  }

  // It clears the farthest hills as the last of Clover is written.
  const low = horizon - 118 * k
  const r = 33 * k
  const [top, bottom] = wide || s.sun < 1 ? [0, h] : [s.clear[0] + 1.6 * r, s.clear[1] - 1.6 * r]
  const room = top < bottom
  const up = low - lerp(-58, 118, room ? s.sun : 0) * k
  const sun = { x: wide ? between : w * 0.7, y: room ? clamp(up, top, bottom) : up }
  const lit = smooth((s.hour - 5.7) / 1)
  if (lit > 0) {
    glow(ctx, sun.x, sun.y, 300 * k * clamp(w / 1300, 0.6, 1), fall(p.halo, 0.85 * lit))
    if (room) disc(ctx, sun.x, sun.y, r, p.disc)
  }

  far.forEach((land, i) => {
    const base = horizon - (136 - 32 * i) * k
    ridge(ctx, land, w, base, (58 + 8 * i) * steep, horizon + 40)
    const down = ctx.createLinearGradient(0, base - 60 * k, 0, base + 42 * k)
    down.addColorStop(0, p.ridge[i]!)
    down.addColorStop(1, p.haze[i]!)
    ctx.fillStyle = down
    ctx.fill()
  })

  const tall = 100 * steep
  ridge(ctx, own, w, horizon, tall, h + 6)
  const edge = ctx.createRadialGradient(sun.x, sun.y + 40, 0, sun.x, sun.y + 40, 420 * k)
  edge.addColorStop(0, fade(p.rim, 0.95 * lit))
  edge.addColorStop(1, fade(p.rim, 0.06))
  ctx.strokeStyle = edge
  ctx.lineWidth = 3
  ctx.stroke()
  const body = ctx.createLinearGradient(0, horizon - 90 * k, 0, horizon + 60)
  body.addColorStop(0, p.front[0]!)
  body.addColorStop(1, p.ground)
  ctx.fillStyle = body
  ctx.fill()
  grain(ctx, w, h, 0.055)

  for (let i = 0; i < places; i++) {
    const open = shine(i)
    const [x, y] = [((i + 0.5) / places) * w, horizon - own(middle(i)) * tall + 19 * k]
    lamp(ctx, { t: 0, open: ease.out(open), last: 0.6, breath: 0 }, x, y, 1, '255,217,166', '#fff0d6')
    ctx.globalAlpha = 1
  }
}

// Follows whatever the page says, and rests once it's there.
export function paint(canvas: HTMLCanvasElement, scene: () => Scene) {
  const moves = new Moves()
  const slow = still() ? 1 : 1600
  return new Painter(canvas, (ctx, w, h, time) => {
    const to = scene()
    const follow = (name: 'hour' | 'sun' | 'floor' | 'words', long: number) => moves.follow(name, to[name], time, long, ease.out)
    draw(ctx, w, h, { hour: follow('hour', slow), sun: follow('sun', slow), done: to.done, beside: to.beside, clear: to.clear, floor: follow('floor', 500), words: follow('words', 700) },
      (i) => moves.follow(`light${i}`, i < to.done ? 1 : 0, time, 700))
    return moves.busy(time)
  })
}
