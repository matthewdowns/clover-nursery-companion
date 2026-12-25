// The log as a row of days, each as high as what's in it. It shows how much there is, and what a backup adds.
import { kinds, type Entry, type Kind, type Zone } from '../../core/index.ts'

const DAY = 86400
const mostDays = 120 // With more, each shape is a week.
const fewest = 7

export const isSetting = (kind: Kind) => kind === 'item' || ['numbered', 'single'].includes(kinds[kind]?.shape)

// What a family would call its entries: the latest version of each, but not what was removed, and not the settings
export function logged(versions: Iterable<Entry>): Entry[] {
  const latest = new Map<string, Entry>()
  for (const one of versions) if ((latest.get(one.id)?.rev ?? 0) <= one.rev) latest.set(one.id, one)
  return [...latest.values()].filter((one) => !one.removed && !isSetting(one.kind))
}

export interface Row {
  weekly: boolean // Each shape is a week.
  first: number // UTC seconds, for its date
  here: number[] // How high each shape is, from 0 to 1
  all: number[] // With what's added
}

// `back` is how many of those in `added` are there by now, in their order. The shapes grow, but never change their scale.
export function rowOf(here: readonly Entry[], added: readonly Entry[], zone: Zone, now: number, back = added.length): Row {
  const dayOf = (utc: number) => Math.floor((utc + zone.offsetAt(utc)) / DAY)
  const today = dayOf(now)
  let [first, from] = [today - fewest + 1, now - (fewest - 1) * DAY]
  for (const { at } of [...here, ...added]) if (dayOf(at) < first) [first, from] = [dayOf(at), at]
  const step = today - first >= mostDays ? 7 : 1
  const slots = Math.floor((today - first) / step) + 1
  const count = (all: readonly Entry[], onto = Array.from({ length: slots }, () => 0)) => {
    for (const { at } of all) onto[Math.min(slots - 1, Math.floor((dayOf(at) - first) / step))]!++
    return onto
  }
  const few = count(here)
  const top = Math.max(...count(added, [...few]), 1)
  // Even one entry can be seen.
  const high = (all: number[]) => all.map((n) => (n ? 0.1 + (0.9 * n) / top : 0))
  return { weekly: step > 1, first: from, here: high(few), all: high(count(added.slice(0, back), [...few])) }
}

// One path for all of them, on a field that's one wide for each and 100 high. Each is a petal.
const y = (h: number) => Math.round(1000 - h * 1000) / 10
export const petalsOf = (all: readonly number[]) => all.map((h, i) => (h ? `M${i + 0.5} 100C${i - 0.3} ${y(h * 0.55)} ${i - 0.1} ${y(h)} ${i + 0.5} ${y(h)}S${i + 1.3} ${y(h * 0.55)} ${i + 0.5} 100Z` : '')).join('')
