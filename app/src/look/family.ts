// The colour a family chose for its app. Each is a hue in place of terracotta's, and nothing else: whatever is made of it is as
// light as in terracotta, so words, signs and edges can be read as well. `tools/colours.ts` works out the styles from
// this, and the drawings use it as they're drawn. Night has none of it: amber or red keeps eyes used to the dark.
import type { FamilyColour } from '../core/index.ts'
import { hexOf, labOf, straight } from './ink.ts'

interface Tone {
  hue: number // Degrees around OKLab's wheel. Terracotta's is 38.
  strong: number // How much colour, where terracotta has 1
  months: number // How far the Book's months go round from it, where they do so by 1 from terracotta
}
export const tones: Record<Exclude<FamilyColour, 'terracotta'>, Tone> = {
  rose: { hue: 5, strong: 0.95, months: 1 },
  violet: { hue: 305, strong: 0.95, months: -0.5 },
  blue: { hue: 248, strong: 0.66, months: 0.5 },
  green: { hue: 155, strong: 0.7, months: 0.5 },
}
const from = 38
const near = 0.35 // Terracotta goes from red-brown to peach. The others don't go as far round.

// How light a colour is by WCAG, which is what contrast goes by
export function lightOf(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16)
  return 0.2126 * straight((n >> 16) / 255) + 0.7152 * straight(((n >> 8) & 255) / 255) + 0.0722 * straight((n & 255) / 255)
}

const known = new Map<string, string>()
export function toned(hex: string, colour: FamilyColour): string {
  if (colour === 'terracotta') return hex
  const key = colour + hex
  let is = known.get(key)
  if (!is) known.set(key, is = turnedTo(hex, tones[colour]))
  return is
}

function turnedTo(hex: string, { hue, strong }: Tone): string {
  const [, a, b] = labOf(hex)
  const off = ((Math.atan2(b, a) * 180) / Math.PI - from + 540) % 360 - 180
  const angle = ((hue + off * near) * Math.PI) / 180
  const was = lightOf(hex)
  const light = was * (was < 0.2 ? 0.985 : 1.01) // Rounding never takes away from what it was.
  // As much of the colour as a screen can show when it's this light
  for (let much = Math.hypot(a, b) * strong; ; much *= 0.96) {
    let [low, high] = [0, 1]
    for (let i = 0; i < 20; i++) {
      const L = (low + high) / 2
      if (lightOf(hexOf([L, much * Math.cos(angle), much * Math.sin(angle)])) < light) low = L
      else high = L
    }
    const wanted = [high, much * Math.cos(angle), much * Math.sin(angle)] as const
    const is = hexOf(wanted)
    const got = labOf(is)
    if (much < 0.004 || Math.hypot(...wanted.map((one, i) => one - got[i]!)) < 0.012) return is
  }
}
