// What Today says: the sentence, the tiles, the feed button and the corners
import { civil, isFeed, minutesBetween, sideSeconds, type Child, type Entry, type Family, type Kind, type Now, type Side } from '../core/index.ts'
import { daysBetween } from '../day/line.ts'
import { awakeSince, bothSides, during, endOf, lastMilk, lastOf, nextSide, otherSide, sideOf, type Feed, type Log } from '../day/log.ts'
import { together } from './children.ts'
import { amount, details, diaperWords, feedTimes, feedWords, kindWords, sideWords, title } from './entries.ts'
import { age, ago, clockPiece, clockTime, inWords, lengthPieces, long, since, when, whenPiece, type Local, type Piece } from './time.ts'

export interface Here {
  log: Log
  now: number
  local: Local
  me: number | undefined // The person this phone belongs to
  nameOf: (person: number | undefined) => string
}

// ---- The sentence ----

export interface Say {
  lead: string
  pieces: Piece[]
  ago: boolean // "ago" comes after them.
  big: string // The same in one line
  more: string
  brief?: string // The same where there's less room
  time: boolean // It's a time of day, and not how long.
}
const timed = (lead: string, piece: Piece, more: string): Say => ({ lead, pieces: [piece], ago: false, big: inWords([piece]), more, time: true })

const plain = (big: string): Say => ({ lead: '', pieces: [], ago: false, big, more: '', time: false })
// What stands on the buttons
export const keys = {
  wet: 'Wet', dirty: 'Dirty', asleep: 'Asleep now', awake: 'Woke up', add: 'Add', start: 'Start', stop: 'Stop', letter: 'Write a letter', room: 'The room', born: 'They’re here',
} as const
export type BelowAct = 'wet' | 'dirty' | 'asleep' | 'awake' | 'add' | 'start' | 'stop'

export const ready = plain('Whenever you’re ready')
const count: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four' }
// More than one, by their names once they have them
export const waitingFor = (names: readonly string[]) =>
  plain(`Waiting for ${names.length < 2 ? names[0] || 'the baby' : names.every(Boolean) ? together(names) : count[names.length] ?? 'them'}`)

// What the sentence is about, to open it and put it right. A bottle given during a breast feed doesn't end it.
export const feedToTell = ({ log, now }: Pick<Here, 'log' | 'now'>): Feed | undefined => during(log.feeds, now) ?? lastOf(log.feeds, now)
export const diaperToTell = ({ log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined => lastOf(log.diapers, now)
export const sleepToTell = ({ log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined => during(log.sleeps, now) ?? lastOf(log.sleeps, now)
export const otherToTell = (kind: Kind, { log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined => lastOf(log.others.filter((one) => one.kind === kind), now)

// The minutes on the side it's on now, and on the other one before it. Together they're as many as the whole feed has.
function onSides(one: Feed, side: Side, now: number) {
  const here = Math.floor(sideSeconds(one, now)[side] / 60)
  return { here, there: Math.max(0, minutesBetween(one.at, now) - here) }
}

export function feedSentence({ log, now, local, me, nameOf }: Here): Say {
  const one = feedToTell({ log, now })
  if (!one) return ready
  const side = sideOf(one)
  if (endOf(one) > now) {
    const minutes = minutesBetween(one.at, now)
    // How long it has been on this side is what tells a parent when to stop.
    const more = !side ? '' : bothSides(one) ? `${sideWords[side]}, ${long(onSides(one, side, now).here)}` : sideWords[side]
    return { lead: 'Feeding', pieces: lengthPieces(minutes), ago: false, big: minutes ? long(minutes) : 'Just started', more, time: false }
  }
  const from = one.by !== me ? nameOf(one.by) : ''
  const brief = feedWords(one, now, local, from)
  const minutes = since(one.at, now)
  if (minutes === undefined) return timed('Fed', whenPiece(one.at, now, local), brief)
  // It counts from the start, so the times say so.
  return {
    lead: 'Fed', pieces: minutes ? lengthPieces(minutes) : [{ n: 'Now', unit: '' }], ago: minutes > 0, big: ago(minutes), more: feedTimes(one, local, from), brief, time: false,
  }
}

// Nobody stays awake for so long. It only means that a sleep wasn't written down.
const mostAwake = 12 * 3600
const upSince = (log: Log, now: number) => {
  const at = awakeSince(log, now)
  return at !== undefined && now - at < mostAwake ? at : undefined
}

// For a family that doesn't write feeds down
export function sleepSentence({ log, now, local }: Here): Say {
  const one = during(log.sleeps, now)
  const from = one?.at ?? upSince(log, now)
  if (from !== undefined) {
    const minutes = minutesBetween(from, now)
    return {
      lead: one ? 'Asleep' : 'Awake', pieces: lengthPieces(minutes), ago: false, big: minutes ? long(minutes) : 'Just now', more: `Since ${when(from, now, local)}`, time: false,
    }
  }
  const woke = awakeSince(log, now)
  return woke === undefined ? ready : timed('Slept until', whenPiece(woke, now, local), '')
}

const isNight = (hour: number) => hour >= 18 || hour < 6
function thatTime(at: number, now: number, { zone }: Local) {
  // Days that change at six in the morning, so a night is in one of them
  const evenings = daysBetween(at, now, { offsetAt: (utc) => zone.offsetAt(utc) - 6 * 3600 })
  const [then, today] = [civil(at, zone).hour, civil(now, zone).hour]
  if (isNight(then) && isNight(today) && !evenings) return 'Earlier tonight'
  if (isNight(then) && evenings === 1) return 'Last night'
  return daysBetween(at, now, zone) ? 'Yesterday' : 'Earlier today'
}

// What was going on at a moment that someone looks back to
export function entryAt(at: number, { log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined {
  const off = (one: Entry) => Math.abs(one.at - at)
  const near = (list: readonly Entry[], within: number) => list.filter((one) => one.at <= now && off(one) < within).sort((a, b) => off(a) - off(b))[0]
  // A tap on a feed goes right to its start. It tells about that one, also if it's a bottle given during another feed.
  return near(log.feeds, 30) ?? during(log.feeds, at) ?? near(log.feeds, 420) ?? near(log.diapers, 300) ?? near(log.others, 300) ?? during(log.sleeps, at)
}
// While someone looks back in the picture, it says so.
export function lookingBack(at: number, here: Here): Say {
  const { log, now, local, me, nameOf } = here
  const one = entryAt(at, here)
  const up = upSince(log, at)
  const more = !one ? (up === undefined ? '' : `Awake since ${clockTime(up, local)}`)
    : isFeed(one.kind) ? feedWords(one as Feed, Math.min(now, endOf(one)), local, one.by !== me ? nameOf(one.by) : '')
    : one.kind === 'diaper' ? diaperWords(one)
    : one.kind === 'sleep' ? `Asleep since ${clockTime(one.at, local)}`
    : [title(one), details(one, now, local)].filter(Boolean).join(', ')
  return timed(thatTime(at, now, local), clockPiece(at, local), more)
}

// ---- The tiles ----

export interface Tile {
  name: string
  pieces: Piece[]
  ago: boolean
  words: string
}
const bare = (name: string): Tile => ({ name, pieces: [], ago: false, words: '' })

function lastTile(name: string, one: Entry | undefined, { now, local }: Here): Tile {
  if (!one) return bare(name)
  const minutes = since(one.at, now)
  if (minutes === undefined) {
    const piece = whenPiece(one.at, now, local)
    return { name, pieces: [piece], ago: false, words: inWords([piece]) }
  }
  return { name, pieces: minutes ? lengthPieces(minutes) : [{ n: 'Now', unit: '' }], ago: minutes > 0, words: ago(minutes) }
}
const goingOn = (name: string, minutes: number): Tile => ({ name, pieces: lengthPieces(minutes), ago: false, words: long(minutes) })

export const diaperTile = (here: Here) => lastTile('Diaper', diaperToTell(here), here)

export function otherTile(kind: Kind, here: Here): Tile {
  const one = otherToTell(kind, here)
  return one?.running ? goingOn(kindWords(kind), minutesBetween(one.at, here.now)) : lastTile(kindWords(kind), one, here)
}

export function sleepTile({ log, now }: Here): Tile & { asleep: boolean } {
  const one = during(log.sleeps, now)
  const from = one?.at ?? upSince(log, now)
  if (from === undefined) return { ...bare('Sleep'), asleep: false }
  return { ...goingOn(one ? 'Asleep' : 'Awake', minutesBetween(from, now)), asleep: !!one }
}

// ---- The feed button ----

// side: it asks which one. ask: nobody has said yet how this baby is fed.
export type FeedAct = Side | 'bottle' | 'tube' | 'amount' | 'switch' | 'stop' | 'side' | 'ask'
export interface FeedButton {
  act: FeedAct
  name: string
  rest?: string // After the name, on the large button
  small?: string
  short?: string // For Blocks
  brief?: string // Where there's hardly any room
}
export interface FeedSay {
  main: FeedButton
  beside: FeedButton[]
  running: boolean
}

const right: FeedButton = { act: 'right', name: 'Right' }
const left: FeedButton = { act: 'left', name: 'Left' }
const bottle: FeedButton = { act: 'bottle', name: 'Bottle' }

// `next` where it depends on more than their own log
export function feedSay({ log, now, local }: Here, { feeds }: Pick<Family, 'feeds'>, next = nextSide(log, now)): FeedSay {
  const one = during(log.feeds, now)
  if (one) {
    const side = sideOf(one)
    const what = side ? sideWords[side] : one.kind === 'breast' ? 'Feeding' : one.kind === 'tube' ? 'Tube' : 'Bottle'
    const { here, there } = side && bothSides(one) ? onSides(one, side, now) : { here: 0, there: 0 }
    return {
      running: true,
      main: { act: 'stop', name: 'Stop', small: there && side ? `${side === 'left' ? 'Left' : 'Right'} ${long(here)}, ${otherSide(side)} ${long(there)}` : `${what}, ${long(minutesBetween(one.at, now))}` },
      beside: one.kind === 'breast' ? [{ act: 'switch', name: 'Switch', short: 'Switch side' }] : [],
    }
  }
  if (feeds === 'see') return { running: false, main: { act: 'ask', name: 'Feed' }, beside: [] }
  if (feeds === 'bottle' || feeds === 'tube') {
    const much = amount(lastMilk(log, feeds, now).ml, local)
    const name = feeds === 'tube' ? 'Tube' : 'Bottle'
    return {
      running: false,
      main: { act: feeds, name, ...(much ? { rest: much, small: 'As last time' } : {}) },
      beside: [...(much ? [{ act: 'amount', name: 'Amount' } as const] : []), ...(feeds === 'tube' ? [bottle] : [])],
    }
  }
  if (!next) return { running: false, main: { act: 'side', name: 'Feed', small: 'Left or right' }, beside: [bottle] }
  const last = otherSide(next)
  const had = log.feeds.findLast((one) => one.kind === 'breast' && one.at <= now)
  const both = had && bothSides(had)
  return {
    running: false,
    main: { act: next, name: 'Feed', rest: `${next} side`, small: both ? `Last began ${last}` : `${last === 'left' ? 'Left' : 'Right'} was last`, short: `Start ${next}`, brief: `Feed ${next}` },
    beside: [last === 'left' ? left : right, bottle],
  }
}
export const mainName = ({ name, rest }: FeedButton) => (rest ? `${name}, ${rest}` : name)

// ---- The corners ----

export interface Corner {
  bold: string
  rest: string
}
export const whoTheyAre = (names: readonly string[]): Corner => ({ bold: names.every(Boolean) ? together(names) : 'Babies', rest: '' })
export const who = (child: Child | undefined, now: number, local: Local): Corner => ({ bold: child?.name || 'Baby', rest: child?.born ? age(child.born, now, local) : '' })

const degrees = (celsius: number, { units }: Local) => `${Math.round(units.temperature === 'F' ? celsius * 1.8 + 32 : celsius)}°`

// Nothing if no air sensor was ever heard from. A reading keeps getting older while Clover can't be reached.
export function room(heard: Now | null, now: number, local: Local): Corner | undefined {
  if (!heard?.room) return undefined
  const { temperatureC, co2Ppm, stuffy } = heard.room
  if (temperatureC.quality === 'missing' && temperatureC.age === null) return undefined
  const silent = Math.max(0, now - (heard.utc ?? now))
  if (temperatureC.quality === 'warming' && silent <= 1800) return { bold: '', rest: 'Air sensor is waking up' }
  const old = (temperatureC.age ?? Infinity) + silent
  if (temperatureC.value === null || temperatureC.quality === 'missing' || old > 1800) return { bold: '', rest: 'No room reading' }
  const bold = `${temperatureC.quality === 'reduced' ? 'About ' : ''}${degrees(temperatureC.value, local)}`
  if (old > 120) return { bold, rest: `at ${clockTime(now - old, local)}` }
  return { bold, rest: stuffy ? 'Getting stuffy' : co2Ppm.quality === 'good' ? 'Fresh' : '' }
}
