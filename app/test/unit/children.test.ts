// More than one child: whom a phone looks at, whose an entry is, and whose buttons stand on Today
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Child, Entry } from '../../src/core/index.ts'
import { alike, canJoin, firstInView, isOpen, sideBeside, youngest } from '../../src/day/children.ts'
import { isDaily, isFamilys, logOf, type Log } from '../../src/day/log.ts'
import { american } from '../../src/core/units.ts'
import { posixZone } from '../../src/core/time.ts'
import { forAll, forOne, nameFor, of, together } from '../../src/words/children.ts'
import { newsWords } from '../../src/words/news.ts'
import { receiptSay, type Did } from '../../src/words/receipt.ts'
import { afterName, fedLine, feedKey, keyInFull, keyName, lately, onLine } from '../../src/words/shelf.ts'
import { goingOn, sameQuestion, sideQuestion, stillQuestion } from '../../src/words/slot.ts'
import { type BelowAct, diaperTile, feedSay, type Here, type Say, sleepTile, waitingFor } from '../../src/words/today.ts'
import type { Local } from '../../src/words/time.ts'

const now = Date.parse('2026-12-22T14:10-05:00') / 1000
const child = (number: number, born: string | null, more: Partial<Child> = {}): Child => ({ id: `${number}`, number, name: '', born, bornAt: null, due: null, mark: '', ...more })
const entry = (kind: string, more: Partial<Entry> = {}) => ({ id: `${kind}${JSON.stringify(more)}`, kind, at: now - 3600, zone: 0, rev: 1, d: {}, ...more }) as Entry

test('a phone starts with the youngest who is there', () => {
  const [wren, lark, ash] = [child(1, '2024-06-20'), child(2, '2026-12-11'), child(3, null, { due: '2027-02-01' })]
  assert.equal(youngest([wren, lark, ash]), lark)
  assert.equal(youngest([ash]), undefined) // Nobody has been born yet.
  assert.equal(youngest([child(1, '2026-12-01', { bornAt: 252 }), child(2, '2026-12-01', { bornAt: 266 })])!.number, 2)
  assert.equal(youngest([child(1, '2026-12-01'), child(2, '2026-12-01')])!.number, 2)
})

test('a shelf is open in the first year, and later for as long as somebody writes things down', () => {
  const open = (born: string | null, ...entries: Entry[]) => isOpen(child(1, born), logOf(entries, 1), now)
  assert.equal(open('2026-12-11'), true)
  assert.equal(open('2025-12-23'), true)
  assert.equal(open('2024-06-20'), false)
  assert.equal(open(null), false)
  assert.equal(open('2024-06-20', entry('sleep', { at: now - 80 * 3600, end: now - 70 * 3600 })), true) // It ended less than three days ago.
  assert.equal(open('2024-06-20', entry('sleep', { at: now - 5 * 86400, running: true })), true)
  assert.equal(open('2024-06-20', entry('diaper', { at: now - 73 * 3600 })), false)
  assert.equal(open('2024-06-20', entry('bath')), false) // A bath needs no button on Today.
})

test('two can be taken for each other when they were born within a month', () => {
  const [wren, lark, jay] = [child(1, '2026-12-01'), child(2, '2027-01-01'), child(3, '2027-02-03')]
  assert.deepEqual([wren, lark, jay].map((one) => alike(one, [wren, lark, jay])), [true, true, false])
  assert.equal(alike(wren, [wren]), false)
  assert.equal(alike(wren, [wren, child(2, null)]), false)
})

// Clover sends what's about the first child without naming them. On the other's page for the doctor, it was read as theirs.
test('milk for later is everybody’s, and what names no child is about the first', () => {
  const [pump, note, hers, crying, both] = [entry('pump'), entry('note'), entry('note', { child: [2] }), entry('custom'), entry('note', { child: [1, 2] })]
  assert.deepEqual([pump, note, hers, crying, both].map(isFamilys), [true, false, false, false, false])
  assert.deepEqual([1, 2].map((number) => [pump, note, hers, crying, both].map((one) => isDaily(one, number))), [[true, true, false, true, true], [true, false, true, false, true]])
  assert.equal(isDaily(entry('bath', { child: [1, 2] }), 2), true)
  assert.equal(isDaily(entry('pump', { removed: true }), 1), false)
})

test('names stand together as somebody would say them', () => {
  assert.equal(together([]), '')
  assert.equal(together(['Wren']), 'Wren')
  assert.equal(together(['Wren', 'Lark']), 'Wren and Lark')
  assert.equal(together(['Wren', 'Lark', 'Jay']), 'Wren, Lark and Jay')
  assert.deepEqual([nameFor(child(2, null)), nameFor(child(2, null, { name: 'Lark' })), of('Wren')], ['Baby 2', 'Lark', 'Wren’s'])
  assert.deepEqual([forAll(['Wren', 'Lark']), forAll(['Wren', 'Lark', 'Jo'])], ['Wren and Lark', 'All 3'])
})

test('while a family waits, a phone is about the one they wait for, unless there is a baby', () => {
  const [wren, lark, next] = [child(1, '2024-06-20'), child(2, '2026-12-11'), child(3, null, { due: '2027-02-01' })]
  assert.equal(firstInView([wren, next], now), next)
  assert.equal(firstInView([wren, lark, next], now), lark)
  assert.equal(firstInView([wren], now), wren)
  assert.equal(firstInView([next], now), next)
  assert.equal(firstInView([], now), undefined)
  // Until Clover has numbered somebody new, nothing can be written down for them.
  assert.equal(firstInView([wren, child(0, '2026-12-22')], now), wren)
  assert.equal(firstInView([child(0, '2026-12-22')], now)!.number, 0)
})

const minutes = (many: number) => now - many * 60
const breast = (side: 'left' | 'right', from: number, to?: number, child = 1) =>
  entry('breast', { child: [child], at: minutes(from), ...(to === undefined ? { running: true } : { end: minutes(to) }), d: { sides: [{ side, at: minutes(from), ...(to === undefined ? {} : { end: minutes(to) }) }] } })
const logs = (...entries: Entry[]): Log => logOf(entries, 1)

test('while one of them feeds, the other one is offered the free side', () => {
  assert.equal(sideBeside([logs(breast('left', 10))], now), 'right')
  assert.equal(sideBeside([logs(breast('right', 40, 20))], now), 'left') // And for an hour after
  assert.equal(sideBeside([logs(breast('right', 100, 61))], now), undefined)
  assert.equal(sideBeside([logs(entry('bottle', { at: minutes(5) }))], now), undefined)
  assert.equal(sideBeside([logs()], now), undefined)
  // With one on each side, a third has to wait anyway.
  assert.equal(sideBeside([logs(breast('left', 10)), logs(breast('right', 5))], now), undefined)
  const both = entry('breast', { at: minutes(40), end: minutes(10), d: { sides: [{ side: 'left', at: minutes(40), end: minutes(20) }, { side: 'right', at: minutes(20), end: minutes(10) }] } })
  assert.equal(sideBeside([logs(both)], now), undefined) // Both sides are empty then.
})

test('“Lark too” is only offered for what Lark could have had, and hasn’t', () => {
  const can = (did: Did, one: Entry, ...had: Entry[]) => canJoin(did, one, logs(...had), now)
  assert.equal(can('started', breast('left', 0)), true)
  assert.equal(can('started', breast('left', 0), breast('right', 3)), false)
  assert.equal(can('bottle', entry('bottle', { at: now }), entry('bottle', { at: minutes(20) })), false)
  assert.equal(can('diaper', entry('diaper', { at: now })), true)
  assert.equal(can('diaper', entry('diaper', { at: now }), entry('diaper', { at: minutes(5) })), false)
  assert.equal(can('asleep', entry('sleep', { at: now, running: true }), entry('sleep', { at: minutes(30), running: true })), false)
  assert.equal(can('woke', entry('sleep', { at: minutes(60), end: now })), false)
  assert.equal(can('woke', entry('sleep', { at: minutes(60), end: now }), entry('sleep', { at: minutes(50), running: true })), true)
  assert.equal(can('stopped', breast('left', 20, 0), breast('right', 20)), true)
  assert.equal(can('stopped', entry('pump', { at: minutes(20), end: now }), breast('right', 20)), false)
  // Written down later
  assert.equal(can('other', entry('sleep', { at: minutes(200), end: minutes(100) })), true)
  assert.equal(can('other', entry('sleep', { at: minutes(200), end: minutes(100) }), entry('sleep', { at: minutes(120), end: minutes(20) })), false)
  assert.equal(can('other', breast('left', 60, 40)), true)
  // What they do together, or what's true for both
  for (const kind of ['bath', 'tummy', 'note']) {
    assert.equal(can('other', entry(kind, { at: now })), true, kind)
    assert.equal(can('other', entry(kind, { at: now }), entry(kind, { at: minutes(5) })), false, kind)
  }
  const walk = (more: object = {}, what = 'walk') => entry('custom', { at: now, running: true, d: { what }, ...more })
  assert.equal(can('other', walk()), true)
  assert.equal(can('other', walk(), walk({ at: minutes(90) })), false)
  assert.equal(can('other', walk(), walk({}, 'crying')), true)
  assert.equal(can('stopped', walk({ at: minutes(20), end: now, running: undefined }), walk({ at: minutes(20) })), true)
  assert.equal(can('stopped', walk({ at: minutes(20), end: now, running: undefined })), false)
  assert.equal(can('other', walk({ d: { what: 'milliliters', value: 5 } })), false)
  for (const kind of ['medicine', 'temperature', 'growth']) assert.equal(can('other', entry(kind, { at: now })), false)
})

// ---- What stands there ----

const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const here = (...entries: Entry[]): Here => ({ log: logs(...entries), now, local: us, me: 1, nameOf: () => 'Robin' })
const say = (did: Did, one: Entry, more: object = {}) => receiptSay({ did, entry: one, name: 'Wren', ...more }, us)
const fixes = (did: Did, one: Entry, more: object = {}) => say(did, one, more).fixes.map((fix) => fix.name.replaceAll('\u00a0', ' '))

test('every receipt says whose it is', () => {
  assert.equal(say('started', breast('left', 0)).title, 'Wren: Breastfeed started')
  assert.equal(say('diaper', entry('diaper', { d: { what: 'wet' } })).title, 'Wren: Wet diaper')
  assert.equal(say('bottle', entry('bottle', { d: { ml: 88.72 } })).title, 'Wren: 3 oz bottle')
  assert.equal(say('asleep', entry('sleep', { at: now, running: true })).title, 'Wren: Sleep started')
  assert.equal(say('woke', entry('sleep', { at: minutes(45), end: now })).title, 'Wren: Slept 45 min')
  assert.equal(say('stopped', breast('left', 20, 0)).title, 'Wren: Breastfed for 20 min')
  assert.equal(say('other', entry('bath')).title, 'Wren: Bath')
  assert.match(say('diaper', entry('diaper', { d: { what: 'wet' } }), { removed: true }).title, /^Wren: Wet diaper deleted$/)
  // With one child there's no name anywhere.
  assert.equal(receiptSay({ did: 'started', entry: breast('left', 0) }, us).title, 'Breastfeed started')
})

test('on a shelf, the receipt first offers what the shelf has no button for', () => {
  assert.deepEqual(fixes('started', breast('left', 0), { onShelf: true, too: 'Lark' }), ['Right', 'Bottle', 'Same for Lark', 'Undo'])
  assert.deepEqual(fixes('started', breast('right', 0), { onShelf: true }), ['Left', 'Bottle', 'Undo'])
  assert.deepEqual(fixes('diaper', entry('diaper', { d: { what: 'wet' } }), { onShelf: true, too: 'Lark' }), ['Also dirty', 'Same for Lark', 'Undo'])
  // A name that's too long for a small phone has a short form, and whoever hears it gets the name.
  const also = (too: string) => say('diaper', entry('diaper', { d: { what: 'both' } }), { too }).fixes[0]!
  assert.deepEqual([also('Maxwell').name, also('Maxwell').tiny, also('Maxwell').label], ['Same\u00a0for Maxwell', undefined, 'Same for Maxwell'])
  assert.deepEqual([also('Nightingale').name, also('Nightingale').tiny, also('Nightingale').label], ['Same\u00a0for Nightingale', 'Same\u00a0for both', 'Same for Nightingale'])
})

test('a key says what it does and whose it is, and beside the name stands how long ago they were fed', () => {
  const key = (feeds: 'breast' | 'bottle' | 'tube', ...entries: Entry[]) => {
    const { before, name, after, small } = feedKey('Wren', feedSay(here(...entries), { feeds }, 'right'), here(...entries))
    return `${before}[${name}]${after} (${small}) ${fedLine(here(...entries))}`
  }
  assert.equal(key('breast', breast('left', 95, 75)), 'Wren: [Breastfeed] (Start right side) fed 1 h 35 min ago')
  assert.equal(key('breast', breast('left', 31, 1)), 'Wren: [Breastfeed] (Start right side) feed started 31 min ago') // It ended just now.
  assert.equal(key('breast', breast('left', 0.4, 0)), 'Wren: [Breastfeed] (Start right side) fed just now')
  assert.equal(key('breast', breast('left', 12)), 'Wren: [End feed] (Left side) feeding 12 min')
  assert.equal(key('breast'), 'Wren: [Breastfeed] (Start right side) ')
  const milk = (kind: 'bottle' | 'tube', ml?: number) => entry(kind, { at: minutes(70), d: { what: 'formula', ...(ml && { ml }) } })
  assert.equal(key('bottle', milk('bottle', 90)), 'Wren: [Log bottle] (3 oz) fed 1 h 10 min ago')
  assert.equal(key('bottle', milk('bottle')), 'Wren: [Log bottle] () fed 1 h 10 min ago')
  assert.equal(key('tube', milk('tube', 45)), 'Wren: [Log tube] feed (1½ oz) fed 1 h 10 min ago')
})

test('a shelf says the diaper and the sleep in one breath', () => {
  const words = (...entries: Entry[]) => [diaperTile(here(...entries)), sleepTile(here(...entries))].map(lately).join(', ')
  assert.equal(words(entry('diaper', { at: minutes(55) }), entry('sleep', { at: minutes(200), end: minutes(86) })), 'diaper 55 min, awake 1 h 26 min')
  assert.equal(words(entry('diaper', { at: now }), entry('sleep', { at: minutes(27), running: true })), 'diaper just now, asleep 27 min')
})

test('a button on a shelf names what it logs, and says for whom to somebody who can’t see it', () => {
  const said = (act: BelowAct, thing: string) => `${keyName(act, thing)}: ${keyInFull('Wren', act, thing)}`
  assert.deepEqual([said('wet', 'Diaper'), said('asleep', 'Awake'), said('awake', 'Sleep')], ['Wet: Wren, wet diaper', 'Start sleep: Wren, start sleep', 'End sleep: Wren, end sleep'])
  assert.deepEqual([said('add', 'Medicine'), said('stop', 'Tummy time')], ['Medicine: Wren, add medicine', 'End: Wren, end tummy time'])
})

test('an older one’s line says how old they are, and that they’re ill as long as it matters', () => {
  const line = (one: Child, ...entries: Entry[]) => onLine(one, logs(...entries), now, us)
  const wren = child(1, '2024-06-20', { name: 'Wren' })
  assert.equal(line(wren), '2 years')
  assert.equal(onLine(wren, logs(), now, us, true), '', 'and no age while Clover is paused')
  assert.equal(line(wren, entry('bath', { at: minutes(30) })), '2 years')
  assert.match(line(wren, entry('temperature', { at: minutes(30), d: { value: 101.2, unit: 'F' } })), /101\.2.*30 min ago/)
  assert.equal(line(wren, entry('temperature', { at: minutes(25 * 60), d: { value: 101.2, unit: 'F' } })), '2 years')
  assert.equal(line(child(2, null, { due: '2027-01-03' })), 'due January 3')
  assert.equal(line(child(2, null)), 'not born yet')
})

test('over the picture, the name begins the sentence', () => {
  const after = (lead: string) => `Wren${afterName({ lead } as Say)}`
  assert.deepEqual([after('Fed'), after('Last feed started'), after('Fed last night at'), after('')], ['Wren: fed', 'Wren: last feed started', 'Wren: fed last night at', 'Wren'])
})

test('every question says whom it means', () => {
  assert.equal(sideQuestion('Wren'), 'Choose a side to start for Wren')
  assert.equal(sideQuestion(''), 'Choose a side to start')
  const asleep = entry('sleep', { at: minutes(200), running: true })
  assert.match(stillQuestion(asleep, now, 'Wren'), /^Is Wren still asleep\?/)
  assert.match(stillQuestion(asleep, now, 'Wren and Lark'), /^Are Wren and Lark still asleep\?/)
  assert.match(stillQuestion(asleep, now), /^Still asleep\?/)
  assert.match(sameQuestion(entry('diaper', { at: minutes(5) }), 'Ash', us, '', 'Lark'), /^Logged twice\? Ash also logged a diaper for Lark at 2:05 pm\.$/)
  assert.deepEqual(goingOn(entry('tummy', { at: minutes(5), running: true }), now, '', 'Lark'), { name: 'Tummy time', long: 'Lark, 5 min' })
})

test('what happened meanwhile says whom it happened to', () => {
  const words = (is: string, more: object, whose = '') => newsWords({ id: '', is, ...more } as never, { nameOf: () => 'Ash', baby: 'Wren', whose: () => whose, now, local: us, both: 'Wren and Lark' }).words
  assert.match(words('latest', { entry: entry('diaper') }, 'Lark'), /^Ash logged a diaper for Lark at /)
  assert.match(words('latest', { entry: entry('sleep') }, 'Wren and Lark'), /^Ash logged a sleep for Wren and Lark at /)
  assert.match(words('latest', { entry: entry('bath') }, 'Lark'), /^Ash logged a bath for Lark at /)
  assert.match(words('latest', { entry: entry('bath') }), /^Ash logged a bath at /)
  assert.match(words('month', { months: 2 }), /^Wren and Lark are 2 months old today$/)
})

test('before the birth it says when they are due', () => {
  assert.equal(waitingFor('2027-01-14', us).big, 'Due Jan\u00a014')
  assert.equal(waitingFor(undefined, us).big, 'Not born yet')
  assert.equal(forOne('Medicine', 'Wren'), 'Medicine for Wren')
  assert.equal(forOne('Medicine', ''), 'Medicine')
})
