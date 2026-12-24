// What the page for the doctor counts. It only counts whole days on which feeds and diapers were logged, and always
// says how many those were, because a day nobody wrote down isn't a day without feeds.
import { dayAt, dayBeside, type Entry, type Zone } from '../../core/index.ts'
import { endOf, joined, type Log } from '../../day/log.ts'

export interface Counted {
  of: number // The last so many days, without today. 1 is the last 24 hours.
  days: number // Those that were logged
  feeds?: number // A day, as all of these except the last
  bottle?: number // Millilitres. What a baby drinks and what goes by tube are two things to a doctor.
  tube?: number
  wet?: number
  dirty?: number
  longest?: number // Seconds, of the longest sleep in all of those days
}
// The entries that the numbers need a word about, by their IDs, the latest first
export interface Notes {
  milk: { way: Way; carried: string[]; noAmount: string[] }[] // `carried` amounts were taken over from the one before.
  noKind: string[]
  joined: string[] // Feeds that are part of the one before
  left: { days: number[]; why: 'feeds' | 'diapers' | 'both' }[] // Days that don't count, by their beginnings, and what they lack
}

type Way = 'bottle' | 'tube'
export const ways: readonly Way[] = ['bottle', 'tube']
const by = (way: Way) => (one: Entry): one is Entry<Way> => one.kind === way
const ids = (list: readonly Entry[]) => list.toSorted((a, b) => b.at - a.at).map((one) => one.id)
const inside = <E extends Entry>(list: readonly E[], { from, to }: { from: number; to: number }) => list.filter((one) => one.at >= from && one.at < to)

export function countDays(log: Log, now: number, zone: Zone, dayStart: number, of: readonly number[]): { lately?: Counted; counted: Counted[]; notes: Notes } {
  const today = dayAt(now, zone, dayStart)
  const parts = joined(log.feeds)
  const first = Math.min(...[...log.feeds, ...log.diapers, ...log.sleeps].map((one) => one.at))
  const most = Math.max(...of)
  // The day the log began was over in part already.
  const days = Array.from({ length: most }, (_, i) => dayBeside(today, -1 - i, zone, dayStart)).filter((day) => day.from >= first)
  const all = days.map((day, i) => ({ back: i + 1, from: day.from, feeds: inside(log.feeds, day), diapers: inside(log.diapers, day), sleeps: inside(log.sleeps, day) }))
  // Some families only log one of the two.
  const [fed, changed] = [all.some((day) => day.feeds.length), all.some((day) => day.diapers.length)]
  const isLogged = (day: (typeof all)[number]) => (fed || changed) && (!fed || day.feeds.length > 0) && (!changed || day.diapers.length > 0)
  const logged = all.filter(isLogged)

  const count = (of: number, some: typeof all, slept: typeof all): Counted => {
    const out: Counted = { of, days: some.length }
    if (!some.length) return out
    const mean = (count: (day: (typeof all)[number]) => number) => some.reduce((sum, day) => sum + count(day), 0) / some.length
    if (some.some((day) => day.feeds.length)) out.feeds = mean((day) => day.feeds.filter((one) => !parts.has(one)).length)
    for (const way of ways) {
      const ml = (day: (typeof all)[number]) => day.feeds.filter(by(way)).reduce((sum, { d }) => sum + (d.ml ?? 0), 0)
      if (some.some(ml)) out[way] = mean(ml)
    }
    if (some.some((day) => day.diapers.length)) {
      out.wet = mean((day) => day.diapers.filter(({ d }) => d.what === 'wet' || d.what === 'both').length)
      out.dirty = mean((day) => day.diapers.filter(({ d }) => d.what === 'dirty' || d.what === 'both').length)
    }
    const sleeps = slept.flatMap((day) => day.sleeps).filter((one) => !one.running && one.end)
    if (sleeps.length) out.longest = Math.max(...sleeps.map((one) => endOf(one) - one.at))
    return out
  }
  const counted = of.map((length) => count(length, logged.filter((day) => day.back <= length), all.filter((day) => day.back <= length)))

  // The first question at a newborn's visit. The log has to be as old as that.
  const from = now - 86400
  const last = { from, to: now + 1 }
  const lastOnes = [{ back: 0, from, feeds: inside(log.feeds, last), diapers: inside(log.diapers, last), sleeps: inside(log.sleeps, last) }]
  const lately = first <= from && lastOnes.some((one) => one.feeds.length || one.diapers.length) ? count(1, lastOnes, lastOnes) : undefined

  const lack = (why: Notes['left'][number]['why'], is: (day: (typeof all)[number]) => boolean) => {
    const days = all.filter((day) => !isLogged(day) && is(day)).map((day) => day.from)
    return days.length ? [{ days, why }] : []
  }
  return {
    ...(lately && { lately }),
    counted,
    notes: {
      milk: ways.map((way) => {
        const given = logged.flatMap((day) => day.feeds).filter(by(way))
        return { way, carried: ids(given.filter((one) => one.assumed?.includes('ml'))), noAmount: ids(given.filter((one) => one.d.ml === undefined)) }
      }),
      noKind: ids(logged.flatMap((day) => day.diapers).filter(({ d }) => !d.what || d.what === 'unknown')),
      joined: ids(logged.flatMap((day) => day.feeds).filter((one) => parts.has(one))),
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
