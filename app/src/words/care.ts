// What the sheets about care say, apart from the health texts, which are in health.ts
import type { Entry } from '../core/index.ts'
import type { Measure, Point } from '../screens/care/points.ts'
import type { Notes } from '../screens/care/sums.ts'
import { of, together } from './children.ts'
import { lengthWords, lower, weight } from './entries.ts'
import { more, openNames } from './more.ts'
import { ageAt, clockTime, fullAge, fullDate, long, many, shortDate, spanWords, when, type Local } from './time.ts'

// ---- Calling somebody ----

// `child` when there's one. The family may have named the line for the night, "Nurse line".
export const doctorOf = (child: string) => (child ? `${of(child)} doctor` : 'Doctor')
export const callDoctor = (child: string) => `Call ${child ? doctorOf(child) : 'the doctor'}`
const plainly = /^(nurse|night|after|out|advice|clinic|hospital|urgent|on)\b/i // What such a line is, and not what it's called
export const callOutOfHours = (name: string) => `Call ${plainly.test(name) ? lower(name) : name || 'the after-\u2060hours line'}` // It never breaks at the hyphen.
export const addDoctor = 'Add the doctor’s number', numbers = 'Phone numbers'
export const { signs } = more
export const whereAreYou = 'Choose your country to see phone numbers'
export const inUs = 'United States'
export const inUk = 'United Kingdom'

export const callName = (name: string) => `Call ${name || 'the other parent'}`

// ---- The first days, and hard nights ----

export const whatToExpect = 'What to expect in the first 2 weeks'
export const dayNumber = (day: number) => (day ? `Day ${day}` : 'Day of birth')
export const dayNumberOf = (name: string, day: number) => `${name}, ${day ? `day\u00a0${day}` : 'day of birth'}`
export const thatDay = 'Logged that day'
// "8 feeds", with a mark for each beside it. None says nothing about the baby, only that nobody wrote one down.
const logged = (one: string) => (n: number) => (n ? many(n, one) : `No ${one}s logged`)
export const loggedOf = { feeds: logged('feed'), wet: logged('wet diaper'), dirty: logged('dirty diaper') } as const
export const hard = 'Parent support'
export const needBreak = 'If you need a break:'
export const sleepy = 'Safe sleep'
export const addNumbers = 'Add phone numbers'

// ---- When ----

export const whenTitle = 'Time'
export const nowWords = (at: number, local: Local) => `Now, ${clockTime(at, local)}`
export const notSure = 'Time unknown'

// ---- Medicine ----

export const medicine = 'Medicine'
export const givenDay = 'Given in the last 24 hours'
export const pastDay = 'Last 24 hours'
export const nothingGiven = 'No medicine logged in the last 24 hours'
export const nothingHere = 'No medicine logged on this phone in the last 24 hours'
export const asking = 'Loading the last 24 hours…'
export const unnamed = 'Medicine'
export const logDose = 'Log dose', olderDoses = 'Earlier doses', details = 'Add details'
export const another = 'Other medicine'
export const whatItWas = 'Medicine name'
export const howMuch = 'Dose and unit', muchHint = 'mL or mg' // Never an example: somebody could take it for the dose.
export const reason = 'Reason'
export const whoGave = 'Given by'
export const saveDose = 'Save dose'
export const changeDose = 'Edit medicine'
export const changeReading = 'Edit temperature'
export const nothingFor = (name: string) => (name ? `No medicine logged for ${name} in the last 24 hours` : nothingGiven)
export const nothingHereFor = (name: string) => (name ? `No medicine logged for ${name} on this phone in the last 24 hours` : nothingHere)
// Twins may well share a bottle, so what the other one just had is said in full.
export const hadToo = (what: string, minutes: number | undefined) =>
  ` had ${what}, ${minutes === undefined ? 'time unknown' : minutes < 1 ? 'just now' : `${long(minutes)} ago`}`
export const typeTheTime = 'Enter time'

const by = (name: string) => (name === 'you' ? 'You' : name || 'Someone')

// Never says what to do. It asks whether two people wrote down one dose. `also` is what the form says, if it has another name.
export function sameDose({ name, at, sure }: { name: string; at: number; sure: boolean }, who: string, local: Local, also?: string): string {
  const asks = also === undefined ? 'Did you give it a second time?' : `Did you give ${also || 'another medicine'} as well?`
  return `${by(who)} logged ${name}${sure ? ` at ${clockTime(at, local).replace(' ', '\u00a0')}` : ''}. ${asks}`
}
export const same = 'No, it’s already logged'
export const different = (old = false) => `Yes, ${old ? 'save' : 'log'} it`
export const nextDose = 'Clover doesn’t know when the next dose is allowed. Read the label or ask the doctor.'

export const mayMiss = (heardAt: number | null, now: number, local: Local) =>
  `The Clover box is offline. Some entries${heardAt === null ? '' : ` after ${when(heardAt, now, local)}`} may be missing.`

// ---- Temperature ----

export const temperature = 'Temperature'
export const howTaken = 'How it was measured'
export const ways = [['underarm', 'Underarm'], ['ear', 'Ear'], ['forehead', 'Forehead'], ['rectal', 'Bottom (rectal)'], ['mouth', 'Mouth (oral)']] as const
export const otherScale = (unit: 'C' | 'F') => `°${unit}. Change to °${unit === 'C' ? 'F' : 'C'}`
export const reading = (value: number, unit: 'C' | 'F') => `${value.toFixed(1)}\u00a0°${unit}`
export const range = (low: number, high: number, unit: 'C' | 'F') => `Enter a temperature from ${low} to ${high}\u00a0°${unit}` // In place of Save
export const earlier = 'Logged in the last 7 days'

// ---- Growth ----

export const growth = 'Growth'
export const allSizes = 'Every weight, length and head size, with a graph'
export const sizeWords: Record<Measure, string> = { weight: 'Weight', length: 'Length', head: 'Head size' }
export const byAge: Record<Measure, string> = { weight: 'Weight by age', length: 'Length by age', head: 'Head size by age' }
export const atVisit = 'At the doctor'
export const atHome = 'At home'
export const bornMark = 'Born'
export const noneYet: Record<Measure, string> = { weight: 'No weight logged', length: 'No length logged', head: 'No head size logged' }
export const newSizes = openNames.growth
export const sizesOn = (at: number, local: Local) => `Weight and length on ${shortDate(at, local)}`
export const list = 'Measurements', showGraph = 'Show graph', hideGraph = 'Hide graph'
// A percentile is always of one of them.
export const percentile = (of: Measure) => `${sizeWords[of]} percentile from your doctor`, percentileHint = 'For example, 38th'
export const weightFirst = 'Enter the weight first' // In the field as long as there's nothing it could be of
export const percentileSaid = (words: string) => `Percentile from your doctor: ${words}`

export const sizeOf = (value: number, measure: Measure, local: Local) => (measure === 'weight' ? weight(value, local) : lengthWords(value, local))
export const upTo = (mm: number, local: Local) => `Up to ${lengthWords(mm, local)}`
export const lastOf = ({ value, at }: Point, measure: Measure, now: number, local: Local) => `Last: ${whole(sizeOf(value, measure, local))}, ${whole(dateNear(at, now, local))}`
type Whose = { born: string | null; due: string | null } | undefined
function oldAt(whose: Whose, at: number, local: Local): string {
  if (!whose?.born) return ''
  const { born, due } = whose
  const { days } = ageAt(born, at, local)
  return days < 0 ? '' : days ? `At ${fullAge({ born, due }, at, local)}` : 'At birth'
}
const whole = (words: string) => words.replaceAll(' ', '\u00a0') // On one line
export const dateNear = (at: number, now: number, local: Local) => (Math.abs(now - at) < 300 * 86400 ? shortDate(at, local) : fullDate(at, local))
const placeOf = (one: Point) => (one.where === 'home' ? 'at home' : one.where === 'visit' ? 'at the doctor' : '')
// "At 10 weeks, Dec 18, at home"
export const pointWords = (one: Point, whose: Whose, now: number, local: Local) =>
  [oldAt(whose, one.at, local), whole(dateNear(one.at, now, local)), whole(placeOf(one))].filter(Boolean).join(', ')
export const readPoint = (one: Point, measure: Measure, whose: Whose, now: number, local: Local) => `${sizeOf(one.value, measure, local)}. ${pointWords(one, whose, now, local)}`
export function graphLabel(measure: Measure, points: readonly Point[], local: Local): string {
  const [first, last] = [points[0]!, points.at(-1)!]
  const say = (one: Point) => `${sizeOf(one.value, measure, local)} on ${fullDate(one.at, local)}`
  return `${sizeWords[measure]}, ${many(points.length, 'measurement')}, from ${say(first)} to ${say(last)}`
}

// ---- For the doctor ----

export const forDoctor = 'Doctor visit', inAll = 'Whole report', showAll = 'Show whole report', report = 'Report'
export const bornOn = (at: number, local: Local) => `Born ${whole(fullDate(at, local))}`
export const questions = 'Questions to ask'
// Clover knows a question for the doctor, and a note. That it was asked stands in its own words.
const wasAsked = 'Asked the doctor: '
export const questionIn = (note: string) => (note.startsWith(wasAsked) ? note.slice(wasAsked.length) : note)
export const askedDoctor = (note: string) => wasAsked + questionIn(note)
export const about = (names: string) => `About ${names}`
export const asked = 'Asked. Tap again to put it back.'
export const newQuestion = 'New question'
export const addQuestion = 'Add question', saveQuestion = 'Save question', questionFirst = 'Type the question first', addDate = 'Add date'
// "In the last 7 days: 9.1 feeds a day. 5.6 wet and 3.9 dirty diapers a day."
export const inShort = (days: number, feeds: string, wet: string, dirty: string) =>
  ({ title: days > 1 ? `Last ${days} days` : 'Last 24 hours', lines: [feeds && `${feeds} feeds a day`, wet && `${wet} wet ${dirty ? `and ${dirty} dirty ` : ''}diapers a day`].filter(Boolean) })
export const average = 'Daily average' // And above each column, of which days
export const lastDays = (days: number) => (days > 1 ? `Last ${days}\u00a0days` : 'Last 24\u00a0h')
export const overDays = (days: number) => `${days}\u00a0logged`
export const noAverage = 'Averages appear after the first full day'
export const rows = { feeds: 'Feeds', wet: 'Wet diapers', dirty: 'Dirty diapers', longest: 'Longest sleep' } as const
export const milkBy = (way: 'bottle' | 'tube', { units }: Local) => `Milk by ${way},\u00a0${units.volume}`
export const tenths = (value: number) => String(Math.round(value * 10) / 10)
// An average to the drop would only look exact.
export const milkADay = (ml: number, { units }: Local) => String(units.volume === 'oz' ? Math.round((ml / 29.5735) * 2) / 2 : Math.round(ml / 10) * 10)

// What the numbers can't say by themselves. A tap on one that has `ids` shows those entries.
export interface Footnote {
  key: string
  words: string
  ids: readonly string[]
}
export function footnotes({ milk, noKind, joined, left }: Notes, local: Local): Footnote[] {
  const those = (key: string, ids: readonly string[], name: string, [one, more]: [string, string]) =>
    (ids.length ? [{ key, ids, words: `${many(ids.length, name)} ${ids.length === 1 ? one : more}` }] : [])
  const lacks = { feeds: 'no feeds', diapers: 'no diapers', both: 'no feeds or diapers' }
  // What they have in common is said once, and then what became of which.
  const without = ({ way, carried, noAmount }: Notes['milk'][number]) => {
    const one = way === 'tube' ? 'tube feed' : way
    const [before, out] = [`the amount of the ${one} before is used`, noAmount.length === 1 ? 'isn’t in the total' : 'aren’t in the total']
    const said = carried.length && noAmount.length
      ? `. For ${carried.length} of them, ${before}. The other ${noAmount.length > 1 ? `${noAmount.length} ` : ''}${out}.`
      : `, so ${carried.length ? before : `${noAmount.length === 1 ? 'it' : 'they'} ${out}`}`
    return those(`amount-${way}`, [...carried, ...noAmount], one, [`was logged without an amount${said}`, `were logged without an amount${said}`])
  }
  const close = 'started less than 30 minutes after another feed ended. Feeds that close count as one.'
  return [
    ...milk.flatMap(without),
    ...those('kind', noKind, 'diaper', ['wasn’t marked wet or dirty', 'weren’t marked wet or dirty']),
    ...those('joined', joined, 'feed', [close, close]),
    ...left.map(({ days, why }) => {
      const named = days.length > 3 ? many(days.length, 'day') : together(days.toReversed().map((day) => shortDate(day, local)))
      return { key: why, ids: [], words: `${named} ${days.length > 1 ? 'have' : 'has'} ${lacks[why]} logged, so ${days.length > 1 ? 'they aren’t' : 'it isn’t'} counted` }
    }),
  ]
}
const kindOf = (key: string) => key.split('-')[0] as 'amount' | 'kind' | 'joined'
export const isFootnote = (id: string) => /^amount-(bottle|tube)$|^(kind|joined)$/.test(id)
export const thoseTitle = (key: string) => ({ amount: 'Logged without an amount', kind: 'Not marked wet or dirty', joined: 'Counted with the feed before' })[kindOf(key)]
// What a tap on one of them is for
export const thoseHint = (key: string) =>
  ({ amount: `Tap a ${key.endsWith('tube') ? 'tube feed' : 'bottle'} to add or change its amount`, kind: 'Tap a diaper to mark it wet or dirty', joined: 'Tap a feed to see or edit it' })[kindOf(key)]
export const amountBefore = (words: string) => `${words}, as before`, noAmount = 'No amount'
// Behind a row that stands for several
export const cryingOn = (day: number, local: Local) => `${crying} on ${whole(shortDate(day, local))}`
export const eachHint = 'Tap one to see or edit it'
export const noneOfThose = 'Nothing left here'

export const since = 'Logged since' // On paper
export const showSince = 'Show entries since'
const none = 'No medicine or temperature logged'
export const noneThisWeek = `${none} in the last 7 days`
export const noneSinceVisit = (at: number, before: boolean, local: Local) =>
  `${none} since the visit on ${shortDate(at, local)}${before ? `. “${oneWeek}” shows earlier entries.` : ''}`
export const lastVisit = (at: number, local: Local) => `Last visit: ${shortDate(at, local)}`
export const oneWeek = '7 days ago'
export const crying = 'Crying'
// "Dec 21, 5:10 to 7:20 pm, 8 to 8:30 pm"
export const cried = (day: number, all: readonly (readonly [number, number])[], local: Local) => [shortDate(day, local), ...all.map(([from, to]) => spanWords(from, to, local))].join(', ')
export const medicines = 'Medicines'
export const temperatures = 'Temperatures'
export const sizes = 'Weight and length'
export const noneSince = 'None logged'
export function givenTimes(times: readonly number[], local: Local): string {
  if (times.length > 6) return `${times.length} times, ${shortDate(times.at(-1)!, local)} to ${shortDate(times[0]!, local)}`
  const days = new Map<string, string[]>()
  for (const at of times.toReversed()) days.set(shortDate(at, local), [...(days.get(shortDate(at, local)) ?? []), clockTime(at, local)])
  return [...days].map(([day, clocks]) => `${day}, ${clocks.join(', ')}`).join('. ')
}
export const dayAndTime = (at: number, local: Local) => `${shortDate(at, local)}, ${clockTime(at, local)}`
// As the doctor said it: "38th", or only "38"
const ordinal = (n: number) => `${n}${{ one: 'st', two: 'nd', few: 'rd', other: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n) as 'one']}`
const percentileIn = (said: string) => (/^\d{1,2}$/.test(said) ? `${ordinal(Number(said))}\u00a0percentile` : /^\d{1,2}(st|nd|rd|th)$/.test(said) ? `${said}\u00a0percentile` : /percentile/i.test(said) ? said : `percentile ${said}`)
// "10 lb 13 oz (38th percentile), length 22.5 in, head 15.1 in"
export function sizesLine({ grams, lengthMm, headMm, percentile: said }: Entry<'growth'>['d'], local: Local): string {
  const [first, ...rest] = [grams && whole(weight(grams, local)), lengthMm && whole(`length ${lengthWords(lengthMm, local)}`), headMm && whole(`head ${lengthWords(headMm, local)}`)].filter(Boolean)
  return [first && said ? `${first} (${percentileIn(said)})` : first, ...rest].filter(Boolean).join(', ')
}
export const print = 'Print report'
export const paperFoot = (at: number, local: Local) => `Logged by the family in Clover. ${fullDate(at, local)}, ${clockTime(at, local)}.`

// ---- After the visit ----

export const addVisit = 'Add visit results'
export const visitOn = (at: number, local: Local) => `Visit on ${shortDate(at, local)}`
export const saveVisit = (names: readonly string[]) => (names.length ? `Save ${names.length > 1 ? 'visits' : 'visit'} for ${together(names)}` : 'Save visit')
export const checkFirst = (name: string) => `Check the numbers for ${name} first`
export const removeVisit = 'Delete visit'
// It has the weight and length with it, in an entry of their own.
export const visitOnly = 'Delete visit only', visitAndSizes = 'Delete visit and measurements'
export const itsSizes = `The measurements stay in “${growth}”`
export const whatTheySaid = 'Notes'
export const nextVisit = 'Next visit'
export const whoYouSaw = 'Doctor’s name'
export const visitDay = 'Date of this visit'

// ---- A date ----

export const today = 'Today'
export const yesterday = 'Yesterday'
export const whenBorn = 'At birth'
export const anotherDay = 'Another day'
export const pickDay = 'Pick a date'
export const whichDay = 'Date'
export const whereWas = 'Measured'

// ---- Saving ----

export const save = 'Save'
// In a button that can't save yet
export const wholeFirst = 'Finish the number first'
export const temperatureFirst = 'Type the temperature first'
export const sizeFirst = 'Type a weight, length or head size first'
export const anyFirst = 'Type or choose something first'
export const medicineFirst = 'Type the medicine name first'
export const chooseFirst = 'Choose the medicine first'
export const timeFirst = 'Choose the time first'
export const noChanges = 'No changes'
// "Save 9 lb 4 oz for Wren and 8 lb 14 oz for Lark"
export const saveEach = (all: readonly string[]) => `${save} ${together(all)}`
export const check = (name: string) => `Check what you entered for ${name}` // In place of Save
export const remove = 'Delete'
