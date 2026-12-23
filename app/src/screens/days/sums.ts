// What a day adds up to. These are facts from the family's own log. None of them says how a day should be.
import { addVolumes, elapsedMinutes, type Entry, type Units } from '../../core/index.ts'
import type { Feed } from '../../day/log.ts'

const [minute, hour] = [60, 3600]
const topUp = 45 * minute // Feeds that start this close together are one.
const tooLong = 8 * hour // Then a feed in between wasn't written down.

// The middle one of the gaps between the last day's feeds, from start to start, in minutes. Feeds come oldest first.
export function usualGap(feeds: readonly { at: number }[], now: number): number | undefined {
  const starts: number[] = []
  for (const { at } of feeds) if (at > now - 24 * hour && at <= now && at - (starts.at(-1) ?? 0) > topUp) starts.push(at)
  const gaps = starts.slice(1).map((at, i) => at - starts[i]!).filter((gap) => gap <= tooLong).sort((a, b) => a - b)
  if (gaps.length < 3) return undefined
  const half = gaps.length / 2
  const middle = (gaps[Math.ceil(half) - 1]! + gaps[Math.floor(half)]!) / 2
  return Math.round(middle / (10 * minute)) * 10
}

// How many feeds most of the last seven logged days had by this hour. `days` come newest first, each with its feeds
// by then, or nothing if no feed was written down all day.
export function usualCount(days: readonly (number | undefined)[]): readonly [low: number, high: number] | undefined {
  const logged = days.filter((one) => one !== undefined).slice(0, 7).sort((a, b) => a - b)
  if (logged.length < 5) return undefined
  const [low, high] = [logged[1]!, logged.at(-2)!] // Without the most unusual day at each end
  return high && high - low <= (low + high) / 2 ? [low, high] : undefined
}

// In minutes. One that's still going counts up to now.
export const longestSleep = (sleeps: readonly Entry<'sleep'>[], now: number) =>
  Math.max(0, ...sleeps.map((one) => (one.running || one.end !== undefined ? elapsedMinutes(one, one.running ? now : one.end!) : 0)))

// The milk in the day's bottles and tubes. A sum that leaves some out would mislead, so then there's none.
export function milkOf(feeds: readonly Feed[], units: Units): number | undefined {
  const all = feeds.flatMap((one) => (one.kind === 'breast' || one.running ? [] : [one.d.ml]))
  return all.length && all.every((ml) => ml !== undefined) ? all.reduce((sum, ml) => addVolumes(sum, ml, units)) : undefined
}
