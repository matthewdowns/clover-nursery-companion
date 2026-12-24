// The notes: which come, in what order, when the app keeps quiet, and how they read.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Child } from '../../src/core/shared.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american } from '../../src/core/units.ts'
import { isCounted, monthsSince, namesOne, newsOf, noteOf, stayedComfortable, type Facts, type News } from '../../src/day/news.ts'
import { counts, kindWords, newsWords } from '../../src/words/news.ts'

const at = (text: string) => Date.parse(`2026-12-${text}:00-05:00`) / 1000
const zone = posixZone('EST5EDT,M3.2.0,M11.1.0')!
const [robin, ash] = [1, 2]
const wren: Child = { id: 'c', number: 1, name: 'Wren', born: '2026-10-05', bornAt: null, due: null, mark: '' }

let made = 0
function entry<K extends Kind>(kind: K, time: number, d: Details[K] = {}, rest: Partial<Entry> = {}): Entry {
  return { id: `e${++made}`, kind, at: time, zone: -300, by: ash, d, rev: 1, ...rest } as Entry
}
function facts(change: Partial<Facts> = {}): Facts {
  const visit = { from: at('22T13:00'), at: at('22T14:00') }
  return {
    entries: [], visit, now: (change.visit ?? visit).at, me: robin, people: [{ number: robin, name: 'Robin' }, { number: ash, name: 'Ash' }],
    night: false, quiet: { quietStartMinute: 19 * 60, quietEndMinute: 7 * 60 }, zone, child: wren, paused: false, filled: 0.3,
    ...change, ...(change.entries ? { entries: [...change.entries].sort((a, b) => b.at - a.at) } : {}),
  }
}
const kinds = (change?: Partial<Facts>) => newsOf(facts(change)).map((one) => one.is)
const words = (change: Partial<Facts>, comfortable = false) =>
  newsOf(facts(change)).map((one) => newsWords(one, { nameOf: (n) => ({ [robin]: 'Robin', [ash]: 'Ash' })[n ?? 0] ?? '', baby: 'Wren', local: { zone, units: american, twelve: true, language: 'en-US' }, comfortable }))

test('an ordinary day has a kind word, and only that', () => {
  assert.deepEqual(kinds(), ['kind'])
  assert.equal(new Set(kindWords).size, kindWords.length)
  // Each day has its own, until all of them have been used.
  const days = Array.from({ length: kindWords.length }, (_, i) => words({ now: at('01T12:00') + i * 86400 }).at(-1)!.words)
  assert.equal(new Set(days).size, kindWords.length)
})

test('no word in them judges, urges or shouts', () => {
  for (const one of kindWords) {
    assert.doesNotMatch(one, /!|\bshould\b|\bonly\b|\bmissed\b|great job|well done|mom|dad/i)
    assert.ok(one.length <= 84, one)
  }
})

test('a Clover that fills up says so by day, and again with each twentieth', () => {
  assert.deepEqual([0.79, 0.8, 0.849, 0.85, 1].map((filled) => newsOf(facts({ filled })).find((one) => one.is === 'filling')?.id), [undefined, 'filled:16', 'filled:16', 'filled:17', undefined])
  assert.deepEqual(words({ filled: 0.81 })[0], { words: 'Clover is 81% full.', open: 'data' })
  assert.deepEqual(kinds({ filled: 0.81, night: true }), [])
})

test('the first visit after a night tells what happened in it', () => {
  const night = [entry('breast', at('21T22:10')), entry('diaper', at('22T02:00'), {}, { by: robin }), entry('bottle', at('22T05:30')), entry('sleep', at('22T02:30'))]
  const morning = { visit: { from: at('22T02:05'), at: at('22T07:40') }, entries: [...night, entry('sleep', at('21T18:00')), entry('diaper', at('22T07:10'))] }
  assert.deepEqual(kinds(morning), ['slept', 'kind'])
  assert.equal(words(morning)[0]!.words, 'Two feeds and a diaper in the night.')
  assert.equal(words(morning, true)[0]!.words, 'Two feeds and a diaper in the night. The room stayed comfortable.')
  assert.equal(words(morning)[0]!.open, `away/${at('21T19:00')}`)
  // Later the same morning, on a phone that has been open since
  assert.ok(!kinds({ ...morning, visit: { from: at('22T07:30'), at: at('22T08:40') } }).includes('slept'))
  assert.ok(!kinds({ ...morning, quiet: { quietStartMinute: 0, quietEndMinute: 0 } }).includes('slept'))
})

test('a parent who was up alone is named, but only to the other one', () => {
  const night = [entry('breast', at('22T01:00')), entry('diaper', at('22T01:20')), entry('diaper', at('22T04:20'))]
  const visit = { from: at('21T21:00'), at: at('22T07:15') }
  assert.equal(words({ visit, entries: night }, true)[0]!.words, 'Ash had this one. A feed and two diapers.')
  assert.equal(words({ visit, entries: night, me: ash })[0]!.words, 'A feed and two diapers in the night.')
})

test('who was up alone is said once a week at most, and all of that morning', () => {
  const morning = (to: number, by?: number): News => ({ is: 'slept', id: `slept:${to}`, entries: [], from: to - 12 * 3600, to, by })
  const first = at('22T07:00')
  assert.ok(namesOne(morning(first, 2)), 'never said before')
  assert.ok(namesOne(morning(first, 2), first), 'the same morning, opened again')
  for (const days of [1, 3, 6]) assert.ok(!namesOne(morning(first + days * 86400, 2), first), `${days} days later`)
  assert.ok(namesOne(morning(first + 7 * 86400, 2), first))
  assert.ok(namesOne(morning(first + 7 * 86400 - 3600, 2), first), 'a week with an hour less in it')
  assert.ok(!namesOne(morning(first)), 'both were up')
})

test('after three hours away it says what the other parent did', () => {
  const visit = { from: at('22T09:00'), at: at('22T14:00') }
  const one = entry('diaper', at('22T12:40'))
  assert.equal(words({ visit, entries: [one] })[0]!.words, 'Ash changed Wren at 12:40 pm.')
  const more = [one, entry('bottle', at('22T11:00')), entry('sleep', at('22T11:30'), {}, { end: at('22T12:30') }), entry('diaper', at('22T10:00'), {}, { by: robin })]
  assert.equal(words({ visit, entries: more })[0]!.words, 'Ash logged a feed, a diaper and a nap.')
  assert.equal(words({ visit, entries: [one, entry('medicine', at('22T12:45'), { name: 'Vitamin D' })] })[0]!.words, 'Ash logged a diaper and Vitamin D.')
  assert.equal(words({ visit, entries: [...more, entry('bath', at('22T13:00'), {}, { by: 7 })] })[0]!.words, 'While you were away: a feed, a diaper, a nap and a bath.')
  // Today's own sentence is about the last feed already.
  assert.deepEqual(kinds({ visit, entries: [entry('bottle', at('22T12:30'))] }), ['kind'])
  assert.equal(words({ visit, entries: [entry('bottle', at('22T13:00')), one] })[0]!.words, 'Ash logged a feed and a diaper.')
  assert.deepEqual(kinds({ visit: { from: at('22T12:00'), at: at('22T14:00') }, entries: more }), ['kind'])
  assert.deepEqual(kinds({ visit: { from: 0, at: at('22T14:00') }, entries: more }), ['kind']) // The first visit ever
})

test('after hours of the day with nothing logged, it offers to add them in one go', () => {
  const fed = entry('bottle', at('22T10:20'), {}, { by: robin })
  const visit = { from: at('22T10:25'), at: at('22T14:00') }
  assert.deepEqual(kinds({ visit, entries: [fed] }), ['out', 'kind'])
  assert.deepEqual(kinds({ visit: { ...visit, at: at('22T13:15') }, entries: [fed] }), ['kind']) // Under three hours
  assert.deepEqual(kinds({ visit, entries: [fed, entry('sleep', at('22T12:00'), {}, { running: true })] }), ['away', 'kind']) // Asleep
  assert.deepEqual(kinds({ visit, entries: [entry('sleep', at('22T10:20'), {}, { by: robin, end: at('22T12:10') })] }), ['kind'])
  assert.deepEqual(kinds({ visit: { from: 0, at: visit.at }, entries: [fed] }), ['kind']) // The first visit ever
  // Quiet hours last until seven, so a night in one piece is no gap.
  assert.deepEqual(kinds({ visit: { from: at('21T19:05'), at: at('22T08:00') }, entries: [entry('bottle', at('21T18:50'), {}, { by: robin })] }), ['kind'])
  assert.deepEqual(kinds({ visit: { from: at('20T09:00'), at: visit.at }, entries: [entry('bottle', at('20T08:50'), {}, { by: robin })] }), ['kind']) // Too long to fill in
})

test('coming back after days says nothing about the gap', () => {
  const visit = { from: at('10T09:00'), at: at('22T14:00') }
  assert.equal(words({ visit })[0]!.words, 'Lovely to see you.')
  assert.equal(kinds({ visit, entries: [entry('diaper', at('21T12:00'))] })[0], 'away')
})

test('at night there is one line at most, and only about the other parent', () => {
  const entries = [entry('diaper', at('22T02:40')), entry('note', at('21T12:00'), { pinned: true }, { note: 'Bottle in the door' }), entry('heart', at('22T01:00'))]
  const night = { night: true, visit: { from: at('22T01:00'), at: at('22T03:00') }, entries }
  assert.deepEqual(words(night).map((one) => one.words), ['Ash changed Wren at 2:40 am.'])
  assert.deepEqual(kinds({ ...night, me: ash }), [])
  assert.deepEqual(kinds({ ...night, entries: [...entries, entry('turn', at('22T02:50'), { text: 'Bottle’s in the fridge door.' })] }), ['turn', 'latest'])
})

test('what the other parent just wrote for you comes first', () => {
  const pin = (by: number, time: string) => [entry('diaper', at('22T03:00')), entry('note', at(time), { pinned: true }, { by, note: 'Spare clothes are in the second drawer' })]
  const visit = { from: at('21T22:00'), at: at('22T07:00') }
  assert.deepEqual(kinds({ entries: pin(ash, '22T06:50'), visit }), ['pinned', 'slept', 'kind'])
  assert.deepEqual(kinds({ entries: pin(ash, '20T12:00'), visit }), ['slept', 'pinned', 'kind'])
  assert.deepEqual(kinds({ entries: pin(robin, '22T06:50'), visit }), ['slept', 'pinned', 'kind'])
})

test('they come in order: your turn, the night, pinned, a letter, a heart, a month, a memory, a kind word', () => {
  const entries = [
    entry('turn', at('22T06:50')), entry('diaper', at('22T03:00')), entry('note', at('20T12:00'), { pinned: true }, { note: 'Bottle in the door' }),
    entry('letter', at('01T12:00'), { opens: at('22T06:00') }), entry('heart', at('21T20:00'), { text: 'For last night.' }),
    entry('first', at('05T12:00') - 30 * 86400, { title: 'First smile' }),
  ]
  const visit = { from: at('21T23:00'), at: at('22T07:30') }
  const child = { ...wren, born: '2026-09-22' }
  assert.deepEqual(kinds({ entries, visit, child }), ['turn', 'slept', 'pinned', 'letter', 'heart', 'month', 'kind'])
  const said = words({ entries, visit, child }).map((one) => one.words)
  assert.equal(said[0], 'Ash says it’s your turn.')
  assert.equal(said[4], 'Ash: “For last night.”')
  assert.equal(said[5], 'Wren is 3 months old today. It’s all in the Book.')
  assert.equal(words({ entries: entries.slice(-1), now: at('05T15:00') })[1]!.words, 'A month ago today: first smile.') // Wren is two months old that day too.
})

test('on this day: a first, or else a day they kept, or an open letter to a child, and never anything from caring', () => {
  const ago = Date.parse('2026-11-22T17:00:00Z') / 1000 // A month, to the day
  const memories = (...entries: Entry[]) => words({ entries }).slice(0, -1).map((one) => [one.words, one.open])
  const [first, kept] = [entry('first', ago, { title: 'First smile' }), entry('pressed', ago + 6 * 3600, { text: 'Sun in the kitchen.' })]
  const [toWren, toRobin] = [entry('letter', ago, { to: 'Wren' }), entry('letter', ago, { to: 'Robin' })]
  assert.deepEqual(memories(toWren, kept, first), [['A month ago today: first smile.', `first/${first.id}`]], 'one, and no more')
  assert.deepEqual(memories(toWren, kept), [['A month ago today: “Sun in the kitchen.”', 'keep/2026-11-22']])
  assert.deepEqual(memories(entry('pressed', ago)), [['A month ago today: a day to remember.', 'keep/2026-11-22']])
  assert.deepEqual(memories(toWren), [['A month ago today: a letter to Wren.', `letter/${toWren.id}`]])
  assert.deepEqual(memories(toRobin, entry('letter', ago, { to: 'Wren', opens: at('24T08:00') })), [], 'theirs stay between the parents, and one that waits says nothing')
  assert.deepEqual(memories(entry('bottle', ago), entry('note', ago), entry('first', ago - 86400, { title: 'First bath' }), entry('first', ago - 92 * 86400, { title: 'First laugh' })), [])
  assert.deepEqual(kinds({ entries: [first, kept, toWren], paused: true }), [], 'nothing of it while Clover is paused')
})

test('a turn that was taken, or a day old, is over', () => {
  assert.deepEqual(kinds({ entries: [entry('turn', at('22T12:00'), { takenAt: at('22T12:30') })] }), ['kind'])
  assert.deepEqual(kinds({ entries: [entry('turn', at('21T12:00'))] }), ['kind'])
  assert.deepEqual(kinds({ entries: [entry('turn', at('22T12:00'))], me: ash }), ['kind'])
})

test('whoever passed a turn on hears for two hours that somebody has it, also at night', () => {
  const entries = [entry('turn', at('22T03:00'), { takenAt: at('22T03:05'), takenBy: ash }, { by: robin })]
  const visit = { from: at('22T03:01'), at: at('22T03:06') }
  assert.equal(words({ visit, entries, night: true })[0]!.words, 'Ash has got it.')
  assert.deepEqual(kinds({ visit, entries, night: true, me: ash }), [])
  assert.deepEqual(kinds({ visit, entries, night: true, now: at('22T05:06') }), [])
})

test('three notes come in a day, and a turn, or who has it, comes on top of those', () => {
  const [gone, shown]: [string[], string[]] = [[], []]
  // Each one is read and opened before the next one.
  const next = (change: Partial<Facts>) => {
    const one = noteOf(newsOf(facts(change)), gone, shown, !!change.night)
    if (one) gone.push(one.id)
    if (one && isCounted(one)) shown.push(one.id)
    return one?.is
  }
  const [theirs, mine] = [entry('turn', at('22T06:10')), entry('turn', at('22T06:20'), { takenAt: at('22T06:30'), takenBy: ash }, { by: robin })]
  assert.equal(next({ entries: [theirs], now: at('22T06:15'), night: true }), 'turn')
  assert.equal(next({ entries: [mine], now: at('22T06:31'), night: true }), 'taken')
  const entries = [entry('note', at('21T12:00'), { pinned: true }, { note: 'Call the midwife' }), entry('heart', at('22T09:00')), entry('letter', at('01T12:00'), { opens: at('22T06:00') })]
  assert.deepEqual([1, 2, 3, 4].map(() => next({ entries })), ['pinned', 'letter', 'heart', undefined])
  assert.equal(next({ entries: [...entries, entry('turn', at('22T13:50'))] }), 'turn')
  // The night's own come however many there were by day.
  assert.equal(next({ entries: [entry('letter', at('22T12:00'), { to: 'Robin', opens: at('22T23:00') })], now: at('23T02:00'), night: true }), 'letter')
})

test('what hasn’t reached Clover yet is from this phone, so it’s no news here', () => {
  const mine = (kind: Kind) => entry(kind, at('22T13:55'), {}, { by: undefined, rev: 0 })
  assert.deepEqual(kinds({ entries: [mine('turn'), mine('heart')] }), ['kind'])
  assert.deepEqual(kinds({ visit: { from: at('22T10:00'), at: at('22T14:00') }, entries: [mine('diaper')] }), ['kind'])
})

test('a letter is news for whoever it’s for, and one for the night feed comes at night', () => {
  const [mine, theirs] = [entry('letter', at('21T14:00'), { to: 'Robin', opens: at('21T19:00') }), entry('letter', at('21T14:00'), { to: 'Wren', opens: at('21T08:00') }, { by: robin })]
  const night = { visit: { from: at('21T18:00'), at: at('22T03:06') }, night: true }
  assert.equal(words({ ...night, entries: [mine, theirs] })[0]!.words, 'A letter from Ash.')
  assert.deepEqual(kinds({ ...night, entries: [mine], me: ash }), [])
  assert.deepEqual(kinds({ ...night, entries: [theirs] }), [])
  assert.equal(words({ entries: [theirs] })[0]!.words, 'A letter to Wren has opened.')
})

test('after a medicine, a temperature or blood, nothing cheerful for 12 hours', () => {
  const child = { ...wren, born: '2026-09-22' }
  const [letter, heart] = [entry('letter', at('01T12:00'), { opens: at('22T06:00') }), entry('heart', at('22T09:00'))]
  for (const grave of [entry('medicine', at('22T04:00')), entry('temperature', at('22T04:00')), entry('diaper', at('22T04:00'), { colour: 'red' })]) {
    assert.deepEqual(kinds({ child, entries: [grave, letter, heart] }), ['heart'])
    assert.deepEqual(kinds({ child, entries: [grave, letter, heart], now: at('22T16:01') }), ['letter', 'heart', 'month', 'kind'])
  }
  assert.ok(kinds({ entries: [entry('diaper', at('22T04:00'), { colour: 'yellow' })] }).includes('kind'))
})

test('a vitamin that is given every day holds nothing back, and a medicine for a week does', () => {
  const child = { ...wren, born: '2026-09-22' }
  const letter = entry('letter', at('01T12:00'), { opens: at('22T06:00') })
  const given = (days: number[], hours: string[], name = 'Vitamin D') => days.flatMap((day) => hours.map((hour) => entry('medicine', at(`${day}T${hour}`), { name }))).toSorted((a, b) => b.at - a.at)
  const week = [16, 17, 18, 19, 20, 21, 22]
  const says = (medicines: Entry[]) => kinds({ child, entries: [...medicines, letter] }).includes('letter')
  assert.ok(says(given(week, ['07:40'])))
  assert.ok(says(given(week.filter((day) => day !== 19), ['07:40']))) // Forgotten once
  assert.ok(!says(given([20, 21, 22], ['07:40'])))
  assert.ok(!says(given(week, ['07:40', '19:30'], 'Amoxicillin')))
  assert.ok(!says([...given([22], ['06:00'], 'Tylenol'), ...given(week, ['05:40'])]))
})

test('a family that paused hears of no ages, months, memories or letters', () => {
  const entries = [entry('letter', at('01T12:00'), { opens: at('22T06:00') }), entry('note', at('21T12:00'), { pinned: true }, { note: 'Call the midwife' })]
  assert.deepEqual(kinds({ paused: true, child: { ...wren, born: '2026-12-18' }, entries }), ['pinned'])
})

test('the first two weeks count the days, and the third says that counting may stop', () => {
  const child = { ...wren, born: '2026-12-18' }
  assert.equal(words({ child })[0]!.words, 'Day 4. What to expect.')
  assert.equal(words({ child: { ...wren, born: '2026-12-22' } })[0]!.words, 'The very first day. What to expect.')
  assert.deepEqual(kinds({ child: { ...wren, born: '2026-12-08' } }), ['settled', 'kind'])
  assert.deepEqual(kinds({ child: { ...wren, born: null } }), ['kind'])
})

test('months are counted by the calendar', () => {
  const on = (text: string) => Date.parse(`${text}T12:00:00-05:00`) / 1000
  const jan31 = { year: 2026, month: 1, day: 31 }
  assert.deepEqual(['2026-02-28', '2026-03-31', '2026-04-30', '2026-04-29', '2027-01-31'].map((one) => monthsSince(jan31, on(one), zone)), [1, 2, 3, 0, 12])
})

test('counts read like a sentence', () => {
  const list = (...all: Kind[]) => all.map((kind) => entry(kind, 0))
  assert.equal(counts(list('breast')), 'A feed')
  assert.equal(counts(list('breast', 'bottle', 'diaper', 'sleep', 'sleep')), 'A feed, a diaper and two naps')
  assert.equal(counts(list('medicine', 'medicine', 'bath')), 'Medicine twice and a bath')
  assert.equal(counts(list('medicine', 'bath', 'tummy')), 'Medicine, a bath and tummy time')
  const named = [entry('medicine', 0, { name: 'Vitamin D' }), entry('medicine', 60, { name: 'Vitamin D' }), entry('custom', 0, { what: 'cry' })]
  assert.equal(counts(named, (one) => (one.kind === 'custom' ? 'Crying' : '')), 'Vitamin D twice and Crying')
  assert.equal(counts(list('breast', 'diaper', 'sleep', 'bath', 'tummy', 'note')), 'A feed, a diaper, a nap and three other things')
})

test('the room was comfortable only if nearly all of the night was heard', () => {
  const night = (temperatureC: (number | null)[], co2Ppm: (number | null)[] = [700]) => ({ temperatureC, co2Ppm }) as Parameters<typeof stayedComfortable>[0]
  const calm = Array.from({ length: 40 }, () => 20)
  assert.ok(stayedComfortable(night(calm), [18, 22]))
  assert.ok(!stayedComfortable(night(calm.map((one, i) => (i < 5 ? null : one))), [18, 22]))
  assert.ok(!stayedComfortable(night(calm.map((one, i) => (i < 5 ? 25 : one))), [18, 22]))
  assert.ok(!stayedComfortable(night(calm, calm.map(() => 1500)), [18, 22]))
  assert.ok(!stayedComfortable(night([]), [18, 22]))
})

test('during a feed of yours at night, one line about where to fall asleep, once a night', () => {
  const feed = (rest: Partial<Entry>) => ({ night: true, visit: { from: at('22T01:00'), at: at('22T03:00') }, entries: [entry('breast', at('22T02:50'), {}, { running: true, by: robin, ...rest })] })
  assert.deepEqual(kinds(feed({})), ['sleepy'])
  assert.deepEqual(kinds({ ...feed({}), night: false }), ['kind'])
  assert.ok(!kinds(feed({ by: ash })).includes('sleepy')) // Ash's phone says it to Ash.
  assert.ok(!kinds(feed({ running: false, end: at('22T02:58') })).includes('sleepy'))
  const id = (time: string) => newsOf(facts({ ...feed({}), now: at(time) }))[0]!.id
  assert.equal(id('21T23:30'), id('22T05:00')) // The same night
  assert.notEqual(id('22T05:00'), id('22T23:30'))
  assert.deepEqual(words(feed({}))[0], { words: 'Feeling sleepy? Not on the couch or armchair.', open: 'sleepy' })
})
