// What the page for the doctor counts. It only counts whole days on which feeds and diapers were logged, and always
// says how many those were, because a day nobody wrote down isn't a day without feeds.
import { dayAt, dayBeside, type Entry, type Zone } from '../../core/index.ts'
import { endOf, type Log } from '../../day/log.ts'

export interface Counted {
  of: number // The last so many days, without today
  days: number // Those that were logged
  feeds?: number // A day, as all of these except the last
  milk?: number // Millilitres from bottles and tubes
  wet?: number
  dirty?: number
  longest?: number // Seconds, of the longest sleep in all of those days
}
export interface Notes {
  carried: number // Amounts taken over from the bottle before
  noAmount: number
  noKind: number
  topUps: number
  left: { of: number; why: 'feeds' | 'diapers' | 'both' }[] // Days that don't count, and what they lack
}

const isMilk = (one: Entry): one is Entry<'bottle' | 'tube'> => one.kind === 'bottle' || one.kind === 'tube'
const inside = <E extends Entry>(list: readonly E[], { from, to }: { from: number; to: number }) => list.filter((one) => one.at >= from && one.at < to)

// A bottle within 45 minutes of a breast feed tops it up, so the two are one feed.
function topUpsOf(feeds: readonly Entry[]): ReadonlySet<Entry> {
  const out = new Set<Entry>()
  let breast: Entry | undefined
  for (const one of feeds) {
    if (one.kind === 'breast') breast = one
    else if (breast && one.at - endOf(breast) < 45 * 60) out.add(one)
  }
  return out
}

export function countDays(log: Log, now: number, zone: Zone, dayStart: number, of: readonly number[]): { counted: Counted[]; notes: Notes } {
  const today = dayAt(now, zone, dayStart)
  const topUps = topUpsOf(log.feeds)
  const first = Math.min(...[...log.feeds, ...log.diapers, ...log.sleeps].map((one) => one.at))
  const most = Math.max(...of)
  // The day the log began was over in part already.
  const days = Array.from({ length: most }, (_, i) => dayBeside(today, -1 - i, zone, dayStart)).filter((day) => day.from >= first)
  const all = days.map((day, i) => ({ back: i + 1, feeds: inside(log.feeds, day), diapers: inside(log.diapers, day), sleeps: inside(log.sleeps, day) }))
  // Some families only log one of the two.
  const [fed, changed] = [all.some((day) => day.feeds.length), all.some((day) => day.diapers.length)]
  const isLogged = (day: (typeof all)[number]) => (fed || changed) && (!fed || day.feeds.length > 0) && (!changed || day.diapers.length > 0)
  const logged = all.filter(isLogged)

  const counted = of.map((length): Counted => {
    const some = logged.filter((day) => day.back <= length)
    const out: Counted = { of: length, days: some.length }
    if (!some.length) return out
    const mean = (count: (day: (typeof all)[number]) => number) => some.reduce((sum, day) => sum + count(day), 0) / some.length
    if (fed) out.feeds = mean((day) => day.feeds.filter((one) => !topUps.has(one)).length)
    if (some.some((day) => day.feeds.some((one) => isMilk(one) && one.d.ml))) out.milk = mean((day) => day.feeds.reduce((sum, one) => sum + (isMilk(one) ? (one.d.ml ?? 0) : 0), 0))
    if (changed) {
      out.wet = mean((day) => day.diapers.filter(({ d }) => d.what === 'wet' || d.what === 'both').length)
      out.dirty = mean((day) => day.diapers.filter(({ d }) => d.what === 'dirty' || d.what === 'both').length)
    }
    const sleeps = all.filter((day) => day.back <= length).flatMap((day) => day.sleeps).filter((one) => !one.running && one.end)
    if (sleeps.length) out.longest = Math.max(...sleeps.map((one) => endOf(one) - one.at))
    return out
  })

  const milk = logged.flatMap((day) => day.feeds).filter(isMilk)
  const lack = (why: Notes['left'][number]['why'], is: (day: (typeof all)[number]) => boolean) => {
    const count = all.filter((day) => !isLogged(day) && is(day)).length
    return count ? [{ of: count, why }] : []
  }
  return {
    counted,
    notes: {
      carried: milk.filter((one) => one.assumed?.includes('ml')).length,
      noAmount: milk.filter((one) => one.d.ml === undefined).length,
      noKind: logged.flatMap((day) => day.diapers).filter(({ d }) => !d.what || d.what === 'unknown').length,
      topUps: logged.flatMap((day) => day.feeds).filter((one) => topUps.has(one)).length,
      left: fed || changed ? [
        ...lack('both', (day) => !day.feeds.length && !day.diapers.length),
        ...lack('feeds', (day) => fed && !day.feeds.length && day.diapers.length > 0),
        ...lack('diapers', (day) => changed && !day.diapers.length && day.feeds.length > 0),
      ] : [],
    },
  }
}

// The same medicine in the same amount, with every time it was logged. Nothing is added up. `entries` are newest first.
export interface Doses {
  what: string
  ids: string[]
  times: number[] // Newest first, as the IDs
}
export function dosesOf(entries: Iterable<Entry>, from: number, words: (one: Entry<'medicine'>) => string): Doses[] {
  const all = new Map<string, Doses>()
  for (const one of entries) {
    if (one.kind !== 'medicine' || one.at < from) continue
    const what = words(one as Entry<'medicine'>)
    const had = all.get(what)
    if (!had) all.set(what, { what, ids: [one.id], times: [one.at] })
    else {
      had.ids.push(one.id)
      had.times.push(one.at)
    }
  }
  return [...all.values()]
}
