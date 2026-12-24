// What Days works out: sums, usual numbers, rows of days, their hours, its words, and what the search finds.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { posixZone, dayNamed } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import type { Feed } from '../../src/day/log.ts'
import { clockHour, dateOf, daysIn, hoursOn, numberOf, rowOf } from '../../src/screens/days/calendar.ts'
import { marked, matches, textsOf, wordsIn } from '../../src/screens/days/find.ts'
import { milkOf, nursedOf, sleepOf, usualGap } from '../../src/screens/days/sums.ts'
import {
  averageWords, byWhom, countedWith, dateLine, dateName, dayLabel, dayName, gardenName, halfName, inList, isAfterMidnight, isAhead, lately, marks, monthName, nightBefore, ridgeName,
  roomRanges, sentWords, spanName, tied, topName, totals, weekStart, type Share,
} from '../../src/words/days.ts'
import { clockTime, type Local } from '../../src/words/time.ts'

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
  assert.equal(usualGap(fedAt(12, 11.6, 9, 6, 5.6, 3), now), 180)
  assert.equal(usualGap(fedAt(23, 21, 12, 10, 8), now), 120, 'nine hours were not a gap')
  assert.equal(usualGap(fedAt(23, 14, 12, 10), now), undefined)
  assert.equal(usualGap(fedAt(40, 37, 34, 9, 6, 3), now), undefined, 'only the last 24 hours')
  assert.equal(usualGap([...fedAt(9, 6, 3, 0), { at: now + hour }], now), 180, 'and nothing from later')
})

test('all of a day’s sleep and the longest, also one that is still going', () => {
  const slept = (from: number, minutes?: number) => entry('sleep', from, {}, minutes === undefined ? {} : { end: from + minutes * minute })
  assert.deepEqual(sleepOf([slept(now - 9 * hour, 40), slept(now - 5 * hour, 95)], now), { slept: 135, longest: 95 })
  assert.deepEqual(sleepOf([slept(now - 9 * hour, 40), entry('sleep', now - 2 * hour, {}, { running: true })], now), { slept: 160, longest: 120 })
  assert.deepEqual(sleepOf([slept(now - 9 * hour)], now), { slept: 0, longest: 0 }, 'nobody knows when it ended')
  assert.deepEqual(sleepOf([slept(now - 9 * hour, 60), slept(now - 8.5 * hour, 60)], now), { slept: 90, longest: 60 }, 'from two phones, so half of it twice')
  assert.deepEqual(sleepOf([], now), { slept: 0, longest: 0 })
})

test('milk is added up only when every bottle has its amount', () => {
  const feeds = (...ml: (number | undefined)[]) => ml.map((one) => entry('bottle', now, one === undefined ? {} : { ml: one })) as Feed[]
  assert.equal(milkOf([...feeds(90, 60), entry('breast', now, { sides: [] }) as Feed], metric), 150)
  assert.equal(milkOf(feeds(90, undefined), metric), undefined)
  assert.equal(milkOf([], metric), undefined)
  const nursed = (minutes?: number) => entry('breast', now - 60 * minute, {}, minutes === undefined ? {} : { end: now - (60 - minutes) * minute })
  assert.equal(nursedOf([nursed(12), nursed(20), entry('breast', now - 5 * minute, {}, { running: true })], now), 37)
  assert.equal(nursedOf([nursed(12), nursed()], now), undefined, 'nobody timed one of them')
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
  const on = (date: string, start = 360) => hoursOn(dayNamed(date, us.zone, start), us.zone, true).map(([hour, name]) => [+hour.toFixed(2), name.replace('\u00a0', ' ')])
  assert.deepEqual(on('2026-12-22'), [[0, '6 am'], [6, 'noon'], [12, '6 pm'], [18, 'midnight']])
  assert.deepEqual(on('2026-03-07'), [[0, '6 am'], [6.26, 'noon'], [12.52, '6 pm'], [18.78, 'midnight']], '23 hours')
  assert.deepEqual(on('2026-10-31'), [[0, '6 am'], [5.76, 'noon'], [11.52, '6 pm'], [17.28, 'midnight']], '25 hours')
  assert.deepEqual(on('2026-03-08', 0), [[0, 'midnight'], [5.22, '6 am'], [11.48, 'noon'], [17.74, '6 pm']], 'an hour that was skipped')
  assert.deepEqual(on('2026-12-22', 390)[0], [5.5, 'noon'], 'a day from half past six')
  assert.equal(clockHour(at('2026-12-22T15:30-05:00'), us.zone), 15.5)
})

// ---- Words ----

test('a day in one line: how much by bottle, and how long at the breast', () => {
  const plain = (words: string) => words.replaceAll('\u00a0', ' ')
  const [bottles, nursed, tubes] = [{ of: 'bottle', count: 5, much: 524.9 }, { of: 'breast', count: 4, much: 58 }, { of: 'tube', count: 1, much: 60 }] as const
  const sums = { feeds: 9, shares: [bottles, nursed], diapers: 8, slept: 871, longest: 215 }
  assert.deepEqual(totals(sums, us).map(([one]) => plain(one)), ['9 feeds: 17¾ oz in 5 bottles and 58 min in 4 breastfeeds', '8 diapers', 'Slept 14 h 31 min in total, longest sleep 3 h 35 min'])
  assert.equal(plain(totals({ ...sums, slept: 215 }, us)[2]![0]), 'Slept 3 h 35 min', 'only once')
  const fed = (feeds: number, ...shares: Share[]) => plain(totals({ feeds, shares, diapers: 0, slept: 0, longest: 0 }, us)[0]?.[0] ?? '')
  assert.equal(fed(10, bottles, tubes, nursed), '10 feeds: 17¾ oz in 5 bottles, 2 oz in 1 tube feed and 58 min in 4 breastfeeds')
  assert.equal(fed(5, bottles), '5 bottles, 17¾ oz', 'one way to feed needs no list')
  assert.equal(fed(4, bottles), '4 feeds: 17¾ oz in 5 bottles', 'two of them count as one')
  assert.equal(fed(4, nursed), '4 breastfeeds, 58 min')
  assert.equal(fed(9, { ...bottles, much: undefined }, nursed), '9 feeds: 5 bottles and 58 min in 4 breastfeeds', 'a sum that leaves one out would mislead')
  assert.equal(fed(2), '2 feeds', 'also where a family keeps track of neither')
  assert.deepEqual(totals({ feeds: 1, shares: [{ of: 'bottle', count: 1, much: 105 }], diapers: 1, slept: 0, longest: 0 }, uk), [['1\u00a0bottle, 105\u00a0ml', 'fed'], ['1 diaper', 'changed']], 'each with its mark in the strip')
  assert.deepEqual(totals({ feeds: 0, shares: [], diapers: 0, slept: 0, longest: 0 }, us), [])
  assert.equal(dayLabel(now, 0, ['9 feeds'], 9, false, us), 'Today, December 22, 9 feeds')
  assert.equal(dayLabel(now - 3 * day, 3, [], 0, false, us), 'Saturday, December 19, nothing logged')
  assert.equal(dayLabel(now - 3 * day, 3, [], 1, false, us), 'Saturday, December 19, 1 entry')
})

test('every picture of days says what its marks mean', () => {
  for (const [name, all] of Object.entries(marks)) {
    assert.ok(all.some(([mark, words]) => mark === 'fed' && words === 'Feed'), name)
    assert.ok(all.some(([mark, words]) => (mark === 'slept' && words === 'Sleep') || (mark === 'awake' && words === 'Awake')), name)
  }
})

test('what a day is called', () => {
  assert.deepEqual([0, 1, 2].map((ago) => dayName(now - ago * day, ago, false, us)), ['Today', 'Yesterday', 'Sunday'])
  assert.deepEqual([dateName(now, now, us), dateName(now - 365 * day, now, us)], ['Dec 22', 'Dec 22, 2025'])
  assert.deepEqual([monthName, topName].flatMap((name) => [name(now, now, us), name(now - 365 * day, now, us)]), ['December', 'December 2025', 'December', 'Dec 2025'])
  assert.deepEqual([ridgeName(now, 0, false, us), ridgeName(now - day, 1, false, us), ridgeName(now - day, 0, true, us)], ['Today', 'Mon 21', 'Mon 21'])
  assert.deepEqual([gardenName(now, us), gardenName(now - 21 * day, us)], ['22', 'Dec 1'])
})

// Single entries go by the calendar: "Yesterday, 2:47 am". A day that's called "Yesterday" beside them would be another one.
test('between midnight and the hour when the day begins, no day is called today or yesterday', () => {
  const plain = (words: string) => words.replaceAll('\u00a0', ' ')
  const on = (date: string, start = 360) => dayNamed(date, us.zone, start)
  const [evening, night, morning] = ['2026-12-21T23:30-05:00', '2026-12-22T03:00-05:00', '2026-12-22T06:00-05:00'].map(at) as [number, number, number]
  assert.deepEqual([[evening, '2026-12-21'], [night, '2026-12-21'], [morning, '2026-12-22']].map(([utc, date]) => isAhead(on(date as string).from, utc as number, us)), [false, true, false])
  assert.equal(isAhead(on('2026-12-22', 0).from, night, us), false, 'a day from midnight has the calendar’s date')
  assert.deepEqual([0, 1, 2].map((ago) => plain(dayName(on(`2026-12-${21 - ago}`).from, ago, true, us))), ['Since Monday 6 am', 'Sunday', 'Saturday'])
  assert.equal(plain(dateLine(on('2026-12-21'), 0, true, night, us)), 'Dec 21')
  assert.equal(plain(dateLine(on('2026-12-20'), 1, true, night, us)), 'Dec 20, 6 am to Dec 21, 6 am')
  assert.equal(plain(dayLabel(on('2026-12-21').from, 0, ['9 feeds'], 9, true, us)), 'Since Monday 6 am, December 21, 9 feeds')
  assert.equal(plain(dayLabel(on('2026-12-20').from, 1, ['9 feeds'], 9, true, us)), 'Sunday, December 20, 9 feeds')
  assert.equal(plain(nightBefore(on('2026-12-21'), true, us)), 'Show the night before, until Monday 6 am')
})

test('a day says from when to when it goes, and its list where the date changes', () => {
  const plain = (words: string) => words.replaceAll('\u00a0', ' ')
  const on = (date: string, start = 360, local = us) => dayNamed(date, local.zone, start)
  assert.equal(plain(dateLine(on('2026-12-22'), 0, false, now, us)), 'Dec 22, since 6 am')
  assert.equal(plain(dateLine(on('2026-12-21'), 1, false, now, us)), 'Dec 21, 6 am to Dec 22, 6 am')
  assert.equal(plain(dateLine(on('2025-12-21', 390), 366, false, now, us)), 'Dec 21, 2025, 6:30 am to Dec 22, 2025, 6:30 am')
  assert.equal(plain(dateLine(on('2026-12-21', 360, uk), 1, false, now, uk)), '21 Dec, 06:00 to 22 Dec, 06:00')
  assert.equal(plain(dateLine(on('2026-12-21', 0), 1, false, now, us)), 'Dec 21', 'a day from midnight needs no more')
  const late = at('2026-12-22T02:57-05:00')
  assert.deepEqual([late, late - 4 * hour].map((utc) => isAfterMidnight(utc, on('2026-12-21'), us)), [true, false])
  assert.deepEqual([true, false].map((after) => plain(halfName(after, on('2026-12-21'), us))), ['Tuesday, Dec 22, midnight to 6 am', 'Monday, Dec 21, 6 am to midnight'])
  assert.equal(plain(nightBefore(on('2026-12-22'), false, us)), 'Show last night, until 6 am')
  assert.equal(spanName(on('2026-11-28').from, on('2026-12-05').from, us), 'Nov 28 to Dec 5')
})

test('what is usual, without a word about how it should be', () => {
  assert.equal(lately(170).replaceAll('\u00a0', ' '), 'Fed about every 2 h 50 min in the last 24 hours')
  const week = { of: 7, days: 7, feeds: 9.14, bottle: 103.5, wet: 5.6, dirty: 3.9 }
  assert.equal(averageWords(week, us).replaceAll('\u00a0', ' '), 'Average per day, last 7 days: 9.1 feeds, 3.5 oz by bottle')
  assert.equal(averageWords({ of: 7, days: 5, feeds: 8, tube: 642 }, uk).replaceAll('\u00a0', ' '), 'Average per day, 5 of the last 7 days: 8 feeds, 640 ml by tube')
  assert.equal(averageWords({ of: 7, days: 7 }, us), '')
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
  assert.deepEqual(inList(entry('diaper', now), now, us), ['Diaper', 'not marked wet or dirty'])
  assert.equal(inList(entry('sleep', now - 80 * minute, {}, { running: true }), now, us)[0], 'Asleep, 1 h 20 min so far')
  assert.deepEqual(inList(entry('sleep', now - 80 * minute, { place: 'Crib' }, { end: now }), now, us), ['Slept 1 h 20 min', `until\u00a0${clockTime(now, us)}, Crib`])
  assert.deepEqual(inList(entry('bottle', now, { ml: 74, contents: 'formula' }), now, us).map((one) => one.replaceAll('\u00a0', ' ')), ['2½ oz bottle', 'formula'])
  assert.deepEqual(inList(entry('custom', now - minute, {}, { running: true }), now, us, { name: 'Crying' }), ['Crying', '1 min so far'], 'a timer that still runs says so')
  assert.deepEqual(inList(entry('bath', now, {}, { end: now + 12 * minute }), now, us), ['Bath', '12 min'])
  assert.deepEqual(inList(entry('diaper', now, { what: 'wet', rash: true }), now, us), ['Wet diaper', 'rash or red skin'])
  assert.equal(tied('Slept 2 h 45 min so far'), 'Slept 2\u00a0h\u00a045\u00a0min so far')
  assert.equal(tied('Weight and length, 11 lb 11 oz, head 15.4 in, 2½ oz bottle, a lot'), 'Weight and length, 11\u00a0lb\u00a011\u00a0oz, head 15.4\u00a0in, 2½\u00a0oz bottle, a\u00a0lot')
})

// Next to a bottle, "Fed 20 min, both sides" doesn't say that it was at the breast.
test('a breastfeed says that it is one', () => {
  const nursed = (sides: readonly ('left' | 'right')[], more: Partial<Entry> = { end: now }) =>
    inList(entry('breast', now - 20 * minute, { sides: sides.map((side, i) => ({ side, at: now - (20 - i * 10) * minute, ...(i < sides.length - 1 ? { end: now - (10 - i * 10) * minute } : {}) })) } as Details['breast'], more), now, us)[0]
  assert.equal(nursed(['left', 'right']), 'Breastfed 20 min, left then right')
  assert.equal(nursed(['left']), 'Breastfed 20 min, left side')
  assert.equal(nursed([]), 'Breastfed 20 min')
  assert.equal(nursed(['right'], { running: true }), 'Breastfeeding, 20 min so far, right side')
})

test('feeds that count as one say so, and of two bottles how much they were together', () => {
  const plain = (words: string) => words.replaceAll('\u00a0', ' ')
  const milk = (kind: 'bottle' | 'tube', ago: number, ml?: number) => entry(kind, now - ago * minute, { ml }) as Feed
  const nursed = entry('breast', now - 73 * minute, {}, { end: now - 60 * minute }) as Feed
  const words = (...all: Feed[]) => plain(countedWith(all.at(-1)!, all, us))
  assert.equal(words(nursed, milk('bottle', 50, 88.7)), 'counted as one feed with the 1:47 pm breastfeed')
  assert.equal(words(milk('bottle', 73, 88.7), nursed), 'counted as one feed with the 1:47 pm bottle')
  assert.equal(words(milk('bottle', 73, 88.7), milk('bottle', 60, 59.1)), 'counted as one feed with the 1:47 pm bottle, 5 oz together')
  assert.equal(words(milk('bottle', 73), milk('bottle', 60, 59.1)), 'counted as one feed with the 1:47 pm bottle')
  // In the same minute, "with the 1:47 pm bottle" would name both. And nobody should think that one of them was taken out.
  assert.equal(words(milk('bottle', 73, 88.7), milk('bottle', 73, 88.7)), '2 bottles at 1:47 pm, 6 oz together')
  assert.equal(words(milk('bottle', 73, 88.7), milk('bottle', 73, 88.7), milk('bottle', 73, 29.6)), '3 bottles at 1:47 pm, 7 oz together')
  assert.equal(words(nursed, milk('tube', 50, 59.1), milk('tube', 50, 59.1)), '2 tube feeds at 2:10 pm, 4 oz together')
})

test('who it was, and what the parents sent each other', () => {
  assert.deepEqual([byWhom('Ash', false), byWhom('Robin', true), byWhom('', false)], ['by Ash', 'by you', ''])
  const [heart, turn] = [entry('heart', now) as Entry<'heart'>, (d: Details['turn'] = {}) => entry('turn', now, d) as Entry<'turn'>]
  assert.deepEqual([sentWords(heart, '', 'Ash', us), sentWords(heart, 'Ash', 'Ash', us)], [['Heart to Ash', ''], ['Heart from Ash', '']])
  assert.deepEqual([sentWords(turn(), '', 'Ash', us), sentWords(turn({ takenAt: now }), 'Ash', 'Ash', us)], [['You asked Ash to take over', 'no answer yet'], ['Handoff from Ash', 'accepted at 3:00 pm']])
})

test('how the room was, from the lowest to the highest', () => {
  const room = (temperatureC: (number | null)[], co2Ppm: (number | null)[]) => ({ temperatureC, co2Ppm }) as Parameters<typeof roomRanges>[0]
  assert.deepEqual(roomRanges(room([20.5, null, 22], [480, 1083, null]), us).map((one) => one.replaceAll('\u00a0', ' ')), ['Room 69 to 72 °F', 'CO₂ 480 to 1,080 ppm, stuffy above 1,200'])
  assert.deepEqual(roomRanges(room([20.6, 21.4], [null]), uk).map((one) => one.replaceAll('\u00a0', ' ')), ['Room 21 °C', ''])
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
  const visit = entry('visit', now, { with: 'Dr. Osei' })
  assert.ok(['doctor', 'Pediatrician', 'paediatr', 'osei'].every((typed) => find(visit, typed)) && !find(visit, 'pedal'), 'under each name for the doctor')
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
