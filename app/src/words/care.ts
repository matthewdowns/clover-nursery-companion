// What the sheets about care say, apart from the health texts, which are in health.ts
import type { Entry } from '../core/index.ts'
import type { Measure, Point } from '../screens/care/points.ts'
import type { Notes } from '../screens/care/sums.ts'
import { of, together } from './children.ts'
import { lengthWords, lower, weight } from './entries.ts'
import { more, openNames } from './more.ts'
import { ageAt, clockTime, fullAge, fullDate, long, longDate, many, shortDate, spanWords, when, type Local } from './time.ts'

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

export const whatToExpect = 'What to expect'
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
export const logDose = 'Log a dose'
export const another = 'Other medicine'
export const whatItWas = 'Medicine name'
export const howMuch = 'Dose and unit', muchHint = 'mL or mg' // Never an example: somebody could take it for the dose.
export const reason = 'Reason'
export const whoGave = 'Given by'
export const moreAboutIt = (several: boolean) => (several ? 'Add reason and who gave it' : 'Add reason')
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
export const sizeWords: Record<Measure, string> = { weight: 'Weight', length: 'Length', head: 'Head' }
export const byAge: Record<Measure, string> = { weight: 'Weight by age', length: 'Length by age', head: 'Head size by age' }
export const atVisit = 'At the doctor'
export const atHome = 'At home'
export const bornMark = 'Born'
export const noneYet: Record<Measure, string> = { weight: 'No weight logged', length: 'No length logged', head: 'No head size logged' }
export const newSizes = openNames.growth
export const sizesOn = (at: number, local: Local) => `Weight and length on ${shortDate(at, local)}`
export const showList = 'Show list'
export const hideList = 'Hide list'
// A percentile is always of one of them.
export const percentile = (of: Measure) => `${sizeWords[of]} percentile from your doctor`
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

export const forDoctor = 'For the doctor'
export const nextOn = (at: number, local: Local) => `Next visit: ${longDate(at, local)}`
export const bornOn = (at: number, local: Local) => `Born ${whole(fullDate(at, local))}`
export const questions = 'Questions to ask'
export const onceAsked = 'Tap a question once you’ve asked it. It leaves this list and stays in Days as a note.'
export const asked = 'Asked. Tap again to put it back.'
export const newQuestion = 'New question'
export const addQuestion = 'Add question'
export const average = 'Daily average' // And above each column, of which days
export const lastDays = (days: number) => (days > 1 ? `Last ${days}\u00a0days` : 'Last 24\u00a0h')
export const overDays = (days: number) => `${days}\u00a0logged`
export const noAverage = 'Averages appear after the first full day'
export const rows = { feeds: 'Feeds', wet: 'Wet diapers', dirty: 'Dirty diapers', longest: 'Longest sleep, h' } as const
export const milkBy = (way: 'bottle' | 'tube', { units }: Local) => `By ${way}, ${units.volume}`
export const tenths = (value: number) => String(Math.round(value * 10) / 10)
// An average to the drop would only look exact.
export const milkADay = (ml: number, { units }: Local) => String(units.volume === 'oz' ? Math.round((ml / 29.5735) * 2) / 2 : Math.round(ml / 10) * 10)

// What the numbers can't say by themselves
export function footnotes({ milk, noKind, joined, left }: Notes): string[] {
  const was = (n: number, one: string, words: [string, string]) => (n ? [`${many(n, one)} ${words[n === 1 ? 0 : 1]}`] : [])
  const lacks = { feeds: 'no feeds', diapers: 'no diapers', both: 'no feeds or diapers' }
  return [
    ...milk.flatMap(({ way, carried, noAmount }) => {
      const one = way === 'tube' ? 'tube feed' : way
      const no = 'logged without an amount'
      const from = `${no}, so the amount of the previous ${one} is used`
      return [...was(carried, one, [`was ${from}`, `were ${from}`]), ...was(noAmount, one, [`was ${no} and isn’t in the total`, `were ${no} and aren’t in the total`])]
    }),
    ...was(noKind, 'diaper', ['wasn’t marked wet or dirty', 'weren’t marked wet or dirty']),
    ...was(joined, 'feed', ['started within 30 minutes of the previous feed and counts as part of it', 'started within 30 minutes of the previous feed and count as part of it']),
    ...left.flatMap(({ of, why }) => was(of, 'day', [`has ${lacks[why]} logged, so it isn’t counted`, `have ${lacks[why]} logged, so they aren’t counted`])),
  ]
}

export const since = 'Since' // On paper
export const showSince = 'Show entries since'
export const nothingSince = 'No medicine or temperature logged since then'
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
// "10 lb 13 oz (percentile 38th), length 22.5 in, head 15.1 in"
export function sizesLine({ grams, lengthMm, headMm, percentile: said }: Entry<'growth'>['d'], local: Local): string {
  const [first, ...rest] = [grams && whole(weight(grams, local)), lengthMm && whole(`length ${lengthWords(lengthMm, local)}`), headMm && whole(`head ${lengthWords(headMm, local)}`)].filter(Boolean)
  return [first && said ? `${first} (percentile\u00a0${said})` : first, ...rest].filter(Boolean).join(', ')
}
export const print = 'Print report'
export const paperFoot = (at: number, local: Local) => `Logged by the family in Clover. ${fullDate(at, local)}, ${clockTime(at, local)}.`

// ---- After the visit ----

export const addVisit = 'Add a doctor’s visit'
export const visitOn = (at: number, local: Local) => `Visit on ${shortDate(at, local)}`
export const saveVisit = 'Save visit'
export const removeVisit = 'Delete visit'
export const itsSizes = 'The weight and length stay in Growth'
export const whatTheySaid = 'Notes'
export const nextVisit = 'Next visit'
export const whoYouSaw = 'Doctor'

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
// "Save 9 lb 4 oz for Wren and 8 lb 14 oz for Lark"
export const saveEach = (all: readonly string[]) => `${save} ${together(all)}`
export const check = (name: string) => `Check what you entered for ${name}` // In place of Save
export const remove = 'Delete'
