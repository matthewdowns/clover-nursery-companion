// What Days works out: sums, usual numbers, rows of days, their hours, its words, and what the search finds.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { posixZone, dayNamed } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import type { Feed } from '../../src/day/log.ts'
import { clockHour, dateOf, daysIn, hoursOn, numberOf, rowOf } from '../../src/screens/days/calendar.ts'
import { marked, matches, textsOf, wordsIn } from '../../src/screens/days/find.ts'
import { longestSleep, milkOf, usualCount, usualGap } from '../../src/screens/days/sums.ts'
import {
  dateName, dayLabel, dayName, gardenName, inList, lately, monthName, ridgeName, roomRanges, tied, topName, totals, usual, weekStart,
} from '../../src/words/days.ts'
import type { Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour, day] = [60, 3600, 86400]
const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00') // A Tuesday

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: when, zone: 0, rev: 1, by: 1, d, ...more }) as unknown as Entry<K>
const fedAt = (...hoursAgo: number[]) => hoursAgo.map((one) => ({ at: now - one * hour }))

// ---- Sums ----

test('the usual gap is the middle one of the last day, from start to start', () => {
  assert.equal(usualGap(fedAt(12, 9, 6, 2), now), 180)
  assert.equal(usualGap(fedAt(11, 8.4, 6, 3.1, 0.5), now), 160, 'rounded to ten minutes')
  assert.equal(usualGap(fedAt(9.5, 7, 4, 2), now), 150)
  assert.equal(usualGap(fedAt(9, 6, 2), now), undefined, 'two gaps say little')
  assert.equal(usualGap([], now), undefined)
})

test('a second try counts with the feed before it, and a night without a word counts for nothing', () => {
  assert.equal(usualGap(fedAt(12, 11.5, 9, 6, 5.6, 3), now), 180)
  assert.equal(usualGap(fedAt(23, 21, 12, 10, 8), now), 120, 'nine hours were not a gap')
  assert.equal(usualGap(fedAt(23, 14, 12, 10), now), undefined)
  assert.equal(usualGap(fedAt(40, 37, 34, 9, 6, 3), now), undefined, 'only the last 24 hours')
  assert.equal(usualGap([...fedAt(9, 6, 3, 0), { at: now + hour }], now), 180, 'and nothing from later')
})

test('usually so many feeds by now, from the last seven logged days', () => {
  assert.deepEqual(usualCount([4, 5, 4, 5, 4, 5, 4]), [4, 5])
  assert.deepEqual(usualCount([4, 4, 4, 4, 9, 1, 4]), [4, 4], 'without the most unusual day at each end')
  assert.deepEqual(usualCount([4, undefined, 5, undefined, 4, 5, 4, 5, 5, 0, 0, 0]), [4, 5], 'a day without a word is no day without feeds')
  assert.equal(usualCount([4, 5, 4, 5]), undefined, 'four days are too few')
  assert.equal(usualCount([0, 0, 0, 0, 0]), undefined, 'nothing is usual before the first feed of the day')
  assert.equal(usualCount([1, 2, 5, 6, 1, 6, 5]), undefined, 'too wide to say anything')
})

test('the longest sleep of a day, also one that is still going', () => {
  const slept = (from: number, minutes?: number) => entry('sleep', from, {}, minutes === undefined ? {} : { end: from + minutes * minute })
  assert.equal(longestSleep([slept(now - 9 * hour, 40), slept(now - 5 * hour, 95)], now), 95)
  assert.equal(longestSleep([slept(now - 9 * hour, 40), entry('sleep', now - 2 * hour, {}, { running: true })], now), 120)
  assert.equal(longestSleep([slept(now - 9 * hour)], now), 0, 'nobody knows when it ended')
  assert.equal(longestSleep([], now), 0)
})

test('milk is added up only when every bottle has its amount', () => {
  const feeds = (...ml: (number | undefined)[]) => ml.map((one) => entry('bottle', now, one === undefined ? {} : { ml: one })) as Feed[]
  assert.equal(milkOf([...feeds(90, 60), entry('breast', now, { sides: [] }) as Feed], metric), 150)
  assert.equal(milkOf(feeds(90, undefined), metric), undefined)
  assert.equal(milkOf([], metric), undefined)
})

// ---- Rows of days, and hours ----

test('a day has a number, and a week starts where the family is used to', () => {
  assert.equal(dateOf(numberOf('2026-12-22')), '2026-12-22')
  assert.equal(numberOf('2027-01-01') - numberOf('2026-12-31'), 1)
  assert.deepEqual([weekStart('en-US'), weekStart('en-GB')], [0, 1])
  const tuesday = numberOf('2026-12-22')
  const weeks = (start: number) => daysIn(rowOf(tuesday, { across: 7, start }), 2, { across: 7, start }).map(dateOf)
  assert.deepEqual([weeks(0)[0], weeks(0).at(-1), weeks(0).length], ['2026-12-13', '2026-12-26', 14])
  assert.deepEqual([weeks(1)[0], weeks(1).at(-1)], ['2026-12-14', '2026-12-27'])
  assert.deepEqual(daysIn(tuesday, 3, { across: 1, start: 0 }).map(dateOf), ['2026-12-20', '2026-12-21', '2026-12-22'])
})

test('hours stand where they were, also when the clocks change', () => {
  const on = (date: string, start = 360) => hoursOn(dayNamed(date, us.zone, start), us.zone, true).map(([hour, name]) => [+hour.toFixed(2), name])
  assert.deepEqual(on('2026-12-22'), [[0, '6 am'], [6, 'Noon'], [12, '6 pm'], [18, '12 am']])
  assert.deepEqual(on('2026-03-07'), [[0, '6 am'], [6.26, 'Noon'], [12.52, '6 pm'], [18.78, '12 am']], '23 hours')
  assert.deepEqual(on('2026-10-31'), [[0, '6 am'], [5.76, 'Noon'], [11.52, '6 pm'], [17.28, '12 am']], '25 hours')
  assert.deepEqual(on('2026-03-08', 0), [[0, '12 am'], [5.22, '6 am'], [11.48, 'Noon'], [17.74, '6 pm']], 'an hour that was skipped')
  assert.deepEqual(on('2026-12-22', 390)[0], [5.5, 'Noon'], 'a day from half past six')
  assert.equal(clockHour(at('2026-12-22T15:30-05:00'), us.zone), 15.5)
})

// ---- Words ----

test('a day in one line', () => {
  const sums = { feeds: 9, milk: 103.5, mixed: true, diapers: 8, longest: 215 }
  assert.deepEqual(totals(sums, us).map((one) => one.replaceAll('\u00a0', ' ')), ['9 feeds', '3½ oz by bottle', '8 diapers', 'longest sleep 3 h 35 min'])
  assert.deepEqual(totals({ feeds: 1, milk: 105, mixed: false, diapers: 1, longest: 0 }, uk), ['1 feed', '105 ml', '1 diaper'])
  assert.deepEqual(totals({ feeds: 0, milk: undefined, mixed: false, diapers: 0, longest: 0 }, us), [])
  assert.equal(dayLabel(now, 0, ['9 feeds'], 9, us), 'Today, December 22, 9 feeds')
  assert.equal(dayLabel(now - 3 * day, 3, [], 0, us), 'Saturday, December 19, nothing written')
  assert.equal(dayLabel(now - 3 * day, 3, [], 1, us), 'Saturday, December 19, 1 entry')
})

test('what a day is called', () => {
  assert.deepEqual([0, 1, 2].map((ago) => dayName(now - ago * day, ago, us)), ['Today', 'Yesterday', 'Sunday'])
  assert.deepEqual([dateName(now, now, us), dateName(now - 365 * day, now, us)], ['Dec 22', 'Dec 22, 2025'])
  assert.deepEqual([monthName, topName].flatMap((name) => [name(now, now, us), name(now - 365 * day, now, us)]), ['December', 'December 2025', 'December', 'Dec 2025'])
  assert.deepEqual([ridgeName(now, 0, us), ridgeName(now - day, 1, us)], ['Today', 'Mon 21'])
  assert.deepEqual([gardenName(now, us), gardenName(now - 21 * day, us)], [['22', ''], ['', 'Dec']])
})

test('what is usual, without a word about how it should be', () => {
  assert.deepEqual([usual([4, 5]), usual([1, 1]), usual([3, 3])], ['Usually 4 to 5 feeds by now.', 'Usually 1 feed by now.', 'Usually 3 feeds by now.'])
  assert.equal(lately(170).replaceAll('\u00a0', ' '), 'Lately, about every 2 h 50 min.')
})

test('every kind of entry is a line of its own', () => {
  const more: Partial<{ [K in Kind]: Details[K] }> = { note: {}, first: { title: 'First smile' }, medicine: { name: 'Vitamin D', amount: '400', unit: 'IU' }, visit: { with: 'Our doctor' } }
  const kinds: Kind[] = ['breast', 'bottle', 'tube', 'solids', 'pump', 'diaper', 'sleep', 'medicine', 'temperature', 'bath', 'tummy', 'note', 'custom', 'growth', 'first', 'visit']
  for (const kind of kinds) for (const about of [{}, { end: now }, { running: true }]) {
    const line = inList(entry(kind, now - hour, more[kind] ?? {}, about), now, us).join(', ')
    assert.doesNotMatch(line, /undefined|NaN|null|\[object|\s\s|!/, `${kind}: ${line}`)
    if (kind !== 'note') assert.match(line, /^[A-Z\d]/, kind)
  }
  assert.deepEqual(inList(entry('note', now, { question: true }), now, us), ['', 'Question for the doctor'])
  assert.equal(tied('Slept 2 h 45 min, 5 high'), 'Slept 2\u00a0h\u00a045\u00a0min, 5 high')
})

test('how the room was, from the lowest to the highest', () => {
  const room = (temperatureC: (number | null)[], co2Ppm: (number | null)[]) => ({ temperatureC, co2Ppm }) as Parameters<typeof roomRanges>[0]
  assert.deepEqual(roomRanges(room([20.5, null, 22], [480, 1083, null]), us).map((one) => one.replaceAll('\u00a0', ' ')), ['69 to 72 °F', '480 to 1,080 ppm CO₂'])
  assert.deepEqual(roomRanges(room([20.6, 21.4], [null]), uk).map((one) => one.replaceAll('\u00a0', ' ')), ['21 °C', ''])
})

// ---- Search ----

test('the search knows notes, names, foods, medicine and firsts, however they are typed', () => {
  const find = (one: Entry, typed: string, ...names: string[]) => matches(one, wordsIn(typed), ...names)
  const puree = entry('solids', now, { foods: 'Purée of carrots', reaction: 'A rash' })
  assert.ok(find(puree, 'puree') && find(puree, 'CARROTS pur') && find(puree, 'rash'))
  assert.ok(!find(puree, 'carrots banana'))
  assert.ok(find(entry('medicine', now, { name: 'Paracetamol' }), 'para') && find(entry('first', now, { title: 'First laugh' }), 'laugh'))
  assert.ok(find(entry('custom', now, { what: 'x' }), 'walk', 'Walk') && find(entry('note', now, {}, { note: 'Slept through' }), 'ash', '', 'Ash'))
  assert.ok(find(entry('bottle', now, { ml: 90 }, { note: 'Half of it came back' }), 'came'))
  assert.ok(!find(entry('bottle', now, { ml: 90 }), 'bottle') && !find(entry('bottle', now, { ml: 90 }), 'ash', '', 'Ash'), 'not each of a thousand bottles')
  assert.ok(find(puree, '  '), 'and nothing typed finds everything')
  assert.deepEqual(textsOf(entry('note', now, { question: true }, { note: 'When?' })), ['Question for the doctor', 'When?'])
})

test('what was looked for is marked where it stands', () => {
  const show = (text: string, typed: string) => marked(text, wordsIn(typed)).map(({ text, hit }) => (hit ? `[${text}]` : text)).join('')
  assert.equal(show('Purée, more PURÉE', 'puree'), '[Purée], more [PURÉE]')
  assert.equal(show('banana', 'ana'), 'b[anana]')
  assert.equal(show('İstanbul 👶🏽 nap', 'nap'), 'İstanbul 👶🏽 [nap]')
  assert.equal(show('A quiet day', ''), 'A quiet day')
  const long = show(`${'So many words before it. '.repeat(8)}And then a smile, at last.`, 'smile')
  assert.match(long, /^… \S.{10,60}\[smile\], at last\.$/)
})
