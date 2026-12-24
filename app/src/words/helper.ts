// The helper's page: what it says to someone who has never seen this app, and is alone with the baby for the first time
import { fixedZone, type Card, type Child, type Entry, type Kind, type SaveState } from '../core/index.ts'
import { during, endOf, lastOf } from '../day/log.ts'
import { together } from './children.ts'
import { inList } from './days.ts'
import { more } from './more.ts'
import { details, lower, sentences, title } from './entries.ts'
import { age, ago, clockTime, correctedAge, fullDate, lengthPieces, since, when, whenPiece, inWords, type Local } from './time.ts'
import { feedSentence, lastBegan, noSleep, rightNow, sleepSentence, type Here, type Say } from './today.ts'

export const helper = {
  title: 'Today', write: 'Write a note to the parents',
  call: 'Call', wet: 'Log wet diaper', dirty: 'Log dirty diaper', asleep: 'Start sleep', awake: 'End sleep',
  sleep: 'Sleep', numbers: 'Phone numbers', signs: more.signs,
  medicine: 'Medicine', noDose: 'No medicine logged in the last 24 hours', mayMiss: 'The Clover box is offline. Some entries may be missing.', dose: 'Log a dose',
  own: 'What you logged', rest: 'Show all entries',
  also: 'More', isWet: 'Wet', isDirty: 'Dirty', edit: 'Edit entry',
  looks: 'Appearance', text: 'Text size', usual: 'Same as phone', larger: 'Larger', largest: 'Largest', lights: 'Lights',
  looksWhy: 'Colors, shapes and lettering, on this phone only', dark: 'Night mode', darkWhy: 'A black screen with dim text. It turns on by itself at night.',
} as const

// ---- The three facts ----

export interface Fact extends Say {
  is: 'fed' | 'changed' | 'slept'
  at: string // By the clock. `more` is what else there is to say.
}
const nothing = { pieces: [], ago: false, big: 'No entries', at: '', more: '', time: false }

function fed(here: Here): Fact {
  const { log, now, local } = here
  const one = during(log.feeds, now) ?? lastOf(log.feeds, now)
  if (!one) return { is: 'fed', lead: 'Fed', ...nothing }
  // After two hours, somebody forgot to stop it. A helper can't put that right, and when it began still counts.
  if (one.running && now - one.at >= 2 * 3600) return fed({ ...here, log: { ...log, feeds: log.feeds.map(({ running, ...is }) => is) } })
  const say = feedSentence(here)
  const at = clockTime(one.at, local)
  return { is: 'fed', ...say, lead: say.lead === lastBegan ? 'Fed' : say.lead, at: say.time ? '' : endOf(one) > now ? `since ${at}` : at, more: lower(say.brief ?? say.more) }
}

const kinds = { wet: ', wet', dirty: ', dirty', both: ', wet and dirty', unknown: '' } as const
function changed({ log, now, local }: Here): Fact {
  const one = lastOf(log.diapers, now)
  if (!one) return { is: 'changed', lead: 'Diaper', ...nothing }
  const lead = `Diaper${kinds[one.d.what ?? 'unknown']}`
  const minutes = since(one.at, now)
  if (minutes === undefined) {
    const piece = whenPiece(one.at, now, local)
    return { is: 'changed', lead, pieces: [piece], ago: false, big: inWords([piece]), at: '', more: '', time: true }
  }
  return {
    is: 'changed', lead, pieces: minutes ? lengthPieces(minutes) : [rightNow], ago: minutes > 0, big: ago(minutes),
    at: clockTime(one.at, local), more: '', time: false,
  }
}

function slept(here: Here): Fact {
  const say = sleepSentence(here)
  return say === noSleep ? { is: 'slept', lead: 'Sleep', ...nothing } : { is: 'slept', ...say, at: lower(say.more), more: '' }
}

const kindsOf: Record<Fact['is'], readonly Kind[]> = { fed: ['breast', 'bottle', 'tube'], changed: ['diaper'], slept: ['sleep'] }

// What nobody wrote down and Jo can't write down either isn't worth a line.
export const factsOf = (here: Here, off: ReadonlySet<Kind>): Fact[] =>
  [fed(here), changed(here), slept(here)]
    .filter((one) => one.pieces.length || kindsOf[one.is].some((kind) => !off.has(kind)))
    .map((one) => (one.pieces.length === 1 && one.pieces[0]!.n === '0' ? { ...one, pieces: [rightNow] } : one))

// ---- How we do things ----

export const notesFrom = (parents: readonly string[]) => (parents.length ? `Notes from ${together(parents)}` : 'Care notes')
// The one about sleep comes first. Without one, the page has a health text in its place, which isn't from the family.
const aboutSleep = ({ title }: Card) => /\b(a?sleep\w*|naps?|bed(time)?)\b/i.test(title)
export const tellsSleep = (cards: readonly Card[]) => cards.some(aboutSleep)
export const cardsFor = (cards: readonly Card[]) => [...cards].sort((a, b) => Number(aboutSleep(b)) - Number(aboutSleep(a)))

// ---- Numbers ----

export const callWords = (name: string) => `Call ${name}`
export const parentName = 'a parent'
export const otherName = 'other contact'
// The end of "ext. 3" doesn't stand alone on a line.
export const phoneWords = (phone: string) => phone.replace(/ (?=\S+$)/, '\u00a0')

// What a doctor asks first
export function about({ name, born, due }: Child, now: number, local: Local): string {
  const is = born && age(born, now, local)
  if (!is) return ''
  const corrected = correctedAge(born, due, now, local)
  const day = fullDate(Date.parse(`${born}T12:00Z`) / 1000, { ...local, zone: fixedZone(0) }).replace(' ', '\u00a0')
  return `${name || 'Baby'} ${/^\d/.test(is) ? `is ${is} old${corrected && ` ${corrected}`}, born on ${day}` : `was born today, ${day}`}`
}

export const toldDoctor = (all: readonly string[]) => sentences(all.length > 0 && `If the doctor asks: ${all.join('. ')}.`)

// ---- Medicine ----

export function doseWords(one: Entry, now: number, local: Local) {
  const minutes = since(one.at, now)
  return {
    what: [title(one), details(one, now, local)].filter(Boolean).join(', '),
    when: one.timeQuality === 'unknown' ? 'Time unknown' : minutes === undefined ? when(one.at, now, local) : `${ago(minutes)}, at ${clockTime(one.at, local)}`,
  }
}

// With two babies, what was just logged stands beside the name: whose it is besides, and whether Clover has it
export const forAll = (names: readonly string[], all: number) =>
  names.length < 2 ? '' : `For ${names.length === 2 && all === 2 ? 'both' : together(names)}`
export const savedOf: Record<SaveState, string> = { saved: 'Saved', waiting: 'Not synced', notSaved: 'Not saved' }
// ---- What they wrote down ----

// "Asleep since 2:12 pm" while it lasts, "Slept 52 min" afterwards. For one of more than one child: "Lark: slept 52 min"
const goingOn: Partial<Record<Kind, string>> = { sleep: 'Asleep', breast: 'Feeding', pump: 'Pumping' }
const typed: readonly Kind[] = ['medicine', 'custom']
export function inOwn(one: Entry, now: number, local: Local, item?: { name?: string; unit?: string }, whose = ''): [words: string, more: string] {
  const [first, more] = one.running ? [`${goingOn[one.kind] ?? title(one, item?.name)} since ${clockTime(one.at, local)}`, ''] : inList(one, now, local, item)
  const words = first || title(one)
  const until = one.kind === 'sleep' && one.end ? `until ${clockTime(one.end, local)}` : ''
  return [whose ? `${whose}: ${typed.includes(one.kind) ? words : lower(words)}` : words, [until, more].filter(Boolean).join(', ')]
}

// After an entry in the list of what they wrote down
export const saveWords: Record<SaveState, string> = { saved: '', waiting: ', not synced', notSaved: ', not saved' }

// ---- The end ----

const soon = 1800
// In the last half hour, also what's left afterwards
export function openUntil(ends: number, now: number, local: Local, notes = false) {
  const time = when(ends, now, local)
  const until = `You can use this app until ${time}${time === clockTime(ends, local) ? ' today' : ''}`
  return ends - now < soon ? `${until}. After that, ${together([...(notes ? ['these notes'] : []), 'the phone numbers', `“${more.signs}”`])} stay on this phone for 24\u00a0hours.` : until
}
export const closing = (ends: number | null | undefined, now: number, local: Local, notes = false) =>
  ends && ends - now < soon ? [`You can use this app until ${clockTime(ends, local)}.`, `The ${notes ? 'notes and phone numbers' : 'phone numbers'} stay on this phone.`] : []

