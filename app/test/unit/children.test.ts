// More than one child: whom a phone looks at, whose an entry is, and whose buttons stand on Today
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Child, Entry } from '../../src/core/index.ts'
import { alike, isOpen, youngest } from '../../src/day/children.ts'
import { isDaily, isFamilys, logOf } from '../../src/day/log.ts'
import { forAll, nameFor, of, together } from '../../src/words/children.ts'

const now = Date.parse('2026-12-22T14:10Z') / 1000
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

test('milk for later is everybody’s, and so is what names no child', () => {
  const [pump, note, hers, feed] = [entry('pump'), entry('note'), entry('note', { child: [2] }), entry('breast')]
  assert.deepEqual([pump, note, hers, feed].map(isFamilys), [true, true, false, false])
  assert.deepEqual([1, 2].map((number) => [pump, note, hers, feed].map((one) => isDaily(one, number))), [[true, true, false, true], [true, true, true, false]])
  assert.equal(isDaily(entry('bath', { child: [1, 2] }), 2), true)
  assert.equal(isDaily(entry('pump', { removed: true }), 1), false)
})

test('names stand together as somebody would say them', () => {
  assert.equal(together([]), '')
  assert.equal(together(['Wren']), 'Wren')
  assert.equal(together(['Wren', 'Lark']), 'Wren and Lark')
  assert.equal(together(['Wren', 'Lark', 'Jay']), 'Wren, Lark and Jay')
  assert.deepEqual([nameFor(child(2, null)), nameFor(child(2, null, { name: 'Lark' })), of('Wren')], ['Baby 2', 'Lark', 'Wren’s'])
  assert.deepEqual([forAll(2), forAll(3)], ['Both', 'All of them'])
})
