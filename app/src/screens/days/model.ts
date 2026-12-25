// The days on the page, and what was logged on each. A day goes from midnight to midnight.
import { batch, computed, effect, signal, untracked } from '@preact/signals'
import { several } from '../../children.ts'
import { dayAt, dayNamed, type Day } from '../../core/index.ts'
import { drawnOf, type Drawn } from '../../day/drawn.ts'
import { isDaily, logOf, type Log } from '../../day/log.ts'
import { clamp } from '../../look/day.ts'
import { answering, child, clover, entries, local, now } from '../../state.ts'
import { go, place } from '../../ui/route.ts'
import { weekStart } from '../../words/days.ts'
import { dateOf, daysIn, firstOf, hourOn, monthOf, numberOf } from './calendar.ts'

const DAY = 86400

export const dayNumber = (utc: number) => numberOf(dayAt(utc, clover.zone.value, 0).date)
export const dayOf = (n: number): Day => dayNamed(dateOf(n), clover.zone.value, 0)

// ---- The one that's picked ----

export const today = computed(() => dayNumber(now.value))
const mine = computed(() => entries.value.filter((one) => isDaily(one, child.value?.number ?? 1))) // Newest first

export const picked = computed(() => {
  const n = numberOf(place.value.day ?? '')
  return n < today.value ? n : today.value
})
// The log starts with the baby, or with something older. A link can lead to a day before that too. Before the birth, and
// for somebody who was two when Clover came, it starts with the first thing that was written down.
const born = computed(() => {
  const cameLater = several.value && now.value - Date.parse(child.value?.born ?? '') / 1000 > 366 * DAY
  return (!cameLater && numberOf(child.value?.born ?? '')) || Infinity
})
const older = signal({ whose: 0, day: Infinity }) // The first day known to have anything on it, here or not
const oldest = computed(() => {
  const one = mine.value.at(-1)
  return Math.min(one ? dayNumber(one.at) : Infinity, older.value.whose === child.value?.number ? older.value.day : Infinity)
})
export const first = computed(() => Math.min(picked.value, born.value, oldest.value))
export const lit = signal<{ id: string; day: number } | undefined>(undefined) // The entry that the search led to
export function pick(n: number) {
  lit.value = undefined
  go('days', n < today.value ? dateOf(Math.max(first.value, n)) : undefined)
}

// ---- Months of days ----

export const aim = signal(0) // The day whose month is in view, while somebody chooses one
const start = computed(() => weekStart(local.value.language))
export const rows = 6 // As many weeks as a month can touch
export const pageOf = (n: number) => monthOf(today.value) - monthOf(n) // How many months ago
export const pages = computed(() => pageOf(first.value) + 1)
export const daysOn = (page: number) => daysIn(monthOf(today.value) - page, rows, start.value)
export const isOn = (n: number, page: number) => pageOf(n) === page

// The same date in another month, or its last day
export function turn(by: number) {
  const [, , date] = dateOf(aim.value).split('-').map(Number)
  const from = firstOf(monthOf(aim.value) - by)
  aim.value = clamp(Math.min(from + date! - 1, firstOf(monthOf(from) + 1) - 1), first.value, today.value)
}

// ---- What was logged ----

export interface DayLog {
  day: Day
  log: Log // What started on this day, oldest first
  drawn: Drawn // In hours from the start of the day, which always has 24 here. The sleep from the night before is in it.
}

// How many are at `utc` or later
function since(utc: number) {
  const list = mine.value
  let [low, high] = [0, list.length]
  while (low < high) {
    const middle = (low + high) >> 1
    if (list[middle]!.at >= utc) low = middle + 1
    else high = middle
  }
  return low
}
const between = (from: number, to: number) => logOf(mine.value.slice(since(to), since(from)), child.value?.number ?? 1)

// Everything worked out is kept until something changes in the log.
const kept = computed(() => {
  void [mine.value, clover.zone.value]
  return new Map<number, DayLog>()
})

export function logOn(n: number): DayLog {
  const logs = kept.value
  const had = logs.get(n)
  if (had) return had
  const day = dayOf(n)
  const log = between(day.from, day.to)
  const before = between(day.from - DAY, day.from).sleeps.filter((one) => one.running || (one.end ?? 0) > day.from)
  const drawn = drawnOf({ ...log, sleeps: [...before, ...log.sleeps] }, { hours: (utc) => hourOn(day, utc) })
  const all = { day, log, drawn }
  logs.set(n, all)
  return all
}

// ---- What this phone has ----

const known = signal(Infinity) // Everything since then has been asked for,
const hereFrom = () => Math.max(known.value, clover.loadedFrom.value) // and is still here.
export const stuck = signal(false) // Clover can't be asked for the rest right now.
export const isHere = (n: number) => n === today.value || dayOf(n).from >= hereFrom()

let asking = false
async function load(from: number) {
  const [whose, here] = [child.value?.number ?? 1, hereFrom()]
  if (asking || (from >= here && older.value.whose === whose)) return
  asking = true
  stuck.value = false
  const since = Math.min(from, here)
  let all = since === here || (await clover.loadFrom(since))
  let day = oldest.value
  if (all && born.value === Infinity && day >= dayNumber(since)) {
    const before = await clover.newestBefore(since, (one) => isDaily(one, whose))
    all = before.all
    if (before.entry) day = dayNumber(before.entry.at)
  }
  asking = false
  batch(() => {
    if (all) {
      known.value = since
      older.value = { whose, day }
    }
    stuck.value = !all
  })
}

// The page before this one comes too, so that it's there when someone turns to it.
export const followDays = () => effect(() => {
  void [clover.whole.value, answering.value, hereFrom(), older.value, child.value?.number]
  const from = dayOf(Math.min(daysOn(pageOf(Math.min(aim.value || picked.value, picked.value)) + 1)[0]!, picked.value - 7)).from
  untracked(() => void load(from))
})
