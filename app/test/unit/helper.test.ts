// The helper's page: the family's cards, the numbers, doses, and how it says goodbye.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Child } from '../../src/core/shared.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { over } from '../../src/words/join.ts'
import { about, callWords, cardsFor, doesTo, doseWords, helper, inOwn, notesFrom, openUntil, saveWords, tellsSleep } from '../../src/words/helper.ts'
import type { Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour, day] = [60, 3600, 86400]
const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00')

const odd = /undefined|NaN|null|Infinity|\[object|  |^\s|\s$|,\s*,|\s,|-\d|!|\b(should|missed|overdue|too (long|much|little)|still hasn|next|soon|due|about time)\b/i
const fine = (words: string) => assert.doesNotMatch(words, odd, words)

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: when, zone: 0, rev: 1, d, ...more }) as unknown as Entry<K>

test('the note about sleep comes first, and without one the page has its own', () => {
  const [bottles, nap, bath] = [{ title: 'Bottles', text: 'Warm water.' }, { title: 'Naps and bedtime', text: 'Song, then the fan.' }, { title: 'Bath', text: 'Not today.' }]
  assert.deepEqual(cardsFor([bottles, nap, bath]), [nap, bottles, bath])
  for (const title of ['Sleeping', 'Bedtime', 'Going to bed', 'How they fall asleep']) assert.ok(tellsSleep([bottles, { title, text: '' }]), title)
  for (const title of ['Nappies', 'Bedding', 'Snaps and buttons']) assert.ok(!tellsSleep([{ title, text: '' }]), title)
  assert.deepEqual([notesFrom(['Robin', 'Ash']), notesFrom([])], ['Notes from Robin and Ash', 'Care notes'])
})

test('what they logged says whose it is first, and since when it goes on', () => {
  const said = (one: Entry, whose = '', item?: { name: string }) => inOwn(one, now, us, item, whose).filter(Boolean).join(', ')
  assert.equal(said(entry('sleep', now - 48 * minute, {}, { running: true })), 'Asleep since 2:12 pm')
  assert.equal(said(entry('diaper', now, { what: 'both', size: 'large', colour: 'yellow' }), 'Lark'), 'Lark: wet and dirty diaper, a lot, yellow')
  assert.equal(said(entry('tummy', now - hour, {}, { end: now - 50 * minute })), 'Tummy time, 10 min')
  assert.equal(said(entry('custom', now, { what: 'x' }, { running: true }), 'Wren', { name: 'Walk' }), 'Wren: Walk since 3:00 pm')
  assert.equal(said(entry('note', now, {}, { note: 'Wren feels hot' })), 'Note')
})

test('who the baby is, in one sentence for a doctor', () => {
  const child = (born: string, name = 'Wren'): Child => ({ number: 1, name, born }) as Child
  const words = (born: string, local = us, name = 'Wren') => about(child(born, name), now, local).replaceAll('\u00a0', ' ')
  assert.equal(words('2026-10-05'), 'Wren is 11 weeks old, born on October 5, 2026')
  assert.equal(words('2026-10-05', uk, ''), 'Baby is 11 weeks old, born on 5 October 2026')
  assert.equal(words('2026-12-22'), 'Wren was born today, December 22, 2026')
  assert.equal(about({ ...child('2026-10-05'), due: '2026-11-02' }, now, us).replaceAll('\u00a0', ' '), 'Wren is 11 weeks old (7 weeks corrected), born on October 5, 2026')
  for (let days = 0; days < 900; days += 7) fine(words(new Date((now - days * day) * 1000).toISOString().slice(0, 10)))
  assert.equal(words(''), '')
})

test('a dose says what, how long ago and when, or that nobody is sure', () => {
  const dose = (more: Partial<Entry> = {}) => entry('medicine', now - 190 * minute, { name: 'Infant acetaminophen', amount: '2.5 ml' }, more)
  assert.deepEqual(doseWords(dose(), now, us), { what: 'Infant acetaminophen, 2.5 ml', when: '3 h 10 min ago, at 11:50 am' })
  assert.equal(doseWords(dose({ timeQuality: 'unknown' }), now, us).when, 'Time unknown')
  assert.equal(doseWords(entry('medicine', now, {}), now, us).what, 'Medicine')
  assert.match(doseWords(entry('medicine', now - day - minute, {}), now, us).when, /^Mon\s2:59\spm$/) // Never "Just now"
})

test('when a helper\u2019s time was over, with the day only if it was another one', () => {
  assert.equal(over(now - 60 * minute, now, us), 'Your access to Clover ended at 2:00 pm')
  assert.match(over(now - 3 * day, now, us), /^Your access to Clover ended on \w+ \d+ at 3:00 pm$/)
  for (const ends of [null, undefined, now + day]) assert.equal(over(ends, now, us), 'Your access to Clover has ended')
})

test('the page says when access ends in its last half hour', () => {
  assert.equal(openUntil(now + 25 * minute, now, us, true), 'You can use this app until 3:25 pm today. After that, these notes, the phone numbers and “When to call the doctor” stay on this phone for 24\u00a0hours.')
  assert.equal(openUntil(now + 25 * minute, now, us), 'You can use this app until 3:25 pm today. After that, the phone numbers and “When to call the doctor” stay on this phone for 24\u00a0hours.')
  assert.equal(openUntil(now + 3 * hour, now, us), 'You can use this app until 6:00 pm today')
  assert.match(openUntil(now + 4 * day, now, us), /until Sat\w* 3:00 pm$/)
})

test('what a tap does stands at the end of its row', () => {
  assert.deepEqual([doesTo('Start tummy time'), doesTo('End tummy time'), doesTo('Log bath')], [['Start', 'Tummy time'], ['End', 'Tummy time'], ['Log', 'Bath']])
})

test('nothing on the page is loud', () => {
  for (const words of [...Object.values(helper), ...Object.values(saveWords), callWords('Robin')]) fine(words)
})
