// The questions in the slot
import type { Entry } from '../core/index.ts'
import { oneOf } from './entries.ts'
import { ago, clockTime, since, type Local } from './time.ts'

export const asks = {
  side: 'Which side?', left: 'Left', right: 'Right', neither: 'Neither', same: 'Same', both: 'Both', still: 'Yes', ended: 'It ended',
} as const

export const sameQuestion = (theirs: Entry, by: string, local: Local, itemName = '') =>
  `${by || 'Someone'} logged ${oneOf(theirs, itemName)} at ${clockTime(theirs.at, local)}. Same one?`

export function stillQuestion(entry: Entry, now: number): string {
  const what = entry.kind === 'sleep' ? 'Still asleep?' : entry.kind === 'pump' ? 'Still pumping?' : 'Still feeding?'
  const minutes = since(entry.at, now)
  return minutes === undefined ? what : `${what} Started ${ago(minutes)}.`
}
