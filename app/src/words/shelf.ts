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

// "Left, fed 1 h 15" on the key says what it does, and why now. Whoever hears it gets the name and the rest around it.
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
  const small = minutes === undefined ? '' : running ? short(long(minutes)) : minutes ? short(ago(minutes)) : 'just fed'
  const its = { before: `Feed ${name}, `, after: '', small, fed: !running && !!minutes }
  switch (main.act) {
    case 'stop': return { ...its, before: '', name: 'Stop', after: ` ${of(name)} feed` }
    case 'left': return { ...its, name: 'Left', after: ' side' }
    case 'right': return { ...its, name: 'Right', after: ' side' }
    case 'bottle': return { ...its, name: main.rest ?? 'Bottle', after: main.rest ? ' bottle' : '' }
    case 'tube': return { ...its, name: main.rest ?? 'Tube', after: main.rest ? ' by tube' : '' }
    default: return { ...its, before: '', name: 'Feed', after: ` ${name}` }
  }
}
export const feedThem = (name: string) => `Feed ${name}: `

// "diaper 55 min", "awake 1 h 26", "medicine Tue"
const inside = (words: string) => words.replace(/^Just/, 'just')
export const lately = ({ name, words }: Tile) => `${lower(name)} ${inside(short(words))}`
export const latelyInFull = ({ name, words }: Tile) => `${lower(name)} ${inside(words)}`

// What else is to press for them. Above the buttons there's no heading, so one for something else has its name.
export const keyName = (act: BelowAct, thing: string) => (act === 'asleep' ? 'Asleep' : act === 'add' || act === 'start' ? thing : keys[act])
export function keyInFull(name: string, act: BelowAct, thing: string): string {
  switch (act) {
    case 'wet': return `${name}, wet diaper`
    case 'dirty': return `${name}, dirty diaper`
    case 'asleep': return `${name} is asleep now`
    case 'awake': return `${name} woke up`
    default: return `${name}, ${act} ${lower(thing)}`
  }
}

// ---- Somebody without a shelf ----

// How old they are, or what they had for being ill, as long as that matters
export function onLine(one: Child, { others }: Log, now: number, local: Local, paused = false): string {
  if (!one.born) return one.due ? `due ${monthAndDay(one.due, local)}` : 'on the way'
  const had = others.findLast((two) => (two.kind === 'temperature' || two.kind === 'medicine') && two.at <= now && now - two.at < 86400)
  if (!had) return who(one, now, local, paused).rest
  return `${[lower(title(had)), details(had, now, local)].filter(Boolean).join(', ')}, ${ago(since(had.at, now) ?? 0)}`
}

// ---- Over the picture ----

export const lookBackOf = (name: string) => `Look back in ${of(name)} day`

// "Wren fed", "Wren is feeding", "Wren, last night"
export function afterName({ lead }: Say, looking: boolean): string {
  if (!lead) return ''
  if (looking) return `, ${lower(lead)}`
  return lead === 'Feeding' ? ' is feeding' : ` ${lower(lead)}`
}
