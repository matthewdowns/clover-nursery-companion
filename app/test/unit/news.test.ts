// The notes: which come, in what order, when the app keeps quiet, and how they read.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Child } from '../../src/core/shared.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american } from '../../src/core/units.ts'
import { givesWay, isCounted, monthsSince, namesOne, newsOf, noteOf, type Facts, type News } from '../../src/day/news.ts'
import { counts, newsWords } from '../../src/words/news.ts'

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
const words = (change: Partial<Facts>) =>
  newsOf(facts(change)).map((one) => newsWords(one, { nameOf: (n) => ({ [robin]: 'Robin', [ash]: 'Ash' })[n ?? 0] ?? '', me: robin, baby: 'Wren', now: facts(change).now, local: { zone, units: american, twelve: true, language: 'en-US' } }))

test('an ordinary day has no note', () => {
  assert.deepEqual(kinds(), [])
})

test('a Clover that fills up says so by day, and again with each twentieth', () => {
  assert.deepEqual([0.79, 0.8, 0.849, 0.85, 1].map((filled) => newsOf(facts({ filled })).find((one) => one.is === 'filling')?.id), [undefined, 'filled:16', 'filled:16', 'filled:17', undefined])
  assert.deepEqual(words({ filled: 0.81 })[0], { words: 'Clover box storage is 81% full', open: 'data' })
  assert.deepEqual(kinds({ filled: 0.81, night: true }), [])
})

test('the first visit after a night tells what happened in it', () => {
  const night = [entry('breast', at('21T22:10')), entry('diaper', at('22T02:00'), {}, { by: robin }), entry('bottle', at('22T05:30')), entry('sleep', at('22T02:30'))]
  const morning = { visit: { from: at('22T02:05'), at: at('22T07:40') }, entries: [...night, entry('sleep', at('21T18:00')), entry('diaper', at('22T07:10'))] }
  assert.deepEqual(kinds(morning), ['slept'])
  assert.equal(words(morning)[0]!.words, 'Last night: 2 feeds and 1 diaper')
  assert.equal(words(morning)[0]!.open, `away/${at('21T19:00')}`)
  // Later the same morning, on a phone that has been open since
  assert.ok(!kinds({ ...morning, visit: { from: at('22T07:30'), at: at('22T08:40') } }).includes('slept'))
  assert.ok(!kinds({ ...morning, quiet: { quietStartMinute: 0, quietEndMinute: 0 } }).includes('slept'))
})

test('a parent who was up alone is named, but only to the other one', () => {
  const night = [entry('breast', at('22T01:00')), entry('diaper', at('22T01:20')), entry('diaper', at('22T04:20'))]
  const visit = { from: at('21T21:00'), at: at('22T07:15') }
  assert.equal(words({ visit, entries: night })[0]!.words, 'Last night, logged by Ash: 1 feed and 2 diapers')
  assert.equal(words({ visit, entries: night, me: ash })[0]!.words, 'Last night: 1 feed and 2 diapers')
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
  assert.equal(words({ visit, entries: [one] })[0]!.words, 'Ash logged a diaper at 12:40 pm')
  const more = [one, entry('bottle', at('22T11:00')), entry('sleep', at('22T11:30'), {}, { end: at('22T12:30') }), entry('diaper', at('22T10:00'), {}, { by: robin })]
  assert.equal(words({ visit, entries: more })[0]!.words, 'Ash logged 1 feed, 1 diaper and 1 sleep since 9:00 am')
  assert.equal(words({ visit, entries: [one, entry('medicine', at('22T12:45'), { name: 'Vitamin D' })] })[0]!.words, 'Ash logged 1 diaper and Vitamin D since 9:00 am')
  assert.equal(words({ visit, entries: [...more, entry('bath', at('22T13:00'), {}, { by: 7 })] })[0]!.words, 'Logged since 9:00 am: 1 feed, 1 diaper, 1 sleep and a bath')
  // Today's own sentence is about the last feed already.
  assert.deepEqual(kinds({ visit, entries: [entry('bottle', at('22T12:30'))] }), [])
  assert.equal(words({ visit, entries: [entry('bottle', at('22T13:00')), one] })[0]!.words, 'Ash logged 1 feed and 1 diaper since 9:00 am')
  assert.deepEqual(kinds({ visit: { from: at('22T12:00'), at: at('22T14:00') }, entries: more }), [])
  assert.deepEqual(kinds({ visit: { from: 0, at: at('22T14:00') }, entries: more }), []) // The first visit ever
})

test('after hours of the day with nothing logged, it offers to add them in one go', () => {
  const fed = entry('bottle', at('22T10:20'), {}, { by: robin })
  const visit = { from: at('22T10:25'), at: at('22T14:00') }
  assert.deepEqual(kinds({ visit, entries: [fed] }), ['out'])
  assert.deepEqual(kinds({ visit: { ...visit, at: at('22T13:15') }, entries: [fed] }), []) // Under three hours
  assert.deepEqual(kinds({ visit, entries: [fed, entry('sleep', at('22T12:00'), {}, { running: true })] }), ['away']) // Asleep
  assert.deepEqual(kinds({ visit, entries: [entry('sleep', at('22T10:20'), {}, { by: robin, end: at('22T12:10') })] }), [])
  assert.deepEqual(kinds({ visit: { from: 0, at: visit.at }, entries: [fed] }), []) // The first visit ever
  // Quiet hours last until seven, so a night in one piece is no gap.
  assert.deepEqual(kinds({ visit: { from: at('21T19:05'), at: at('22T08:00') }, entries: [entry('bottle', at('21T18:50'), {}, { by: robin })] }), [])
  assert.deepEqual(kinds({ visit: { from: at('20T09:00'), at: visit.at }, entries: [entry('bottle', at('20T08:50'), {}, { by: robin })] }), []) // Too long to fill in
})

test('coming back after days says nothing about the gap', () => {
  const visit = { from: at('10T09:00'), at: at('22T14:00') }
  assert.deepEqual(kinds({ visit }), [])
  assert.equal(kinds({ visit, entries: [entry('diaper', at('21T12:00'))] })[0], 'away')
})

test('at night there is one line at most, and only about the other parent', () => {
  const entries = [entry('diaper', at('22T02:40')), entry('note', at('21T12:00'), { pinned: true }, { note: 'Bottle in the door' }), entry('heart', at('22T01:00'))]
  const night = { night: true, visit: { from: at('22T01:00'), at: at('22T03:00') }, entries }
  assert.deepEqual(words(night).map((one) => one.words), ['Ash logged a diaper at 2:40 am', 'Note from Ash, Dec 21: “Bottle in the door”'])
  assert.deepEqual(kinds({ ...night, me: ash }), ['pinned'])
  assert.deepEqual(kinds({ ...night, entries: [...entries, entry('turn', at('22T02:50'), { text: 'Bottle’s in the fridge door.' })] }), ['turn', 'latest', 'pinned'])
})

test('a helper’s note is for every parent, until it was opened', () => {
  const jo = 3
  const people = [{ number: robin, name: 'Robin' }, { number: ash, name: 'Ash' }, { number: jo, name: 'Jo', helps: true }]
  const note = (time: string, words: string, by = jo) => entry('note', at(time), {}, { by, note: words })
  const entries = [note('22T12:10', 'Drank less than usual'), note('22T10:00', 'Two walks'), note('22T11:00', 'Mine', ash), note('19T11:00', 'Old')]
  const visit = { from: at('22T13:00'), at: at('22T14:00') } // It was open since, but nobody opened the note.
  const all = newsOf(facts({ entries, visit, people }))
  assert.deepEqual(all.map((one) => one.is), ['written', 'written'])
  const tell = (one: News) => newsWords(one, { nameOf: () => 'Jo', me: robin, baby: 'Wren', now: visit.at, local: { zone, units: american, twelve: true, language: 'en-US' } })
  assert.deepEqual(tell(all[0]!), { words: 'Note from Jo: “Drank less than usual”', open: `entry/${entries[0]!.id}` })
  assert.equal(noteOf(all, [all[0]!.id], [], false), all[1])
  assert.ok(!givesWay(all[0]!)) // Also beside a pinned one
  assert.deepEqual(kinds({ entries, visit, people, me: jo }), [])
})

test('what the other parent just wrote for you comes first', () => {
  const pin = (by: number, time: string) => [entry('diaper', at('22T03:00')), entry('note', at(time), { pinned: true }, { by, note: 'Spare clothes are in the second drawer' })]
  const visit = { from: at('21T22:00'), at: at('22T07:00') }
  assert.deepEqual(kinds({ entries: pin(ash, '22T06:50'), visit }), ['written', 'slept', 'pinned'])
  assert.deepEqual(kinds({ entries: pin(ash, '20T12:00'), visit }), ['slept', 'pinned'])
  // Whoever pinned it sees at once that it's there.
  assert.deepEqual(kinds({ entries: pin(robin, '22T06:20'), visit, now: at('22T06:29') }), ['written', 'slept', 'pinned'])
  assert.deepEqual(kinds({ entries: pin(robin, '22T06:20'), visit, now: at('22T06:31') }), ['slept', 'pinned'])
  // An old note that was pinned only now
  const late = [entry('note', at('10T12:00'), { pinned: true }, { by: robin, note: 'Size 2', editedAt: at('22T13:00'), editedBy: ash })]
  assert.deepEqual(kinds({ entries: late, visit: { from: at('22T12:00'), at: at('22T14:00') } }), ['written', 'pinned'])
})

test('a pinned note is there until somebody unpins it, and several share one line', () => {
  const note = (day: string, text: string, more: Partial<Entry> = {}) => entry('note', at(`${day}T12:00`), { pinned: true }, { note: text, ...more })
  const [door, size] = [note('10', 'Bottle in the door'), note('12', 'Size 2', { by: robin })]
  const visit = { from: at('22T13:00'), at: at('22T14:00') }
  const all = newsOf(facts({ entries: [size, door], visit }))
  assert.deepEqual(all.map(({ is }) => is), ['pinned'])
  assert.equal(noteOf(all, [], ['a', 'b', 'c'], false)?.is, 'pinned', 'It’s none of the three in a day.')
  assert.deepEqual(words({ entries: [size, door], visit })[0], { pin: true, words: '2 pinned notes: “Size 2”, “Bottle in the door”', open: 'pinned' })
  assert.equal(words({ entries: [size], visit })[0]!.words, 'Your note, Dec 12: “Size 2”')
})

test('they come in order: your turn, the night, a letter, a heart, a month, a memory, pinned', () => {
  const entries = [
    entry('turn', at('22T06:50')), entry('diaper', at('22T03:00')), entry('note', at('20T12:00'), { pinned: true }, { note: 'Bottle in the door' }),
    entry('letter', at('01T12:00'), { opens: at('22T06:00') }), entry('heart', at('21T20:00'), { text: 'For last night.' }),
    entry('first', at('05T12:00') - 30 * 86400, { title: 'First smile' }),
  ]
  const visit = { from: at('21T23:00'), at: at('22T07:30') }
  const child = { ...wren, born: '2026-09-22' }
  assert.deepEqual(kinds({ entries, visit, child }), ['turn', 'slept', 'letter', 'heart', 'month', 'pinned'])
  const said = words({ entries, visit, child }).map((one) => one.words)
  assert.equal(said[0], 'Ash asked you to take over at 6:50 am')
  assert.equal(said[3], 'Ash sent you a heart: “For last night.”')
  assert.equal(said[4], 'Wren is 3 months old today')
  assert.equal(said[5], 'Note from Ash, Dec 20: “Bottle in the door”') // An older one has its day.
  assert.equal(words({ entries: entries.slice(-1), now: at('05T15:00') })[1]!.words, '1 month ago today: first smile') // Wren is two months old that day too.
})

test('a note comes first on the day it was pinned, and after the rest once it is two days old', () => {
  const [heart, note] = [entry('heart', at('22T09:00')), (day: string) => entry('note', at(`${day}T12:00`), { pinned: true }, { note: 'Size 2' })]
  const visit = { from: 0, at: at('22T14:00') } // The first time on this phone
  assert.deepEqual(kinds({ entries: [note('21'), heart], visit }), ['written', 'heart', 'pinned'])
  assert.deepEqual(kinds({ entries: [heart, note('20')], visit }), ['heart', 'pinned'])
})

test('what the picture shows is said once for each look, as soon as there is something in it', () => {
  const [feed, note] = [entry('breast', at('22T12:00')), entry('note', at('22T13:30'), { pinned: true }, { note: 'Size 2' })]
  assert.deepEqual(kinds({ entries: [feed, note], look: 'hills' }), ['picture', 'written', 'pinned'])
  assert.deepEqual(kinds({ entries: [note], look: 'hills' }), ['written', 'pinned'])
  assert.deepEqual(kinds({ entries: [feed, note], look: 'hills', night: true }), ['written', 'pinned', 'picture'], 'also on the first evening')
  const [hills, bloom] = ['hills', 'bloom'].map((look) => newsOf(facts({ entries: [feed], look }))[0]!)
  assert.notEqual(hills!.id, bloom!.id)
  assert.equal(noteOf([hills!], [hills!.id], [], false), undefined)
})

test('on this day: a first, or else a day they kept, or an open letter to a child, and never anything from caring', () => {
  const ago = Date.parse('2026-11-22T17:00:00Z') / 1000 // A month, to the day
  const memories = (...entries: Entry[]) => words({ entries }).map((one) => [one.words, one.open])
  const [first, kept] = [entry('first', ago, { title: 'First smile' }), entry('pressed', ago + 6 * 3600, { text: 'Sun in the kitchen.' })]
  const [toWren, toRobin] = [entry('letter', ago, { to: 'Wren' }), entry('letter', ago, { to: 'Robin' })]
  assert.deepEqual(memories(toWren, kept, first), [['1 month ago today: first smile', `first/${first.id}`]], 'one, and no more')
  assert.deepEqual(memories(toWren, kept), [['1 month ago today: “Sun in the kitchen.”', 'keep/2026-11-22']])
  assert.deepEqual(memories(entry('pressed', ago)), [['1 month ago today: a day you saved', 'keep/2026-11-22']])
  assert.deepEqual(memories(toWren), [['1 month ago today: a letter to Wren', `letter/${toWren.id}`]])
  assert.deepEqual(memories(toRobin, entry('letter', ago, { to: 'Wren', opens: at('24T08:00') })), [], 'theirs stay between the parents, and one that waits says nothing')
  assert.deepEqual(memories(entry('bottle', ago), entry('note', ago), entry('first', ago - 86400, { title: 'First bath' }), entry('first', ago - 92 * 86400, { title: 'First laugh' })), [])
  assert.deepEqual(kinds({ entries: [first, kept, toWren], paused: true }), [], 'nothing of it while Clover is paused')
})

test('a turn that was taken, or a day old, is over', () => {
  assert.deepEqual(kinds({ entries: [entry('turn', at('22T12:00'), { takenAt: at('22T12:30') })] }), [])
  assert.deepEqual(kinds({ entries: [entry('turn', at('21T12:00'))] }), [])
  assert.deepEqual(kinds({ entries: [entry('turn', at('22T12:00'))], me: ash }), [])
})

test('whoever passed a turn on hears for two hours that somebody has it, also at night', () => {
  const entries = [entry('turn', at('22T03:00'), { takenAt: at('22T03:05'), takenBy: ash }, { by: robin })]
  const visit = { from: at('22T03:01'), at: at('22T03:06') }
  assert.equal(words({ visit, entries, night: true })[0]!.words, 'Ash took over at 3:05 am')
  assert.deepEqual(kinds({ visit, entries, night: true, me: ash }), [])
  assert.deepEqual(kinds({ visit, entries, night: true, now: at('22T05:06') }), [])
})

test('a parent’s phone that somebody else let in is news by day, before everything but a handoff', () => {
  const newPhone = { phone: 7, person: ash }
  assert.deepEqual(words({ newPhone })[0], { words: 'New phone added for Ash', open: 'settings/people' })
  assert.equal(words({ newPhone: { phone: 7, person: null } })[0]!.words, 'New phone added')
  assert.equal(kinds({ newPhone, filled: 0.9, entries: [entry('note', at('21T12:00'), { pinned: true }, { note: 'Call the midwife' })] })[0], 'newPhone')
  assert.deepEqual(kinds({ newPhone, entries: [entry('turn', at('22T13:50'))] }).slice(0, 2), ['turn', 'newPhone'])
  assert.deepEqual(kinds({ newPhone, night: true }), [])
  assert.equal(noteOf(newsOf(facts({ newPhone })), [], ['a', 'b', 'c'], false)?.is, 'newPhone')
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
  assert.deepEqual([1, 2, 3, 4].map(() => next({ entries })), ['letter', 'heart', 'pinned', undefined])
  assert.equal(next({ entries: [...entries, entry('turn', at('22T13:50'))] }), 'turn')
  // The night's own come however many there were by day.
  assert.equal(next({ entries: [entry('letter', at('22T12:00'), { to: 'Robin', opens: at('22T23:00') })], now: at('23T02:00'), night: true }), 'letter')
})

test('what hasn’t reached Clover yet is from this phone, so it’s no news here', () => {
  const mine = (kind: Kind) => entry(kind, at('22T13:55'), {}, { by: undefined, rev: 0 })
  assert.deepEqual(kinds({ entries: [mine('turn'), mine('heart')] }), [])
  assert.deepEqual(kinds({ visit: { from: at('22T10:00'), at: at('22T14:00') }, entries: [mine('diaper')] }), [])
})

test('a letter is news for whoever it’s for, and one for the night feed comes at night', () => {
  const [mine, theirs] = [entry('letter', at('21T14:00'), { to: 'Robin', opens: at('21T19:00') }), entry('letter', at('21T14:00'), { to: 'Wren', opens: at('21T08:00') }, { by: robin })]
  const night = { visit: { from: at('21T18:00'), at: at('22T03:06') }, night: true }
  assert.equal(words({ ...night, entries: [mine, theirs] })[0]!.words, 'New letter from Ash')
  assert.deepEqual(kinds({ ...night, entries: [mine], me: ash }), [])
  assert.deepEqual(kinds({ ...night, entries: [theirs] }), [])
  assert.equal(words({ entries: [theirs] })[0]!.words, 'Letter to Wren is ready to open')
})

test('after a medicine, a temperature or blood, nothing cheerful for 12 hours', () => {
  const child = { ...wren, born: '2026-09-22' }
  const [letter, heart] = [entry('letter', at('01T12:00'), { opens: at('22T06:00') }), entry('heart', at('22T09:00'))]
  for (const grave of [entry('medicine', at('22T04:00')), entry('temperature', at('22T04:00')), entry('diaper', at('22T04:00'), { colour: 'red' })]) {
    assert.deepEqual(kinds({ child, entries: [grave, letter, heart] }), ['heart'])
    assert.deepEqual(kinds({ child, entries: [grave, letter, heart], now: at('22T16:01') }), ['letter', 'heart', 'month'])
  }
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
  assert.equal(words({ child })[0]!.words, 'Day 4: what to expect')
  assert.equal(words({ child: { ...wren, born: '2026-12-22' } })[0]!.words, 'First day: what to expect')
  assert.deepEqual(kinds({ child: { ...wren, born: '2026-12-08' } }), [])
  assert.deepEqual(kinds({ child: { ...wren, born: null } }), [])
})

test('months are counted by the calendar', () => {
  const on = (text: string) => Date.parse(`${text}T12:00:00-05:00`) / 1000
  const jan31 = { year: 2026, month: 1, day: 31 }
  assert.deepEqual(['2026-02-28', '2026-03-31', '2026-04-30', '2026-04-29', '2027-01-31'].map((one) => monthsSince(jan31, on(one), zone)), [1, 2, 3, 0, 12])
})

test('counts read like a sentence', () => {
  const list = (...all: Kind[]) => all.map((kind) => entry(kind, 0))
  assert.equal(counts(list('breast')), '1 feed')
  assert.equal(counts(list('breast', 'bottle', 'diaper', 'sleep', 'sleep')), '1 feed, 1 diaper and 2 sleeps')
  assert.equal(counts(list('medicine', 'medicine', 'bath')), 'Medicine (2 times) and a bath')
  assert.equal(counts(list('medicine', 'bath', 'tummy')), 'Medicine, a bath and tummy time')
  const named = [entry('medicine', 0, { name: 'Vitamin D' }), entry('medicine', 60, { name: 'Vitamin D' }), entry('custom', 0, { what: 'cry' })]
  assert.equal(counts(named, (one) => (one.kind === 'custom' ? 'Crying' : '')), 'Vitamin D (2 times) and Crying')
  assert.equal(counts(list('breast', 'diaper', 'sleep', 'bath', 'tummy', 'note')), '1 feed, 1 diaper, 1 sleep and more')
})

test('during a feed of yours at night, one line about where to fall asleep, once a night', () => {
  const feed = (rest: Partial<Entry>) => ({ night: true, visit: { from: at('22T01:00'), at: at('22T03:00') }, entries: [entry('breast', at('22T02:50'), {}, { running: true, by: robin, ...rest })] })
  assert.deepEqual(kinds(feed({})), ['sleepy'])
  assert.deepEqual(kinds({ ...feed({}), night: false }), [])
  assert.ok(!kinds(feed({ by: ash })).includes('sleepy')) // Ash's phone says it to Ash.
  assert.ok(!kinds(feed({ running: false, end: at('22T02:58') })).includes('sleepy'))
  const id = (time: string) => newsOf(facts({ ...feed({}), now: at(time) }))[0]!.id
  assert.equal(id('21T23:30'), id('22T05:00')) // The same night
  assert.notEqual(id('22T05:00'), id('22T23:30'))
  assert.deepEqual(words(feed({}))[0], { words: 'Avoid feeding on a couch or armchair when tired', open: 'sleepy' })
})
