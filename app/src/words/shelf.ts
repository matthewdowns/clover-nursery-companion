// What Today says where it holds more than one child: on each shelf, on the line of an older one, and over the picture
import type { Child } from '../core/index.ts'
import type { Log } from '../day/log.ts'
import { of } from './children.ts'
import { details, lower, title } from './entries.ts'
import { ago, long, monthAndDay, since, type Local, type Piece } from './time.ts'
import { feedToTell, keys, who, type BelowAct, type FeedSay, type Here, type Say, type Tile } from './today.ts'

// "1 h 15" and "55 min" are as clear as with every unit, and shorter. Of what was longer ago, the day is enough.
const time = /,? \d+:\d\d.*$/
const short = (words: string) => words.replace(/ ago$/, '').replace(/( h \d+) min$/, '$1').replace(time, '')
export const shortPieces = (pieces: readonly Piece[]) => pieces.map(({ n, unit }) => (time.test(n) ? { n: n.replace(time, ''), unit: '' } : { n, unit }))

// In half a block there's no room for who it was from.
export const tight = (words: string) => words.split(',')[0]!

// ---- A shelf ----

// "Start left, fed 1 h 15 ago" on the key says what it does, and why now. Whoever hears it gets the name and the rest around it.
export interface Key {
  before: string
  name: string
  after: string
  small: string
  fed: boolean // It's how long ago the last feed was.
}
export function feedKey(name: string, { main, running }: FeedSay, here: Here): Key {
  const one = feedToTell(here)
  const minutes = one && since(one.at, here.now)
  const small = minutes === undefined ? '' : running ? short(long(minutes)) : minutes ? short(ago(minutes)) : 'just now'
  const its = { before: feedThem(name), name: main.name, after: '', small, fed: !running && !!minutes }
  switch (main.act) {
    case 'left': return { ...its, name: 'Start left', after: ' side' }
    case 'right': return { ...its, name: 'Start right', after: ' side' }
    case 'bottle': return main.small ? { ...its, name: `Log ${main.small}`, after: ' bottle' } : its
    case 'tube': return main.small ? { ...its, name: `Log ${main.small}`, after: ' by tube' } : { ...its, name: 'Log tube', after: ' feed' }
    default: return its
  }
}
export const feedThem = (name: string) => `${name}: `

// "diaper 55 min", "awake 1 h 26", "medicine Tue". Where there's room, "ago" comes after the first.
const inside = (words: string) => words.replace(/^Just/, 'just')
export const lately = ({ name, words }: Tile) => `${lower(name)} ${inside(short(words))}`
export const isAgo = ({ words }: Tile) => / ago$/.test(words)
export const latelyInFull = ({ name, words }: Tile) => `${lower(name)} ${inside(words)}`

// What else is to press for them. Above the buttons there's no heading, so one for something else has its name.
export const keyName = (act: BelowAct, thing: string) => (act === 'add' || act === 'start' ? thing : keys[act])
export function keyInFull(name: string, act: BelowAct, thing: string): string {
  switch (act) {
    case 'wet': return `${name}, wet diaper`
    case 'dirty': return `${name}, dirty diaper`
    case 'asleep': return `${name}, start sleep`
    case 'awake': return `${name}, end sleep`
    default: return `${name}, ${lower(act === 'add' ? 'Add' : keys[act])} ${lower(thing)}`
  }
}

// ---- Somebody without a shelf ----

// How old they are, or what they had for being ill, as long as that matters
export function onLine(one: Child, { others }: Log, now: number, local: Local, paused = false): string {
  if (!one.born) return one.due ? `due ${monthAndDay(one.due, local)}` : 'not born yet'
  const had = others.findLast((two) => (two.kind === 'temperature' || two.kind === 'medicine') && two.at <= now && now - two.at < 86400)
  if (!had) return who(one, now, local, paused).rest
  return `${[lower(title(had)), details(had, now, local)].filter(Boolean).join(', ')}, ${ago(since(had.at, now) ?? 0)}`
}

// ---- Over the picture ----

export const lookBackOf = (name: string) => `${of(name)} timeline`

// "Wren fed", "Wren is feeding", "Wren, last night"
export function afterName({ lead }: Say, looking: boolean): string {
  if (!lead) return ''
  if (looking) return `, ${lower(lead)}`
  return lead === 'Feeding' ? ' is feeding' : ` ${lower(lead)}`
}
