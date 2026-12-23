// What the pictures and the sentences are worked out from: the log, the hours on the wall, and night.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { posixZone, utcOf } from '../../src/core/time.ts'
import type { Details, Entry, Kind, Now } from '../../src/core/types.ts'
import { drawnOf, landsBefore } from '../../src/day/drawn.ts'
import { dayOfHours, daysBetween, hourOfDay, lineAt, wallDate } from '../../src/day/line.ts'
import {
  awakeSince, bothSides, countFeeds, during, endOf, lastMilk, lastOf, logOf, nextSide, nothing, otherSide, sideOf, type Log,
} from '../../src/day/log.ts'
import { isEvening, isNight, isQuiet, nextTurn } from '../../src/day/night.ts'
import { landUntil, random, stretches, type Land } from '../../src/look/day.ts'

const newYork = posixZone('EST5EDT,M3.2.0,M11.1.0')!
const london = posixZone('GMT0BST,M3.5.0/1,M10.5.0')!
const at = (text: string) => Date.parse(text) / 1000
const hour = 3600

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: when, zone: 0, rev: 1, d, ...more }) as unknown as Entry<K>
const log = (...entries: Entry[]) => logOf(entries, 1)
const feed = (when: number, ...sides: ('left' | 'right')[]) =>
  entry('breast', when, { sides: sides.map((side, i) => ({ side, at: when + i * 300, end: when + i * 300 + 300 })) }, { end: when + sides.length * 300 })

// ---- The line ----

test('the line starts at midnight and goes on past the next one without a jump', () => {
  const { hours, utc } = lineAt(at('2026-12-22T15:00-05:00'), newYork)
  assert.equal(hours(at('2026-12-22T00:00-05:00')), 0)
  assert.equal(hours(at('2026-12-22T15:45-05:00')), 15.75)
  assert.equal(hours(at('2026-12-23T00:30-05:00')), 24.5)
  assert.equal(hours(at('2026-12-21T23:30-05:00')), -0.5)
  for (let t = at('2026-12-20T00:00-05:00'); t < at('2026-12-25T00:00-05:00'); t += 900) {
    assert.equal(hours(t + 900) - hours(t), 0.25)
    assert.equal(utc(hours(t)), t)
  }
})

test('the days of the two clock changes are 23 and 25 hours long, and the line jumps as the wall clock does', () => {
  for (const [zone, spring, autumn] of [[newYork, [2026, 3, 8], [2026, 11, 1]], [london, [2026, 3, 29], [2026, 10, 25]]] as const) {
    for (const [[year, month, day], long] of [[spring, 23], [autumn, 25]] as const) {
      const line = lineAt(utcOf(zone, year, month, day, 12 * hour), zone)
      assert.equal((line.utc(24) - line.utc(0)) / hour, long)
      assert.deepEqual([line.hours(line.utc(0)), line.hours(line.utc(24)), line.hours(line.utc(-24))], [0, 24, -24])
    }
  }
  const spring = lineAt(at('2026-03-08T12:00-04:00'), newYork)
  assert.equal(spring.hours(at('2026-03-08T01:45-05:00')), 1.75)
  assert.equal(spring.hours(at('2026-03-08T01:45-05:00') + 900), 3)
  assert.equal(spring.utc(2.5), at('2026-03-08T03:30-04:00')) // Never on the wall that night
  const autumn = lineAt(at('2026-11-01T12:00-05:00'), newYork)
  assert.deepEqual([autumn.hours(at('2026-11-01T01:30-04:00')), autumn.hours(at('2026-11-01T01:30-05:00'))], [1.5, 1.5])
  assert.equal(autumn.utc(1.5), at('2026-11-01T01:30-04:00')) // The first of the two
})

test('days are counted by the calendar on the wall, not by 24 hours', () => {
  const days = (from: string, to: string, zone = newYork) => daysBetween(at(from), at(to), zone)
  assert.equal(days('2026-12-21T23:59-05:00', '2026-12-22T00:01-05:00'), 1)
  assert.equal(days('2026-12-22T00:01-05:00', '2026-12-21T23:59-05:00'), -1)
  assert.equal(days('2026-12-22T00:00-05:00', '2026-12-22T23:59-05:00'), 0)
  assert.equal(days('2026-12-31T12:00-05:00', '2027-01-01T12:00-05:00'), 1)
  assert.equal(days('2026-03-08T00:00-05:00', '2026-03-09T00:00-04:00'), 1) // 23 hours
  assert.equal(days('2026-11-01T00:00-04:00', '2026-11-01T23:30-05:00'), 0) // 24 and a half
  assert.equal(days('2026-12-22T23:30Z', '2026-12-23T00:30Z', london), 1)
  assert.equal(days('2026-12-22T23:30Z', '2026-12-23T00:30Z', newYork), 0)
  assert.deepEqual([-24, -0.5, 0, 23.75, 24].map(dayOfHours), [-1, -1, 0, 0, 1])
  assert.deepEqual([-24, -0.5, 0, 23.75, 24].map(hourOfDay), [0, 23.5, 0, 23.75, 0])
  assert.equal(wallDate(at('2026-12-22T23:30-05:00'), newYork).toISOString(), '2026-12-22T23:30:00.000Z')
})

// ---- The log ----

const now = at('2026-12-22T15:00-05:00')

test('the log is oldest first, about one child, and without what was removed', () => {
  const [early, late] = [entry('bottle', now - 7200), feed(now - 3600, 'left')]
  const both = entry('diaper', now - 60, {}, { child: [1, 2] })
  const second = entry('sleep', now - 60, {}, { child: [2] })
  const note = entry('note', now - 30)
  const notToday = (['letter', 'item', 'milk', 'person', 'family', 'heart', 'month'] as const).map((kind) => entry(kind, now - 10))
  const all = [late, entry('tube', now - 20, {}, { removed: true }), both, second, ...notToday, note, early]
  assert.deepEqual(logOf(all, 1), { feeds: [early, late], sleeps: [], diapers: [both], others: [note] })
  assert.deepEqual(logOf(all, 2), { feeds: [], sleeps: [second], diapers: [both], others: [note] }) // It names nobody, so it's for everybody.
  assert.deepEqual(logOf([], 1), nothing)
})

test('a running entry goes on, a finished one is over, and one still to come has not begun', () => {
  const running = entry('breast', now - 600, {}, { running: true })
  assert.equal(endOf(running), Infinity)
  assert.equal(during([running], now), running)
  assert.equal(during([running], now - 601), undefined)

  const over = entry('sleep', now - 600, {}, { end: now - 60 })
  assert.deepEqual([now - 600, now - 61, now - 60].map((t) => during([over], t)), [over, over, undefined])

  const moment = entry('bottle', now)
  assert.equal(endOf(moment), now)
  assert.equal(during([moment], now), undefined)

  const later = entry('breast', now + 60, {}, { running: true }) // Another phone's clock is ahead.
  assert.equal(during([later], now), undefined)
  assert.equal(lastOf([moment, later], now), moment)
  assert.equal(lastOf([later], now), undefined)
})

test('they are awake since the last sleep ended, if anyone knows when it did', () => {
  const sleep = (from: number, end?: number) => entry('sleep', now - from * 60, {}, end === undefined ? {} : { end: now - end * 60 })
  assert.equal(awakeSince(nothing, now), undefined)
  assert.equal(awakeSince(log(sleep(200, 100), sleep(90, 30)), now), now - 30 * 60)
  assert.equal(awakeSince(log(sleep(200, 100), sleep(90, 30)), now - 60 * 60), undefined) // Asleep then
  assert.equal(awakeSince(log(sleep(200, 100), sleep(90, 30)), now - 95 * 60), now - 100 * 60)
  // A short one written down inside a long one doesn't end it.
  assert.equal(awakeSince(log(sleep(200, 30), sleep(150, 100)), now), now - 30 * 60)
  assert.equal(awakeSince(log(sleep(200, 100), entry('sleep', now - 60, {}, { running: true })), now), undefined)
  assert.equal(awakeSince(log(sleep(200, 100), entry('sleep', now + 60, {}, { running: true })), now), now - 100 * 60)
  assert.equal(awakeSince(log(sleep(200, 100), sleep(90)), now), undefined) // Nobody wrote when it ended.
})

test('the next side is the one that did not begin the last feed, for 12 hours', () => {
  const next = (...entries: Entry[]) => nextSide(log(...entries), now)
  assert.equal(next(), undefined)
  assert.equal(next(feed(now - 3 * hour, 'left')), 'right')
  assert.equal(next(feed(now - 3 * hour, 'left', 'right')), 'right')
  assert.equal(next(feed(now - 3 * hour, 'right', 'left')), 'left')
  assert.equal(next(feed(now - 3 * hour, 'left', 'right', 'left')), 'right')
  assert.equal(next(feed(now - 12 * hour + 1, 'left')), 'right')
  assert.equal(next(feed(now - 12 * hour, 'left')), undefined)
  assert.equal(next(feed(now - 3 * hour, 'left'), entry('bottle', now - hour)), 'right')
  assert.equal(next(feed(now - 3 * hour, 'left'), feed(now + 60, 'right')), 'right')
  assert.equal(next(feed(now - 5 * hour, 'left'), entry('breast', now - 3 * hour)), undefined) // No side was noted.
  assert.deepEqual([otherSide('left'), otherSide('right')], ['right', 'left'])
  // The wrong button first, and changed at once
  const from = now - 3 * hour
  const wrong = entry('breast', from, { sides: [{ side: 'left', at: from, end: from + 20 }, { side: 'right', at: from + 20, end: from + 900 }] }, { end: from + 900 })
  assert.equal(next(wrong), 'left')
})

test('what begins within half an hour of the end of a feed is still that feed', () => {
  const breast = (from: number, minutes: number) => entry('breast', now - from * 60, {}, { end: now - from * 60 + minutes * 60 })
  const count = (...entries: Entry[]) => countFeeds(log(...entries).feeds)
  assert.equal(count(), 0)
  assert.equal(count(breast(200, 15), entry('bottle', now - 183 * 60)), 1, 'a top-up')
  assert.equal(count(breast(200, 15), breast(180, 10), entry('bottle', now - 150 * 60)), 1, 'the other side, and then a top-up')
  assert.equal(count(entry('bottle', now - 60 * 60), entry('bottle', now - 40 * 60)), 1, 'a second bottle')
  assert.equal(count(breast(200, 15), breast(155, 10)), 2, 'exactly half an hour later')
  assert.equal(count(breast(200, 100), entry('bottle', now - 180 * 60), breast(60, 10)), 2, 'one inside another')
  assert.equal(count(entry('breast', now - 60 * 60, {}, { running: true }), entry('bottle', now - 60)), 1)
})

test('a feed knows which side it was on at any moment of it', () => {
  const both = feed(now, 'left', 'right')
  assert.deepEqual([-60, 0, 299, 300, 900].map((later) => sideOf(both, now + later)), ['left', 'left', 'left', 'right', 'right'])
  assert.equal(sideOf(both), 'right')
  assert.deepEqual([bothSides(both), bothSides(feed(now, 'left')), bothSides(entry('breast', now)), bothSides(entry('bottle', now))], [true, false, false, false])
  assert.deepEqual([sideOf(entry('breast', now)), sideOf(entry('bottle', now))], [undefined, undefined])
})

test('the next bottle starts from the last one with an amount', () => {
  const some = log(
    entry('bottle', now - 5 * hour, { ml: 60, contents: 'formula' }), entry('bottle', now - 4 * hour, { ml: 90, contents: 'milk' }),
    entry('bottle', now - 3 * hour), entry('tube', now - 2 * hour, { ml: 30 }), entry('bottle', now + 60, { ml: 120 }),
  )
  assert.deepEqual(lastMilk(some, 'bottle', now), { ml: 90, contents: 'milk' })
  assert.deepEqual(lastMilk(some, 'bottle', now - 4 * hour - 1), { ml: 60, contents: 'formula' })
  assert.equal(lastMilk(some, 'tube', now).ml, 30)
  assert.deepEqual(lastMilk(log(entry('bottle', now - 60)), 'bottle', now), {})
  assert.deepEqual(lastMilk(nothing, 'tube', now), {})
})

// ---- The pictures ----

test('the picture has every feed, sleep and diaper at its hour', () => {
  const some = log(
    entry('bottle', now - 3 * hour, {}, { by: 2 }), entry('breast', now - 0.25 * hour, {}, { by: 1, running: true }),
    entry('sleep', now - 17 * hour, {}, { end: now - 15 * hour }), entry('sleep', now - hour, {}, { running: true }), entry('diaper', now - 2 * hour),
  )
  const { feeds, sleeps, diapers } = drawnOf(some, lineAt(now, newYork))
  assert.deepEqual(feeds.map(({ t, to, by }) => [t, to, by]), [[12, 12, 2], [14.75, Infinity, 1]])
  assert.deepEqual(sleeps.map(({ from, to }) => [from, to]), [[-2, 0], [14, Infinity]])
  assert.deepEqual(diapers.map(({ t }) => t), [13])
})

test('nothing in the picture ends before it begins, also in the hour that comes twice', () => {
  const from = at('2026-11-01T01:50-04:00')
  const long = { end: from + 1200 } // Until 1:10, when the clock has gone back
  const { feeds, sleeps } = drawnOf(log(entry('sleep', from, {}, long), entry('breast', from, {}, long)), lineAt(from, newYork))
  assert.ok(sleeps[0]!.to >= sleeps[0]!.from)
  assert.ok(feeds[0]!.to >= feeds[0]!.t)
})

test('a feed without written sleep has a small hill of its own, and without feeds the land is flat', () => {
  assert.deepEqual(stretches([], [], 0, 24), [])
  assert.deepEqual(stretches([], [10], 0, 24), [[8.7, 11.8]])
  assert.deepEqual(stretches([], [10, 12], 0, 24), [[8.7, 11], [11, 13.8]]) // They meet halfway.
  assert.deepEqual(stretches([], [0.5, 23.5], 0, 24), [[0, 2.3], [22.2, 24]])
  // Awake for 8 hours is one hill, whatever they ate. For longer, a sleep wasn't written down.
  assert.deepEqual(stretches([[0, 8], [16, 24]], [9, 12], 0, 24), [[8, 16]])
  assert.deepEqual(stretches([[0, 8], [17, 24]], [12], 0, 24), [[10.7, 13.8]])
  // Three feeds while the clocks go back, as the wall clock has them
  for (const [a, b] of stretches([], [1.9, 1, 1.1], 0, 24)) assert.ok(b >= a, `${a} to ${b}`)
})

const heights = (land: Land, from: number, to: number) => Array.from({ length: Math.round((to - from) * 10) }, (_, i) => land(from + i / 10))
const highest = (land: Land, from: number, to: number) => Math.max(...heights(land, from, to))

test('the land up to now is flat with nothing written, and a feed raises it', () => {
  assert.equal(highest(landUntil([], [], -48, 15, false), -48, 20), 0)
  const fed = landUntil([], [10], -48, 15, false)
  assert.ok(fed(10.2) > 0.8)
  assert.ok(highest(fed, -48, 0) < 0.01)
  assert.ok(highest(landUntil([], [10, 18], -48, 15, false), 16.5, 24) < 0.01) // Still to come
  // The first feed of the day is there at once.
  assert.ok(landUntil([], [15], -48, 15, false)(15) > 0.8)
})

test('the land is a valley during a sleep, and goes on a little past now while they are awake', () => {
  const sleeps = [[2, 6], [9, 11], [14, 30]] as const
  const asleep = landUntil(sleeps, [], -48, 15, true)
  assert.ok(asleep(10) < asleep(7.5) && asleep(10) < asleep(12.5))
  assert.ok(asleep(15) < asleep(12.5) / 2)
  const awake = landUntil([[2, 6], [9, 11]], [], -48, 15, false)
  assert.ok(awake(15.5) > 0.2)
  assert.ok(awake(21) < awake(15.5) / 5)
})

test('the days before stand at the same hours as today', () => {
  const line = lineAt(now, newYork)
  const lands = landsBefore(drawnOf(log(entry('bottle', line.utc(-14)), entry('bottle', line.utc(-62))), line), 4)
  const top = (land: Land) => heights(land, 0, 24).reduce((best, v, i, all) => (v > all[best]! ? i : best), 0) / 10
  assert.equal(lands.length, 4)
  assert.deepEqual(lands.map((land) => highest(land, 0, 24) > 0.5), [false, true, false, true]) // Oldest first
  assert.ok(Math.abs(top(lands[3]!) - 10) < 0.3 && Math.abs(top(lands[1]!) - 10) < 0.3)
})

// ---- Night ----

const usual = { quietStartMinute: 19 * 60, quietEndMinute: 7 * 60 }
const heard = (why?: 'dark_room' | 'quiet_hours', lux = 'good') =>
  ({ seq: 1, utc: null, night: why ? { on: true, why } : { on: false }, room: { lux: { value: 1, quality: lux, age: 5 } } }) as unknown as Now

test('quiet hours go past midnight, and the same time twice means there are none', () => {
  const quiet = (time: string, start = 19 * 60, end = 7 * 60) =>
    isQuiet(at(`2026-12-22T${time}-05:00`), newYork, { quietStartMinute: start, quietEndMinute: end })
  assert.deepEqual(['18:59', '19:00', '23:59', '00:00', '06:59', '07:00', '12:00'].map((time) => quiet(time)), [false, true, true, true, true, false, false])
  assert.deepEqual(['12:59', '13:00', '14:59', '15:00', '03:00'].map((time) => quiet(time, 780, 900)), [false, true, true, false, false])
  for (const time of ['00:00', '07:00', '07:01', '19:00']) assert.equal(quiet(time, 420, 420), false, time)
})

test('it is night in quiet hours when the room is dark, and never for a nap in the daytime', () => {
  const [three, nap] = [at('2026-12-22T03:00-05:00'), at('2026-12-22T14:00-05:00')]
  const night = (utc: number, has: Now | null, old = 10, quiet = usual) => isNight(utc, newYork, quiet, has, old)
  assert.equal(night(three, heard('dark_room')), true)
  assert.equal(night(three, heard('quiet_hours')), false) // Someone has the lamp on.
  assert.equal(night(nap, heard('dark_room')), false)
  assert.equal(night(three, heard('dark_room'), 10, { quietStartMinute: 0, quietEndMinute: 0 }), false)
})

test('without a fresh light reading, quiet hours are enough for night', () => {
  const [three, noon] = [at('2026-12-22T03:00-05:00'), at('2026-12-22T12:00-05:00')]
  const night = (utc: number, has: Now | null, old: number) => isNight(utc, newYork, usual, has, old)
  assert.deepEqual([299, 300, 86400].map((old) => night(three, heard('quiet_hours'), old)), [false, true, true])
  for (const has of [null, heard('quiet_hours', 'missing'), heard('quiet_hours', 'warming'), { seq: 1, utc: null, night: { on: true } } as Now]) {
    assert.equal(night(three, has, 10), true)
    assert.equal(night(noon, has, 10), false)
  }
})

test('evening starts two hours before quiet hours and lasts until they end', () => {
  const evening = (time: string, start = 19 * 60, end = 7 * 60) =>
    isEvening(at(`2026-12-22T${time}-05:00`), newYork, { quietStartMinute: start, quietEndMinute: end })
  assert.deepEqual(['16:59', '17:00', '19:00', '03:00', '06:59', '07:00'].map((time) => evening(time)), [false, true, true, true, true, false])
  assert.deepEqual(['22:59', '23:00', '00:30', '01:00', '06:00'].map((time) => evening(time, 60, 300)), [false, true, true, true, false])
  assert.equal(evening('17:00', 420, 420), false)
  assert.equal(evening('12:00', 7 * 60, 6 * 60), true) // Quiet for 23 hours
})

test('a choice made by hand holds until quiet hours next start or end', () => {
  const next = (time: string, quiet = usual) => nextTurn(at(time), newYork, quiet)
  assert.equal(next('2026-12-22T15:00-05:00'), at('2026-12-22T19:00-05:00'))
  assert.equal(next('2026-12-22T19:00-05:00'), at('2026-12-23T07:00-05:00'))
  assert.equal(next('2026-12-22T03:00-05:00'), at('2026-12-22T07:00-05:00'))
  assert.equal(next('2026-12-31T23:00-05:00'), at('2027-01-01T07:00-05:00'))
  // Seven in the morning is seven on the wall: 8 and 10 hours after ten in the evening.
  assert.equal(next('2026-03-07T22:00-05:00'), at('2026-03-08T07:00-04:00'))
  assert.equal(next('2026-10-31T22:00-04:00'), at('2026-11-01T07:00-05:00'))
  assert.equal(next('2026-03-08T01:00-05:00', { quietStartMinute: 1200, quietEndMinute: 150 }), at('2026-03-08T03:30-04:00')) // 2:30 is skipped.
  assert.equal(next('2026-12-22T15:00-05:00', { quietStartMinute: 420, quietEndMinute: 420 }), at('2026-12-23T07:00-05:00'))
})

test('between now and the next turn, quiet hours never change', () => {
  for (const [zone, change] of [[newYork, '2026-03-08T12:00Z'], [newYork, '2026-11-01T12:00Z'], [london, '2026-03-29T12:00Z'], [london, '2026-10-25T12:00Z']] as const) {
    for (const [start, end] of [[1140, 420], [1350, 315], [780, 900], [0, 1439]] as const) {
      const quiet = { quietStartMinute: start, quietEndMinute: end }
      for (let t = at(change) - 36 * hour; t < at(change) + 36 * hour; t += 1800) {
        const turn = nextTurn(t, zone, quiet)
        const is = isQuiet(t, zone, quiet)
        assert.ok(turn > t && turn <= t + 25 * hour)
        for (let u = t; u < turn; u += 600) assert.equal(isQuiet(u, zone, quiet), is)
        assert.notEqual(isQuiet(turn, zone, quiet), is)
      }
    }
  }
})

// ---- Any log ----

test('whatever was logged, no length in the pictures is below zero and the land stays on the page', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const draw = random(seed)
    const pick = <T>(all: readonly T[]) => all[Math.floor(draw() * all.length)]!
    const zone = pick([newYork, london])
    // Half of them are near a clock change.
    const middle = pick([at('2026-03-08T07:00Z'), at('2026-11-01T06:00Z'), at('2026-03-29T01:00Z'), at('2026-10-25T01:00Z'), now, now + 7 * 86400])
    const t = Math.round(middle + draw() * 30 * hour)
    const some: Entry[] = Array.from({ length: Math.floor(draw() * 60) }, () => {
      const kind = pick(['breast', 'bottle', 'tube', 'sleep', 'sleep', 'diaper'] as const)
      const from = Math.round(t - draw() ** 2 * 80 * hour)
      const long = Math.round(draw() * (kind === 'sleep' ? 5 : 0.7) * hour)
      return entry(kind, from, {}, kind === 'diaper' ? {} : from + long > t ? { running: true } : draw() < 0.1 ? {} : { end: from + long })
    })
    const all: Log = log(...some)
    const line = lineAt(t, zone)
    const drawn = drawnOf(all, line)
    const said = `with seed ${seed}`
    for (const one of drawn.feeds) assert.ok(one.to >= one.t, said)
    for (const one of drawn.sleeps) assert.ok(one.to >= one.from, said)
    const [sleeps, feeds] = [drawn.sleeps.map((one) => [one.from, one.to] as const), drawn.feeds.map((one) => one.t)]
    let end = -48
    for (const [a, b] of stretches(sleeps, feeds, -48, line.hours(t))) {
      assert.ok(b >= a && a >= end, said)
      end = b
    }
    const land = landUntil(sleeps, feeds, -48, line.hours(t), !!during(all.sleeps, t))
    for (const one of [land, ...landsBefore(drawn, 4)]) assert.ok(heights(one, -30, 54).every((v) => v >= 0 && v <= 1.15), said)
    const awake = awakeSince(all, t)
    assert.ok(awake === undefined || awake <= t, said)
  }
})
