// What the page says about one day
import { computed } from '@preact/signals'
import type { Entry, Kind } from '../../core/index.ts'
import { countFeeds } from '../../day/log.ts'
import { items, local, me, nameOf, night, now, off, said } from '../../state.ts'
import { place } from '../../ui/route.ts'
import { byName, lately, totals, type Sum } from '../../words/days.ts'
import { hourOn } from './calendar.ts'
import { dayOf, logOn, today } from './model.ts'
import { longestSleep, milkOf, usualGap } from './sums.ts'

const shown = (kind: Kind) => !off.value.has(kind)
const minute = computed(() => Math.floor(now.value / 60) * 60)

// What a family doesn't keep track of isn't added up, though its entries stay.
export function summed(n: number): Sum[] {
  const { feeds, diapers, sleeps } = logOn(n).log
  const had = (kind: Kind) => feeds.some((one) => one.kind === kind)
  return totals({
    feeds: shown('breast') || shown('bottle') || shown('tube') ? countFeeds(feeds) : 0, milk: milkOf(feeds, local.value.units),
    by: had('breast') ? (['bottle', 'tube'] as const).filter(had) : [],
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

// Only for someone who opened this page, and never at night. How many feeds other days had by now isn't said: next to
// today's number it would read like being behind.
export const usual = said((): string => {
  if (night.value || place.value.tab !== 'days') return ''
  const gap = usualGap([...logOn(today.value - 1).log.feeds, ...logOn(today.value).log.feeds], minute.value)
  return gap ? lately(gap) : ''
})
