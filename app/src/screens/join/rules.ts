// What setting up and joining work out, apart from any page
import { american, flowerColours, flowerShapes, metric, type AccessList, type ErrorCode, type FlowerColour, type FlowerShape, type Kind, type Person, type Units } from '../../core/index.ts'

// The version of Safari on an iPhone, or nothing in any other browser, and in the app on the Home Screen
export const safariOf = (agent: string, standalone: boolean) =>
  standalone ? undefined : Number(/iPhone.* Version\/(\d+)\S* Mobile\/\w+ Safari\//.exec(agent)?.[1]) || undefined

export const safari = () => safariOf(navigator.userAgent, !!(navigator as { standalone?: boolean }).standalone)

// The United States, Liberia and Myanmar
export const unitsIn = (country: string): Units => (/US|LR|MM/.test(country) ? american : metric)

// ---- People ----

export interface Pick {
  colour: FlowerColour
  shape: FlowerShape
}
export const picks: Pick[] = flowerShapes.flatMap((shape) => flowerColours.map((colour) => ({ colour, shape })))
// Somebody new gets a flower that nobody has. Two who come one after the other get different petals, too.
const inTurn = picks.map((_, nth): Pick => ({ colour: flowerColours[nth % 6]!, shape: flowerShapes[(nth + Math.floor(nth / 6)) % 2]! }))
export const freeFlower = (all: readonly Pick[]) => inTurn.find((one) => !all.some(({ colour, shape }) => one.colour === colour && one.shape === shape))
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

// Whose phone it is, going by the name they gave: someone of the family whose own phone isn't here yet
export const likely = (name: string, all: readonly Person[], phones: AccessList['phones']) =>
  all.find((one) => one.number > 0 && sameName(one.name, name) && !phones.some((phone) => phone.person === one.number && !phone.ended))

// Clover keeps up to 60 bytes of a phone's name, which can be as few as 15 letters.
export function phoneName(name: string) {
  let letters = [...name.trim()]
  while (new TextEncoder().encode(letters.join('')).length > 60) letters = letters.slice(0, -1)
  return letters.join('').trim()
}

// ---- Helpers ----

// What a parent ticks, and the kinds that it stands for
export const mays = {
  feeds: ['breast', 'bottle', 'tube', 'solids'], diapers: ['diaper'], sleep: ['sleep'], notes: ['note'], custom: ['custom'], medicine: ['medicine', 'temperature'], baths: ['bath', 'tummy'], lights: ['lights'],
} satisfies Record<string, (Kind | 'lights')[]>
export type May = keyof typeof mays

// A day lasts until the next one begins, since a helper may stay until after midnight. `utc` turns hours since midnight
// into a time, and `dayStart` is in minutes.
export type Length = 'day' | 'week' | 'open'
export const endOf = (length: Length, utc: (hours: number) => number, dayStart: number) =>
  length === 'open' ? null : Math.round(utc((length === 'day' ? 1 : 7) * 24 + dayStart / 60))

// ---- A phone that asks ----

// What a request came with. Clover only tells it once, so it's kept until there's an answer.
export interface Asked {
  request: number
  secret: string
  phrase: string
  name: string
  at: number // Milliseconds, by this phone's clock
}
const lasts = 600_000 // Clover forgets a request after ten minutes.
export const fresh = (one: Asked | undefined, now: number) => (one && now >= one.at && now - one.at < lasts ? one : undefined)

// What came in the way, and what someone can do about it
export type Stop = 'refused' | 'nobody' | 'wait' | 'full' | 'away'
const stops: Partial<Record<ErrorCode, Stop>> = { refused: 'refused', not_found: 'nobody', wait: 'wait', full: 'full' }
export const stopOf = (code: ErrorCode): Stop => stops[code] ?? 'away'
