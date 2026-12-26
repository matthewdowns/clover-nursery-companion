// What's worth telling someone who opens the app, the most important first. It's worked out from the log. What this
// phone has told already is for whoever asks.
import { civil, isFeed, utcOf, type Child, type Entry, type Zone } from '../core/index.ts'
import { arrived, isFor, isOpen } from './letters.ts'
import { isQuiet, type Quiet } from './night.ts'

export type News = { id: string } & (
  | { is: 'turn'; turn: Entry<'turn'> }
  | { is: 'newPhone'; phone: number; person: number | undefined } // A parent's, and this phone didn't let it in.
  | { is: 'sleepy'; feed: string } // In a feed of yours at night, and where to fall asleep matters
  | { is: 'latest'; entry: Entry } // At night, only the last thing someone else did
  | { is: 'slept'; entries: Entry[]; from: number; to: number; by?: number | undefined } // `by` was the only one up, and it wasn't you.
  | { is: 'away'; entries: Entry[]; from: number }
  | { is: 'out'; from: number } // Nobody logged a thing for some hours of the day.
  | { is: 'filling'; filled: number } // Once full, Clover saves nothing new.
  | { is: 'written'; notes: Entry<'note'>[] } // Pinned a moment ago, or by the other parent in the last two days. Or from a helper
  | { is: 'pinned'; notes: Entry<'note'>[] }
  | { is: 'letter'; letter: Entry<'letter'>; toYou: boolean }
  | { is: 'heart'; heart: Entry<'heart'> }
  | { is: 'taken'; turn: Entry<'turn'> } // Somebody has yours.
  | { is: 'month'; months: number }
  | { is: 'firstDay'; day: number }
  | { is: 'thisDay'; kept: Kept; months: number }
)

export type Kept = Entry<'first'> | Entry<'pressed'> | Entry<'letter'>

export interface Visit {
  from: number // When this phone last showed the app before now, and 0 if it never did
  at: number // When it was opened this time
}

export interface Facts {
  entries: readonly Entry[] // Newest first
  visit: Visit
  now: number
  me: number | undefined
  people: readonly { number: number; name: string; helps?: boolean }[]
  night: boolean
  quiet: Quiet
  zone: Zone
  child: Child | undefined
  paused: boolean // The family asked for no ages or memories.
  filled: number // How much of Clover's storage is, from 0 to 1
  newPhone?: { phone: number; person?: number | null | undefined } | undefined
}
type Rule = (facts: Facts) => News | News[] | undefined

const HOUR = 3600
const DAY = 24 * HOUR

export const isCare = (one: Entry) => isFeed(one.kind) || ['diaper', 'sleep', 'solids', 'medicine', 'temperature', 'pump', 'bath', 'tummy', 'custom'].includes(one.kind)
// Asleep is what one is at night, so a sleep is nothing to tell in the morning.
export const isUp = (one: Entry) => isCare(one) && one.kind !== 'sleep'
const dayNumber = (utc: number, zone: Zone) => Math.floor((utc + zone.offsetAt(utc)) / DAY)
const daysOld = ({ now, zone, child }: Facts) => (child?.born ? dayNumber(now, zone) - Date.parse(child.born) / 1000 / DAY : -1)

// How many months ago a day was, if it was on this day of the month. In a shorter month, the last day stands for the rest.
export function monthsSince(then: { year: number; month: number; day: number }, now: number, zone: Zone): number {
  const { year, month, day } = civil(now, zone)
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Math.min(then.day, last) === day ? (year - then.year) * 12 + month - then.month : 0
}

// A vitamin is given once a day, week after week. That's no sign of a hard day.
function isDaily({ entries, zone }: Facts, { at, child, d: { name } }: Entry<'medicine'>): boolean {
  const same = entries.filter((one) => one.kind === 'medicine' && one.child === child && one.d.name === name && one.at <= at && one.at > at - 7.5 * DAY)
  const days = new Set(same.map((one) => Math.floor((one.at + zone.offsetAt(one.at)) / DAY)))
  return days.size > 5 && same.length === days.size
}

// After a medicine, a temperature or blood in a diaper, the app says nothing cheerful for 12 hours.
const isGrave = (facts: Facts) => facts.entries.some((one) => facts.now - one.at < 12 * HOUR
  && ((one.kind === 'medicine' && !isDaily(facts, one)) || one.kind === 'temperature' || (one.kind === 'diaper' && one.d.colour === 'red')))

// The last quiet hours that are over
function lastNight({ visit: { at }, zone, quiet: { quietStartMinute: from, quietEndMinute: to } }: Facts) {
  const today = civil(at, zone)
  const ends = [0, 1].map((back) => utcOf(zone, today.year, today.month, today.day - back, to * 60))
  const end = ends.find((one) => one <= at)!
  const { year, month, day } = civil(end, zone)
  return { from: utcOf(zone, year, month, from < to ? day : day - 1, from * 60), to: end }
}

// ---- The rules ----

// Theirs waits until someone has it. That somebody has yours is good to know before lying down.
const latestTurn = (entries: readonly Entry[]) => entries.find((one): one is Entry<'turn'> => one.kind === 'turn')
export function asksMe({ entries, me, now }: Pick<Facts, 'entries' | 'me' | 'now'>): Entry<'turn'> | undefined {
  const one = latestTurn(entries)
  return one && one.by !== me && !one.d.takenAt && now - one.at < DAY ? one : undefined
}
const turn: Rule = (facts) => {
  const { entries, me, now } = facts
  const theirs = asksMe(facts)
  if (theirs) return { is: 'turn', id: `turn:${theirs.id}`, turn: theirs }
  const one = latestTurn(entries)
  if (!one || one.by !== me) return undefined
  const { takenAt } = one.d
  return takenAt && now - takenAt < 2 * HOUR ? { is: 'taken', id: `taken:${one.id}`, turn: one } : undefined
}

// In one feed a night. A night is counted by the noon before it.
const sleepy: Rule = ({ entries, me, now, zone }) => {
  const feed = entries.find((one) => one.kind === 'breast' && one.running && one.by === me)
  return feed && { is: 'sleepy', id: `sleepy:${dayNumber(now - DAY / 2, zone)}`, feed: feed.id }
}

// Today's own sentence is about the last feed, and says who gave it.
const saidAbove = (entries: readonly Entry[]) => entries.find((one) => isFeed(one.kind))

const latest: Rule = ({ entries, me, visit }) => {
  const above = saidAbove(entries)
  const entry = visit.from ? entries.find((one) => isCare(one) && one !== above && one.by !== me && one.at > visit.from) : undefined
  return entry && { is: 'latest', id: `latest:${entry.id}`, entry }
}

// On the first visit after quiet hours, if anyone was up in them
const slept: Rule = (facts) => {
  const { entries, me, visit, quiet } = facts
  if (!visit.from || quiet.quietStartMinute === quiet.quietEndMinute) return undefined
  const { from, to } = lastNight(facts)
  if (visit.from >= to || visit.at - to > 8 * HOUR) return undefined
  const inIt = entries.filter((one) => isUp(one) && one.at >= from && one.at < to)
  const up = [...new Set(inIt.map((one) => one.by))]
  return inIt.length ? { is: 'slept', id: `slept:${to}`, entries: inIt, from, to, by: up.length === 1 && up[0] !== me ? up[0] : undefined } : undefined
}

const away: Rule = ({ entries, me, visit }) => {
  if (!visit.from || visit.at - visit.from < 3 * HOUR) return undefined
  const theirs = entries.filter((one) => isCare(one) && one.by !== me && one.at > visit.from && one.at <= visit.at)
  if (theirs.length === 1 && theirs[0] === saidAbove(entries)) return undefined
  if (theirs.length) return { is: 'away', id: `away:${visit.from}`, entries: theirs, from: visit.from }
  return undefined
}

// Back after some hours of the day in which nobody logged anything: they may all have been out.
const out: Rule = ({ entries, visit, zone, quiet }) => {
  if (!visit.from || visit.at - visit.from < 3 * HOUR || entries.some((one) => one.running)) return undefined
  const last = entries.reduce((latest, one) => (isCare(one) ? Math.max(latest, one.end ?? one.at) : latest), 0)
  if (visit.at - last > DAY) return undefined
  let empty = 0
  for (let utc = last; utc < visit.at; utc += HOUR / 4) if (!isQuiet(utc, zone, quiet)) empty += HOUR / 4
  return empty >= 3 * HOUR ? { is: 'out', id: `out:${visit.from}`, from: last } : undefined
}

export const nearly = 0.8
// Until somebody opens it
const newPhone: Rule = ({ newPhone: one }) => one && { is: 'newPhone', id: `phone:${one.phone}`, phone: one.phone, person: one.person ?? undefined }

// Said again with each twentieth, which takes a month or more
const filling: Rule = ({ filled }) => (filled >= nearly && filled < 1 ? { is: 'filling', id: `filled:${Math.floor(filled * 20)}`, filled } : undefined)

// It's there whenever there's nothing else to say, until somebody unpins it.
export const pinnedIn = (entries: readonly Entry[]) => entries.filter((one): one is Entry<'note'> => one.kind === 'note' && !!one.d.pinned && !!one.note)
const pinned: Rule = ({ entries }) => {
  const notes = pinnedIn(entries)
  return notes.length ? { is: 'pinned', id: 'pinned', notes } : undefined
}

// What somebody just wrote for this parent comes before anything that Clover has to say. Whoever pinned it sees it there too.
// It doesn't matter when this phone was last open: a note may take hours to come from a phone that was out of the house.
const written: Rule = ({ entries, me, now }) => {
  const [one] = pinnedIn(entries)
  const [at, by] = [one?.editedAt ?? one?.at ?? 0, one?.editedBy ?? one?.by]
  return one && at > (by === me ? now - 600 : now - 2 * DAY) ? { is: 'written', id: `written:${one.id}:${at}`, notes: [one] } : undefined
}

// At night, only one that was to open at the night feed
const letter: Rule = ({ entries, me, people, now, night, zone, quiet }) => {
  const others = people.flatMap((each) => (each.number === me ? [] : each.name))
  const one = entries.find((each) => each.kind === 'letter' && arrived(each, now) && isFor(each, others))
  if (one?.kind !== 'letter' || (night && !(now - one.d.opens! < 12 * HOUR && isQuiet(one.d.opens!, zone, quiet)))) return undefined
  return { is: 'letter', id: `letter:${one.id}`, letter: one, toYou: people.some((each) => each.number === me && each.name === one.d.to) }
}

const heart: Rule = ({ entries, me, now }) => {
  const one = entries.find((each) => each.kind === 'heart' && each.by !== me && now - each.at < 2 * DAY)
  return one?.kind === 'heart' ? { is: 'heart', id: `heart:${one.id}`, heart: one } : undefined
}

const month: Rule = ({ now, zone, child }) => {
  const [year = 0, of = 0, day = 0] = child?.born?.split('-').map(Number) ?? []
  const months = year ? monthsSince({ year, month: of, day }, now, zone) : 0
  return months > 0 ? { is: 'month', id: `month:${months}`, months } : undefined
}

const firstDay: Rule = (facts) => {
  const day = daysOld(facts)
  return day >= 0 && day < 14 ? { is: 'firstDay', id: `day:${day}`, day } : undefined
}

// From one, two, three or six months ago, or any number of years: a first, or else a day they kept, or a letter to a child
const thisDay: Rule = ({ entries, people, now, zone }) => {
  const parents = people.map((one) => one.name)
  const open = (one: Entry<'letter'>) => isOpen(one, now) && !parents.includes(one.d.to ?? '')
  const kept = (['first', 'pressed', 'letter'] as const).flatMap((kind) => entries.filter((one): one is Kept => one.kind === kind))
  for (const one of kept) {
    const months = monthsSince(civil(one.at, zone), now, zone)
    if (months < 1 || !([1, 2, 3, 6].includes(months) || months % 12 === 0)) continue
    if (one.kind === 'first' ? one.d.title : one.kind === 'pressed' || open(one)) return { is: 'thisDay', id: `${one.kind}:${one.id}:${months}`, kept: one, months }
  }
  return undefined
}

// A helper has nobody to pin a note for, and each is for the parents. It stays until this parent has opened it, for two days.
const fromHelper: Rule = ({ entries, me, people, now }) => {
  const helpers = new Set(people.flatMap(({ number, helps }) => (helps && number !== me ? number : [])))
  return entries.flatMap((one) => (one.kind === 'note' && one.note && !one.d.pinned && helpers.has(one.by!) && now - one.at < 2 * DAY ? { is: 'written' as const, id: `written:${one.id}:${one.editedAt ?? one.at}`, notes: [one] } : []))
}

const byNight: readonly Rule[] = [turn, sleepy, written, fromHelper, letter, latest, pinned]
const byDay: readonly Rule[] = [turn, newPhone, written, fromHelper, (facts) => slept(facts) ?? away(facts), letter, heart, out, filling, month, firstDay, thisDay, pinned]
const cheerful = new Set<Rule>([letter, month, thisDay])

export function newsOf(given: Facts): News[] {
  // What hasn't reached Clover yet has nobody's name on it, because it's from this phone.
  const facts = { ...given, entries: given.entries.map((one) => (one.rev ? one : { ...one, by: given.me })) }
  const grave = isGrave(facts)
  const waits = (rule: Rule) => (cheerful.has(rule) && (grave || facts.paused)) || (rule === firstDay && facts.paused)
  return (facts.night ? byNight : byDay).flatMap((rule) => (waits(rule) ? [] : rule(facts) ?? []))
}

const mostInDay = 3
// A turn, that somebody has it, and a new phone can't wait for another day, so they come on top of the three.
export const isCounted = ({ is }: News) => !['turn', 'taken', 'newPhone', 'written', 'pinned'].includes(is)
// To read these isn't enough: somebody has to accept, or unpin.
export const stays = ({ is }: News) => is === 'turn' || is === 'pinned'
// Where there's a pinned note, the others have their turn once, but for what somebody has to do now and a helper's note.
export const givesWay = (news: News) => !['turn', 'newPhone', 'sleepy', 'pinned'].includes(news.is) && !(news.is === 'written' && !news.notes[0]!.d.pinned)
export const noteOf = (news: readonly News[], gone: readonly string[], shown: readonly string[], night: boolean): News | undefined =>
  news.find((one) => !gone.includes(one.id) && (night || !isCounted(one) || shown.includes(one.id) || shown.length < mostInDay))

// Said every morning, "Ash had this one." would be a tally. `last` is the morning this phone last said it.
export const namesOne = (news: News, last = 0) => news.is === 'slept' && !!news.by && (news.to === last || news.to - last >= 7 * DAY - 2 * HOUR)
