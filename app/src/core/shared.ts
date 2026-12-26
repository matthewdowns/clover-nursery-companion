// The family's shared settings are entries too, each with its members in one JSON text. A member this
// app doesn't know is kept when it writes, since newer ones may use it.
import { kinds } from './kinds.ts'
import { defaultDayStart } from './time.ts'
import type { Entry, Kind } from './types.ts'
import { american, metric, type Units } from './units.ts'

export type Members = Record<string, unknown>

export function membersOf(entry: Entry | undefined): Members {
  const text = entry && 'json' in entry.d ? entry.d.json : undefined
  try {
    const value: unknown = JSON.parse(text ?? '{}')
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Members) : {}
  } catch {
    return {}
  }
}

// `units` holds {volume, temperature, weight, length}. Until somebody chooses, the phone's region does.
export function unitsOf(entry: Entry | undefined, language: string): Units {
  const members = membersOf(entry)
  const first = /-(US|LR|MM)\b/i.test(language) ? american : metric
  const pick = <K extends keyof Units>(name: K, other: Units[K][]) =>
    other.includes(members[name] as Units[K]) ? (members[name] as Units[K]) : first[name]
  return {
    volume: pick('volume', ['ml', 'oz']),
    temperature: pick('temperature', ['C', 'F']),
    weight: pick('weight', ['kg', 'lb']),
    length: pick('length', ['cm', 'in']),
  }
}

// `family` holds {dayStart}, in minutes after midnight, and more. See familyOf.
export function dayStartOf(entry: Entry | undefined): number {
  const { dayStart } = membersOf(entry)
  return minuteOf(dayStart) ?? defaultDayStart
}

const minuteOf = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < 1440 ? (value as number) : null
const textOf = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const oneOf = <T extends string>(value: unknown, all: readonly T[]) => (all.includes(value as T) ? (value as T) : null)
const listOf = (value: unknown): Members[] =>
  Array.isArray(value) ? value.filter((one): one is Members => typeof one === 'object' && one !== null) : []

// A day on the calendar, whatever the zone: YYYY-MM-DD
function dateOf(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null
}

export const flowerColours = ['marigold', 'peony', 'iris', 'cornflower', 'buttercup', 'sage'] as const
export type FlowerColour = (typeof flowerColours)[number]
export const flowerShapes = ['round', 'pointed'] as const
export type FlowerShape = (typeof flowerShapes)[number]

export interface Person {
  id: string
  number: number
  name: string // Empty until somebody writes one
  colour: FlowerColour
  shape: FlowerShape
  helps: boolean // They came as a helper. Clover itself forgets that along with their phone.
}

// Until somebody picks a flower, it follows from the number, so two people never start with the same one.
export function personOf(entry: Entry<'person'>): Person {
  const { name, colour, shape, helps } = membersOf(entry)
  const number = entry.d.number ?? 0
  const nth = Math.max(0, number - 1)
  return {
    id: entry.id,
    number,
    name: textOf(name),
    colour: oneOf(colour, flowerColours) ?? flowerColours[nth % flowerColours.length]!,
    shape: oneOf(shape, flowerShapes) ?? flowerShapes[nth % flowerShapes.length]!,
    helps: helps === true,
  }
}

export interface Child {
  id: string
  number: number
  name: string
  born: string | null // Null while the family is still waiting
  bornAt: number | null // Minutes after midnight
  due: string | null
  mark: string // How the family tells them apart from another child of the same age, such as "Green hat". Often empty.
}
export const longestMark = 24 // letters

export function childOf(entry: Entry<'child'>): Child {
  const { name, born, bornAt, due, mark } = membersOf(entry)
  return {
    id: entry.id,
    number: entry.d.number ?? 0,
    name: textOf(name),
    born: dateOf(born),
    bornAt: minuteOf(bornAt),
    due: dateOf(due),
    mark: [...textOf(mark)].slice(0, longestMark).join('').trim(),
  }
}

export const waysToFeed = ['breast', 'bottle', 'both', 'tube', 'see'] as const
export type WayToFeed = (typeof waysToFeed)[number]

// The app's colour for the whole family. See look/family.ts
export const familyColours = ['terracotta', 'rose', 'violet', 'blue', 'green'] as const
export type FamilyColour = (typeof familyColours)[number]
export const familyColourOf = (value: unknown): FamilyColour => oneOf(value, familyColours) ?? familyColours[0]

export interface Family {
  feeds: WayToFeed // `see` until somebody says how
  country: string | null // Two letters, such as US
  room: [number, number] // The temperatures the family likes, in °C
  own: boolean // Whether they said so themselves
  paused: boolean // "Pause Clover"
  flowers: boolean // False if Clover was built without its lights. It can't tell by itself.
  dedication: string
  colour: FamilyColour // Terracotta until somebody chooses, and for one that only a newer app knows
}

// The NHS says 16 to 20 °C. For the US it's 68 to 72 °F, which is common advice. [REVIEW]
export const usualRoom = (country: string | null): [number, number] => (country === 'GB' ? [16, 20] : country === 'US' ? [20, 22.2] : [18, 22])

export function familyOf(entry: Entry | undefined): Family {
  const { feeds, country, room, paused, flowers, dedication, colour } = membersOf(entry)
  const [low, high] = Array.isArray(room) ? room : []
  const fits = typeof low === 'number' && typeof high === 'number' && low >= 5 && high <= 40 && low < high
  const at = typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : null
  return {
    feeds: oneOf(feeds, waysToFeed) ?? 'see',
    country: at,
    room: fits ? [low, high] : usualRoom(at),
    own: fits,
    paused: paused === true,
    flowers: flowers !== false,
    dedication: textOf(dedication),
    colour: familyColourOf(colour),
  }
}

export interface Card {
  title: string
  text: string
}
export const howToOf = (entry: Entry | undefined): Card[] =>
  listOf(membersOf(entry).cards)
    .map((one) => ({ title: textOf(one.title), text: textOf(one.text) }))
    .filter((one) => one.title || one.text)

export interface Contact {
  name: string
  phone: string
}
export interface Contacts {
  doctor: Contact | null
  outOfHours: Contact | null
  parents: Contact[]
  others: Contact[]
}
export function contactsOf(entry: Entry | undefined): Contacts {
  const { doctor, outOfHours, parents, others } = membersOf(entry)
  const read = (value: unknown) =>
    listOf(value)
      .map((one) => ({ name: textOf(one.name), phone: textOf(one.phone) }))
      .filter((one) => one.name || one.phone)
  return {
    doctor: read([doctor])[0] ?? null,
    outOfHours: read([outOfHours])[0] ?? null,
    parents: read(parents),
    others: read(others),
  }
}

// `display` holds {off}: the kinds a family doesn't use. A kind that comes with an update starts on.
export const offOf = (entry: Entry | undefined): ReadonlySet<Kind> => {
  const { off } = membersOf(entry)
  return new Set(Array.isArray(off) ? off.filter((one): one is Kind => one in kinds) : [])
}
