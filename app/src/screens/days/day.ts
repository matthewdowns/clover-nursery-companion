// What the page says about one day
import { computed } from '@preact/signals'
import type { Entry, Kind } from '../../core/index.ts'
import { items, local, me, nameOf, night, now, off, said } from '../../state.ts'
import { place } from '../../ui/route.ts'
import { byName, lately, totals, usual } from '../../words/days.ts'
import { hourOn } from './calendar.ts'
import { dayOf, logOn, today } from './model.ts'
import { longestSleep, milkOf, usualCount, usualGap } from './sums.ts'

const shown = (kind: Kind) => !off.value.has(kind)
const minute = computed(() => Math.floor(now.value / 60) * 60)

// What a family doesn't keep track of isn't added up, though its entries stay.
export function summed(n: number): string[] {
  const { feeds, diapers, sleeps } = logOn(n).log
  return totals({
    feeds: shown('breast') || shown('bottle') || shown('tube') ? feeds.length : 0, milk: milkOf(feeds, local.value.units), mixed: feeds.some((one) => one.kind === 'breast'),
    diapers: shown('diaper') ? diapers.length : 0, longest: shown('sleep') ? longestSleep(sleeps, minute.value) : 0,
  }, local.value)
}

export const countOn = (n: number) => Object.values(logOn(n).log).reduce((sum, list) => sum + list.length, 0)

// How far into a day the log can reach, in its hours
export const until = (n: number) => (n === today.value ? hourOn(dayOf(n), minute.value) : 24)

// ---- One entry ----

export const itemOf = (one: Entry) => (one.kind === 'custom' ? items.value.find(({ id }) => id === one.d.what) : undefined)

// Whose it was, only where that helps, and never one's own name
const named = new Set<Kind>(['bottle', 'tube', 'medicine', 'note', 'first'])
export function whoOf(one: Entry): string {
  const by = (one.kind === 'medicine' ? one.d.givenBy : undefined) ?? one.by
  return named.has(one.kind) && by !== me.value ? byName(one, nameOf(by)) : ''
}

// ---- What's usual ----

// Only for someone who opened this page, and never at night. It stays away from whoever just logged something.
export const beside = said((): string[] => {
  if (night.value || place.value.tab !== 'days') return []
  const { day, log } = logOn(today.value)
  const by = minute.value - day.from
  const before = Array.from({ length: 13 }, (_, i) => logOn(today.value - 1 - i))
  const range = usualCount(before.map((one) => (one.log.feeds.length ? one.log.feeds.filter(({ at }) => at < one.day.from + by).length : undefined)))
  const gap = usualGap([...before[0]!.log.feeds, ...log.feeds], minute.value)
  return [range && usual(range), gap && lately(gap)].filter((one) => typeof one === 'string')
})
