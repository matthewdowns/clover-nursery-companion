// The questions in the slot
import type { Entry } from '../core/index.ts'
import { minutesOf, oneOf, title } from './entries.ts'
import { ago, clockTime, long, since, type Local } from './time.ts'

export const asks = {
  side: 'Which side?', left: 'Left', right: 'Right', neither: 'Neither', same: 'Yes', both: 'No, two', still: 'Yes', ended: 'It ended', stop: 'Stop', look: 'Look',
} as const

export const sameQuestion = (theirs: Entry, by: string, local: Local, itemName = '') =>
  `${by || 'Someone'} logged ${oneOf(theirs, itemName)} at ${clockTime(theirs.at, local)}. Same one?`

export function stillQuestion(entry: Entry, now: number): string {
  const what = entry.kind === 'sleep' ? 'Still asleep?' : entry.kind === 'pump' ? 'Still pumping?' : 'Still feeding?'
  const minutes = since(entry.at, now)
  return minutes === undefined ? what : `${what} Started ${ago(minutes)}.`
}

export const atTheDoor = (name: string) => `${name || 'Someone'} would like to join.`

// Something that runs beside feeds and sleep: "Pumping", "12 min"
export const goingOn = (entry: Entry, now: number, itemName = '') =>
  ({ name: entry.kind === 'pump' ? 'Pumping' : title(entry, itemName), long: long(minutesOf(entry, now)) })
