// The helper's page: what it says to someone who has never seen this app, and is alone with the baby for the first time
import { fixedZone, type Card, type Child, type Entry, type Kind, type SaveState } from '../core/index.ts'
import { sleepCard } from './health.ts'
import { during, endOf, lastOf } from '../day/log.ts'
import { details, lower, title } from './entries.ts'
import { age, ago, clockTime, correctedAge, fullDate, lengthPieces, since, when, whenPiece, inWords, type Local } from './time.ts'
import { feedSentence, ready, sleepSentence, type Here, type Say } from './today.ts'

export const greeting = (name: string) => (name ? `Hello, ${name}.` : 'Hello.')
// Until they have tapped something
export const hint = ['Tap it when it happens.', 'You can always take it back.']

export const helper = {
  call: 'Call', wet: 'Wet diaper', dirty: 'Dirty diaper', asleep: 'Asleep now', awake: 'Woke up',
  howTo: 'How we do things', numbers: 'Numbers',
  medicine: 'Medicine', noDose: 'Nothing logged in the past 24 hours.', mayMiss: 'This may not show what others logged.', dose: 'Write down a dose',
  own: 'What you wrote down', change: 'Tap one to change it or take it back.', rest: 'Show all',
  also: 'Something else', isWet: 'Wet', isDirty: 'Dirty', stop: 'Stop', bottle: 'Bottle', undo: 'Undo', putBack: 'Put back',
  looks: 'Look', text: 'Text', usual: 'Usual', larger: 'Larger', largest: 'Largest', dark: 'Dark colors', lights: 'The lights',
} as const

// ---- The three facts ----

export interface Fact extends Say {
  is: 'fed' | 'changed' | 'slept'
  at: string // By the clock. `more` is what else there is to say.
}
const nothing = { pieces: [], ago: false, big: 'Nothing yet', at: '', more: '', time: false }

function fed(here: Here): Fact {
  const { log, now, local } = here
  const one = during(log.feeds, now) ?? lastOf(log.feeds, now)
  if (!one) return { is: 'fed', lead: 'Fed', ...nothing }
  // After two hours, somebody forgot to stop it. A helper can't put that right, and when it began still counts.
  if (one.running && now - one.at >= 2 * 3600) return fed({ ...here, log: { ...log, feeds: log.feeds.map(({ running, ...is }) => is) } })
  const say = feedSentence(here)
  const at = clockTime(one.at, local)
  return { is: 'fed', ...say, at: say.time ? '' : endOf(one) > now ? `since ${at}` : at, more: lower(say.brief ?? say.more) }
}

const kinds = { wet: 'wet', dirty: 'dirty', both: 'wet and dirty', unknown: '' } as const
function changed({ log, now, local }: Here): Fact {
  const one = lastOf(log.diapers, now)
  if (!one) return { is: 'changed', lead: 'Diaper', ...nothing }
  const what = kinds[one.d.what ?? 'unknown']
  const minutes = since(one.at, now)
  if (minutes === undefined) {
    const piece = whenPiece(one.at, now, local)
    return { is: 'changed', lead: 'Diaper', pieces: [piece], ago: false, big: inWords([piece]), at: '', more: what, time: true }
  }
  return {
    is: 'changed', lead: 'Diaper', pieces: minutes ? lengthPieces(minutes) : [{ n: 'Now', unit: '' }], ago: minutes > 0, big: ago(minutes),
    at: clockTime(one.at, local), more: what, time: false,
  }
}

function slept(here: Here): Fact {
  const say = sleepSentence(here)
  return say === ready ? { is: 'slept', lead: 'Sleep', ...nothing } : { is: 'slept', ...say, at: lower(say.more), more: '' }
}

const kindsOf: Record<Fact['is'], readonly Kind[]> = { fed: ['breast', 'bottle', 'tube'], changed: ['diaper'], slept: ['sleep'] }

// What nobody wrote down and Jo can't write down either isn't worth a line.
export const factsOf = (here: Here, off: ReadonlySet<Kind>): Fact[] =>
  [fed(here), changed(here), slept(here)]
    .filter((one) => one.pieces.length || kindsOf[one.is].some((kind) => !off.has(kind)))
    .map((one) => (one.pieces.length === 1 && one.pieces[0]!.n === '0' ? { ...one, pieces: [{ n: 'Now', unit: '' }] } : one))

// ---- How we do things ----

// The one about sleep comes first.
const howWeSleep = 'How we do sleep'
export function cardsFor(cards: readonly Card[], country: string | null): Card[] {
  const sleep = cards.findIndex((one) => /\b(a?sleep\w*|naps?|bed(time)?)\b/i.test(one.title))
  if (sleep < 0) return [{ title: howWeSleep, text: sleepCard(country).lead }, ...cards] // Until the family says it in their own words
  return [cards[sleep]!, ...cards.filter((_, i) => i !== sleep)]
}

// ---- Numbers ----

export const callWords = (name: string) => `Call ${name}`
export const doctorName = 'The doctor'
export const nightName = 'The after-hours line'
export const parentName = 'A parent'
export const otherName = 'Another number'
// The end of "ext. 3" doesn't stand alone on a line.
export const phoneWords = (phone: string) => phone.replace(/ (?=\S+$)/, '\u00a0')

// What a doctor asks first
export function about({ name, born, due }: Child, now: number, local: Local): string {
  const is = born && age(born, now, local)
  if (!is) return ''
  const corrected = correctedAge(born, due, now, local)
  const day = fullDate(Date.parse(`${born}T12:00Z`) / 1000, { ...local, zone: fixedZone(0) }).replace(' ', '\u00a0')
  return `${name || 'The baby'} ${/^\d/.test(is) ? `is ${is} old${corrected && ` ${corrected}`}, born on ${day}` : `was born today, ${day}`}.`
}

// ---- Medicine ----

export const doseWords = (one: Entry, now: number, local: Local) => ({
  what: [title(one), details(one, now, local)].filter(Boolean).join(', '),
  when: one.timeQuality === 'unknown' ? 'Time not certain' : `${ago(since(one.at, now) ?? 0)}, at ${clockTime(one.at, local)}`,
})

// After an entry in the list of what they wrote down
export const saveWords: Record<SaveState, string> = { saved: '', waiting: ', on this phone', notSaved: ', not saved' }

// ---- The end ----

const soon = 1800
export const openUntil = (ends: number, now: number, local: Local) => `This page is open until ${when(ends, now, local)}.`
export const closing = (ends: number | null | undefined, now: number, waiting: number, local: Local) =>
  ends && ends - now < soon ? [`This page closes at ${clockTime(ends, local)}.`, ...(waiting ? [] : ['All you wrote down is saved.'])] : []

