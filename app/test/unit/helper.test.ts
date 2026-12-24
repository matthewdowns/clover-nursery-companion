// The helper's page: the three facts, the family's cards, the numbers, doses, and how it says goodbye.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kinds } from '../../src/core/kinds.ts'
import type { Child } from '../../src/core/shared.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { logOf } from '../../src/day/log.ts'
import { random } from '../../src/look/day.ts'
import { over } from '../../src/words/join.ts'
import { about, callWords, cardsFor, closing, doseWords, factsOf, helper, inOwn, notesFrom, openUntil, saveWords, tellsSleep, type Fact } from '../../src/words/helper.ts'
import type { Local } from '../../src/words/time.ts'
import type { Here } from '../../src/words/today.ts'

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
const here = (entries: Entry[], local = us): Here => ({ log: logOf(entries, 1), now, local, me: 3, nameOf: () => '' })
const without = (...can: Kind[]): ReadonlySet<Kind> => new Set((Object.keys(kinds) as Kind[]).filter((one) => !can.includes(one)))
const all = without('breast', 'bottle', 'tube', 'diaper', 'sleep')
const said = ({ lead, big, at: time, more }: Fact) => [lead, big, time, more]

test('three facts: fed, changed, and asleep or awake since when', () => {
  const log = [
    entry('bottle', now - 80 * minute, { ml: 90, contents: 'milk' }), entry('diaper', now - 40 * minute, { what: 'both' }),
    entry('sleep', now - 3 * hour, {}, { end: now - 95 * minute }),
  ]
  assert.deepEqual(factsOf(here(log), all).map(said), [
    ['Fed', '1 h 20 min ago', '1:40 pm', '3 oz bottle'], ['Diaper, wet and dirty', '40 min ago', '2:20 pm', ''], ['Awake', '1 h 35 min', 'since 1:25 pm', ''],
  ])
  const asleep = factsOf(here([...log, entry('sleep', now - 12 * minute, {}, { running: true })]), all)[2]!
  assert.deepEqual(said(asleep), ['Asleep', '12 min', 'since 2:48 pm', ''])
})

test('a feed that nobody stopped is one that was, after two hours', () => {
  const feed = (began: number) => said(factsOf(here([entry('breast', now - began, { sides: [{ side: 'left', at: now - began }] }, { running: true })]), all)[0]!)
  assert.deepEqual(feed(119 * minute).slice(0, 3), ['Feeding', '1 h 59 min', 'since 1:01 pm'])
  assert.deepEqual(feed(198 * minute).slice(0, 3), ['Fed', '3 h 18 min ago', '11:42 am'])
})

test('what just happened is now, and a feed that runs says since when', () => {
  const facts = factsOf(here([
    entry('breast', now - 10 * minute, { sides: [{ side: 'left', at: now - 10 * minute }] }, { running: true }), entry('diaper', now - 5, { what: 'wet' }),
    entry('sleep', now - 20, {}, { running: true }),
  ]), all)
  assert.deepEqual(facts.map(({ lead, pieces, at: time }) => [lead, pieces[0]!.n, time]), [['Feeding', '10', 'since 2:50 pm'], ['Diaper, wet', 'Just now', '2:59 pm'], ['Asleep', 'Just now', 'since 2:59 pm']])
  assert.ok(facts.every((one) => !one.pieces.some(({ n }) => n === '0')))
})

test('after a day there’s a day in place of the hours, and the time isn’t said twice', () => {
  const log = [entry('bottle', now - 30 * hour, { ml: 60 }), entry('diaper', now - 26 * hour, { what: 'dirty' })]
  for (const one of factsOf(here(log), all).slice(0, 2)) {
    assert.equal(one.time, true)
    assert.equal(one.ago, false)
    assert.equal(one.at, '')
    assert.match(one.big, /Mon|Yesterday/i)
  }
})

test('nothing yet has its own words, and what nobody logged and this helper can’t log isn’t there', () => {
  assert.deepEqual(factsOf(here([]), all).map(said), [['Fed', 'No entries', '', ''], ['Diaper', 'No entries', '', ''], ['Sleep', 'No entries', '', '']])
  assert.deepEqual(factsOf(here([]), without('diaper')).map((one) => one.is), ['changed'])
  assert.deepEqual(factsOf(here([entry('bottle', now - hour, {})]), without('diaper')).map((one) => one.is), ['fed', 'changed'])
  assert.deepEqual(factsOf(here([]), without('tube')).map((one) => one.is), ['fed'])
})

test('no day makes a fact that reads oddly', () => {
  const pick = random(7)
  const some = <T>(list: readonly T[]) => list[Math.floor(pick() * list.length)]!
  for (let i = 0; i < 400; i++) {
    const log = Array.from({ length: Math.floor(pick() * 7) }, () => {
      const when = now - Math.floor(pick() ** 3 * 9 * day)
      const end = when + Math.floor(pick() * 2 * hour)
      const span = end > now ? { running: true } : { end }
      switch (some(['breast', 'bottle', 'tube', 'diaper', 'sleep'] as const)) {
        case 'breast': return entry('breast', when, pick() < 0.3 ? {} : { sides: [{ side: some(['left', 'right']), at: when, ...(end > now ? {} : { end }) }] }, span)
        case 'bottle': return entry('bottle', when, pick() < 0.3 ? {} : { ml: Math.round(pick() * 200) })
        case 'tube': return entry('tube', when, { ml: 45 })
        case 'diaper': return entry('diaper', when, pick() < 0.3 ? {} : { what: some(['wet', 'dirty', 'both', 'unknown']) })
        case 'sleep': return entry('sleep', when, {}, span)
      }
    })
    for (const local of [us, uk]) {
      const facts = factsOf(here(log, local), all)
      assert.deepEqual(facts.map((one) => one.is), ['fed', 'changed', 'slept'])
      for (const one of facts) {
        for (const words of said(one)) fine(words)
        fine([one.lead, one.at, one.more, one.big].filter(Boolean).join(', '))
        assert.ok(one.pieces.length || ['No entries', 'No sleep yet'].includes(one.big))
      }
    }
  }
})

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
  assert.deepEqual(closing(null, now, us), [])
  assert.deepEqual(closing(now + 31 * minute, now, us), [])
  assert.deepEqual(closing(now + 25 * minute, now, us), ['You can use this app until 3:25 pm.', 'The phone numbers stay on this phone.'])
  assert.deepEqual(closing(now + 25 * minute, now, us, true)[1], 'The notes and phone numbers stay on this phone.')
  assert.equal(openUntil(now + 25 * minute, now, us, true), 'You can use this app until 3:25 pm today. After that, these notes, the phone numbers and “When to call the doctor” stay on this phone for 24\u00a0hours.')
  assert.equal(openUntil(now + 25 * minute, now, us), 'You can use this app until 3:25 pm today. After that, the phone numbers and “When to call the doctor” stay on this phone for 24\u00a0hours.')
  assert.equal(openUntil(now + 3 * hour, now, us), 'You can use this app until 6:00 pm today')
  assert.match(openUntil(now + 4 * day, now, us), /until Sat\w* 3:00 pm$/)
})

test('nothing on the page is loud', () => {
  for (const words of [...Object.values(helper), ...Object.values(saveWords), callWords('Robin')]) fine(words)
})
