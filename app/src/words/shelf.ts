// What Today says where it holds more than one child: on each shelf, on the line of an older one, and over the picture
import { minutesBetween, type Child } from '../core/index.ts'
import { endOf, sideOf, type Log } from '../day/log.ts'
import { of } from './children.ts'
import { details, lower, sideWords, title } from './entries.ts'
import { ago, long, monthAndDay, since, whenPiece, type Local, type Piece } from './time.ts'
import { feedToTell, keys, who, type BelowAct, type FeedSay, type Here, type Say, type Tile } from './today.ts'

// Of what was longer ago, the day is enough.
const time = /,? \d+:\d\d.*$/
const short = (words: string) => words.replace(/ ago$/, '').replace(time, '')
export const shortPieces = (pieces: readonly Piece[]) => pieces.map(({ n, unit }) => (time.test(n) ? { n: n.replace(time, ''), unit: '' } : { n, unit }))

// In half a block there's no room for who it was from.
export const tight = (words: string) => words.split(',')[0]!

// ---- A shelf ----

// "fed 1 h 15 min ago", beside the name. Right after a breastfeed that would sound like its end, and the time counts from its start.
export function fedLine(here: Here): string {
  const one = feedToTell(here)
  if (!one) return ''
  if (endOf(one) > here.now) return `feeding ${long(minutesBetween(one.at, here.now))}`
  const minutes = since(one.at, here.now)
  const began = one.kind === 'breast' && one.end !== undefined && one.end - one.at >= 60 && minutes !== undefined && minutes > 0 && minutes < 60
  return `${began ? 'feed started' : 'fed'} ${minutes === undefined ? whenPiece(one.at, here.now, here.local).n.replace(time, '') : inside(ago(minutes))}`
}
// "Start feed" and below it "Right side", as on the one button of a family with one child
export interface Key {
  before: string
  name: string
  after: string // For lack of room, only whoever hears it gets this.
  small: string
}
export function feedKey(name: string, { main }: FeedSay, here: Here): Key {
  const its = { before: feedThem(name), name: main.name, after: '', small: main.small ?? '' }
  if (main.act === 'tube') return { ...its, name: 'Log tube', after: ' feed' }
  if (main.act === 'ask') return { ...its, small: '' }
  if (main.act !== 'stop') return its
  const one = feedToTell(here)
  const side = one?.kind === 'breast' ? sideOf(one) : undefined
  return { ...its, small: side ? sideWords[side] : '' }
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

export const showInPicture = 'Show' // Beside the name of whoever isn't in the picture
export const lookBackOf = (name: string) => `${of(name)} timeline`

// "Wren: last feed started", "Wren: feeding", "Wren: fed yesterday at"
export const afterName = ({ lead }: Say) => lead && `: ${lower(lead)}`
