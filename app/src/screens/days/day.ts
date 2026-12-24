// What the page says about one day
import { computed } from '@preact/signals'
import { childrenOf, type Entry, type Kind } from '../../core/index.ts'
import { nameOfChild, several, whose } from '../../children.ts'
import { countFeeds, isTheirs, joined, logOf } from '../../day/log.ts'
import { child, children, clover, entries, items, local, log, me, nameOf, night, now, off, people, said } from '../../state.ts'
import { place } from '../../ui/route.ts'
import { together } from '../../words/children.ts'
import { averageWords, byWhom, lately, sentWords, totals, type Sum } from '../../words/days.ts'
import { countDays } from '../care/sums.ts'
import { others } from '../us/who.ts'
import { hourOn } from './calendar.ts'
import { dayOf, isHere, logOn, today } from './model.ts'
import { milkOf, nursedOf, sleepOf, usualGap } from './sums.ts'

const shown = (kind: Kind) => !off.value.has(kind)
const isFedShown = () => shown('breast') || shown('bottle') || shown('tube')
const minute = computed(() => Math.floor(now.value / 60) * 60)

// What a family doesn't keep track of isn't added up, though its entries stay.
export function summed(n: number, { feeds, diapers, sleeps } = logOn(n).log): Sum[] {
  const shares = (['bottle', 'tube', 'breast'] as const).flatMap((of) => {
    const some = shown(of) ? feeds.filter((one) => one.kind === of) : []
    return some.length ? [{ of, count: some.length, much: of === 'breast' ? nursedOf(some, minute.value) : milkOf(some, local.value.units) }] : []
  })
  return totals({
    feeds: isFedShown() ? countFeeds(feeds) : 0, shares,
    diapers: shown('diaper') ? diapers.length : 0, ...sleepOf(shown('sleep') ? sleeps : [], minute.value),
  }, local.value)
}

const inDay = (n: number) => {
  const { from, to } = dayOf(n)
  return (one: Entry) => one.at >= from && one.at < to
}
// The same sums of the other children, for whoever compares. A sibling whose day nobody writes down has nothing here.
export const besides = (n: number): { name: string; sums: Sum[] }[] => (several.value ? children.value : []).flatMap(({ number }) => {
  const sums = number === child.value?.number ? [] : summed(n, logOf(entries.value.filter(inDay(n)), number))
  return sums.length ? [{ name: nameOfChild(number), sums }] : []
})
// Some of the day's feeds count as one with the feed before.
export const hasJoined = (n: number) => isFedShown() && joined(logOn(n).log.feeds).size > 0

// What the parents sent each other. It has no part in any sum.
export type Sent = Entry<'heart' | 'turn'>
export const isSent = (one: Entry): one is Sent => !one.removed && (one.kind === 'heart' || one.kind === 'turn')
const sent = computed(() => entries.value.filter(isSent))
// "Heart from Ash", or "You asked Ash to take over" with whether it was accepted
export const sentSay = (one: Sent) => sentWords(one, isTheirs(one, me.value) ? nameOf(one.by) : '', together(others.value.map(({ name }) => name)), local.value)
export const sentOn = (n: number) => sent.value.filter(inDay(n))

export const countOn = (n: number) => Object.values(logOn(n).log).reduce((sum, list) => sum + list.length, sentOn(n).length)

// How far into a day the log can reach, in its hours
export const until = (n: number) => (n === today.value ? hourOn(dayOf(n), minute.value) : 24)

// ---- One entry ----

export const itemOf = (one: Entry) => (one.kind === 'custom' ? items.value.find(({ id }) => id === one.d.what) : undefined)

// Whoever gave a medicine, or logged anything else. What Clover doesn't have yet is from this phone.
const whoDid = (one: Entry) => (one.kind === 'medicine' ? one.d.givenBy : undefined) ?? (one.rev ? one.by : me.value)
export const whoIn = (one: Entry) => nameOf(whoDid(one))
export const whoOf = (one: Entry) => (people.value.length > 1 ? byWhom(whoIn(one), whoDid(one) === me.value) : '')
// Whose it is besides whoever is in view
export const bothOf = (one: Entry) => (childrenOf(one).length > 1 ? whose(one) : '')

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
  const { counted, notes } = countDays(log.value, now.value, clover.zone.value, clover.dayStart.value, [7])
  const { bottle, tube, ...week } = counted[0]!
  // With an amount missing, the total would be too low.
  return week.days > 2 && isFedShown() ? averageWords(notes.milk.some((one) => one.noAmount.length) ? week : counted[0]!, local.value) : ''
})
