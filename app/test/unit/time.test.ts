import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  Clock, civil, dayAt, dayBeside, dayNamed, posixZone, ruleFor, typedTime, utcOf, zoneMinutes, type Zone,
} from '../../src/core/time.ts'

// The same zones as the system knows them
const named = (name: string): Zone => {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  })
  return {
    offsetAt(utc) {
      const part = Object.fromEntries(format.formatToParts(utc * 1000).map((one) => [one.type, Number(one.value)]))
      return Date.UTC(part.year!, part.month! - 1, part.day!, part.hour!, part.minute!, part.second!) / 1000 - utc
    },
  }
}

const zones: [string, string][] = [
  ['America/Chicago', 'CST6CDT,M3.2.0,M11.1.0'],
  ['Europe/London', 'GMT0BST,M3.5.0/1,M10.5.0'],
  ['Europe/Dublin', 'IST-1GMT0,M10.5.0,M3.5.0/1'],
  ['Australia/Sydney', 'AEST-10AEDT,M10.1.0,M4.1.0/3'],
  ['Australia/Lord_Howe', '<+1030>-10:30<+11>-11,M10.1.0,M4.1.0'],
  ['Pacific/Chatham', '<+1245>-12:45<+1345>,M9.5.0/2:45,M4.1.0/3:45'],
  ['America/St_Johns', 'NST3:30NDT,M3.2.0,M11.1.0'],
  ['Asia/Kathmandu', '<+0545>-5:45'],
  ['Pacific/Honolulu', 'HST10'],
]
const chicago = posixZone('CST6CDT,M3.2.0,M11.1.0')!
const at = (text: string) => Date.parse(text) / 1000

test('a POSIX rule gives the same hours as the system does', () => {
  for (const [name, rule] of zones) {
    const [ours, theirs] = [posixZone(rule)!, named(name)]
    for (let utc = at('2026-01-01T00:00Z'); utc < at('2029-01-01T00:00Z'); utc += 7 * 3600 + 1800) {
      assert.equal(ours.offsetAt(utc), theirs.offsetAt(utc), `${name} at ${new Date(utc * 1000).toISOString()}`)
    }
  }
})

test("what isn't a rule is null", () => {
  for (const words of ['', 'Chicago', 'CST', 'CST6CDT,M13.1.0,M11.1.0', 'CST6CDT,M3.6.0,M11.1.0', 'CST6CDT,M3.2.0', 'CST6CDT,J0,J5', '<b>6']) {
    assert.equal(posixZone(words), null, words)
  }
})

test("a phone's zone turns into a rule Clover can keep", () => {
  for (const [name] of zones) {
    const zone = named(name)
    const rule = ruleFor(zone, 2026)
    assert.ok(rule, name)
    const made = posixZone(rule)!
    for (let utc = at('2026-01-01T00:00Z'); utc < at('2029-01-01T00:00Z'); utc += 11 * 3600) {
      assert.equal(made.offsetAt(utc), zone.offsetAt(utc), `${name}: ${rule}`)
    }
  }
  // Summer time stops for Ramadan here, which no rule can say.
  assert.equal(ruleFor(named('Africa/Casablanca'), 2026), null)
})

test('days are 23 and 25 hours long when the clocks change', () => {
  const hours = (date: string, start?: number) => {
    const day = dayNamed(date, chicago, start)
    return (day.to - day.from) / 3600
  }
  // The clocks change at two, so with a day that starts at six it's the day before that's odd.
  assert.deepEqual([hours('2026-03-07'), hours('2026-03-08'), hours('2026-10-31'), hours('2026-11-01')], [23, 24, 25, 24])
  assert.deepEqual([hours('2026-03-08', 0), hours('2026-11-01', 0)], [23, 25])
})

test("every moment is in one day, and the days don't overlap", () => {
  for (const [name, rule] of zones) {
    const zone = posixZone(rule)!
    for (const start of [0, 150, 360, 1439]) {
      let day = dayNamed('2026-01-01', zone, start)
      for (let i = 0; i < 366; i++) {
        const next = dayBeside(day, 1, zone, start)
        assert.equal(day.to, next.from, `${name} ${day.date} ${start}`)
        assert.deepEqual(dayAt(day.from, zone, start), day, `${name} ${day.date} ${start}`)
        assert.deepEqual(dayAt(day.to - 1, zone, start), day, `${name} ${day.date} ${start}`)
        day = next
      }
    }
  }
})

test('the night before six belongs to the day before', () => {
  assert.equal(dayAt(utcOf(chicago, 2026, 12, 22, 5 * 3600), chicago).date, '2026-12-21')
  assert.equal(dayAt(utcOf(chicago, 2026, 12, 22, 6 * 3600), chicago).date, '2026-12-22')
  assert.equal(dayAt(utcOf(chicago, 2027, 1, 1, 3600), chicago).date, '2026-12-31')
})

test('hours that are skipped or come twice', () => {
  const skipped = civil(utcOf(chicago, 2026, 3, 8, 2.5 * 3600), chicago)
  assert.deepEqual([skipped.hour, skipped.minute], [3, 30])
  assert.equal(utcOf(chicago, 2026, 11, 1, 1.5 * 3600), at('2026-11-01T01:30-05:00'))
})

test("an entry's zone is a quarter of an hour", () => {
  assert.equal(zoneMinutes(posixZone('<+0545>-5:45')!, 1798000000), 345)
  assert.equal(zoneMinutes({ offsetAt: () => -17776 }, 0), -300)
})

test('typed times mean the last time it was that', () => {
  const now = at('2026-12-22T15:00-06:00')
  const read = (words: string, when = now) => {
    const found = typedTime(words, when, chicago)
    return found === null ? null : new Date((found - 6 * 3600) * 1000).toISOString().slice(5, 16).replace('T', ' ')
  }
  assert.equal(read('215'), '12-22 14:15')
  assert.equal(read('2:15'), '12-22 14:15')
  assert.equal(read('2.15'), '12-22 14:15')
  assert.equal(read('4'), '12-22 04:00')
  assert.equal(read('1100'), '12-22 11:00')
  assert.equal(read('12:30'), '12-22 12:30')
  assert.equal(read('4p'), '12-21 16:00')
  assert.equal(read('2:15 am'), '12-22 02:15')
  assert.equal(read('2:15 p.m.'), '12-22 14:15')
  assert.equal(read('14:15'), '12-22 14:15')
  assert.equal(read('0215'), '12-22 02:15')
  assert.equal(read('23:50'), '12-21 23:50')
  assert.equal(read('1150', at('2026-12-22T00:10-06:00')), '12-21 23:50')
  for (const words of ['', 'soon', '25', '2:75', '13 pm', '12345', '-2']) assert.equal(read(words), null, words)
})

test("Clover's clock is used only when it knows better", () => {
  const clock = new Clock(() => 1000_000)
  clock.heard(5000, 'phone')
  assert.equal(clock.now(), 1000)
  clock.heard(null, 'synced')
  assert.equal(clock.now(), 1000)
  clock.heard(1001, 'synced')
  assert.equal(clock.off, 0)
  clock.heard(5000, 'synced')
  assert.deepEqual([clock.now(), clock.off], [5000, -4000])
})
