// What a day adds up to. These are facts from the family's own log. None of them says how a day should be.
import { addVolumes, minutesBetween, type Entry, type Units } from '../../core/index.ts'
import { joined, type Feed } from '../../day/log.ts'

const [minute, hour] = [60, 3600]
const tooLong = 8 * hour // Then a feed in between wasn't written down.

// The middle one of the gaps between the last day's feeds, from start to start, in minutes. Feeds come oldest first.
export function usualGap(feeds: readonly { at: number }[], now: number): number | undefined {
  const parts = joined(feeds)
  const starts = feeds.flatMap((one) => (one.at > now - 24 * hour && one.at <= now && !parts.has(one) ? [one.at] : []))
  const gaps = starts.slice(1).map((at, i) => at - starts[i]!).filter((gap) => gap <= tooLong).sort((a, b) => a - b)
  if (gaps.length < 3) return undefined
  const half = gaps.length / 2
  const middle = (gaps[Math.ceil(half) - 1]! + gaps[Math.floor(half)]!) / 2
  return Math.round(middle / (10 * minute)) * 10
}

// In minutes, of all the day's sleeps and of the longest. One that's still going counts up to now, and where two of them
// overlap, that time counts once.
export function sleepOf(sleeps: readonly Entry<'sleep'>[], now: number): { slept: number; longest: number } {
  let [slept, longest, until] = [0, 0, 0]
  for (const one of sleeps) {
    const end = one.running ? now : one.end ?? one.at
    longest = Math.max(longest, minutesBetween(one.at, end))
    slept += minutesBetween(Math.max(one.at, Math.min(until, end)), end)
    until = Math.max(until, end)
  }
  return { slept, longest }
}

// Minutes at the breast. One that nobody timed would make the sum too small, so then there's none.
export const nursedOf = (feeds: readonly Entry[], now: number): number | undefined =>
  feeds.every((one) => one.running || one.end !== undefined) ? feeds.reduce((sum, one) => sum + minutesBetween(one.at, one.end ?? now), 0) : undefined

// The milk in the day's bottles and tubes. A sum that leaves some out would mislead, so then there's none.
export function milkOf(feeds: readonly Feed[], units: Units): number | undefined {
  const all = feeds.flatMap((one) => (one.kind === 'breast' || one.running ? [] : [one.d.ml]))
  return all.length && all.every((ml) => ml !== undefined) ? all.reduce((sum, ml) => addVolumes(sum, ml, units)) : undefined
}
