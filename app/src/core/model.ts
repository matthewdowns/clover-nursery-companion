// What people see is Clover's records with this phone's waiting changes on top. Everything here is a
// plain function of the two.
import { childrenOf, isSingle, mostSides } from './kinds.ts'
import type { Change, Entry, EntrySet, NewEntry, Side, SideSpell } from './types.ts'

export interface Held {
  why: 'refused' | 'unknown' | 'conflict' | 'running'
  field?: string // Of a `refused` one
  entry?: Entry // `conflict`: what Clover has. `running`: the one in the way.
}

// A change that hasn't been confirmed. Once `sent`, Clover may have it even if no answer came, so it's
// never altered: sent again just as it was, it can't count twice.
export interface Waiting {
  n: number // Its place in the queue
  id: string // Of the entry
  change: Change
  after?: number // The change to the same entry that must be confirmed first. `base` comes from its answer.
  saw?: Record<string, string> // What the person was looking at, for each part an edit changes
  sent: boolean
  v: number // Goes up when the change is altered, so an answer to an older one isn't taken for its own
  madeAt: number
  full?: boolean // Clover had no room for it last time
  held?: Held // Set aside until a person decides
}

export type SaveState = 'saved' | 'waiting' | 'notSaved'

// An entry as a screen shows it
export interface Seen<E extends Entry = Entry> {
  entry: E
  // saved: Clover has it, as shown. waiting: on this phone. notSaved: Clover said no, and `held` has why.
  save: SaveState
  held: Waiting | null
}

export type Created = Extract<Change, { op: 'create' }>['entry']

const drop = <T extends object>(from: T, ...names: string[]): T => {
  const out = { ...from } as Record<string, unknown>
  for (const name of names) delete out[name]
  return out as T
}

export const createdEntry = (created: Created): Entry => ({ d: {}, ...created, rev: 0 }) as unknown as Entry

export const creation = (entry: Entry): Created => drop(entry, 'rev') as unknown as Created

export const makeCreated = (id: string, entry: NewEntry, at: number, zone: number, loggedAt: number): Entry =>
  createdEntry({ at, zone, source: 'app', loggedAt, ...entry, id } as unknown as Created)

export const sidesOf = (entry: Entry): SideSpell[] => (entry.kind === 'breast' && entry.d.sides) || []

const withSides = (entry: Entry, sides: SideSpell[]) => ({ ...entry, d: { ...entry.d, sides } }) as Entry

// Clover can put this phone's clock back between a tap and the moment its entry is kept. What was now by that clock is
// now by this one, instead of being still to come. `was` is when the tap was, by the old clock.
export function noLater(entry: Entry, was: number, now: number): Entry {
  if (now >= was) return entry
  const back = (at: number) => (at > now && at <= was ? now : at)
  const both = <T extends { at: number; end?: number }>(one: T): T => ({ ...one, at: back(one.at), ...(one.end === undefined ? {} : { end: back(one.end) }) })
  const moved = { ...both(entry), loggedAt: back(entry.loggedAt ?? now) }
  return sidesOf(moved).length ? withSides(moved, sidesOf(moved).map(both)) : moved
}

// Null if Clover would refuse it.
export function stopped(entry: Entry, end: number): Entry | null {
  if (!entry.running) return entry.end === end ? entry : null
  const sides = sidesOf(entry)
  const last = sides[sides.length - 1]
  if (end < entry.at || (last && end < (last.end ?? last.at))) return null
  const out = { ...drop(entry, 'running'), end }
  return last && last.end === undefined ? withSides(out, [...sides.slice(0, -1), { ...last, end }]) : out
}

export function switched(entry: Entry, side: Side, at: number): Entry | null {
  const sides = sidesOf(entry)
  if (sides.some((one) => one.side === side && one.at === at)) return entry
  if (entry.kind !== 'breast' || !entry.running || at < entry.at || sides.length === mostSides) return null
  const last = sides[sides.length - 1]
  if (last && last.end === undefined && last.side === side) return entry
  if (last && at < (last.end ?? last.at)) return null
  const before = last ? [...sides.slice(0, -1), { ...last, end: last.end ?? at }] : []
  return withSides(entry, [...before, { side, at }])
}

export function edited(entry: Entry, set: EntrySet): Entry {
  const { d, ...common } = set
  const out = { ...entry, d: { ...entry.d } } as unknown as Record<string, unknown> & { d: Record<string, unknown> }
  const put = (into: Record<string, unknown>, values: object) => {
    for (const [name, value] of Object.entries(values)) {
      if (value === null) delete into[name]
      else if (value !== undefined) into[name] = value
    }
  }
  put(out, common)
  if (d) put(out.d, d)
  if (common.running) delete out.end
  else if (common.end != null || common.running === false) delete out.running
  return out as unknown as Entry
}

// What the entry becomes, or null if the change can't be made to it.
export function changed(entry: Entry | undefined, change: Change): Entry | null {
  if (change.op === 'create') return entry ?? createdEntry(change.entry)
  if (!entry) return null
  if (change.op === 'remove') return { ...entry, removed: true }
  if (change.op === 'putBack') return entry.textDropped ? null : drop(entry, 'removed', 'removedAt')
  if (entry.removed) return null
  if (change.op === 'stop') return stopped(entry, change.end)
  if (change.op === 'switch') return switched(entry, change.side, change.at)
  return edited(entry, change.set)
}

// What was assumed merges name by name, and is never a conflict: a name that either side took away or added is gone or
// there for both. So two parents can each correct one guessed value of the same bottle.
export function joinAssumed(before: readonly string[] = [], wanted: readonly string[] = [], is: readonly string[] = []): string[] {
  const kept = is.filter((name) => wanted.includes(name) || !before.includes(name))
  return [...kept, ...wanted.filter((name) => !before.includes(name) && !kept.includes(name))]
}

// ---- The parts of an entry that Clover merges one by one. When it happened is a single part. ----

const whenNames = ['at', 'end', 'running', 'd.sides']

const partOf = (name: string) => (whenNames.includes(name) ? 'when' : name)

export function partsOf(set: EntrySet): string[] {
  const names = Object.entries(set)
    .filter(([name, value]) => name !== 'd' && value !== undefined)
    .map(([name]) => name)
  for (const [name, value] of Object.entries(set.d ?? {})) if (value !== undefined) names.push(`d.${name}`)
  return [...new Set(names.map(partOf))]
}

const partsOfEntry = (entry: Entry) => [
  'when', 'zone', 'child', 'note', 'assumed',
  ...Object.keys(entry.d).filter((name) => name !== 'sides' && name !== 'number').map((name) => `d.${name}`),
]

// The same words for the same value: a flag that's false, "unknown" and nothing are all one to Clover.
export function partValue(entry: Entry, part: string): string {
  if (part === 'when') {
    const sides = sidesOf(entry).map((one) => [one.side, one.at, one.end ?? 0])
    return JSON.stringify([entry.at, entry.running ? 'running' : (entry.end ?? 0), sides])
  }
  if (part === 'child') return JSON.stringify([...childrenOf(entry)].sort())
  if (part === 'assumed') return JSON.stringify([...(entry.assumed ?? [])].sort())
  const from = (part.startsWith('d.') ? entry.d : entry) as Record<string, unknown>
  const value = from[part.replace('d.', '')]
  return value === undefined || value === null || value === false || value === 'unknown' || value === ''
    ? ''
    : JSON.stringify(value)
}

export const partValues = (entry: Entry, parts: string[]) =>
  Object.fromEntries(parts.map((part) => [part, partValue(entry, part)]))

export const sameContent = (a: Entry, b: Entry) =>
  a.kind === b.kind &&
  [...new Set([...partsOfEntry(a), ...partsOfEntry(b)])].every((part) => partValue(a, part) === partValue(b, part))

// A set that puts these parts back as `entry` has them.
export function setBack(entry: Entry, parts: string[]): EntrySet {
  const set: Record<string, unknown> = {}
  const d: Record<string, unknown> = {}
  for (const part of parts) {
    if (part === 'when') {
      set.at = entry.at
      if (entry.running) set.running = true
      else if (entry.end !== undefined) set.end = entry.end
      else Object.assign(set, { end: null, running: false })
      if (entry.kind === 'breast') d.sides = entry.d.sides ?? null
    } else if (part.startsWith('d.')) {
      d[part.slice(2)] = (entry.d as Record<string, unknown>)[part.slice(2)] ?? null
    } else {
      set[part] = (entry as unknown as Record<string, unknown>)[part] ?? null
    }
  }
  if (Object.keys(d).length) set.d = d
  return set as EntrySet
}

export const partsBetween = (a: Entry, b: Entry) =>
  [...new Set([...partsOfEntry(a), ...partsOfEntry(b)])].filter((part) => partValue(a, part) !== partValue(b, part))

// What a set changes in an entry. A page sends all its fields, and most of them say what was there already.
export function onlyNew(entry: Entry, set: EntrySet): EntrySet {
  const parts = partsBetween(entry, edited(entry, set))
  const some = (of: object, before = '') => Object.fromEntries(Object.entries(of).filter(([name]) => parts.includes(partOf(before + name))))
  const { d, ...common } = set
  const its = some(d ?? {}, 'd.')
  return { ...some(common), ...(Object.keys(its).length ? { d: its } : {}) } as EntrySet
}

function joinSets(first: EntrySet, then: EntrySet): EntrySet {
  // The later word on whether it runs or ended replaces both of the earlier ones.
  const ends = then.end !== undefined || then.running !== undefined
  const before = ends ? drop(first, 'end', 'running') : first
  const d = first.d || then.d ? { d: { ...first.d, ...then.d } } : {}
  return { ...before, ...then, ...d } as EntrySet
}

// Two waiting changes to one entry as one, or null if they have to stay two.
export function joined(first: Change, then: Change): Change | null {
  if (first.op === 'create' && then.op !== 'create' && then.op !== 'remove' && then.op !== 'putBack') {
    const entry = changed(createdEntry(first.entry), then)
    return entry && { op: 'create', entry: creation(entry) }
  }
  if (first.op === 'edit' && then.op === 'edit') return { ...first, set: joinSets(first.set, then.set) }
  return null
}

// ---- The view ----

// One entry's waiting changes, split into those that show and those set aside. A new entry that was
// turned down still shows, since it's nowhere else.
export function activeChanges(stored: Entry | undefined, mine: Waiting[]) {
  const active: Waiting[] = []
  const aside = new Set<number>()
  let held: Waiting | null = null
  for (const one of mine) {
    if (one.held) held ??= one
    const shows = one.change.op === 'create' && !stored
    if ((one.held && !shows) || (one.after !== undefined && aside.has(one.after))) aside.add(one.n)
    else active.push(one)
  }
  return { active, held }
}

export function seen(stored: Entry | undefined, mine: Waiting[]): Seen | null {
  const { active, held } = activeChanges(stored, mine)
  let entry = stored
  let waits = false
  for (const one of active) {
    if (one.change.op === 'create' && stored) {
      // Its answer was lost, but it came back with the other records. So Clover has it. Not so for one
      // of the shared settings, whose ID every phone uses.
      if (isSingle(stored.kind) && !sameContent(stored, createdEntry(one.change.entry))) waits = true
      continue
    }
    const next = changed(entry, one.change)
    waits = true
    // Somebody else's change got in the way. Clover will say so when it answers this one.
    if (next) entry = next
  }
  return entry ? { entry, save: held ? 'notSaved' : waits ? 'waiting' : 'saved', held } : null
}

export function byEntry(queue: Waiting[]): Map<string, Waiting[]> {
  const out = new Map<string, Waiting[]>()
  for (const one of queue) {
    const mine = out.get(one.id)
    if (mine) mine.push(one)
    else out.set(one.id, [one])
  }
  return out
}
