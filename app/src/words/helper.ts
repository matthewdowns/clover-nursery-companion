// The helper's page: what it says to someone who has never seen this app, and is alone with the baby for the first time
import { fixedZone, type Card, type Child, type Entry } from '../core/index.ts'
import { together } from './children.ts'
import { more } from './more.ts'
import { details, title } from './entries.ts'
import { age, ago, clockTime, correctedAge, fullDate, since, when, type Local } from './time.ts'

export const helper = {
  title: 'Today', write: 'Write a note to the parents', call: 'Call', sleep: 'Sleep',
  dose: 'Add medicine', lastDose: 'Last', noDose: 'None logged in the last 24 hours', mayMiss: 'The Clover box is offline. Some entries may be missing.',
  own: 'What you logged', rest: 'Show all entries', lights: 'Lights',
  phone: 'This phone', phoneHas: 'Text size and night mode', text: 'Text size', usual: 'Same as phone', larger: 'Larger', largest: 'Largest',
  dark: 'Night mode', darkWhy: 'A black screen with dim text. It turns on by itself at night.',
} as const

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
// What a doctor asks first
export function about({ name, born, due }: Child, now: number, local: Local): string {
  const is = born && age(born, now, local)
  if (!is) return ''
  const corrected = correctedAge(born, due, now, local)
  const day = fullDate(Date.parse(`${born}T12:00Z`) / 1000, { ...local, zone: fixedZone(0) }).replace(' ', '\u00a0')
  return `${name || 'Baby'} ${/^\d/.test(is) ? `is ${is} old${corrected && ` ${corrected}`}, born on ${day}` : `was born today, ${day}`}`
}

// ---- Medicine ----

export function doseWords(one: Entry, now: number, local: Local) {
  const minutes = since(one.at, now)
  return {
    what: [title(one), details(one, now, local)].filter(Boolean).join(', '),
    when: one.timeQuality === 'unknown' ? 'Time unknown' : minutes === undefined ? when(one.at, now, local) : `${ago(minutes)}, at ${clockTime(one.at, local)}`,
  }
}

// "Start tummy time" does so at once. In a list, what it does stands at the end of the row: "Tummy time", "Start"
export function doesTo(name: string): [does: string, what: string] {
  const [does = '', ...what] = name.split(' ')
  return [does, what.join(' ').replace(/^./, (one) => one.toUpperCase())]
}

// ---- The end ----

const soon = 1800
// In the last half hour, also what's left afterwards
export function openUntil(ends: number, now: number, local: Local, notes = false) {
  const time = when(ends, now, local)
  const until = `You can use this app until ${time}${time === clockTime(ends, local) ? ' today' : ''}`
  return ends - now < soon ? `${until}. After that, ${together([...(notes ? ['these notes'] : []), 'the phone numbers', `“${more.signs}”`])} stay on this phone for 24\u00a0hours.` : until
}
