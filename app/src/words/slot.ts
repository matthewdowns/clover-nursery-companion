// The questions in the slot, and what someone else did meanwhile
import type { Entry } from '../core/index.ts'
import { oneOf } from './entries.ts'
import { ago, clockTime, since, type Local } from './time.ts'

export const sameQuestion = (theirs: Entry, by: string, local: Local, itemName = '') =>
  `${by || 'Someone'} logged ${oneOf(theirs, itemName)} at ${clockTime(theirs.at, local)}. Same one?`

export function stillQuestion(entry: Entry, now: number): string {
  const what = entry.kind === 'sleep' ? 'Still asleep?' : entry.kind === 'pump' ? 'Still pumping?' : 'Still feeding?'
  const minutes = since(entry.at, now)
  return minutes === undefined ? what : `${what} Started ${ago(minutes)}.`
}

// "Ash changed Wren at 12:40."
export function meanwhile(entry: Entry, by: string, baby: string, local: Local): string {
  const at = clockTime(entry.at, local)
  if (entry.kind === 'diaper') return `${by} changed ${baby} at ${at}.`
  if (entry.kind === 'breast' || entry.kind === 'bottle' || entry.kind === 'tube') return `${by} fed ${baby} at ${at}.`
  if (entry.kind === 'sleep') return `${baby} fell asleep at ${at}.`
  return `${by} logged ${oneOf(entry)} at ${at}.`
}
