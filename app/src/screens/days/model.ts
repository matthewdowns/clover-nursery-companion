// The days on the page, and what was logged on each. A day starts when the family's day does.
import { batch, computed, effect, signal, untracked } from '@preact/signals'
import { several } from '../../children.ts'
import { dayAt, dayNamed, type Day } from '../../core/index.ts'
import { drawnOf, type Drawn } from '../../day/drawn.ts'
import { isDaily, logOf, type Log } from '../../day/log.ts'
import { clamp, landUntil, smooth, stretches, writtenLand, type Land, type Span } from '../../look/day.ts'
import { answering, asleep, child, clover, entries, local, look, now } from '../../state.ts'
import { go, place } from '../../ui/route.ts'
import { isAhead, weekStart } from '../../words/days.ts'
import { dateOf, daysIn, hourOn, numberOf, rowOf, type Rows } from './calendar.ts'

const [HOUR, DAY] = [3600, 86400]

export const dayNumber = (utc: number) => numberOf(dayAt(utc, clover.zone.value, clover.dayStart.value).date)
export const dayOf = (n: number): Day => dayNamed(dateOf(n), clover.zone.value, clover.dayStart.value)

// ---- The one that's picked ----

export const today = computed(() => dayNumber(now.value))
export const ahead = computed(() => isAhead(dayOf(today.value).from, now.value, local.value))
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

// ---- Pages of days ----

// Hills and Blocks have a day in each row, and Bloom a week. The page with today is 0, and the one before it 1.
export const room = signal(8) // How many rows there's room for
const kind = computed((): Rows => ({ across: look.value === 'bloom' ? 7 : 1, start: weekStart(local.value.language) }))
const back = (n: number) => rowOf(today.value, kind.value) - rowOf(n, kind.value) // How many rows
export const rows = computed(() => Math.min(room.value, back(first.value) + 1)) // The picture grows with the log.
export const pageOf = (n: number) => Math.floor(back(n) / rows.value)
export const pages = computed(() => pageOf(first.value) + 1)
export const onPage = computed(() => rows.value * kind.value.across) // How many days
export const daysOn = (page: number) => daysIn(rowOf(today.value, kind.value) - page * rows.value, rows.value, kind.value)

export const turn = (by: number) => pick(clamp(picked.value - by * onPage.value, first.value, today.value))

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
  void [mine.value, clover.zone.value, clover.dayStart.value]
  return { logs: new Map<number, DayLog>(), lands: new Map<number, Land>() }
})

export function logOn(n: number): DayLog {
  const { logs } = kept.value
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

// The day's hills. A stretch at either end carries on into the day beside it.
export function landOn(n: number): Land {
  const { lands } = kept.value
  const had = lands.get(n)
  if (had) return had
  const day = dayOf(n)
  const { sleeps, feeds } = drawnOf(between(day.from - DAY, day.to + 4 * HOUR), { hours: (utc) => hourOn(day, utc) })
  const slept = sleeps.map((one): Span => [one.from, one.to])
  const fed = feeds.map((one) => one.t)
  if (n === today.value) {
    // Today's own picture gives the hill a far side. Beside whole days it would say how long the baby stays awake, so here it ends now.
    const at = hourOn(day, now.value)
    const until = landUntil(slept, fed, -12, at, !!asleep.value)
    return (t) => until(t) * smooth(1 - (t - at) / 0.7)
  }
  const land = writtenLand(stretches(slept, fed, -12, 26), -12, 26)
  lands.set(n, land)
  return land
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
  const from = dayOf(daysOn(pageOf(picked.value) + 1)[0]!).from
  untracked(() => void load(from))
})
