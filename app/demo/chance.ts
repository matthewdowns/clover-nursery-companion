// Chance that isn't: the same numbers in always give the same number out, so nothing here changes on a reload.

// From 0 up to 1
export function chance(...from: number[]): number {
  let mixed = 0x9e3779b9
  for (const one of from) {
    mixed = Math.imul(mixed ^ one, 0x85ebca6b)
    mixed ^= mixed >>> 15
  }
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35)
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296
}

// A list of them, one for each call
export function chances(...from: number[]): () => number {
  let nth = 0
  return () => chance(...from, nth++)
}

// A slow wander between -1 and 1 that turns about once in `every` seconds
export function drift(utc: number, every: number, seed: number): number {
  const at = Math.floor(utc / every)
  const part = utc / every - at
  const eased = part * part * (3 - 2 * part)
  return 2 * (chance(seed, at) * (1 - eased) + chance(seed, at + 1) * eased) - 1
}

// 16 hex digits, as every ID on Clover has
export const idFrom = (...from: number[]) =>
  [1, 2].map((half) => Math.floor(chance(...from, half) * 4294967296).toString(16).padStart(8, '0')).join('')
