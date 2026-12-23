// What every look draws from. Times are hours on one long line: 0 is midnight before today, and yesterday is below it.
export type Span = readonly [from: number, to: number]

export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const smooth = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k) }

// The stretches between sleeps. Sleeps may overlap or come in any order.
export function awake(sleeps: readonly Span[], from: number, to: number): Span[] {
  const out: Span[] = []
  let at = from
  for (const [a, b] of sleeps.toSorted((x, y) => x[0] - y[0])) {
    if (a >= to) break
    if (a > at + 0.05) out.push([at, a])
    at = Math.max(at, b)
  }
  if (at < to - 0.02) out.push([at, to])
  return out
}

export type Land = (t: number) => number

// Each stretch awake is one hill, as wide and as high as it was long.
const hillsOf = (stretches: readonly Span[]) => stretches.map(([a, b]) => {
  const long = b - a
  return { top: a + long * 0.42, up: long * 0.25 + 0.1, down: long * 0.4 + 0.12, high: Math.min(1.1, 0.16 + 0.42 * long) }
})
const far = 3.6 // how many widths away a hill stops mattering
const shape = (k: number) => Math.exp(-0.5 * k ** 1.8)

// How high the land stands at any time
export function landOf(stretches: readonly Span[]): Land {
  const hills = hillsOf(stretches)
  return (t) => {
    let v = 0
    for (const one of hills) {
      const k = Math.abs((t - one.top) / (t < one.top ? one.up : one.down))
      if (k < far) v += one.high * shape(k)
    }
    return Math.min(1.15, v)
  }
}

// The same land worked out ahead, minute by minute. It's for drawing many days at once.
export function writtenLand(stretches: readonly Span[], from: number, to: number): Land {
  const all = new Float32Array(Math.ceil((to - from) * 60) + 2)
  for (const one of hillsOf(stretches)) {
    const end = Math.min(all.length - 1, Math.ceil((one.top + one.down * far - from) * 60))
    for (let i = Math.max(0, Math.floor((one.top - one.up * far - from) * 60)); i <= end; i++) {
      const t = from + i / 60
      all[i]! += one.high * shape(Math.abs((t - one.top) / (t < one.top ? one.up : one.down)))
    }
  }
  return written(all, from)
}

const written = (all: Float32Array, from: number): Land => (t) => {
  const n = (t - from) * 60
  const i = Math.floor(n)
  return i < 0 || i >= all.length - 1 ? 0 : Math.min(1.15, lerp(all[i]!, all[i + 1]!, n - i))
}

// Any land, written down as it stands now
export const keepLand = (land: Land, from: number, to: number) =>
  written(Float32Array.from({ length: Math.ceil((to - from) * 60) + 2 }, (_, i) => land(from + i / 60)), from)

// Nobody stays awake for so long. It means that a sleep wasn't written down.
const unlikely = 8

// The stretches to draw as hills. Where sleep wasn't written down, each feed gets a small hill of its own, and
// without feeds the land is flat. Feeds may come in any order too, as they do when the clocks go back.
export const stretches = (sleeps: readonly Span[], feeds: readonly number[], from: number, to: number): Span[] =>
  awake(sleeps, from, to).flatMap(([a, b]) => {
    if (b - a <= unlikely) return [[a, b] as const]
    const own = feeds.filter((t) => t >= a && t <= b).sort((x, y) => x - y)
    const between = (i: number) => (own[i]! + own[i + 1]!) / 2
    return own.map((t, i): Span => [Math.max(a, t - 1.3, i ? between(i - 1) : a), Math.min(b, t + 1.8, i < own.length - 1 ? between(i) : b)])
  })

const swell = (t: number) => 0.22 + 0.11 * Math.sin(t * 0.86) + 0.07 * Math.sin(t * 1.63 + 1)

// The same land, but where nobody wrote anything down for hours, it rolls a little. `turn` makes each day's roll its own.
export function rolling(land: Land, sleeps: readonly Span[], feeds: readonly number[], from: number, to: number, turn = 0): Land {
  const bare = awake([...sleeps, ...stretches(sleeps, feeds, from, to)], from, to)
    .filter(([a, b]) => b - a > 2)
    .map(([a, b]): Span => [a <= from ? -Infinity : a, b >= to ? Infinity : b])
  if (!bare.length) return land
  return (t) => land(t) + swell(t + turn) * Math.max(...bare.map(([a, b]) => smooth((t - a) / 1.4) * smooth((b - t) / 1.4)))
}

// The land up to `now`. While they're awake, that stretch carries on a little past it, into the mist.
export function landUntil(sleeps: readonly Span[], feeds: readonly number[], from: number, now: number, asleep: boolean): Land {
  const past = sleeps.filter(([a]) => a < now).map(([a, b]): Span => [a, Math.min(b, now)])
  const fed = feeds.filter((t) => t <= now)
  if (asleep) return landOf(stretches(past, fed, from, now))
  const woke = Math.max(from, ...past.map(([, up]) => up))
  if (now - woke > unlikely) return landOf(stretches(past, fed, from, now + 2))
  return landOf([...stretches(past, fed, from, woke), [woke, now + Math.max(0.3, (now - woke) * 0.7 + 0.05)]])
}

// The same numbers for the same seed, so a drawing never changes by itself
export const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
