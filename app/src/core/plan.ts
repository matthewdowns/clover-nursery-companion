// What restoring a backup would do, worked out before anything is sent. The hard part is numbers: person 2
// in the file may be person 1 here. Everything in this file is a plain function.
import { isSingle, kinds } from './kinds.ts'
import { membersOf } from './shared.ts'
import type { Change, Entry, Kind } from './types.ts'

const mostPeople = 31
const mostChildren = 8
type Who = 'person' | 'child'

// Fields that hold a person, such as who gave a medicine
const personFields = Object.values(kinds).flatMap((rule) =>
  Object.entries(rule.fields).filter(([, field]) => field.is === 'person').map(([name]) => name),
)

// From a number in the file to the one here. Null if nobody here can have it.
export type Moves = Record<number, number | null>
export interface Numbers {
  person: Moves
  child: Moves
  phones: 'keep' | 'none' // None: this Clover doesn't know the file's phones.
}

// Who somebody in the file will be here, for a person to check before anything is sent.
export interface Match {
  from: number
  name: string // '' if the file has a number without a name
  to: number | null
  toName: string // '' if nobody has that number here yet
  // same: it's the same person's entry. chosen: by the person restoring. you: whose phone this is.
  // name: the only one here with that name. free: nobody here has the number, so it stays.
  // moved: somebody else has it, so they get a new one. full: no number is left.
  why: 'same' | 'chosen' | 'you' | 'name' | 'free' | 'moved' | 'full'
}

// By number in the file. A number here, or `new` for somebody who isn't here yet.
export interface Choices {
  you?: number // Which person in the file this phone belongs to, or 0 if they're not in it
  people?: Record<number, number | 'new'>
  children?: Record<number, number | 'new'>
}

export interface Here {
  storeId: string
  previousStoreId: string | null
  entries: ReadonlyMap<string, Entry> // The latest version of everything, removed ones too
  you: number // This phone's person
  used: readonly number[] // The people that phones here belong to
  untouched: Partial<Record<Kind, Record<string, unknown>>> // Shared settings as they are before anybody chooses
}

export interface Source {
  storeId: string
  versions: readonly Entry[]
  you?: number | undefined // This phone's person there, if it's known
}

const numberOf = (entry: Entry) => (entry.kind === 'person' || entry.kind === 'child' ? entry.d.number : undefined)
const nameOf = (entry: Entry | undefined) => {
  const { name } = membersOf(entry)
  return typeof name === 'string' ? name.trim() : ''
}
const takesChild = (kind: Kind | null) =>
  kind !== null && kind in kinds && kind !== 'item' && kinds[kind].shape !== 'numbered' && kinds[kind].shape !== 'single'

export const latestOf = (versions: readonly Entry[]) => {
  const out = new Map<string, Entry>()
  for (const one of versions) if ((out.get(one.id)?.rev ?? 0) <= one.rev) out.set(one.id, one)
  return out
}

function matchAll(who: Who, file: ReadonlyMap<string, Entry>, source: Source, here: Here, choices: Choices) {
  const most = who === 'person' ? mostPeople : mostChildren
  const theirs = [...here.entries.values()].filter((one) => one.kind === who)
  const named = new Map(theirs.map((one) => [numberOf(one), one]))
  const yours = who === 'person' ? (choices.you ?? source.you) : undefined
  // This phone's own person first, so nobody else is taken for them.
  const mine = [...file.values()]
    .filter((one) => one.kind === who && numberOf(one))
    .sort((a, b) => Number(numberOf(b) === yours) - Number(numberOf(a) === yours))
  const used = new Set<number>()
  for (const one of source.versions) {
    if (who === 'child') {
      if (takesChild(one.kind) || one.child) for (const n of one.child ?? [1]) used.add(n)
    } else {
      const fields = one.d as Record<string, unknown>
      for (const n of [one.by, one.editedBy, ...personFields.map((name) => fields[name])]) if (n) used.add(n as number)
    }
  }
  const chosen = (who === 'person' ? choices.people : choices.children) ?? {}
  // Until somebody says, this phone's owner is taken to be whoever had the same number.
  const free = (n: number) => !named.has(n) && !(who === 'person' && here.used.includes(n) && (n !== here.you || yours !== undefined))
  const same = source.storeId === here.storeId

  const out = new Map<number, Match>()
  const taken = new Set<number>()
  const match = (from: number, name: string, to: number | null, why: Match['why']) => {
    out.set(from, { from, name, to, toName: to === null ? '' : nameOf(named.get(to)), why })
    if (to !== null) taken.add(to)
  }
  const later: { from: number; name: string }[] = []
  for (const one of mine) {
    const from = numberOf(one)!
    const name = nameOf(one)
    const itself = here.entries.get(one.id)
    const wish = chosen[from]
    const alike = (all: Entry[]) => all.filter((other) => !other.removed && nameOf(other).toLowerCase() === name.toLowerCase())
    const twins = name && !one.removed && alike(mine).length === 1 ? alike(theirs) : []
    if (same) match(from, name, from, 'same')
    else if (itself && numberOf(itself)) match(from, name, numberOf(itself)!, 'same')
    else if (typeof wish === 'number') match(from, name, wish, 'chosen')
    else if (yours === from && wish !== 'new') match(from, name, here.you, 'you')
    else if (twins.length === 1 && wish !== 'new' && !taken.has(numberOf(twins[0]!)!)) match(from, name, numberOf(twins[0]!)!, 'name')
    else later.push({ from, name })
  }
  const lowest = () => {
    for (let n = 1; n <= most; n++) if (free(n) && !taken.has(n) && !(who === 'person' && n === here.you)) return n
    return null
  }
  // Those who can keep their number do, before anyone gets a new one.
  const moving = later.filter(({ from, name }) => {
    if (!free(from) || taken.has(from)) return true
    match(from, name, from, 'free')
    return false
  })
  for (const { from, name } of moving) {
    const to = lowest()
    match(from, name, to, to === null ? 'full' : 'moved')
  }
  // Numbers nobody in the file has an entry for. A family with one child may never have named them.
  for (const from of [...used].filter((n) => !out.has(n)).sort((a, b) => a - b)) {
    const wish = chosen[from]
    if (same) match(from, '', from, 'same')
    else if (typeof wish === 'number') match(from, '', wish, 'chosen')
    else if (yours === from) match(from, '', here.you, 'you')
    else if (who === 'child' && wish !== 'new' && !taken.has(from) && (from === 1 || free(from))) match(from, '', from, 'free')
    else if (!theirs.length && free(from) && !taken.has(from)) match(from, '', from, 'free')
    else {
      const to = who === 'child' ? lowest() : null
      match(from, '', to, to === null ? 'full' : 'moved')
    }
  }
  return [...out.values()].sort((a, b) => a.from - b.from)
}

const movesOf = (matches: Match[]): Moves => Object.fromEntries(matches.map((one) => [one.from, one.to]))

function children(from: number[], moves: Moves): number[] {
  const to = from.map((n) => (n in moves ? moves[n]! : n)).filter((n) => n !== null)
  return [...new Set(to)].sort((a, b) => a - b)
}
const person = (n: number, moves: Moves) => (n in moves ? moves[n]! : n)

function movePeople(d: Record<string, unknown>, moves: Moves) {
  const out = { ...d }
  for (const name of personFields) {
    if (typeof out[name] !== 'number') continue
    const to = person(out[name], moves)
    if (to === null) delete out[name]
    else out[name] = to
  }
  return out
}

// A version as it will be here. Null if it's only about somebody who can't have a number.
export function moved(entry: Entry, numbers: Numbers): Entry | null {
  const out = { ...entry, d: movePeople(entry.d as Record<string, unknown>, numbers.person) } as unknown as Record<string, unknown> & {
    d: Record<string, unknown>
  }
  if (entry.kind === 'person' || entry.kind === 'child') {
    const from = entry.d.number
    const to = from === undefined ? undefined : numbers[entry.kind][from]
    if (to === null) return null
    if (to !== undefined) out.d.number = to
  }
  out.by = person(entry.by ?? 0, numbers.person) ?? 0
  if (entry.editedBy !== undefined) out.editedBy = person(entry.editedBy, numbers.person)
  if (!out.editedBy) delete out.editedBy // Nobody is shown by leaving it out.
  if (numbers.phones === 'none') {
    out.phone = 0
    delete out.editedPhone
  }
  if (!out.editedPhone) delete out.editedPhone
  if (entry.child || takesChild(entry.kind)) {
    const to = children(entry.child ?? [1], numbers.child)
    if (!to.length) return null
    if (entry.child || to.length !== 1 || to[0] !== 1) out.child = to
  }
  return out as unknown as Entry
}

// The same for a change that hasn't been sent
export function movedChange(change: Change, numbers: Numbers): Change {
  if (change.op === 'create') {
    const { by: _, phone: _phone, rev: _rev, ...entry } = moved(change.entry as unknown as Entry, numbers) ?? (change.entry as unknown as Entry)
    return { op: 'create', entry: entry as unknown as Extract<Change, { op: 'create' }>['entry'] }
  }
  if (change.op !== 'edit') return change
  const set = { ...change.set } as Record<string, unknown>
  if (Array.isArray(set.child)) {
    const to = children(set.child as number[], numbers.child)
    if (to.length) set.child = to
  } else if (set.child === null && numbers.child[1]) set.child = [numbers.child[1]]
  if (set.d) set.d = movePeople(set.d as Record<string, unknown>, numbers.person)
  return { ...change, set } as Change
}

// One entry with its versions, numbered for this Clover
export interface Item {
  id: string
  kind: Kind | null
  at: number
  was: number // The version here before, or 0
  versions: Entry[]
  // The file's shared settings may win over this Clover's: nobody has changed those.
  mayWin?: boolean
  change?: Change // For somebody who is here under another entry: what the file knows about them, and this Clover doesn't
}

export interface Summary {
  adds: number // Entries that aren't here
  updates: number // Here, but the file goes on from there
  here: number // Here already. Nothing will change.
  gone: number // Removed here so long ago that Clover erased their text. It doesn't take that back.
  leftOut: number // Can't be put in: they're only about somebody who can't have a number here
  removed: number // Of those it adds, ones that somebody had removed. They come back as removed.
  running: number // Of those it adds, ones that never ended in the file
  unknown: number // Of a kind this app doesn't know. Update Clover first, or it will refuse them.
  kinds: Partial<Record<Kind, number>> // Of those it adds
  from: number | null // The first and last of those it adds
  to: number | null
}

export interface Plan {
  summary: Summary
  people: Match[]
  children: Match[]
  // True if it isn't known who in the file this phone belongs to. Ask, and plan again with `you`.
  askYou: boolean
  numbers: Numbers
  already: number // People and children who are here under another entry, and stay as they are
  isNew: boolean // Another Clover than it came from, where nobody has logged anything yet
  items: Item[]
}

export function makePlan(source: Source, here: Here, choices: Choices = {}): Plan {
  const latest = latestOf(source.versions)
  const people = matchAll('person', latest, source, here, choices)
  const young = matchAll('child', latest, source, here, choices)
  const known = source.storeId === here.storeId || source.storeId === here.previousStoreId
  const numbers: Numbers = { person: movesOf(people), child: movesOf(young), phones: known ? 'keep' : 'none' }
  const isShared = (one: Entry) => one.kind === 'person' || one.kind === 'child' || isSingle(one.kind)
  const isNew = source.storeId !== here.storeId && [...here.entries.values()].every(isShared)

  // Somebody who is here under another entry stays as they are. Only a new Clover, where they've just been typed in, takes
  // what it doesn't know yet, such as a flower or a birth date.
  const already = new Set<string>()
  const filled: Item[] = []
  const taken = { person: new Set<number>(), child: new Set<number>() }
  for (const one of here.entries.values()) {
    if (one.kind !== 'person' && one.kind !== 'child') continue
    if (one.d.number) taken[one.kind].add(one.d.number)
  }
  for (const [id, one] of latest) {
    if ((one.kind !== 'person' && one.kind !== 'child') || here.entries.has(id)) continue
    const to = one.d.number === undefined ? undefined : numbers[one.kind][one.d.number]
    if (to && taken[one.kind].has(to)) {
      already.add(id)
      const theirs = isNew && !one.removed && [...here.entries.values()].find((other) => other.kind === one.kind && numberOf(other) === to && !other.removed)
      const json = theirs && winning(one, theirs, { born: null })
      if (json) filled.push({ id: theirs.id, kind: one.kind, at: theirs.at, was: theirs.rev, versions: [theirs], mayWin: true, change: { op: 'edit', id: theirs.id, base: theirs.rev, set: { d: { json } } } })
    } else if (to) taken[one.kind].add(to)
  }

  // Somebody who never got to the old Clover has no number yet, and nothing else refers to them.
  const numbered = (one: Entry): Entry | null => {
    if ((one.kind !== 'person' && one.kind !== 'child') || one.d.number) return one
    const { kind } = one
    let number = numberOf(here.entries.get(one.id) ?? one)
    if (!number) {
      const used = new Set([...taken[kind], ...Object.values(numbers[kind]), ...(kind === 'person' ? here.used : [])])
      for (number = 1; used.has(number); ) number++
      if (number > (kind === 'person' ? mostPeople : mostChildren)) return null
      taken[kind].add(number)
    }
    return { ...one, d: { ...one.d, number } } as Entry
  }

  const groups = new Map<string, Entry[]>()
  for (const one of source.versions) {
    const mine = groups.get(one.id)
    if (mine) mine.push(one)
    else groups.set(one.id, [one])
  }
  const stays = already.size - filled.length
  const summary: Summary = {
    adds: 0, updates: filled.length, here: stays, gone: 0, leftOut: 0, removed: 0, running: 0, unknown: 0, kinds: {}, from: null, to: null,
  }
  const items = filled
  for (const [id, all] of groups) {
    if (already.has(id)) continue
    const last = latest.get(id)!
    if (here.entries.get(id)?.textDropped && !last.textDropped) {
      summary.gone++
      continue
    }
    const versions = all.sort((a, b) => a.rev - b.rev).flatMap((one) => {
      const there = moved(one, numbers)
      return (there && numbered(there)) ?? []
    })
    if (!versions.length) {
      summary.leftOut++
      continue
    }
    const was = here.entries.get(id)?.rev ?? 0
    const item: Item = { id, kind: last.kind, at: last.at, was, versions }
    if (was === 1 && isNew && isSingle(last.kind) && winning(last, here.entries.get(id)!, here.untouched[last.kind] ?? {})) item.mayWin = true
    items.push(item)
    if (last.kind !== null && !(last.kind in kinds)) summary.unknown++
    if (!was) {
      summary.adds++
      if (last.removed) summary.removed++
      else {
        if (last.running) summary.running++
        if (last.kind) summary.kinds[last.kind] = (summary.kinds[last.kind] ?? 0) + 1
        if (!isShared(last)) {
          summary.from = Math.min(summary.from ?? last.at, last.at)
          summary.to = Math.max(summary.to ?? last.at, last.at)
        }
      }
    } else if (item.mayWin || (was < last.rev && versions.some((one) => one.rev === was || one.rev === was + 1))) summary.updates++
    else summary.here++
  }
  // People come first, so that nobody who joins meanwhile gets a number the rest will need.
  const order = (one: Item) => (one.kind === 'person' || one.kind === 'child' ? 0 : one.kind && isSingle(one.kind) ? 1 : 2)
  items.sort((a, b) => order(a) - order(b))

  const knowsYou = (choices.you ?? source.you) !== undefined || people.some((one) => one.to === here.you && one.why !== 'free')
  const askYou = !knowsYou && source.storeId !== here.storeId && people.some((one) => one.name)
  return { summary, people, children: young, askYou, numbers, already: stays, isNew: isNew && !known, items }
}

// The members of the file's shared settings that win: those this Clover lacks, or only has as they were
// when nobody had chosen.
export function winning(backup: Entry, here: Entry, untouched: Record<string, unknown>): string | null {
  const ours = membersOf(here)
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const won = Object.entries(membersOf(backup)).filter(
    ([name, value]) => (!(name in ours) || (name in untouched && same(ours[name], untouched[name]))) && !same(value, ours[name]),
  )
  return won.length ? JSON.stringify({ ...ours, ...Object.fromEntries(won) }) : null
}
