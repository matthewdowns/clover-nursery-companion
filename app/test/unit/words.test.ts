// What the app says about the day: times, entries, the sentence, the buttons, receipts and trouble.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { StorageState } from '../../src/core/keep.ts'
import { kinds, round, wrongField } from '../../src/core/kinds.ts'
import type { SaveState, Seen, Waiting } from '../../src/core/model.ts'
import { waysToFeed, type WayToFeed } from '../../src/core/shared.ts'
import type { Refusal } from '../../src/core/store.ts'
import type { Access, Link, Records, SyncState } from '../../src/core/sync.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Change, Details, Entry, Kind, Now, Reading, Side, TimeQuality } from '../../src/core/types.ts'
import { american, metric, readVolume, showVolume } from '../../src/core/units.ts'
import { logOf } from '../../src/day/log.ts'
import { random } from '../../src/look/day.ts'
import { amount, details, feedWords, title } from '../../src/words/entries.ts'
import { meanwhile } from '../../src/words/news.ts'
import { receiptSay, type Did, type Done } from '../../src/words/receipt.ts'
import { goingOn, sameQuestion, stillQuestion } from '../../src/words/slot.ts'
import {
  age, ago, clock, clockTime, correctedAge, fullAge, fullDate, inWords, longDate, since, when, whenPiece, type Local,
} from '../../src/words/time.ts'
import {
  diaperTile, otherTile, feedSay, feedSentence, inFull, lookingBack, noSleep, ready, room, sleepSentence, sleepTile, who, type Here, type Say,
} from '../../src/words/today.ts'
import { comingBack, notSaved, refused, wrong } from '../../src/words/trouble.ts'
import { whole } from '../../src/ui/whole.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour, day] = [60, 3600, 86400]
const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00') // A Tuesday

// What nobody should ever read: something missing, a length below zero, or a judgement
const odd = /undefined|NaN|null|Infinity|\[object|\s\s|^[\s,]|[\s,]$|,\s*,|\s,|-\d|!|\b(only(?! on this phone)|should|missed|overdue|too (long|much|little)|fewer|still hasn|at risk|great job|don.t forget)\b/i
const fine = (words: string, about?: string) => assert.doesNotMatch(words, odd, about)
// One line without a period, or sentences
const sentence = /^[A-Z][^.?]*([.?]( [A-Z\d][^.?]*[.?])*)?$/
const twoArticles = /\b(the|an?) (the|an?|your)\b/i

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: when, zone: 0, rev: 1, d, ...more }) as unknown as Entry<K>
// So many minutes on each side in turn
function breast(when: number, ...turns: [Side, number][]) {
  let from = when
  const sides = turns.map(([side, minutes]) => ({ side, at: from, end: (from += minutes * minute) }))
  return entry('breast', when, { sides }, { end: from })
}
const running = (side: Side, minutes: number) => entry('breast', now - minutes * minute, { sides: [{ side, at: now - minutes * minute }] }, { running: true })

const names = ['', 'Robin', 'Ash']
const here = (entries: Entry[], then = now, local = us): Here =>
  ({ log: logOf(entries, 1), now: then, local, me: 1, nameOf: (person) => names[person ?? 0] ?? '' })
const said = ({ lead, big, more }: Say) => [lead, big, more]

// ---- Times ----

test('a clock says am and pm, or counts to 24', () => {
  const times = ['00:05', '11:59', '12:00', '15:12', '23:59']
  const all = times.map((time) => at(`2026-12-22T${time}-05:00`))
  assert.deepEqual(all.map((one) => clockTime(one, us)), ['12:05 am', '11:59 am', '12:00 pm', '3:12 pm', '11:59 pm'])
  assert.deepEqual(all.map((one) => clockTime(one, { ...us, twelve: false })), times)
  assert.equal(clock(all[3]!, us), '3:12')
})

test('how long ago: just now, minutes, hours, and after a day no more of that', () => {
  const words = (seconds: number) => {
    const minutes = since(now - seconds, now)
    return minutes === undefined ? 'a date' : ago(minutes)
  }
  for (const [seconds, expected] of [
    [0, 'Just now'], [59, 'Just now'], [60, '1 min ago'], [59 * minute, '59 min ago'], [60 * minute, '1 h ago'], [61 * minute, '1 h 1 min ago'],
    [day - minute, '23 h 59 min ago'], [day, 'a date'], [-10 * minute, 'Just now'], // Another phone's clock is ahead.
  ] as const) assert.equal(words(seconds), expected)
})

test('a time has its day once it could be taken for another, and its date from a week on', () => {
  const words = (text: string, local = us) => when(at(text), now, local)
  assert.equal(words('2026-12-22T00:05-05:00'), '12:05 am')
  assert.equal(words('2026-12-21T15:01-05:00'), '3:01 pm')
  assert.equal(words('2026-12-21T15:00-05:00'), 'Mon 3:00 pm')
  assert.equal(words('2026-12-16T23:00-05:00'), 'Wed 11:00 pm')
  assert.equal(words('2026-12-15T23:00-05:00'), 'Dec 15, 11:00 pm')
  assert.equal(words('2026-12-15T23:00Z', uk), '15 Dec, 23:00')
  assert.equal(words('2026-12-15T23:00-05:00', { ...us, language: 'de-DE' }), '15 Dec, 11:00 pm') // The app has no German yet.
  assert.equal(words('2025-12-03T12:00-05:00'), 'Dec 3, 2025')
  assert.deepEqual(whenPiece(at('2026-12-21T15:00-05:00'), now, us), { n: 'Mon 3:00', unit: 'pm' })
  assert.deepEqual([longDate(now, us), fullDate(now, us)], ['Tuesday, December 22', 'December 22, 2026'])
  // A visit or a letter may still be to come.
  assert.equal(words('2026-12-22T19:00-05:00'), '7:00 pm')
  assert.equal(words('2026-12-23T10:00-05:00'), 'Wed 10:00 am')
  assert.equal(words('2026-12-28T10:00-05:00'), 'Mon 10:00 am')
  assert.equal(words('2026-12-29T10:00-05:00'), 'Dec 29, 10:00 am')
  assert.equal(words('2027-12-22T10:00-05:00'), 'Dec 22, 2027')
})

test('after a night when the clocks changed, a time is still never taken for one today', () => {
  const words = (text: string, then: string) => when(at(text), at(then), us)
  assert.equal(words('2026-03-07T12:30-05:00', '2026-03-08T12:00-04:00'), '12:30 pm')
  assert.equal(words('2026-03-07T11:30-05:00', '2026-03-08T12:00-04:00'), 'Sat 11:30 am') // 23 and a half hours ago
  assert.equal(words('2026-10-31T13:30-04:00', '2026-11-01T12:00-05:00'), '1:30 pm')
  assert.equal(words('2026-10-31T12:30-04:00', '2026-11-01T12:00-05:00'), 'Sat 12:30 pm') // 24 and a half
  assert.equal(words('2026-11-01T00:10-04:00', '2026-11-01T23:50-05:00'), '12:10 am') // That day has 25.
})

test('an age is in days, then weeks, months and years, also for a birthday that short months skip', () => {
  for (const [born, today, expected] of [
    ['2026-12-23', '2026-12-22', ''], ['2026-12-22', '2026-12-22', 'Born today'], ['2026-12-21', '2026-12-22', '1 day'],
    ['2026-12-09', '2026-12-22', '13 days'], ['2026-12-08', '2026-12-22', '2 weeks'], ['2026-10-06', '2026-12-22', '11 weeks'],
    ['2026-10-06', '2027-01-05', '13 weeks'], ['2026-10-06', '2027-01-06', '3 months'],
    ['2024-12-23', '2026-12-22', '23 months'], ['2024-12-22', '2026-12-22', '2 years'], ['2023-12-22', '2026-12-22', '3 years'],
    ['2026-01-31', '2026-02-28', '4 weeks'], ['2026-01-31', '2026-04-30', '12 weeks'], ['2026-01-31', '2026-05-01', '3 months'],
    ['2024-02-29', '2026-02-28', '23 months'], ['2024-02-29', '2026-03-01', '2 years'], ['2024-02-29', '2028-02-29', '4 years'],
  ] as const) assert.equal(age(born, at(`${today}T12:00Z`), uk), expected, `${born} on ${today}`)
  // A day starts at midnight at home.
  assert.equal(age('2026-12-22', at('2026-12-22T23:59-05:00'), us), 'Born today')
  assert.equal(age('2026-12-22', at('2026-12-23T00:00-05:00'), us), '1 day')
})

test('a baby born early also has an age from the due date, until two years', () => {
  const corrected = (due: string | null, today: string) => correctedAge('2026-10-06', due, at(`${today}T12:00Z`), uk)
  assert.equal(corrected('2026-11-03', '2026-12-22'), '(7 weeks corrected)')
  assert.equal(corrected('2026-10-27', '2026-12-22'), '(8 weeks corrected)') // Three weeks early
  assert.equal(corrected('2026-10-26', '2026-12-22'), '')
  assert.equal(corrected('2026-09-30', '2026-12-22'), '')
  assert.equal(corrected(null, '2026-12-22'), '')
  assert.deepEqual(['2026-11-02', '2026-11-03', '2026-11-04'].map((today) => corrected('2026-11-03', today)), ['', '', '(1 day corrected)'])
  assert.deepEqual(['2028-10-05', '2028-10-06'].map((today) => corrected('2026-11-03', today)), ['(23 months corrected)', ''])
  const full = (due: string | null) => fullAge({ born: '2026-10-06', due }, at('2026-12-22T12:00Z'), uk)
  assert.deepEqual([full('2026-11-03'), full('2026-10-10'), full(null)], ['11 weeks (7 weeks corrected)', '11 weeks', '11 weeks'])
})

// ---- Entries ----

test('an amount is in ml, or in ounces with quarters', () => {
  assert.deepEqual([undefined, 0, 0.3, 60, 62.5, 118.3].map((ml) => amount(ml, uk)), ['', '0 ml', '0.3 ml', '60 ml', '62.5 ml', '118 ml'])
  assert.deepEqual([undefined, 0, 14.8, 22.2, 37, 118.3, 133.1, 100].map((ml) => amount(ml, us)),
    ['', '0 oz', '½ oz', '¾ oz', '1¼ oz', '4 oz', '4½ oz', '3.4 oz'])
})

test('every kind has a name, and says nothing about what nobody noted, except whether a diaper was wet', () => {
  const bare: Record<Kind, [string, string]> = {
    breast: ['Breastfeed', 'breast'], bottle: ['Bottle', ''], tube: ['Tube feed', ''], solids: ['Solids', ''], pump: ['Pump', ''],
    diaper: ['Diaper', 'not marked wet or dirty'], sleep: ['Sleep', ''], medicine: ['Medicine', ''], temperature: ['Temperature', ''], bath: ['Bath', ''],
    tummy: ['Tummy time', ''], note: ['Note', ''], custom: ['Other', ''], growth: ['Weight and length', ''], letter: ['Letter', ''],
    first: ['Milestone', ''], heart: ['Heart', ''], pressed: ['Drawing of a day', ''], month: ['Month note', ''], turn: ['Handoff', ''],
    visit: ['Doctor’s visit', ''], photo: ['Photo', ''], milk: ['Milk', ''], item: ['Entry', ''], person: ['Entry', ''], child: ['Entry', ''],
    family: ['Entry', ''], units: ['Entry', ''], howTo: ['Entry', ''], contacts: ['Entry', ''], display: ['Entry', ''],
  }
  for (const kind of Object.keys(kinds) as Kind[]) {
    const one = entry(kind, now)
    assert.deepEqual([title(one), details(one, now, us)], bare[kind], kind)
  }
})

test('what lasted from 11:23 to 12:43 was 1 h 20 min, whatever the seconds say', () => {
  const nap = entry('sleep', at('2026-12-22T11:23:40-05:00'), {}, { end: at('2026-12-22T12:43:10-05:00') })
  assert.equal(details(nap, now, us), '1 h 20 min')
  const { end, ...still } = nap
  assert.equal(details({ ...still, running: true }, end!, us), '1 h 20 min', 'and while it runs')
  assert.equal(since(nap.at, end!), 80)
  assert.deepEqual([since(nap.at, nap.at + 59), since(nap.at, nap.at + 60), since(nap.at, nap.at - 90)], [0, 1, 0], 'the first minute lasts its 60 seconds')
})

test('with everything noted, each kind says it in one line', () => {
  const lasted = (minutes: number) => ({ end: now + minutes * minute })
  const id = '5cc27a1f40d2be6a'
  const latched = (one: Entry<'breast'>) => ({ ...one, d: { ...one.d, latch: 'Easy' } })
  const all = [
    [latched(breast(now, ['right', 14])), 'Breastfeed', 'right side, 14 min'],
    [latched(breast(now, ['right', 14], ['left', 48])), 'Breastfeed', 'right then left, 1 h 2 min'],
    [entry('bottle', now, { ml: 118.3, contents: 'milk', from: id }), 'Bottle', '4 oz, breast milk', '118 ml, breast milk'],
    [entry('tube', now, { ml: 60, contents: 'formula', from: id }), 'Tube feed', '2 oz, formula', '60 ml, formula'],
    [entry('solids', now, { foods: 'Banana, oats', liked: 'liked', reaction: 'none' }), 'Solids', 'Banana, oats'],
    [entry('pump', now, { leftMl: 60, rightMl: 45, kept: true }, lasted(15)), 'Pump', '3.6 oz, 15 min', '105 ml, 15 min'],
    [entry('diaper', now, { what: 'both', colour: 'yellow', size: 'small', rash: true }), 'Wet and dirty diaper', 'a little, yellow, rash or red skin'],
    [entry('sleep', now, { place: 'Crib' }, lasted(80)), 'Sleep', '1 h 20 min, Crib'],
    [entry('medicine', now, { name: 'Vitamin D', amount: '1', unit: 'drop', reason: 'Bones', givenBy: 1, unsent: true }), 'Vitamin D', '1 drop, for bones'],
    [entry('temperature', now, { value: 98.6, unit: 'F', how: 'underarm' }), 'Temperature', '98.6 °F, underarm', '98.6 °F (about 37.0 °C), underarm'],
    [entry('temperature', now, { value: 37, unit: 'C', how: 'ear' }), 'Temperature', '37.0 °C (about 98.6 °F), ear', '37.0 °C, ear'],
    [entry('bath', now, {}, lasted(12)), 'Bath', '12 min'],
    [entry('tummy', now, {}, lasted(5)), 'Tummy time', '5 min'],
    [entry('note', now, { question: true, pinned: true }), 'Question for the doctor', ''],
    [entry('custom', now, { what: id, value: 3 }, lasted(20)), 'Other', '3, 20 min'],
    [entry('growth', now, { grams: 5400, lengthMm: 580, headMm: 390, where: 'visit', percentile: '50', visit: id }), 'Weight and length',
      '11 lb 14.5 oz, 22.8 in, head 15.4 in', '5.4 kg, 58 cm, head 39 cm'],
    [entry('first', now, { title: 'First smile', timeUnknown: true }), 'First smile', ''],
    [entry('visit', now, { said: 'All well', next: now, with: 'Dr. Osei' }), 'Doctor’s visit', 'Dr. Osei'],
    [entry('letter', now, { text: 'Dear Wren', opens: now, to: 'Wren', openedAt: now }), 'Letter', ''],
    [entry('heart', now, { text: 'Robin', on: id }), 'Heart', ''],
    [entry('pressed', now, { text: 'Rain', on: id }), 'Drawing of a day', ''],
    [entry('month', now, { text: 'Snow', month: '2026-12' }), 'Month note', ''],
    [entry('turn', now, { text: 'Bins', takenAt: now, takenBy: 1 }), 'Handoff', ''],
    [entry('photo', now, { text: 'Snow', on: id, file: 'a.jpg' }), 'Photo', ''],
    [entry('milk', now, { ml: 60, where: 'fridge', state: 'ready', from: id, until: now }), 'Milk', ''],
    [entry('item', now, { name: 'Vitamin K', symbol: 'drop', unit: 'drops', timed: false }), 'Entry', ''],
    ...(['person', 'child', 'family', 'units', 'howTo', 'contacts', 'display'] as const).map((kind) => [entry(kind, now, { json: '{}' }), 'Entry', '']),
  ] as [Entry, string, string, string?][]
  for (const [one, name, american, british] of all) {
    assert.deepEqual([title(one), details(one, now, us), details(one, now, uk)], [name, american, british ?? american], one.kind)
    assert.deepEqual(Object.keys(one.d).sort(), Object.keys(kinds[one.kind].fields).sort(), `${one.kind} has everything`)
  }
  assert.equal(new Set(all.map(([one]) => one.kind)).size, Object.keys(kinds).length)
  assert.equal(title(entry('custom', now), 'Vitamin K'), 'Vitamin K')
  assert.equal(details(entry('custom', now, { value: 2 }), now, us, 'drops'), '2 drops')
  assert.deepEqual((['wet', 'dirty', 'both', 'unknown'] as const).map((what) => title(entry('diaper', now, { what }))),
    ['Wet diaper', 'Dirty diaper', 'Wet and dirty diaper', 'Diaper'])
  assert.equal(details(entry('sleep', now - 38 * minute, {}, { running: true }), now, us), '38 min')
})

test('what was typed comes back as it was meant, or not at all', () => {
  const line = <K extends Kind>(kind: K, d: Details[K]) => details(entry(kind, now, d) as Entry, now, us)
  assert.equal(line('medicine', { reason: 'RSV' }), 'for RSV')
  assert.equal(line('medicine', { reason: 'Fever' }), 'for fever')
  assert.equal(line('medicine', { unit: 'ml' }), '') // Nobody said how many.
  assert.equal(line('medicine', { amount: '2.5' }), '2.5')
  assert.equal(line('temperature', { value: 98.6 }), '98.6°') // Nobody said which degrees.
  assert.equal(title(entry('medicine', now, { name: '  ' })), 'Medicine')
  assert.equal(title(entry('first', now, { title: ' ' })), 'Milestone')
  assert.equal(title(entry('custom', now), ' '), 'Other')
  for (const blank of ['', ' ']) {
    assert.equal(line('solids', { foods: blank }), '')
    assert.equal(line('visit', { with: blank }), '')
    assert.equal(line('medicine', { amount: blank, unit: 'ml', reason: blank }), '')
    assert.equal(details(entry('sleep', now, { place: blank }, { end: now + 60 }), now, us), '1 min')
  }
})

test('two pumped amounts add up to what someone would work out', () => {
  const typed = [...new Set([...Array(81).keys()].flatMap((n) => [n / 10, n / 4]).filter((oz) => oz <= 8))]
  const ml = (oz: number) => (readVolume(String(oz), american) as { value: number }).value
  for (const left of typed) {
    for (const right of typed) {
      const all = round(left + right, 2)
      if ('why' in readVolume(String(all), american)) continue // 1.1 and 1¼ make 2.35, which nobody can type.
      const one = entry('pump', now, { leftMl: ml(left), rightMl: ml(right) })
      assert.equal(details(one, now, us), amount(ml(all), us), `${left} and ${right}`)
    }
  }
  assert.equal(details(entry('pump', now, { leftMl: 37 }), now, us), '1¼ oz')
  assert.equal(details(entry('pump', now, { rightMl: 0.1, leftMl: 0.2 }), now, uk), '0.3 ml')
})

// ---- The sentence ----

test('before the first feed there is nothing to say yet', () => {
  assert.deepEqual(feedSentence(here([])), ready)
  assert.deepEqual(sleepSentence(here([])), noSleep)
  assert.deepEqual(feedSentence(here([entry('bottle', now + 60), entry('diaper', now - 60)])), ready)
  assert.deepEqual([ready.big, ready.pieces, noSleep.big], ['No feeds yet', [], 'No sleep yet'])
})

test('while a feed runs, it says for how long and on which side', () => {
  const say = feedSentence(here([running('left', 12)]))
  assert.deepEqual(say, { lead: 'Feeding', pieces: [{ n: '12', unit: 'min' }], ago: false, big: '12 min', more: 'Left side', time: false })
  assert.deepEqual(said(feedSentence(here([running('left', 0)]))), ['Feeding', 'Just started', 'Left side'])
  const sides = [{ side: 'left', at: now - 1200, end: now - 600 }, { side: 'right', at: now - 600 }] as const
  assert.deepEqual(said(feedSentence(here([entry('breast', now - 1200, { sides: [...sides] }, { running: true })]))), ['Feeding', '20 min', 'Right side, 10 min'])
  assert.deepEqual(said(feedSentence(here([entry('tube', now - 3900, { ml: 60 }, { running: true })]))), ['Feeding', '1 h 5 min', ''])
  // A bottle in between doesn't end it.
  assert.deepEqual(said(feedSentence(here([running('left', 12), entry('bottle', now - 120)]))), ['Feeding', '12 min', 'Left side'])
})

test('after a feed, it says how long ago it began and what it was', () => {
  const fed = (one: Entry) => said(feedSentence(here([one])))
  const say = feedSentence(here([breast(now - 49 * minute, ['right', 14])]))
  // It counts from the start, and says so.
  assert.deepEqual(say, {
    lead: 'Last feed started', pieces: [{ n: '49', unit: 'min' }], ago: true, big: '49 min ago', more: '2:11 to 2:25 pm, right side', brief: 'Right side, 14 min', time: false,
  })
  assert.deepEqual(fed(entry('bottle', now - 20, { ml: 118.3 }, { by: 1 })), ['Fed', 'Just now', '4 oz bottle at 2:59 pm'])
  assert.deepEqual(fed(entry('bottle', now - 90 * minute, { ml: 118.3 }, { by: 2 })), ['Fed', '1 h 30 min ago', '4 oz bottle at 1:30 pm, by Ash'])
  assert.deepEqual(fed(entry('bottle', now - 60, {}, { by: 7 })), ['Fed', '1 min ago', 'Bottle at 2:59 pm'])
  assert.deepEqual(fed(entry('tube', now - 60, { ml: 59.1 })), ['Fed', '1 min ago', 'Tube feed, 2 oz at 2:59 pm'])
  assert.deepEqual(fed(entry('tube', now - 60)), ['Fed', '1 min ago', 'Tube feed at 2:59 pm'])
  assert.deepEqual(fed(entry('breast', now - 60)), ['Fed', '1 min ago', '2:59 pm, breast'])
  assert.deepEqual(fed(breast(now - hour, ['left', 10], ['right', 12])), ['Last feed started', '1 h ago', '2:00 to 2:22 pm, left then right'])
  assert.equal(feedWords(breast(now - hour, ['left', 10], ['right', 12]), now, us), 'Left then right, 22 min')
  assert.equal(feedWords(breast(now - hour, ['right', 10], ['left', 4], ['right', 2]), now, us), 'Both sides, 16 min')
  assert.equal(feedWords(breast(now, ['left', 0]), now, us), 'Left side, 1 min')
})

test('a feed more than a day ago has its day, and not how long ago it was', () => {
  const say = feedSentence(here([breast(now - 25 * hour, ['right', 14])]))
  assert.deepEqual(say, { lead: 'Last feed started', pieces: [{ n: 'Mon 2:00', unit: 'pm' }], ago: false, big: 'Mon 2:00 pm', more: 'Right side, 14 min', time: true })
  assert.equal(feedSentence(here([entry('bottle', now - day + minute)])).big, '23 h 59 min ago')
})

test('a family that writes no feeds down reads about sleep', () => {
  const slept = (...entries: Entry[]) => said(sleepSentence(here(entries)))
  const sleep = (from: number, to: number) => entry('sleep', now - from * minute, {}, { end: now - to * minute })
  assert.deepEqual(slept(entry('sleep', now - 38 * minute, {}, { running: true })), ['Asleep', '38 min', 'Since 2:22 pm'])
  assert.deepEqual(slept(entry('sleep', now, {}, { running: true })), ['Asleep', 'Just now', 'Since 3:00 pm'])
  assert.deepEqual(slept(sleep(120, 62)), ['Awake', '1 h 2 min', 'Since 1:58 pm'])
  // Nobody is awake for so long, so it says what is known.
  assert.deepEqual(slept(sleep(900, 721)), ['Slept until', '2:59 am', ''])
  assert.deepEqual(slept(sleep(3000, 2880)), ['Slept until', 'Sun 3:00 pm', ''])
  assert.deepEqual(slept(entry('sleep', now - 25 * hour, {}, { running: true })), ['Asleep', '25 h', 'Since Mon 2:00 pm'])
  assert.deepEqual(slept(entry('sleep', now - hour)), said(noSleep)) // Nobody wrote when it ended.
})

// ---- Looking back ----

const [fedAtOne, slept, bottle, wet, question] = [
  breast(at('2026-12-22T01:05-05:00'), ['right', 12]), entry('sleep', at('2026-12-22T01:30-05:00'), {}, { end: at('2026-12-22T04:20-05:00') }),
  entry('bottle', at('2026-12-22T04:30-05:00'), { ml: 118.3 }, { by: 2 }), entry('diaper', at('2026-12-22T06:00-05:00'), { what: 'wet' }),
  entry('note', at('2026-12-22T08:00-05:00'), { question: true }),
]
const lookedBack = (time: string, entries: Entry[] = [fedAtOne, slept, bottle, wet, question], then = now) =>
  said(lookingBack(at(time.length > 5 ? time : `2026-12-22T${time}-05:00`), here(entries, then)))

test('looking back says what was going on then', () => {
  for (const near of ['01:10', '00:59', '01:05']) assert.deepEqual(lookedBack(near), ['Fed last night at', '1:05 am', 'Right side, 12 min'])
  assert.deepEqual(lookedBack('03:00'), ['Asleep last night at', '3:00 am', 'Since 1:30 am'])
  assert.deepEqual(lookedBack('04:30'), ['Fed last night at', '4:30 am', '4 oz bottle, by Ash'])
  assert.deepEqual(lookedBack('05:30'), ['Awake last night at', '5:30 am', 'Since 4:20 am'])
  assert.deepEqual(lookedBack('06:02'), ['Changed earlier today at', '6:00 am', 'Wet diaper'])
  assert.deepEqual(lookedBack('08:00'), ['Earlier today', '8:00 am', 'Question for the doctor'])
  const bath = entry('bath', at('2026-12-22T09:00-05:00'), {}, { end: at('2026-12-22T09:12-05:00') })
  assert.deepEqual(lookedBack('09:00', [bath]), ['Earlier today', '9:00 am', 'Bath, 12 min'])
  assert.deepEqual(lookedBack('14:55', [running('left', 12)]), ['Fed earlier today at', '2:48 pm', 'Left side, 12 min'])
})

test('looking back before the first entry gives the time alone', () => {
  assert.deepEqual(lookedBack('00:30'), ['Last night', '12:30 am', ''])
  assert.deepEqual(lookedBack('2026-12-21T16:00-05:00'), ['Yesterday', '4:00 pm', ''])
  assert.deepEqual(lookedBack('09:00', []), ['Earlier today', '9:00 am', ''])
})

test('a tapped mark tells about that entry, not the one beside it', () => {
  const [first, second] = [entry('bottle', at('2026-12-22T09:00-05:00'), { ml: 29.6 }), entry('bottle', at('2026-12-22T09:05-05:00'), { ml: 59.1 })]
  assert.equal(lookedBack('09:00', [first, second])[2], '1 oz bottle')
  assert.equal(lookedBack('09:05', [first, second])[2], '2 oz bottle')
  // One given while they were at the breast
  const both = [breast(at('2026-12-22T08:50-05:00'), ['left', 30]), second]
  assert.equal(lookedBack('09:05', both)[2], '2 oz bottle')
  assert.equal(lookedBack('09:10', both)[2], 'Left side, 30 min')
  // One from a phone whose clock is ahead isn't shown yet.
  assert.equal(lookedBack('14:59', [entry('bottle', now + 60)])[2], '')
})

test('a night is named after the evening it began in', () => {
  const lead = (time: string, then: string) => lookedBack(time, [], at(then))[0]
  for (const [time, then, expected] of [
    ['2026-12-21T19:00-05:00', '2026-12-22T15:00-05:00', 'Last night'], ['2026-12-21T17:30-05:00', '2026-12-22T15:00-05:00', 'Yesterday'],
    ['2026-12-21T23:00-05:00', '2026-12-22T03:00-05:00', 'Earlier tonight'], ['2026-12-22T01:00-05:00', '2026-12-22T03:00-05:00', 'Earlier tonight'],
    ['2026-12-21T05:00-05:00', '2026-12-22T03:00-05:00', 'Last night'], ['2026-12-21T14:00-05:00', '2026-12-22T03:00-05:00', 'Yesterday'],
    ['2026-12-22T18:30-05:00', '2026-12-22T22:00-05:00', 'Earlier tonight'], ['2026-12-22T03:00-05:00', '2026-12-22T22:00-05:00', 'Last night'],
    ['2026-12-21T23:00-05:00', '2026-12-22T22:00-05:00', 'Last night'], ['2026-12-22T09:00-05:00', '2026-12-22T22:00-05:00', 'Earlier today'],
    // The clocks go back, and later forward, at two in the morning.
    ['2026-10-31T22:00-04:00', '2026-11-01T05:30-05:00', 'Earlier tonight'], ['2026-10-31T22:00-04:00', '2026-11-01T06:30-05:00', 'Last night'],
    ['2026-03-07T22:00-05:00', '2026-03-08T05:30-04:00', 'Earlier tonight'], ['2026-03-07T22:00-05:00', '2026-03-08T06:30-04:00', 'Last night'],
  ] as const) assert.equal(lead(time, then), expected, `${time}, seen from ${then}`)
})

// ---- The tiles and the feed button ----

test('the diaper tile says when the last one was', () => {
  const tile = (...entries: Entry[]) => diaperTile(here(entries))
  assert.deepEqual(tile(), { name: 'Diaper', pieces: [], ago: false, words: '' })
  assert.deepEqual(tile(entry('diaper', now - 28 * minute, { what: 'both' })), { name: 'Diaper', pieces: [{ n: '28', unit: 'min' }], ago: true, words: '28 min ago', what: 'Wet and dirty', at: '2:32 pm' })
  assert.deepEqual(tile(entry('diaper', now - 5)), { name: 'Diaper', pieces: [{ n: 'Just now', unit: '' }], ago: false, words: 'Just now', what: '', at: 'At 2:59 pm' })
  assert.deepEqual(tile(entry('diaper', now - 26 * hour)), { name: 'Diaper', pieces: [{ n: 'Mon 1:00', unit: 'pm' }], ago: false, words: 'Mon 1:00 pm', what: '', at: '' })
})

test('a tile for anything else says when that was last, and counts while it goes on', () => {
  const entries = [entry('medicine', now - 6 * hour), entry('bath', now - 3 * hour), entry('bath', now - 30 * hour), entry('pump', now - 12 * minute, {}, { running: true })]
  const tile = (kind: Kind) => {
    const { name, words, ago } = otherTile(kind, here(entries))
    return [name, words, ago]
  }
  assert.deepEqual((['bath', 'medicine', 'pump', 'tummy'] as const).map(tile), [['Bath', '3 h ago', true], ['Medicine', '6 h ago', true], ['Pump', '12 min', false], ['Tummy time', '', false]])
})

test('the sleep tile counts while they sleep and while they are awake, unless nobody can say', () => {
  const tile = (...entries: Entry[]) => {
    const { name, words, asleep, what } = sleepTile(here(entries))
    return [name, words, asleep, ...(what ? [what] : [])]
  }
  assert.deepEqual(tile(), ['Sleep', '', false])
  assert.deepEqual(tile(entry('sleep', now - 38 * minute, {}, { running: true })), ['Asleep', '38 min', true, 'Since 2:22 pm'])
  assert.deepEqual(tile(entry('sleep', now - 2 * hour, {}, { end: now - 62 * minute })), ['Awake', '1 h 2 min', false, 'Since 1:58 pm'])
  assert.deepEqual(tile(entry('sleep', now - 20 * hour, {}, { end: now - 12 * hour })), ['Sleep', '', false])
  assert.deepEqual(tile(entry('sleep', now - 2 * hour)), ['Sleep', '', false])
})

test('the feed button says what one tap does, for each way of feeding', () => {
  const button = (feeds: WayToFeed, ...entries: Entry[]) => {
    const { main, beside, running } = feedSay(here(entries), { feeds })
    return [main.act, main.name, [main.small, main.why].filter(Boolean).join(', '), beside.map((one) => [one.small, one.name].filter(Boolean).join(' ')).join(', '), running]
  }
  const right = breast(now - 3 * hour, ['left', 10], ['right', 12])
  for (const feeds of ['breast', 'both'] as const) {
    assert.deepEqual(button(feeds), ['side', 'Breastfeed', 'Choose left or right', 'Log bottle', false])
    assert.deepEqual(button(feeds, right), ['right', 'Breastfeed', 'Start right side, last started left', 'Left, Log bottle', false])
    assert.deepEqual(button(feeds, breast(now - 3 * hour, ['left', 10])), ['right', 'Breastfeed', 'Start right side, last was left', 'Left, Log bottle', false])
    assert.deepEqual(button(feeds, breast(now - 13 * hour, ['left', 10])), ['side', 'Breastfeed', 'Choose left or right', 'Log bottle', false])
  }
  const [bottle, tube] = [entry('bottle', now - 3 * hour, { ml: 118.3 }), entry('tube', now - 3 * hour, { ml: 59.1 })]
  assert.deepEqual(button('bottle'), ['bottle', 'Log bottle', '', '', false])
  assert.deepEqual(button('bottle', bottle), ['bottle', 'Log bottle', '4 oz, same as last', 'Other amount', false])
  assert.deepEqual(button('bottle', entry('bottle', now - 3 * hour)), ['bottle', 'Log bottle', '', '', false])
  assert.deepEqual(button('tube'), ['tube', 'Log tube feed', '', 'Log bottle', false])
  assert.deepEqual(button('tube', bottle, tube), ['tube', 'Log tube feed', '2 oz, same as last', 'Other amount, 4 oz Log bottle', false])
  assert.deepEqual(button('see'), ['ask', 'Log feed', 'Breast, bottle or tube', '', false])
  assert.deepEqual(button('see', right), ['ask', 'Log feed', 'Breast, bottle or tube', '', false])
  // A small button for a bottle saves what the last one had, so it says that.
  assert.deepEqual(button('both', bottle, right), ['right', 'Breastfeed', 'Start right side, last started left', 'Left, 4 oz Log bottle', false])
  // And where there's one line for all of it
  const line = (feeds: WayToFeed, ...entries: Entry[]) => feedSay(here(entries), { feeds }).main.line
  assert.deepEqual([line('both', right), line('bottle', bottle), line('tube', tube), line('tube')], ['Breastfeed, right side', 'Log 4 oz bottle', 'Log 2 oz by tube', undefined])
})

test('why it’s that side is left out where another child settled it', () => {
  const { main } = feedSay(here([breast(now - 3 * hour, ['left', 10])]), { feeds: 'breast' }, 'left')
  assert.deepEqual([main.act, main.small, main.why], ['left', 'Start left side', undefined])
})

test('a small button says all of it to somebody who can’t see what’s around it', () => {
  const heard = (feeds: WayToFeed, ...entries: Entry[]) => feedSay(here(entries), { feeds }).beside.map((one) => inFull(one))
  const right = breast(now - 3 * hour, ['left', 10])
  assert.deepEqual(heard('both', right), ['Breastfeed, start left side', 'Log bottle'])
  assert.deepEqual(heard('both', entry('bottle', now - 5 * hour, { ml: 118.3 }), right), ['Breastfeed, start left side', 'Log 4 oz bottle'])
  assert.deepEqual(heard('bottle', entry('bottle', now - 5 * hour, { ml: 118.3 })), ['Other amount'])
})

test('while a feed runs, the button stops it, whatever the family is used to', () => {
  const button = (feeds: WayToFeed, one: Entry) => {
    const { main, beside, running } = feedSay(here([one, entry('bottle', now - 60)]), { feeds })
    assert.deepEqual([main.act, running], ['stop', true])
    return [main.name, main.small, beside.map((two) => two.name).join(' ')]
  }
  for (const feeds of waysToFeed) {
    assert.deepEqual(button(feeds, running('left', 12)), ['End feed', 'Left side, 12 min', 'Switch side'])
    assert.deepEqual(button(feeds, entry('breast', now - 720, {}, { running: true })), ['End feed', 'Feeding, 12 min', 'Switch side'])
    assert.deepEqual(button(feeds, entry('bottle', now - 720, {}, { running: true })), ['End feed', 'Bottle, 12 min', ''])
    assert.deepEqual(button(feeds, entry('tube', now - 720, {}, { running: true })), ['End feed', 'Tube feed, 12 min', ''])
  }
})

// ---- The corners ----

test('the corner has the name and the age, as far as they are known', () => {
  const child = { id: '1', number: 1, name: 'Wren', born: '2026-10-06', bornAt: null, due: null, mark: '' }
  assert.deepEqual(who(child, now, us), { bold: 'Wren', rest: '11 weeks' })
  assert.deepEqual(who(child, now, us, true), { bold: 'Wren', rest: '' }, 'and no age while Clover is paused')
  assert.deepEqual(who({ ...child, name: '', born: null, due: '2027-01-10' }, now, us), { bold: 'Baby', rest: '' })
  assert.deepEqual(who(undefined, now, us), { bold: 'Baby', rest: '' })
})

test('the room says how old its reading is, and nothing where there is no sensor', () => {
  const reading = (value: number | null, quality: Reading['quality'], age: number | null): Reading => ({ value, quality, age })
  interface More { co2?: Reading['quality']; stuffy?: boolean; silent?: number; local?: Local; chosen?: [number, number] }
  const words = (temperatureC: Reading, { co2 = 'good', stuffy = false, silent = 0, local = us, chosen }: More = {}) => {
    const heard = { seq: 1, utc: now - silent, night: { on: false }, room: { temperatureC, co2Ppm: reading(600, co2, 5), stuffy } } as unknown as Now
    const corner = room(heard, now, local, false, chosen)
    return corner && `${corner.bold}|${corner.rest}`
  }
  const good = reading(21.6, 'good', 10)
  assert.equal(words(good), '71°|')
  assert.equal(words(good, { local: uk }), '22°|')
  assert.equal(words(good, { stuffy: true }), '71°|stuffy')
  // Only a range that the family chose makes it too warm or too cold. It counts in whole degrees, as it's shown.
  const inRange = (celsius: number, chosen?: [number, number]) => words(reading(celsius, 'good', 10), chosen && { chosen })
  assert.deepEqual([inRange(26), inRange(26, [20, 22]), inRange(18, [20, 22]), inRange(22.2, [20, 22])], ['79°|', '79°|too warm', '64°|too cold', '72°|'])
  assert.equal(words(good, { co2: 'warming' }), '71°|')
  assert.equal(words(reading(21.6, 'reduced', 10)), 'About 71°|')
  assert.equal(words(good, { silent: 46 * minute - 10 }), '|No room data')
  assert.equal(words(good, { silent: 20 * minute - 10 }), '71°|at 2:40 pm')
  assert.equal(words(reading(21.6, 'good', 20 * minute)), '71°|at 2:40 pm')
  assert.equal(words(reading(null, 'missing', 600)), '|No room data')
  assert.equal(words(reading(null, 'missing', null)), undefined)
  assert.equal(room({ seq: 1, utc: now, night: { on: false } }, now, us), undefined)
  assert.equal(room(null, now, us), undefined)
  // It takes a few minutes, so it can't still be true once Clover has been away for an hour.
  assert.equal(words(reading(null, 'warming', null)), '|Sensor warming up')
  assert.equal(words(reading(null, 'warming', null), { silent: hour }), '|No room data')
})

// ---- Receipts ----

const receipt = (did: Did, one: Entry, more: Partial<Done> = {}, local = us, at?: number) => {
  const { title: name, small, fixes } = receiptSay({ did, entry: one, ...more }, local, at)
  return [name, small, fixes.map((fix) => fix.name.replaceAll('\u00a0', ' ')).join(' | ')]
}

test('what was there already says that it was edited', () => {
  const weight = entry('growth', now - 4 * 24 * hour, { grams: 5400 })
  assert.deepEqual(receipt('changed', weight), ['Weight and length edited', 'Dec 18', 'Undo'])
  assert.deepEqual(receipt('changed', weight, { name: 'Wren' }), ['Wren: Weight and length edited', 'Dec 18', 'Undo'])
  assert.deepEqual(receipt('changed', entry('medicine', now, { name: 'Tylenol' }), { name: 'Wren' })[0], 'Wren: Tylenol edited')
  assert.deepEqual(receipt('changed', entry('month', now, { text: 'Snow' })), ['Month note edited', 'Baby book', 'Undo'])
})

test('a receipt says what was saved, and offers the likely fixes', () => {
  const diaper = (what?: Details['diaper']['what']) => receipt('diaper', entry('diaper', now, what ? { what } : {}))
  assert.deepEqual(diaper('wet'), ['Wet diaper', '3:00 pm', 'Also dirty | Undo'])
  assert.deepEqual(diaper('dirty'), ['Dirty diaper', '3:00 pm', 'Also wet | Undo'])
  assert.deepEqual(diaper('both'), ['Wet and dirty diaper', '3:00 pm', 'Undo'])
  assert.deepEqual(diaper(), ['Diaper', '3:00 pm', 'Undo'])

  assert.deepEqual(receipt('bottle', entry('bottle', now, { ml: 118.3 })), ['4 oz bottle', '3:00 pm', '−½ oz | +½ oz | Undo'])
  assert.deepEqual(receipt('bottle', entry('tube', now, { ml: 60 }), {}, uk), ['60 ml by tube', '20:00', '−5 ml | +5 ml | Undo'])
  assert.equal(receipt('bottle', entry('tube', now, { ml: 60, contents: 'donor' }), {}, uk)[0], '60 ml donor milk by tube')
  assert.deepEqual(receipt('bottle', entry('bottle', now)), ['Bottle', '3:00 pm', 'Add amount | Undo'])
  // What was in it is a guess from the last one, so it's there to be seen.
  const milk = (contents: 'milk' | 'mixed') => entry('bottle', now, { ml: 118.3, contents })
  assert.equal(receipt('bottle', milk('milk'))[0], '4 oz breast milk')
  assert.equal(receipt('bottle', milk('mixed'))[0], '4 oz milk and formula')
  assert.equal(receipt('bottle', milk('milk'), { name: 'Lark' })[0], 'Lark: 4 oz breast milk')
  // A step ends on a half ounce, and the button says how far that is.
  const steps = (ml: number, local: Local) => receiptSay({ did: 'bottle', entry: entry('bottle', now, { ml }) }, local).fixes.slice(0, -1).map(({ name, tiny, label }) => [name, tiny, label].join('/'))
  assert.deepEqual(steps(96.1, us), ['−¼ oz/−¼/¼ oz less', '+¼ oz/+¼/¼ oz more'])
  for (let i = 5; i <= 32; i++) for (const { name } of receiptSay({ did: 'bottle', entry: entry('bottle', now, { ml: Math.round(i * 73.934) / 10 }) }, us).fixes.slice(0, -1)) assert.match(name, /^[−+][¼½] oz$/)
  assert.deepEqual(steps(155, uk), ['−5 ml/−5/5 ml less', '+5 ml/+5/5 ml more'])
  assert.deepEqual(steps(14.8, us), ['+½ oz/+½/½ oz more']) // Half an ounce has no less.

  assert.deepEqual(receipt('other', entry('medicine', now, { name: 'Tylenol' })), ['Tylenol', '3:00 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('custom', now), { itemName: 'Vitamin K' }), ['Vitamin K', '3:00 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('custom', now, {}, { running: true }), { itemName: 'Walk' }), ['Walk started', '3:00 pm', 'Start 5 min earlier | Undo | End'])
  assert.deepEqual(receipt('other', entry('heart', now), { to: 'Ash' }), ['Heart sent to Ash', '3:00 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('turn', now), { to: 'Ash', name: 'Wren' }), ['You asked Ash to take over', '3:00 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('letter', now, { to: 'Wren' }), { name: 'Lark' }), ['Letter to Wren', '3:00 pm', 'Undo'])
  assert.equal(receipt('other', entry('heart', now), { removed: true, to: 'Ash' })[1], 'Ash can’t see it anymore')
  assert.deepEqual([receipt('other', entry('heart', now), { removed: true })[0], receipt('other', entry('turn', now), { removed: true, name: 'Wren' })[0]], ['Heart taken back', 'Handoff canceled'])
  assert.deepEqual(receipt('other', entry('note', now, { pinned: true }, { note: 'Size 2' })), ['Note pinned to Today', '3:00 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('visit', now)), ['Doctor’s visit', '3:00 pm', 'Undo'])
  const born = entry('child', now, { json: JSON.stringify({ name: 'Wren', born: '2026-12-22' }) })
  assert.deepEqual(receipt('born', born, { name: 'Lark' }), ['Wren, born December 22', 'Birth date', 'Undo'])
  assert.equal(receipt('born', born, { changed: true })[2], 'Undo') // An older date comes back, and nobody is deleted.
})

test('a second one just like it says when the last one was', () => {
  const [last, bottle] = [now - 37 * minute, entry('bottle', now, { ml: 118.3, contents: 'milk' })]
  assert.deepEqual(receipt('bottle', bottle, { last }).slice(0, 2), ['Another bottle, 4 oz', '3:00 pm, last\u00a0one 2:23 pm'])
  assert.deepEqual(receipt('bottle', bottle, { last, name: 'Lark' })[0], 'Lark: Another bottle, 4 oz')
  assert.deepEqual(receipt('diaper', entry('diaper', now, { what: 'wet' }), { last: now - minute, name: 'Lark' }).slice(0, 2), ['Lark: Another wet diaper', '3:00 pm, last\u00a0one 2:59 pm'])
})

test('whoever drinks or gets a new diaper is mostly awake, so the receipt offers to end the sleep, and then says that it ended', () => {
  const bottle = entry('bottle', now, { ml: 118.3 })
  assert.deepEqual(receipt('bottle', bottle, { asleep: true })[2], 'End sleep | −½ oz | +½ oz | Undo')
  assert.deepEqual(receipt('bottle', bottle, { steps: ['sleep'], woken: true }), ['4 oz bottle', '3:00 pm, sleep\u00a0ended', '−½ oz | +½ oz | Undo change'])
  assert.deepEqual(receipt('diaper', entry('diaper', now, { what: 'wet' }), { asleep: true })[2], 'End sleep | Also dirty | Undo')
  assert.deepEqual(receipt('other', entry('solids', now, { foods: 'Pear' }), { asleep: true })[2], 'End sleep | Undo')
})

test('after several past entries it says how many, which one was last, and that Undo takes back that one', () => {
  const diaper = entry('diaper', now, { what: 'wet' })
  const say = (more: Partial<Done>) => receipt('other', diaper, more)
  assert.deepEqual(say({ among: 3 }), ['3 entries added', 'Last: wet diaper', 'Undo last entry'])
  assert.deepEqual(say({ among: 3, name: 'Lark', too: 'Wren', last: now - 60 }), ['Lark: 3 entries added', 'Last: wet diaper', 'Undo last entry'])
  assert.deepEqual(say({ among: 1 }), say({}))
  assert.equal(say({ among: 3, removed: true })[2], 'Restore')
})

test('Undo first takes back what its buttons changed, and where it would take more it says Delete', () => {
  const [bottle, slept] = [entry('bottle', now, { ml: 118.3 }), entry('sleep', now, {}, { end: now + 38 * minute })]
  const last = (did: Did, one: Entry, more: Partial<Done> = {}) => receipt(did, one, more)[2]
  assert.deepEqual([last('bottle', bottle), last('bottle', bottle, { steps: ['amount'] }), last('bottle', bottle, { changed: true })], ['−½ oz | +½ oz | Undo', '−½ oz | +½ oz | Undo change', '−½ oz | +½ oz | Delete entry'])
  // To take an end back is to go on.
  assert.deepEqual([last('woke', slept), last('woke', slept, { steps: ['ended'] }), last('woke', slept, { changed: true })], ['End 5 min earlier | Resume sleep', 'End 5 min earlier | Undo change', 'End 5 min earlier | Resume sleep'])
  const on = entry('sleep', now, {}, { running: true })
  assert.deepEqual(receipt('woke', on, { steps: ['goOn'] }), ['Sleep resumed', 'Since 3:00 pm', 'Undo'])
  assert.deepEqual(receipt('stopped', entry('custom', now, {}, { running: true }), { itemName: 'Walk', steps: ['ended', 'goOn'], name: 'Wren' }), ['Wren: Walk resumed', 'Since 3:00 pm', 'Undo'])
})

test('a receipt shows the dose, the weight and the temperature, so that a wrong one is seen at once', () => {
  const drops = entry('medicine', now, { name: 'Vitamin D', amount: ' 400 ', unit: 'IU' })
  assert.deepEqual(receipt('other', drops), ['Vitamin D', '400\u00a0IU, 3:00 pm', 'Undo'])
  assert.deepEqual(receipt('other', drops, { name: 'Lark' }), ['Lark: Vitamin D', '400\u00a0IU, 3:00 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('medicine', now, { name: 'Tylenol', unit: 'mL' })), ['Tylenol', '3:00 pm', 'Undo'])
  const fever = entry('temperature', now, { value: 100.4, unit: 'F' })
  assert.deepEqual(receipt('other', fever), ['100.4 °F', '3:00 pm', 'When to call the doctor | Undo'])
  assert.deepEqual(receipt('other', fever, { name: 'Lark' }), ['Lark: 100.4 °F', '3:00 pm', 'When to call the doctor | Undo'])
  assert.deepEqual(receipt('other', entry('growth', now, { grams: 4196 }), { name: 'Lark' }), ['Lark: 9 lb 4 oz', '3:00 pm', 'Undo'])
})

test('what was logged later says how long and from when to when, and from another day which one', () => {
  const past = (minutes: number) => ({ end: now + minutes * minute })
  assert.deepEqual(receipt('other', breast(now, ['left', 12], ['right', 8])), ['Breastfed for 20 min', '3:00 to 3:20 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('sleep', now, {}, past(80))), ['Slept 1 h 20 min', '3:00 to 4:20 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('bath', now, {}, past(15))), ['Bath', '3:00 to 3:15 pm', 'Undo'])
  assert.deepEqual(receipt('other', entry('bottle', now, { ml: 118.3 })), ['4 oz bottle', '3:00 pm', '−½ oz | +½ oz | Undo'])
  assert.deepEqual(receipt('other', entry('sleep', now, {}, past(80)), { name: 'Lark' }), ['Lark: Slept 1 h 20 min', '3:00 to 4:20 pm', 'Undo'])
  const small = (hours: number, ends?: number) => receipt('other', entry('sleep', now - hours * hour, {}, ends ? { end: now - (hours - ends) * hour } : {}), {}, us, now)[1]
  assert.deepEqual([small(3), small(21, 2), small(70)], ['12:00 pm', 'Yesterday, 6:00 to 8:00 pm', 'Dec 19, 5:00 pm'])
})

test('a receipt for a timer says when it began or how long it was', () => {
  const both = breast(now, ['left', 5], ['right', 9])
  assert.deepEqual(receipt('started', running('left', 0)), ['Breastfeed started', '3:00 pm', 'Start 5 min earlier | Undo'])
  assert.deepEqual(receipt('started', running('left', 0), { asleep: true }), ['Breastfeed started', '3:00 pm', 'End sleep | Undo'])
  assert.deepEqual(receipt('started', entry('breast', now, {}, { running: true })), ['Breastfeed started', '3:00 pm', 'Start 5 min earlier | Undo'])
  assert.deepEqual(receipt('switched', both), ['Switched to right side', '3:05 pm', 'Undo'])
  assert.deepEqual(receipt('asleep', entry('sleep', now, {}, { running: true })), ['Sleep started', '3:00 pm', 'Start 5 min earlier | Undo'])
  assert.deepEqual(receipt('woke', entry('sleep', now, {}, { end: now + 38 * minute })), ['Slept 38 min', '3:00 to 3:38 pm', 'End 5 min earlier | Resume sleep'])
  assert.deepEqual(receipt('woke', entry('sleep', now, {}, { end: now + 13 * hour })), ['Slept 13 h', '3:00 pm to 4:00 am', 'Set end time | Resume sleep'])

  const stopped = (one: Entry, more?: Partial<Done>) => receipt('stopped', one, more)
  const end = { end: now + 12 * minute }
  assert.deepEqual(stopped(both), ['Breastfed for 14 min', '3:00 to 3:14 pm', 'End 5 min earlier | Resume feed'])
  assert.deepEqual(stopped(breast(now, ['right', 184])), ['Breastfed for 3 h 4 min', '3:00 to 6:04 pm', 'Set end time | Resume feed'])
  assert.deepEqual(stopped(entry('breast', now, {}, end)), ['Breastfed for 12 min', '3:00 to 3:12 pm', 'End 5 min earlier | Resume feed']) // Nobody noted a side.
  assert.deepEqual(stopped(entry('tube', now, {}, end)), ['Fed for 12 min', '3:00 to 3:12 pm', 'End 5 min earlier | Resume feed'])
  assert.deepEqual(stopped(entry('pump', now, {}, end)), ['Pumped for 12 min', '3:00 to 3:12 pm', 'Add amount | Resume timer'])
  assert.deepEqual(stopped(entry('pump', now, { leftMl: 60 }, end)), ['Pumped 2 oz', '3:00 to 3:12 pm', 'End 5 min earlier | Resume timer'])
  assert.deepEqual(stopped(entry('bath', now, {}, end)), ['Bath, 12 min', '3:00 to 3:12 pm', 'End 5 min earlier | Resume timer'])
  assert.deepEqual(stopped(entry('tummy', now, {}, end)), ['Tummy time, 12 min', '3:00 to 3:12 pm', 'End 5 min earlier | Resume timer'])
  assert.deepEqual(stopped(entry('custom', now, {}, end), { itemName: 'Walk' }), ['Walk, 12 min', '3:00 to 3:12 pm', 'End 5 min earlier | Resume timer'])
})

test('one tap puts a start or an end 5 minutes further back, but never into the one before', () => {
  const began = (minutes: number) => receipt('started', running('left', 0), { earliest: now - minutes * minute }, us, now)[2]
  assert.deepEqual([began(300), began(5), began(3), began(0.5), began(0)], ['Start 5 min earlier | Undo', 'Start 5 min earlier | Undo', 'Start 3 min earlier | Undo', 'Set start time | Undo', 'Set start time | Undo'])
  const ended = (long: number) => receipt('stopped', entry('breast', now - long * minute, {}, { end: now }), {}, us, now)[2]
  assert.deepEqual([ended(13), ended(6), ended(5), ended(3)], ['End 5 min earlier | Resume feed', 'End 5 min earlier | Resume feed', 'Set end time | Resume feed', 'Set end time | Resume feed'])
})

test('a receipt says where the entry is, once that is known', () => {
  const small = (save: SaveState | undefined) => receipt('diaper', entry('diaper', now), { save })[1]
  assert.equal(small(undefined), '3:00 pm')
  assert.equal(small('waiting'), '3:00 pm · Not synced')
  assert.equal(small('saved'), '3:00 pm · Saved')
  assert.equal(small('notSaved'), '3:00 pm · Not saved')
  // Its sign is a tick only once Clover has it.
  const is = (save: SaveState | undefined) => receiptSay({ did: 'diaper', entry: entry('diaper', now), save }, us).is
  assert.deepEqual([is(undefined), is('waiting'), is('saved')], [undefined, 'waiting', 'saved'])
})

test('a removed entry can be put back, and keeps the name the family gave it', () => {
  const removed = (one: Entry, itemName?: string) => receipt('other', one, { removed: true, save: 'waiting', ...(itemName ? { itemName } : {}) })
  assert.deepEqual(removed(entry('diaper', now, { what: 'wet' })), ['Wet diaper deleted', '3:00 pm', 'Restore'])
  assert.deepEqual(removed(entry('medicine', now, { name: 'Tylenol' })), ['Tylenol deleted', '3:00 pm', 'Restore'])
  assert.deepEqual(removed(entry('medicine', now)), ['Medicine deleted', '3:00 pm', 'Restore'])
  assert.deepEqual(removed(entry('first', now, { title: 'First smile' })), ['First smile deleted', '3:00 pm', 'Restore'])
  assert.deepEqual(removed(entry('custom', now), 'Vitamin K'), ['Vitamin K deleted', '3:00 pm', 'Restore'])
  assert.deepEqual(removed(entry('pressed', now)), ['Removed from the baby book', 'Drawing of December 22', 'Restore'])
  assert.deepEqual(removed(entry('bottle', now, { ml: 118.3 })), ['4 oz bottle deleted', '3:00 pm', 'Restore'])
})

test('what was kept for a day has a receipt without an hour, for nobody gave one', () => {
  assert.deepEqual(receipt('other', entry('pressed', now)), ['Added to the baby book', 'Drawing of December 22', 'Undo'])
  assert.deepEqual(receipt('other', entry('first', now, { title: 'First smile', timeUnknown: true })), ['First smile', 'Baby book', 'Undo'])
  assert.deepEqual(receipt('other', entry('first', now, { title: 'First smile' })), ['First smile', '3:00 pm', 'Undo'])
})

// ---- Trouble ----

test('whatever keeps an entry from being logged is said in a full sentence', () => {
  const all: Record<Refusal['why'], Refusal[]> = {
    future: [{ ok: false, why: 'future' }], gone: [{ ok: false, why: 'gone' }], changed: [{ ok: false, why: 'changed' }],
    field: [{ ok: false, why: 'field', field: 'end' }, { ok: false, why: 'field', field: 'ml' }],
    running: (['breast', 'bottle', 'tube', 'sleep', 'pump'] as const).map((kind) => ({ ok: false, why: 'running', other: entry(kind, now) })),
    notJoined: [{ ok: false, why: 'notJoined' }], otherClover: [{ ok: false, why: 'otherClover' }], erasing: [{ ok: false, why: 'erasing' }],
  }
  for (const one of Object.values(all).flat()) {
    assert.match(refused(one), sentence)
    fine(refused(one))
  }
  assert.deepEqual(all.running.map(refused), [...Array(3).fill('A feed'), 'Sleep', 'Pumping'].map((one) => `Not saved. ${one} is already in progress. End it first.`))
})

const held = (why: 'conflict' | 'running' | 'unknown' | 'refused' | undefined, theirs?: Entry, op: Change['op'] = 'create') =>
  ({ n: 7, id: '1', change: { op }, sent: false, v: 1, madeAt: now, ...(why ? { held: { why, ...(theirs ? { entry: theirs } : {}) } } : {}) }) as unknown as Waiting
const seen = (one: Entry): Seen => ({ entry: one, save: 'notSaved', held: null }) as unknown as Seen

test('a change that Clover turned down is a full sentence for every kind', () => {
  for (const kind of [...(Object.keys(kinds) as Kind[]), undefined]) {
    for (const why of ['conflict', 'running', 'unknown', 'refused', undefined] as const) {
      for (const op of ['create', 'edit', 'stop', 'switch', 'remove', 'putBack'] as const) {
        for (const by of ['Ash', '']) {
          const { words, remedies, n } = notSaved(held(why, undefined, op), kind && seen(entry(kind, now)), by)
          assert.match(words, sentence)
          assert.doesNotMatch(words, twoArticles)
          assert.doesNotMatch(words, /something else/i)
          fine(words)
          assert.ok(remedies.length === 2 && n === 7)
          for (const one of remedies) fine(one.name)
        }
      }
    }
  }
})

test('a change that Clover turned down says what it was about', () => {
  const words = (one: Waiting, about?: Entry, by = 'Ash') => notSaved(one, about && seen(about), by).words.replace(/\. (It’s only on this phone\.|Which version do you want to keep\?)$/, '')
  const [wet, dose] = [entry('diaper', now, { what: 'wet' }), (name: string) => entry('medicine', now, { name })]
  assert.equal(words(held('conflict'), wet), 'Ash also edited the wet diaper')
  assert.equal(words(held('conflict'), wet, ''), 'Someone also edited the wet diaper')
  assert.equal(words(held('conflict'), dose('Tylenol')), 'Ash also edited the Tylenol')
  assert.equal(words(held('conflict'), entry('turn', now)), 'Ash also edited the handoff')
  assert.equal(words(held('conflict')), 'Ash also edited an entry')
  assert.equal(words(held('refused'), wet), 'Wet diaper wasn’t saved')
  assert.equal(words(held('unknown'), dose('iron')), 'Iron wasn’t saved. The entry no longer exists.')
  assert.equal(words(held('refused', undefined, 'edit'), wet), 'The change to the wet diaper wasn’t saved')
  assert.equal(words(held('refused', undefined, 'remove'), wet), 'The wet diaper wasn’t deleted. Other phones still show it.')
  assert.equal(words(held('refused', undefined, 'stop'), wet), 'The wet diaper wasn’t ended. It’s still running on other phones.')
  assert.equal(words(held('refused', undefined, 'edit')), 'The change to an entry wasn’t saved')
  assert.equal(words(held('unknown', undefined, 'stop'), entry('breast', now)), 'The breastfeed wasn’t ended. The entry no longer exists.')
  assert.equal(words(held('refused')), 'An entry wasn’t saved')
  assert.equal(words(held('refused'), entry('custom', now)), 'An entry wasn’t saved')
  // What's in the way
  const nap = entry('sleep', now)
  assert.equal(words(held('running', nap), nap), 'Sleep wasn’t saved. Sleep is already in progress.')
  assert.equal(words(held('running'), nap), 'Sleep wasn’t saved. Sleep is already in progress.')
  assert.equal(words(held('running')), 'An entry wasn’t saved. Another entry is already in progress.')
  const ways = (why: 'conflict' | 'running' | 'refused', about?: Entry, op?: Change['op'], by = 'Ash') => notSaved(held(why, undefined, op), about && seen(about), by).remedies.map((one) => one.name)
  assert.deepEqual(ways('conflict', wet), ['Keep Ash’s', 'Keep mine'])
  assert.deepEqual(ways('conflict', wet, 'edit', ''), ['Keep theirs', 'Keep mine'])
  assert.deepEqual(ways('running', nap), ['End the other sleep', 'Discard entry'])
  assert.deepEqual(ways('running', entry('bottle', now)), ['End the other feed', 'Discard entry'])
  assert.deepEqual(ways('refused', wet, 'edit'), ['Try again', 'Discard change'])
  // On Today nothing else says which one it is.
  assert.equal(notSaved(held('refused'), seen(wet), '', 'Lark', '2:20 pm').words, 'Lark’s wet diaper from 2:20 pm wasn’t saved. It’s only on this phone.')
  assert.equal(notSaved(held('conflict'), seen(wet), 'Ash', '', '2:20 pm').words, 'Ash also edited the wet diaper from 2:20 pm. Which version do you want to keep?')
})

const well: SyncState = {
  link: 'live', access: 'joined', you: null, claimed: true, records: 'fine', other: null, caughtUp: true, heardAt: now, timeQuality: 'synced',
  now: null, settings: null, told: null, zone: null,
}
const trouble = (change: Partial<SyncState>, storage: StorageState = 'kept', waiting = 0) => wrong({ ...well, ...change }, storage, now, us, waiting)

test('every state that keeps Clover or the phone from working has a full sentence, and no other does', () => {
  const access: Record<Access, boolean> = { unknown: false, joined: false, notJoined: true, removed: true, ended: true }
  const records: Record<Records, boolean> = { fine: false, full: true, damaged: true, notSaving: true, other: true, erasing: true }
  const link: Record<Link, boolean> = { connecting: false, live: false, polling: false, waking: true, away: true }
  const timeQuality: Record<TimeQuality, boolean> = { unknown: true, phone: false, clock: false, synced: false }
  const storage: Record<StorageState, boolean> = { kept: false, full: true, notAllowed: false, broken: false }
  const check = (one: ReturnType<typeof wrong>, expected: boolean, about: string) => {
    assert.equal(!!one, expected, about)
    if (!one) return
    assert.match(one.words, sentence, about)
    fine(one.words, about)
    for (const remedy of one.remedies) fine(remedy.name, about)
  }
  for (const [name, all] of Object.entries({ access, records, link, timeQuality })) {
    for (const [value, expected] of Object.entries(all)) check(trouble({ [name]: value }), expected, `${name} ${value}`)
  }
  for (const [value, expected] of Object.entries(storage)) check(trouble({}, value as StorageState), expected, `storage ${value}`)
  for (const other of ['erased', 'different', null] as const) check(trouble({ records: 'other', other }), true, `other ${other}`)
  for (const state of ['going', 'asking', 'paused'] as const) check(comingBack(state), true, `a restore that is ${state}`)
  check(trouble({ link: 'away', heardAt: null }), true, 'never heard from')
  const away = (waiting: number) => trouble({ link: 'away' }, 'kept', waiting)!.words
  assert.deepEqual([away(0), away(1), away(2)], [
    'The Clover box is offline. Last updated 3:00 pm.', 'The Clover box is offline. Last updated 3:00 pm. 1\u00a0entry is only on this phone.',
    'The Clover box is offline. Last updated 3:00 pm. 2\u00a0entries are only on this phone.',
  ])
  // A phone that keeps nothing is only in trouble while something waits.
  for (const [value, expected] of Object.entries({ kept: false, notAllowed: true, broken: true })) {
    for (const waiting of [1, 3]) check(trouble({ link: 'away', heardAt: null }, value as StorageState, waiting), true, `${value} with ${waiting} waiting`)
    check(trouble({}, value as StorageState, 1), expected, `${value} with one waiting`)
  }
})

test('the trouble that matters most is the one it says', () => {
  assert.equal(trouble({ access: 'removed', records: 'full', link: 'away' }, 'full')?.words, 'This phone was removed from Clover. New entries can’t be saved.')
  assert.equal(trouble({ records: 'full', link: 'away', timeQuality: 'unknown' })?.words, 'Clover box storage is full. New entries stay on this phone.')
  assert.equal(trouble({ link: 'away', heardAt: now - 46 * minute, timeQuality: 'unknown' })?.words, 'The Clover box is offline. Last updated 2:14 pm.')
  assert.equal(trouble({ link: 'away', heardAt: now - 26 * hour })?.words, 'The Clover box is offline. Last updated Mon 1:00 pm.')
})

// ---- The slot ----

test('the questions in the slot, and what someone did meanwhile', () => {
  const ask = (one: Entry, by = 'Ash', item = '') => sameQuestion(one, by, us, item)
  assert.equal(ask(entry('diaper', now, { what: 'wet' })), 'Logged twice? Ash also logged a wet diaper at 3:00 pm.')
  assert.equal(ask(entry('medicine', now, { name: 'Tylenol' }), ''), 'Logged twice? Someone also logged Tylenol at 3:00 pm.')
  assert.equal(ask(entry('custom', now), 'Ash', 'Walk'), 'Logged twice? Ash also logged Walk at 3:00 pm.')
  assert.equal(ask(entry('first', now)), 'Logged twice? Ash also logged a milestone at 3:00 pm.')
  assert.equal(ask(entry('tummy', now)), 'Logged twice? Ash also logged tummy time at 3:00 pm.')
  for (const kind of Object.keys(kinds) as Kind[]) {
    for (const words of [ask(entry(kind, now)), meanwhile(entry(kind, now), 'Ash', us)]) {
      assert.match(words, sentence)
      assert.doesNotMatch(words, twoArticles)
      fine(words)
    }
  }
  assert.equal(stillQuestion(running('left', 150), now), 'Still feeding? Started 2 h 30 min ago.')
  assert.equal(stillQuestion(entry('sleep', now - 15 * hour, {}, { running: true }), now), 'Still asleep? Started 15 h ago.')
  assert.equal(stillQuestion(entry('pump', now - 3 * day, {}, { running: true }), now), 'Still pumping?')
  assert.equal(meanwhile(entry('sleep', now), 'Ash', us), 'Ash logged a sleep at 3:00 pm')
  assert.equal(meanwhile(entry('bottle', now), 'Ash', us, '', 'Lark'), 'Ash logged a bottle for Lark at 3:00 pm')

  const going = { running: true } as const
  assert.deepEqual(goingOn(entry('pump', now - 12 * minute, {}, going), now), { name: 'Pumping', long: '12 min' })
  assert.deepEqual(goingOn(entry('custom', now - 65 * minute, {}, going), now, 'Walk'), { name: 'Walk', long: '1 h 5 min' })
  assert.deepEqual(goingOn(entry('bath', now, {}, going), now), { name: 'Bath', long: '1 min' })
  assert.equal(goingOn(entry('pump', now - 12 * minute, {}, going), now, '', '', true).long, '12 min, not synced')
})

// ---- Any log ----

type Field = (typeof kinds)[Kind]['fields'][string]

test('whatever was logged, no sentence has a hole in it or a length below zero', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const draw = random(seed)
    const chance = (of: number) => draw() < of
    const pick = <T>(all: readonly T[]) => all[Math.floor(draw() * all.length)]!
    const value = (field: Field): unknown => {
      switch (field.is) {
        case 'text': return pick(['Crib', ' Dr. Osei ', 'RSV', ' ', ''].filter((words) => words.length <= field.most))
        case 'number': return pick([0, 1, 37, round(draw() * field.most, field.decimals)])
        case 'choice': return pick(field.of)
        case 'flag': return chance(0.5)
        case 'person': return pick([1, 2, 7])
        case 'entry': return '5cc27a1f40d2be6a'
      }
      return undefined
    }
    // Half of them are near a clock change.
    const middle = pick([at('2026-03-08T07:00Z'), at('2026-11-01T06:00Z'), at('2026-03-29T01:00Z'), at('2026-10-25T01:00Z'), now, now + 7 * day])
    const then = Math.round(middle + draw() * 30 * hour)
    const local: Local = { ...pick([us, uk]), units: pick([american, metric]), twelve: chance(0.5) }
    const one = (kind: Kind): Entry => {
      const from = Math.round(then - (draw() ** 2 * 60 - 0.2) * hour)
      const to = from + Math.round(draw() * (kind === 'sleep' ? 5 : 1) * hour)
      const time = kinds[kind].shape !== 'alone' && kinds[kind].shape !== 'timed' ? {} : to > then ? { running: true } : chance(0.2) ? {} : { end: to }
      const d: Record<string, unknown> = {}
      for (const [name, field] of Object.entries(kinds[kind].fields)) if (field.is !== 'sides' && chance(0.6)) d[name] = value(field)
      if (kind === 'temperature' && 'value' in d) d.value = pick([36.6, 98.6])
      if (kind === 'breast' && Object.keys(time).length && chance(0.8)) {
        const turn = Math.round(from + draw() * (Math.min(to, then) - from))
        const side = pick(['left', 'right'] as const)
        const last = 'end' in time ? { end: to } : {}
        d.sides = turn > from && chance(0.5) ? [{ side, at: from, end: turn }, { side: side === 'left' ? 'right' : 'left', at: turn, ...last }] : [{ side, at: from, ...last }]
      }
      const made = entry(kind, from, d as never, { ...time, ...(chance(0.7) ? { by: pick([1, 2, 7]) } : {}) })
      assert.equal(wrongField(made), null, `${kind} with seed ${seed}`)
      return made
    }
    const all = Array.from({ length: Math.floor(draw() * 40) }, () =>
      one(chance(0.7) ? pick(['breast', 'bottle', 'tube', 'sleep', 'diaper'] as const) : pick(Object.keys(kinds) as Kind[])))
    const today = here(all, then, local)

    const sentences = [feedSentence(today), sleepSentence(today), ...Array.from({ length: 8 }, () => lookingBack(then - draw() * day, today))]
    const tiles = [diaperTile(today), sleepTile(today)]
    const buttons = waysToFeed.map((feeds) => feedSay(today, { feeds }))
    const dids: Did[] = ['diaper', 'bottle', 'started', 'switched', 'stopped', 'asleep', 'woke', 'other', 'changed']
    const receipts = all.flatMap((entry) => [
      ...dids.map((did) => receiptSay({ did, entry, save: pick(['waiting', 'saved', 'notSaved', undefined]), asleep: chance(0.5) }, local)),
      receiptSay({ did: 'other', entry, removed: true }, local),
    ])
    const words = [
      ...sentences.flatMap((say) => [say.lead, say.big, say.more, inWords(say.pieces)]),
      ...tiles.flatMap((tile) => [tile.name, tile.words, inWords(tile.pieces)]),
      ...buttons.flatMap(({ main, beside }) => [main, ...beside]).flatMap((button) => [button.name, button.small ?? '', button.why ?? '', button.line ?? '', button.full ?? '']),
      ...all.flatMap((entry) => [title(entry), details(entry, then, local)]),
      ...receipts.flatMap((say) => [say.title, say.small, ...say.fixes.flatMap((fix) => [fix.name, fix.label ?? ''])]),
    ]
    for (const line of words) fine(line, `“${line}” with seed ${seed}`)
    const never = [...sentences.map((say) => say.big), ...all.map((entry) => title(entry)), ...receipts.flatMap((say) => [say.title, say.small])]
    assert.ok(never.every(Boolean), `something is empty with seed ${seed}`)
    // The sentence, the tiles and the button never disagree.
    assert.ok(buttons.every((one) => one.running === (sentences[0]!.lead === 'Feeding')), `with seed ${seed}`)
    assert.equal(sleepTile(today).asleep, sentences[1]!.lead === 'Asleep', `with seed ${seed}`)
  }
})

test('any amount reads the same on the button, in the sentence and in the list', () => {
  for (let ml = 0; ml <= 400; ml += 0.7) {
    const one = entry('bottle', now - 60, { ml: round(ml, 1) })
    for (const local of [us, uk]) {
      const words = amount(one.d.ml, local)
      fine(words)
      assert.equal(words.split(' ')[1], showVolume(one.d.ml!, local.units).unit)
      assert.equal(feedSay(here([one], now, local), { feeds: 'bottle' }).main.small, words)
      assert.equal(feedSentence(here([one], now, local)).brief, `${words} bottle`)
      assert.equal(details(one, now, local), words)
    }
  }
})

test('a time and its "pm" stay in one line, wherever they stand', () => {
  assert.equal(whole('3 oz bottle at 11:40 pm, from Ash'), '3 oz bottle at 11:40\u00a0pm, from Ash')
  assert.deepEqual(whole(['Text, 8 am to 11 pm Eastern', null, 7, ['6 am']]), ['Text, 8\u00a0am to 11\u00a0pm Eastern', null, 7, ['6\u00a0am']])
  assert.equal(whole('2 amber lamps, 3 pmol'), '2 amber lamps, 3 pmol')
})
