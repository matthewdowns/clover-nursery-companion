// The family's shared settings are entries too, each with its members in one JSON text. A member this
// app doesn't know is kept when it writes, since newer ones may use it.
import { defaultDayStart } from './time.ts'
import { american, metric, type Units } from './units.ts'
import type { Entry } from './types.ts'

export type Members = Record<string, unknown>

export function membersOf(entry: Entry | undefined): Members {
  const text = entry && 'json' in entry.d ? entry.d.json : undefined
  try {
    const value: unknown = JSON.parse(text ?? '{}')
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Members) : {}
  } catch {
    return {}
  }
}

// `units` holds {volume, temperature, weight, length}. Until somebody chooses, the phone's region does.
export function unitsOf(entry: Entry | undefined, language: string): Units {
  const members = membersOf(entry)
  const first = /-(US|LR|MM)\b/i.test(language) ? american : metric
  const pick = <K extends keyof Units>(name: K, other: Units[K][]) =>
    other.includes(members[name] as Units[K]) ? (members[name] as Units[K]) : first[name]
  return {
    volume: pick('volume', ['ml', 'oz']),
    temperature: pick('temperature', ['C', 'F']),
    weight: pick('weight', ['kg', 'lb']),
    length: pick('length', ['cm', 'in']),
  }
}

// `family` holds {dayStart}, in minutes after midnight.
export function dayStartOf(entry: Entry | undefined): number {
  const { dayStart } = membersOf(entry)
  return Number.isInteger(dayStart) && (dayStart as number) >= 0 && (dayStart as number) < 1440
    ? (dayStart as number)
    : defaultDayStart
}
