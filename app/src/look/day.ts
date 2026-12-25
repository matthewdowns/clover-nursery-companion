// What the pictures are drawn with. Times are hours on one long line: 0 is midnight before today, and yesterday is below it.
export type Span = readonly [from: number, to: number]

export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
export const smooth = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k) }

// The same numbers for the same seed, so a drawing never changes by itself
export const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
