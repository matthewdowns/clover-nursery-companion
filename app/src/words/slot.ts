// The questions in the slot
import type { Entry, Side } from '../core/index.ts'
import { lower, minutesOf, oneOf, sideWords, title } from './entries.ts'
import { ago, clockTime, long, since, type Local } from './time.ts'

export const asks = {
  side: 'Which side?', left: 'Left', right: 'Right', bottle: 'Bottle', neither: 'Neither', same: 'Yes', both: 'No, two', still: 'Yes', ended: 'It ended', stop: 'Stop', look: 'Look',
} as const

// `whose` is only said where it could be somebody else’s.
export const sideQuestion = (whose: string) => (whose ? `Which side for ${whose}?` : asks.side)

export const sameQuestion = (theirs: Entry, by: string, local: Local, itemName = '', whose = '') =>
  `${by || 'Someone'} logged ${oneOf(theirs, itemName)}${whose && ` for ${whose}`} at ${clockTime(theirs.at, local)}. Same one?`

export function stillQuestion(entry: Entry, now: number, whose = ''): string {
  const still = `till ${entry.kind === 'sleep' ? 'asleep' : entry.kind === 'pump' ? 'pumping' : 'feeding'}?`
  const what = whose ? `${/ and /.test(whose) ? 'Are' : 'Is'} ${whose} s${still}` : `S${still}`
  const minutes = since(entry.at, now)
  return minutes === undefined ? what : `${what} Started ${ago(minutes)}.`
}

export const atTheDoor = (name: string) => `${name || 'Someone'} would like to join.`

const soFar = (entry: Entry, now: number, waits: boolean) => long(minutesOf(entry, now)) + (waits ? ', not sent yet' : '')

// Something that runs beside feeds and sleep: "Pumping", "12 min". `waits` if Clover doesn't have it yet.
export const goingOn = (entry: Entry, now: number, itemName = '', whose = '', waits = false) => {
  const name = entry.kind === 'pump' ? 'Pumping' : title(entry, itemName)
  return { name: whose ? `${whose}, ${lower(name)}` : name, long: soFar(entry, now, waits) }
}

// A feed on a shelf, whose key there has only room to stop it
export const onSide = (entry: Entry, side: Side, now: number, whose: string, waits = false) => ({ name: `${whose}, ${lower(sideWords[side])}`, long: soFar(entry, now, waits) })
export const switchTo = (side: Side) => `Switch to the ${side}`
