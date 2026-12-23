// What the Book says. It counts nothing but joy, and it never asks twice.
import type { LookName } from '../ui/choices.ts'
import { lower, upper } from './entries.ts'
import { numbers } from './news.ts'
import { fullDate, monthDay, type Local } from './time.ts'

const small = [
  '', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth',
  'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth',
]
const tens = ['', '', 'twent', 'thirt', 'fort', 'fift', 'sixt', 'sevent', 'eight', 'ninet']
export const ordinal = (n: number) => small[n] ?? (n > 99 ? `${n}th` : n % 10 ? `${tens[Math.floor(n / 10)]}y-${small[n % 10]}` : `${tens[n / 10]}ieth`)

// 0 is everything from before they came.
export const monthTitle = (n: number, name: string) => (n ? `The ${ordinal(n)} month` : `Before ${name || 'you came'}`)

// "October 5 to November 4, 2026", from the first moment to the last one
export function dates(from: number, to: number | undefined, local: Local): string {
  if (to === undefined) return `Since ${fullDate(from, local)}`
  const year = (utc: number) => fullDate(utc, local).slice(-4)
  return `${year(from) === year(to) ? monthDay(from, local) : fullDate(from, local)} to ${fullDate(to, local)}`
}

const list = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '')
const some = (n: number, one: string) => (n > 1 ? `${numbers[n] ?? n} ${one.replace(/y$/, 'ie')}s` : `${/^[aeiou]/i.test(one) ? 'an' : 'a'} ${one}`)
const times = (n: number) => (n < 3 ? ['', 'once', 'twice'][n] : `${numbers[n] ?? n} times`)

// A family can keep track of anything, also of something hard. Only what's surely a joy is counted here, and only these
// have a plural that surely reads well.
const joys = /\b(walk|stroll|outing|story|book|song|swim|dance|cuddle|game|picnic|puddle|adventure)$/i
const joyful = /\b(walk|outside|outdoors|fresh air|swimming|singing|dancing|reading|music|play|playtime|park|playground|garden|beach|zoo|library|skin.to.skin)\b/i
const owned = ({ name, n }: { name: string; n: number }) => (joys.test(name) ? [some(n, lower(name))] : joyful.test(name) ? [`${lower(name)} ${times(n)}`] : [])

export interface Glad {
  baths: number
  own: readonly { name: string; n: number }[] // All that the family keeps track of itself
  foods: readonly string[] // Tasted for the first time
}
// "Nine baths, 23 walks and two new foods: pear and oats."
export function gladly({ baths, own, foods }: Glad): string {
  const all = [...(baths ? [some(baths, 'bath')] : []), ...own.flatMap(owned), ...(foods.length ? [some(foods.length, 'new food')] : [])]
  const tasted = foods.length && foods.length < 4 ? `: ${list(foods.map(lower))}` : ''
  return all.length ? `${upper(list(all))}${tasted}.` : ''
}

export const photosElsewhere = (n: number, name: string) => upper(`${n > 1 ? `${numbers[n] ?? n} more photos are` : 'one more photo is'} on ${name ? `${name}\u2019s phone` : 'another phone'}.`)

export const lineFor = (n: number) => (n ? `One line to remember the ${ordinal(n)} month by` : '')
export const closingLine = (n: number) => `One line to remember the ${ordinal(n)} month by?`
export const came = (name: string, day: string, time: string) => `${name || 'You'} came on ${day}${time && `, at ${time}`}.`
export const drawing = (n: number, all: number) => `Drawing page ${n} of ${all}`
export const posterOf = (name: string, title: string, when: string) => `${[name, title, when].filter(Boolean).join(', ')}, as a picture`
export const fileName = (name: string, title: string) => `${[name, lower(title)].filter(Boolean).join(', ').replace(/[^\p{L}\p{N},'\u2019-]+/gu, ' ').slice(0, 80).trim()}.jpg`
export const dedicationHint = (name: string, from: string) => (name && from ? `For ${name}, from ${from}` : '')
export const stamped = (name: string) => `The picture on the cover is ${name ? `${name}\u2019s` : 'the'} first whole day.`

export const book = {
  of: (name: string) => (name ? `${name}\u2019s Book` : 'The Book'),
  baby: 'Baby',
  dedicate: 'Write a dedication',
  dedication: 'Dedication',
  resting: 'The Book is resting. Everything in it is kept.',
  waiting: 'The first page starts the day they come.',
  away: 'Some of this isn\u2019t on this phone yet. It comes as soon as Clover is back.',
  letter: (by: string) => (by ? `A letter from ${by}` : 'A letter'),
  year: 'The first year',
  yearNote: 'Every day of it on one sheet',
  printed: 'The printed Book',
  printedNote: 'Every page, with room for photos and signatures',

  write: 'Write it',
  notNow: 'Not now',

  printAll: 'Print the Book',
  printedAbout: 'A title page, the day they came, every month, how they grew, and pages to write on and to sign. It fits A4 and US Letter.',
  noPrinter: 'If no printer appears, open Clover in Safari and print it there.',
  blanks: ['Where', 'Who was there', 'The weather', 'How the name was found'],
  grown: 'Growing',
  signed: 'With love from',

  another: 'Another line',
  onIt: 'On this page',
  add: 'Put something in the Book',
  aFirst: 'A first',
  aPhoto: 'A photo',
  aDay: 'A day',
  aLetter: 'A letter',
  keptDay: 'A day to remember',
  takeOut: 'Save or print the picture',

  save: 'Save picture',
  printIt: 'Print',
  hold: 'Or press and hold the picture to put it in your photos.',
  nothing: 'Nothing was written down that day.',

  keepDay: 'Keep a day',
  keep: 'Keep this day in the Book',
  inIt: 'This day is in the Book',
  oneLine: 'One line to go with it',
  takeAway: 'Take it out of the Book',
}

// How to read the pictures, for whoever wasn't there
export const key: Record<LookName, string> = {
  hills: 'Each ridge is a day, from morning to morning. A hill is a time awake, and each light is a feed.',
  bloom: 'Each flower is a day, once around the clock with noon on top. A petal is a feed, and the blue is sleep.',
  blocks: 'Each strip is a day, from morning to morning. The long blocks are sleep, and the small ones are feeds.',
}
