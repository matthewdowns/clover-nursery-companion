// What each kind of entry may hold, as firmware/Clover/src/store/Kinds.h has it. Checking here first
// means a mistake shows where it's typed, not later when Clover refuses it.
import type { Entry, Kind, SideSpell } from './types.ts'

type Field =
  | { is: 'text'; most: number } // Bytes
  | { is: 'number'; most: number; decimals: number }
  | { is: 'choice'; of: readonly string[] }
  | { is: 'flag' | 'entry' | 'person' | 'sides' }

// Alone: one runs at a time for each child. Single: there's one of it, with a fixed ID.
type Shape = 'moment' | 'timed' | 'alone' | 'numbered' | 'single'

const text = (most: number): Field => ({ is: 'text', most })
const number = (most: number, decimals = 0): Field => ({ is: 'number', most, decimals })
const choice = (...of: string[]): Field => ({ is: 'choice', of })
const flag: Field = { is: 'flag' }
const entry: Field = { is: 'entry' }
const person: Field = { is: 'person' }
const time = number(4294967295)

const milk = { ml: number(999.9, 1), contents: choice('unknown', 'milk', 'formula', 'mixed', 'donor'), from: entry }
const json = { json: text(4000) }

interface KindRule {
  shape: Shape
  fields: Record<string, Field>
}

export const kinds: Record<Kind, KindRule> = {
  breast: { shape: 'alone', fields: { sides: { is: 'sides' }, latch: text(240) } },
  bottle: { shape: 'alone', fields: milk },
  tube: { shape: 'alone', fields: milk },
  solids: {
    shape: 'moment',
    fields: { foods: text(240), liked: choice('unknown', 'liked', 'unsure', 'not today'), reaction: text(960) },
  },
  pump: { shape: 'alone', fields: { leftMl: number(999.9, 1), rightMl: number(999.9, 1), kept: flag } },
  diaper: {
    shape: 'moment',
    fields: {
      what: choice('unknown', 'wet', 'dirty', 'both'),
      colour: choice('unknown', 'yellow', 'brown', 'green', 'orange', 'black', 'red', 'white', 'grey'),
      size: choice('unknown', 'small', 'medium', 'large'),
      rash: flag,
    },
  },
  sleep: { shape: 'alone', fields: { place: text(80) } },
  medicine: {
    shape: 'moment',
    fields: { name: text(160), amount: text(40), unit: text(40), reason: text(240), givenBy: person, unsent: flag },
  },
  temperature: {
    shape: 'moment',
    fields: {
      value: number(110, 1),
      unit: choice('C', 'F'),
      how: choice('unknown', 'underarm', 'ear', 'forehead', 'rectal', 'mouth'),
    },
  },
  bath: { shape: 'timed', fields: {} },
  tummy: { shape: 'timed', fields: {} },
  note: { shape: 'moment', fields: { question: flag, pinned: flag } },
  custom: { shape: 'timed', fields: { what: entry, value: number(99999.9, 1) } },
  growth: {
    shape: 'moment',
    fields: {
      grams: number(99999),
      lengthMm: number(1999),
      headMm: number(999),
      where: choice('home', 'visit'),
      percentile: text(160),
      visit: entry,
    },
  },
  letter: { shape: 'moment', fields: { text: text(8000), opens: time, to: text(80), openedAt: time } },
  first: { shape: 'moment', fields: { title: text(160), timeUnknown: flag } },
  heart: { shape: 'moment', fields: { text: text(320), on: entry } },
  pressed: { shape: 'moment', fields: { on: entry, text: text(320) } },
  month: { shape: 'moment', fields: { month: text(7), text: text(8000) } },
  turn: { shape: 'moment', fields: { text: text(960), takenAt: time, takenBy: person } },
  visit: { shape: 'moment', fields: { said: text(4000), next: time, with: text(160) } },
  photo: { shape: 'moment', fields: { on: entry, text: text(320), file: text(160) } },
  milk: {
    shape: 'moment',
    fields: {
      ml: number(999.9, 1),
      where: choice('unknown', 'fridge', 'freezer'),
      state: choice('ready', 'used', 'gone'),
      from: entry,
      until: time,
    },
  },
  item: { shape: 'moment', fields: { name: text(160), symbol: text(40), unit: text(40), timed: flag } },
  person: { shape: 'numbered', fields: json },
  child: { shape: 'numbered', fields: json },
  family: { shape: 'single', fields: json },
  units: { shape: 'single', fields: json },
  howTo: { shape: 'single', fields: json },
  contacts: { shape: 'single', fields: json },
  display: { shape: 'single', fields: json },
}

export const singleIds = {
  family: '0000000000000022',
  units: '0000000000000024',
  howTo: '0000000000000025',
  contacts: '0000000000000026',
  display: '0000000000000027',
} as const
export type SingleKind = keyof typeof singleIds
export const isSingle = (kind: Kind): kind is SingleKind => kind in singleIds

// Kept in memory whatever their age, since every screen needs them.
export const lastingKinds: readonly Kind[] = [
  'person', 'child', 'family', 'units', 'howTo', 'contacts', 'display', 'item',
]

export const isFeed = (kind: Kind) => kind === 'breast' || kind === 'bottle' || kind === 'tube'
export const canRun = (kind: Kind) => kinds[kind].shape === 'alone' || kinds[kind].shape === 'timed'

// Kinds in one group can't run at the same time for the same child.
export const runningGroup = (kind: Kind) =>
  kinds[kind].shape !== 'alone' ? undefined : isFeed(kind) ? 'feed' : kind

export const childrenOf = (entry: { child?: number[] }) => (entry.child?.length ? entry.child : [1])

export const earliestTime = 1500000000
export const latestTime = 4000000000
export const mostSides = 32

const bytes = (words: string) => new TextEncoder().encode(words).length

function sidesFit(sides: unknown, from: number, running: boolean): boolean {
  if (!Array.isArray(sides) || sides.length > mostSides) return false
  let last = from
  return (sides as SideSpell[]).every((one, i) => {
    if ((one.side !== 'left' && one.side !== 'right') || !Number.isInteger(one.at) || one.at < last) return false
    if (one.end === undefined) return running && i === sides.length - 1
    last = one.end
    return Number.isInteger(one.end) && one.end >= one.at
  })
}

function fits(field: Field, value: unknown, whole: Partial<Entry>): boolean {
  switch (field.is) {
    case 'text': return typeof value === 'string' && bytes(value) <= field.most
    case 'number':
      return typeof value === 'number' && value >= 0 && value <= field.most && round(value, field.decimals) === value
    case 'choice': return field.of.includes(value as string)
    case 'flag': return typeof value === 'boolean'
    case 'entry': return typeof value === 'string' && /^[0-9a-f]{16}$/.test(value)
    case 'person': return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 31
    case 'sides': return sidesFit(value, whole.at ?? 0, whole.running === true)
  }
}

// The nearest number with that many decimals. Clover refuses 0.1 + 0.2.
export const round = (value: number, decimals: number) => Number(value.toFixed(decimals))

// The first field Clover would refuse, or null.
export function wrongField(entry: Entry): string | null {
  const rule = kinds[entry.kind]
  if (!rule) return 'kind'
  const whole = (value: number) => Number.isInteger(value) && value >= earliestTime && value <= latestTime
  if (!whole(entry.at)) return 'at'
  if (entry.end !== undefined && (!whole(entry.end) || entry.end < entry.at || entry.running)) return 'end'
  if (!canRun(entry.kind) && (entry.end !== undefined || entry.running)) return entry.running ? 'running' : 'end'
  if (!Number.isInteger(entry.zone / 15) || Math.abs(entry.zone) > 900) return 'zone'
  if (entry.child && !(entry.child.length && entry.child.every((n) => Number.isInteger(n) && n >= 1 && n <= 8))) return 'child'
  if (entry.note !== undefined && bytes(entry.note) > 960) return 'note'
  if (entry.assumed?.some((name) => name !== 'at' && name !== 'end' && !rule.fields[name])) return 'assumed'
  for (const [name, value] of Object.entries(entry.d)) {
    const field = rule.fields[name]
    // A number comes from Clover, so it's there but never sent.
    if (name === 'number' && rule.shape === 'numbered') continue
    if (!field || !fits(field, value, entry)) return name
  }
  const sides = entry.kind === 'breast' ? entry.d.sides : undefined
  if (sides?.length && entry.end !== undefined && (sides[sides.length - 1]!.end ?? 0) > entry.end) return 'end'
  return null
}

// Rounds the numbers in `d` to what Clover keeps.
export function rounded<D extends object>(kind: Kind, d: D): D {
  const out = { ...d } as Record<string, unknown>
  for (const [name, value] of Object.entries(out)) {
    const field = kinds[kind].fields[name]
    if (field?.is === 'number' && typeof value === 'number') out[name] = round(value, field.decimals)
  }
  return out as D
}
