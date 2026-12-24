// The light of the real flowers: its colours, how they look on a screen, and what Clover makes of a wish
import type { Flower, FlowerColour, Lights, LightsWish } from '../../core/index.ts'

type Light = Flower['colour'] // Red, green, blue, and a warm white

export const candle: Light = [0, 0, 0, 255]
export const amber: Light = [255, 120, 0, 0]
export const warm = { candle, honey: [255, 150, 20, 90], amber } as const satisfies Record<string, Light>

// Everyone's flower while it's off, and as light. How the lights come out still has to be matched by eye, on a real one.
export const flowerLight: Record<FlowerColour, { paint: string; light: Light }> = {
  marigold: { paint: '#ff9e6b', light: [255, 80, 14, 0] },
  peony: { paint: '#ff8fbf', light: [255, 50, 120, 0] },
  iris: { paint: '#b9a2ff', light: [130, 80, 255, 0] },
  cornflower: { paint: '#7cc4f2', light: [40, 140, 255, 0] },
  buttercup: { paint: '#f2c84b', light: [255, 190, 30, 0] },
  sage: { paint: '#5fd1bf', light: [40, 230, 170, 0] },
}

const white = [255, 210, 150]
// The colour of a light at its brightest
export function onScreen(light: Light): string {
  const w = light[3]
  const all = white.map((one, i) => light[i]! * 0.9 + 16 + one * (w / 255))
  const most = Math.max(...all)
  return `#${all.map((one) => Math.round((one / most) * 255).toString(16).padStart(2, '0')).join('')}`
}
export const sameLight = (a: Light, b: Light) => a.every((one, i) => one === b[i])

// ---- Wishes ----

export type Wish = Omit<LightsWish, 'flower'>
export type Look = Pick<Flower, 'colour' | 'level'>

interface Around {
  own: Look // The flower's own look comes back after the night light.
  nightLevel: number
  most: number // How bright it can really get at the moment
}
// What Clover will make of a wish, for the moment until it says so itself
export function foreseen(flower: Flower, { scene = flower.scene, colour, level, offInMinutes }: Wish, { own, nightLevel, most }: Around): Flower {
  const { why: _, ...next } = flower
  if (scene !== flower.scene) Object.assign(next, scene === 'night' ? { colour: candle, level: nightLevel } : flower.scene === 'night' ? own : {}, { scene })
  if (colour) next.colour = colour
  if (level) next.level = level
  if (offInMinutes !== undefined) next.offInSeconds = offInMinutes === null ? null : offInMinutes * 60
  return scene === 'off' ? { ...next, offInSeconds: null, showing: 0 } : { ...next, showing: Math.min(next.level, most) }
}

// Clover lights a flower for a feed whenever it's off. So one that stays dark for this feed has a light that's too weak to
// see. As the night light, it keeps the flower's own colour. The app calls it off, which it is for everyone in the room.
export const unseen = { scene: 'night', colour: [1, 0, 0, 0], level: 10 } as const satisfies Wish
export const isUnseen = ({ scene, colour }: Flower) => scene === unseen.scene && sameLight(colour, unseen.colour)
export const asSeen = (flower: Flower, own: Look = { colour: amber, level: 40 }): Flower => (isUnseen(flower) ? { ...flower, ...own, scene: 'off', offInSeconds: null, showing: 0 } : flower)
export const allAsSeen = ({ left, right }: Lights['flowers']): Lights['flowers'] => ({ left: asSeen(left), ...(right && { right: asSeen(right) }) })

// Whether it's like that already, as far as this phone can tell. A finger asks for the same thing many times.
export const holds = (flower: Flower | undefined, { scene, colour, level, offInMinutes }: Wish) =>
  !!flower && offInMinutes === undefined && (scene ?? flower.scene) === flower.scene && (level ?? flower.level) === flower.level
  && (!colour || sameLight(colour, flower.colour))
