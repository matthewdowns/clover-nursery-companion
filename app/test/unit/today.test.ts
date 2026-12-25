// What Today and the forms behind its buttons say, and that a phone with another look gets the one there is
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { posixZone } from '../../src/core/time.ts'
import type { Entry, Kind } from '../../src/core/types.ts'
import { american } from '../../src/core/units.ts'
import { logOf, timed } from '../../src/day/log.ts'
import { diaperTold, feedTold, fedShort, rowSay, savedSay, saveSay, sleepTold, unsynced } from '../../src/words/log.ts'
import type { Did } from '../../src/words/receipt.ts'
import type { Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const local: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const now = at('2026-12-22T14:20-05:00')
const minute = 60
let made = 0
const entry = (kind: Kind, ago: number, d: object = {}, more: object = {}) => ({ id: `${++made}`, kind, at: now - ago * minute, d, rev: 1, by: 1, ...more }) as unknown as Entry
const here = (...entries: Entry[]) => ({ log: logOf(entries, 1), now, local })

test('the flower says how long ago the last feed was, and what it was', () => {
  assert.deepEqual(feedTold(here()), { lead: '', time: 'No feeds yet', more: '' })
  assert.deepEqual(feedTold(here(entry('bottle', 77, { ml: 88.7 }))), { lead: 'Last feed', time: '1 h 17 min ago', more: 'Bottle, 3\u00a0oz, 1:03 pm' })
  const breast = entry('breast', 60, { sides: [{ side: 'left', at: now - 60 * minute, end: now - 50 * minute }] }, { end: now - 50 * minute })
  assert.deepEqual(feedTold(here(breast)), { lead: 'Last feed started', time: '1 h ago', more: 'Breast, left side, 1:20 pm' })
  const running = entry('breast', 12, { sides: [{ side: 'left', at: now - 12 * minute, end: now - 5 * minute }, { side: 'right', at: now - 5 * minute }] }, { running: true })
  assert.deepEqual(feedTold(here(running)), { lead: 'Breastfeeding now', time: '12 min', more: 'Right side, since 2:15 pm' })
  assert.deepEqual([fedShort(here()), fedShort(here(breast)), fedShort(here(running))], ['No feeds yet', 'Fed 1 h ago', 'Feeding now'])
  assert.deepEqual(feedTold(here(entry('bottle', 2 * 1440, { ml: 88.7 }))), { lead: 'Last feed', time: 'Sun 2:20 pm', more: 'Bottle, 3\u00a0oz' }) // The day, once it's another one
})

test('the cards say what was last, or that there’s nothing yet', () => {
  assert.equal(diaperTold(here()).time, 'No diapers yet')
  assert.equal(sleepTold(here()).time, 'No sleep yet')
  assert.deepEqual(diaperTold(here(entry('diaper', 52, { what: 'wet' }))), { lead: 'Last diaper', time: '52 min ago', more: 'Wet, 1:28 pm' })
  assert.deepEqual(sleepTold(here(entry('sleep', 90, {}, { end: now - 30 * minute }))), { lead: 'Last sleep ended', time: '30 min ago', more: '1:50 pm' })
  assert.deepEqual(sleepTold(here(entry('sleep', 20, {}, { running: true }))), { lead: 'Sleeping now', time: '20 min', more: 'Since 2:00 pm' })
})

test('a row has what, when and who', () => {
  assert.deepEqual(rowSay(entry('sleep', 90, {}, { end: now - 30 * minute }), now, local, '', 'Ash'), { title: 'Sleep, 1 h', small: '12:50 to 1:50 pm, Ash' })
  assert.deepEqual(rowSay(entry('pump', 5, {}, { running: true }), now, local), { title: 'Pumping now', small: 'Since 2:15 pm' })
})

test('Save says what it saves, and for whom', () => {
  const sides = [{ side: 'left' }]
  assert.deepEqual([
    saveSay(entry('bottle', 0), []), saveSay(entry('bottle', 0), ['Wren']), saveSay(entry('diaper', 0, { what: 'both' }), ['Wren', 'Lark']),
    saveSay(entry('breast', 0, { sides }, { running: true }), []), saveSay(entry('breast', 0, { sides }), ['Lark']), saveSay(entry('sleep', 0, {}, { running: true }), []), saveSay(entry('sleep', 0), []),
  ], ['Save bottle', 'Save bottle for Wren', 'Save wet and dirty diaper for Wren and Lark', 'Start feed on left side', 'Save feed for Lark', 'Start sleep', 'Save sleep'])
})

test('a message says “saved” only once Clover has the entry', () => {
  const say = (did: Did, one: Entry, save?: 'saved' | 'waiting' | 'notSaved', name = '') => savedSay({ did, entry: one, save, name, itemName: '', edited: false }, now, local)
  const bottle = entry('bottle', 0, { ml: 88.7 })
  assert.deepEqual(say('bottle', bottle, 'saved'), { words: 'Bottle saved, 3 oz' })
  assert.deepEqual(say('bottle', bottle, 'saved', 'Wren'), { words: 'Bottle for Wren saved, 3 oz' })
  assert.deepEqual(say('bottle', bottle), { words: 'Bottle, 3 oz' })
  assert.deepEqual(say('bottle', bottle, 'waiting'), { words: 'Bottle, 3 oz', small: 'Not synced. It’s only on this phone.' })
  assert.deepEqual(say('diaper', entry('diaper', 0, { what: 'wet' }), 'notSaved'), { words: 'Wet diaper', small: 'Not saved' })
  assert.deepEqual(say('diaper', entry('diaper', 30, { what: 'wet' }), 'saved'), { words: 'Wet diaper saved, 1:50 pm' })
  assert.deepEqual(say('stopped', entry('breast', 14, {}, { end: now }), 'saved'), { words: 'Feed ended, 14 min' })
  assert.deepEqual([unsynced(1), unsynced(2)], ['1\u00a0entry isn’t synced. It’s only on this phone.', '2\u00a0entries aren’t synced. They’re only on this phone.'])
})

test('a feed on both sides shares its time between them', () => {
  const one = timed(entry('breast', 0, { sides: [{ side: 'left' }, { side: 'right' }] }), now - 20 * minute, now)
  assert.deepEqual(one.d, { sides: [{ side: 'left', at: now - 20 * minute, end: now - 10 * minute }, { side: 'right', at: now - 10 * minute, end: now }] })
})

test('a phone that chose another look before has the one there is, and keeps its other choices', async () => {
  Object.assign(globalThis, { localStorage: { getItem: () => '{"look":"blocks","hand":"left","clock":"24"}', setItem: () => {} } })
  const { choices, choose } = await import('../../src/ui/choices.ts')
  assert.deepEqual([choices.value.look, choices.value.hand, choices.value.clock], ['bloom', 'left', '24'])
  choose({ look: 'hills', text: 'larger' })
  assert.deepEqual([choices.value.look, choices.value.text], ['bloom', 'larger'])
})
