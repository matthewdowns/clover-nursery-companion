// What the sheets about care say, apart from the health texts, which are in health.ts
import { showVolume, type Entry } from '../core/index.ts'
import type { Measure, Point } from '../screens/care/points.ts'
import type { Notes } from '../screens/care/sums.ts'
import { lengthWords, weight } from './entries.ts'
import { age, ageAt, clockTime, fullDate, long, longDate, many, shortDate, spanWords, when, type Local } from './time.ts'

// ---- Calling somebody ----

export const callDoctor = 'Call our doctor'
export const callOutOfHours = 'Call out of hours'
export const addDoctor = 'Add your doctor’s number'
export const whereAreYou = 'For a card with numbers, say where you are.'
export const inUs = 'We’re in the US'
export const inUk = 'We’re in the UK'

export const callName = (name: string) => `Call ${name || 'the other parent'}`

// ---- The first days, and hard nights ----

export const whatToExpect = 'What to expect'
export const dayNumber = (day: number) => `Day ${day}`
export const dayNumberOf = (name: string, day: number) => `${name}, day\u00a0${day}`
export const thatDay = 'Logged that day'
export const noneLogged = 'None logged'
export const hard = 'This is hard right now'
export const sleepy = 'Feeling sleepy?'
export const addNumbers = 'Add numbers to call'

// ---- When ----

export const whenTitle = 'When'
export const nowWords = (at: number, local: Local) => `Now, ${clockTime(at, local)}`
export const notSure = 'Time not certain'

// ---- Medicine ----

export const medicine = 'Medicine'
export const pastDay = 'Logged in the past 24 hours'
export const nothingGiven = 'Nothing logged in the past 24 hours.'
export const nothingHere = 'Nothing on this phone from the past 24 hours.'
export const asking = 'Asking Clover.'
export const unnamed = 'Medicine'
export const givenBefore = 'Given before'
export const another = 'Something else'
export const whatItWas = 'What was it?'
export const howMuch = 'How much?'
export const reason = 'What for?'
export const whoGave = 'Who gave it?'
export const moreAboutIt = 'What for, or who gave it'
export const changeDose = 'Change this'
export const nothingFor = (name: string) => (name ? `Nothing logged for ${name} in the past 24 hours.` : nothingGiven)
export const nothingHereFor = (name: string) => (name ? `Nothing for ${name} on this phone from the past 24 hours.` : nothingHere)
// Twins may well share a bottle, so what the other one just had is said in full.
export const hadToo = (what: string, minutes: number | undefined) =>
  ` had ${what}, ${minutes === undefined ? 'at a time Clover isn’t certain of' : minutes < 1 ? 'just now' : `${long(minutes)} ago`}.`
export const typeTheTime = 'Not certain. Please type it'

const by = (name: string) => (name === 'you' ? 'You' : name || 'Someone')

// Never says what to do. It asks whether two people wrote down one dose.
export function sameDose({ name, at, sure }: { name?: string | undefined; at: number; sure: boolean }, who: string, local: Local): string {
  return `${by(who)} logged ${name ?? 'this'}${sure ? ` at ${clockTime(at, local).replace(' ', '\u00a0')}` : ''}. Is this the same dose?`
}
export const same = 'Same dose'
export const different = 'Another dose'

export const mayMiss = (heardAt: number | null, now: number, local: Local) =>
  `This may not show what others logged${heardAt === null ? '' : ` since ${when(heardAt, now, local)}`}.`
export const onThisPhone = 'On this phone only'
export const notSavedYet = 'Not saved'

// ---- Temperature ----

export const temperature = 'Temperature'
export const howTaken = 'How it was taken'
export const ways = [['underarm', 'Underarm'], ['ear', 'Ear'], ['forehead', 'Forehead'], ['rectal', 'Rectal'], ['mouth', 'Mouth']] as const
export const otherScale = (unit: 'C' | 'F') => `°${unit}. Change to °${unit === 'C' ? 'F' : 'C'}`
export const range = (low: number, high: number, unit: 'C' | 'F') => `From ${low} to ${high} °${unit}`
export const changeDigits = 'Change the number'
export const earlier = 'Before this'

// ---- Growth ----

export const growth = 'Growth'
export const sizeWords: Record<Measure, string> = { weight: 'Weight', length: 'Length', head: 'Head' }
export const atVisit = 'At a visit'
export const atHome = 'At home'
export const bornMark = 'Born'
export const noneYet: Record<Measure, string> = { weight: 'No weight logged yet.', length: 'No length logged yet.', head: 'No head size logged yet.' }
export const measurements = 'Measurements'
export const newSizes = 'New measurements'
export const showList = 'Show the list'
export const hideList = 'Hide the list'
export const percentile = 'Percentile your doctor gave you'
export const percentileSaid = (words: string) => `Percentile your doctor gave you: ${words}`

export const sizeOf = (value: number, measure: Measure, local: Local) => (measure === 'weight' ? weight(value, local) : lengthWords(value, local))
export const upTo = (mm: number, local: Local) => `Up to ${lengthWords(mm, local)}`
function oldAt(born: string | null | undefined, at: number, local: Local): string {
  if (!born) return ''
  const { days } = ageAt(born, at, local)
  return days < 0 ? '' : days ? `At ${age(born, at, local)}` : 'At birth'
}
export const dateNear = (at: number, now: number, local: Local) => (Math.abs(now - at) < 300 * 86400 ? shortDate(at, local) : fullDate(at, local))
const placeOf = (one: Point) => (one.where === 'home' ? 'at home' : one.where === 'visit' ? 'at a visit' : '')
export const pointWords = (one: Point, born: string | null | undefined, local: Local) =>
  [oldAt(born, one.at, local), fullDate(one.at, local), placeOf(one)].filter(Boolean).join(', ')
export const readPoint = (one: Point, measure: Measure, born: string | null | undefined, local: Local) => `${sizeOf(one.value, measure, local)}. ${pointWords(one, born, local)}`
export function graphLabel(measure: Measure, points: readonly Point[], local: Local): string {
  const [first, last] = [points[0]!, points.at(-1)!]
  const say = (one: Point) => `${sizeOf(one.value, measure, local)} on ${fullDate(one.at, local)}`
  return `${sizeWords[measure]}, ${many(points.length, 'measurement')}, from ${say(first)} to ${say(last)}`
}

// ---- For the doctor ----

export const forDoctor = 'For the doctor'
export const nextOn = (at: number, local: Local) => `Next visit ${longDate(at, local)}`
export const bornOn = (at: number, local: Local) => `Born ${fullDate(at, local)}`
export const questions = 'Questions'
export const newQuestion = 'Add a question'
export const average = 'A day, on average over the last' // And above each column, how many
export const lastDays = (days: number) => (days > 1 ? `${days} days` : '24 h')
export const overDays = (days: number) => `${days} logged`
export const noAverage = 'The averages start after the first whole day.'
export const rows = { feeds: 'Feeds', milk: 'By bottle', wet: 'Wet', dirty: 'Dirty', longest: 'Longest sleep' } as const
export const tenths = (value: number) => String(Math.round(value * 10) / 10)
// An average to the drop would only look exact.
export function milkADay(ml: number, { units }: Local): string {
  const { text, unit } = units.volume === 'oz' ? showVolume(Math.round((ml / 29.5735) * 2) * 14.78676, units) : showVolume(Math.round(ml / 10) * 10, units)
  return `${text} ${unit}`
}
export const sleptFor = (seconds: number) => long(Math.round(seconds / 60))
export const inHours = (seconds: number) => `${tenths(seconds / 3600)} h` // Short enough for a column

// What the numbers can't say by themselves
export function footnotes({ carried, noAmount, noKind, joined, left }: Notes): string[] {
  const was = (n: number, one: string, words: [string, string]) => (n ? [`${many(n, one)} ${words[n === 1 ? 0 : 1]}`] : [])
  const lacks = { feeds: 'no feeds', diapers: 'no diapers', both: 'no feeds or diapers' }
  return [
    ...was(carried, 'bottle amount', ['was carried over from the bottle before.', 'were carried over from the bottle before.']),
    ...was(noAmount, 'bottle', ['has no amount noted.', 'have no amount noted.']),
    ...was(noKind, 'diaper', ['has no kind noted.', 'have no kind noted.']),
    ...was(joined, 'feed', ['began within half an hour of the one before and counts as part of it.', 'began within half an hour of the one before and count as part of it.']),
    ...left.flatMap(({ of, why }) => was(of, 'day', [`has ${lacks[why]} logged, so it isn’t counted.`, `have ${lacks[why]} logged, so they aren’t counted.`])),
  ]
}

export const since = 'Since'
export const lastVisit = (at: number, local: Local) => `Last visit, ${shortDate(at, local)}`
export const oneWeek = '7 days ago'
export const crying = 'Crying'
// "Dec 21, 5:10 to 7:20 pm, 8 to 8:30 pm"
export const cried = (day: number, all: readonly (readonly [number, number])[], local: Local) => [shortDate(day, local), ...all.map(([from, to]) => spanWords(from, to, local))].join(', ')
export const medicines = 'Medicines'
export const temperatures = 'Temperatures'
export const sizes = 'Weight and length'
export const noneSince = 'None logged.'
export function givenTimes(times: readonly number[], local: Local): string {
  if (times.length > 6) return `${times.length} times, ${shortDate(times.at(-1)!, local)} to ${shortDate(times[0]!, local)}`
  const days = new Map<string, string[]>()
  for (const at of times.toReversed()) days.set(shortDate(at, local), [...(days.get(shortDate(at, local)) ?? []), clockTime(at, local)])
  return [...days].map(([day, clocks]) => `${day}, ${clocks.join(', ')}`).join('. ')
}
export const reading = ({ value = 0, unit = 'C', how }: Entry<'temperature'>['d']) => [`${value.toFixed(1)} °${unit}`, ways.find(([one]) => one === how)?.[1].toLowerCase()].filter(Boolean).join(', ')
export const dayAndTime = (at: number, local: Local) => `${shortDate(at, local)}, ${clockTime(at, local)}`
export function sizesLine({ grams, lengthMm, headMm, percentile: said }: Entry<'growth'>['d'], local: Local): string {
  return [grams && weight(grams, local), lengthMm && lengthWords(lengthMm, local), headMm && `head ${lengthWords(headMm, local)}`, said && `percentile ${said}`].filter(Boolean).join(', ')
}
export const print = 'Print'
export const paperFoot = (at: number, local: Local) => `From our own log, kept with Clover. ${fullDate(at, local)}, ${clockTime(at, local)}.`

// ---- After the visit ----

export const afterVisit = 'After the visit'
export const whatTheySaid = 'What they said'
export const nextVisit = 'Next visit'
export const whoYouSaw = 'Who you saw'

// ---- A date ----

export const today = 'Today'
export const yesterday = 'Yesterday'
export const whenBorn = 'At birth'
export const anotherDay = 'Another day'
export const whichDay = 'Which day?'
export const whereWas = 'Where'

// ---- Saving ----

export const save = 'Save'
export const remove = 'Remove it'
