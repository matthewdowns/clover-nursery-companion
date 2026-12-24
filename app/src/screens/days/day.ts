// What the page says about one day
import { computed } from '@preact/signals'
import type { Entry, Kind } from '../../core/index.ts'
import { nameOfChild } from '../../children.ts'
import { countFeeds, logOf } from '../../day/log.ts'
import { child, children, clover, entries, items, local, log, me, nameOf, night, now, off, said } from '../../state.ts'
import { place } from '../../ui/route.ts'
import { averageWords, byName, lately, totals, type Sum } from '../../words/days.ts'
import { countDays } from '../care/sums.ts'
import { hourOn } from './calendar.ts'
import { dayOf, isHere, logOn, today } from './model.ts'
import { milkOf, sleepOf, usualGap } from './sums.ts'

const shown = (kind: Kind) => !off.value.has(kind)
const isFedShown = () => shown('breast') || shown('bottle') || shown('tube')
const minute = computed(() => Math.floor(now.value / 60) * 60)

// What a family doesn't keep track of isn't added up, though its entries stay.
export function summed(n: number, { feeds, diapers, sleeps } = logOn(n).log): Sum[] {
  const had = (kind: Kind) => feeds.some((one) => one.kind === kind)
  return totals({
    feeds: isFedShown() ? countFeeds(feeds) : 0, milk: milkOf(feeds, local.value.units),
    by: had('breast') ? (['bottle', 'tube'] as const).filter(had) : [],
    diapers: shown('diaper') ? diapers.length : 0, ...sleepOf(shown('sleep') ? sleeps : [], minute.value),
  }, local.value)
}

// What the other children were given that day, for whoever compares. A sibling whose day nobody writes down has nothing here.
export const besides = (n: number): string[] => {
  const { from, to } = dayOf(n)
  const inDay = entries.value.filter((one) => one.at >= from && one.at < to)
  return children.value.filter(({ number }) => number !== child.value?.number).flatMap(({ number }) => {
    const sums = summed(n, logOf(inDay, number)).filter(([, mark]) => mark !== 'slept')
    return sums.length ? [`${nameOfChild(number)}: ${sums.map(([words]) => words).join(', ')}`] : []
  })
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
export const average = said((): string => {
  if (night.value || place.value.tab !== 'days' || !isHere(today.value - 7)) return ''
  const week = countDays(log.value, now.value, clover.zone.value, clover.dayStart.value, [7]).counted[0]!
  return week.days > 2 && isFedShown() ? averageWords(week, local.value) : ''
})
