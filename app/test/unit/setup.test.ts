// Setting up and joining: what's guessed, who's who, what a helper may do, the QR code, and how it all reads.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { kinds } from '../../src/core/kinds.ts'
import { flowerColours, waysToFeed, type Person } from '../../src/core/shared.ts'
import { posixZone, utcOf } from '../../src/core/time.ts'
import type { AccessList } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { endOf, fresh, likely, mays, otherShape, phoneName, picks, safariOf, sameName, stopOf, unitsIn } from '../../src/screens/join/rules.ts'
import { looks } from '../../src/ui/choices.ts'
import { drawn, qr } from '../../src/ui/qr.ts'
import * as words from '../../src/words/join.ts'
import { lookWords } from '../../src/words/looks.ts'

const read = (path: string) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

// What nobody should ever read: something missing, a judgement, a question nobody can answer, or British spelling
const odd = /undefined|NaN|null|\[object|\s\s|^[\s,]|[\s,]$|\s,|!|\b(colour|litre|any more|are you sure|submit|invalid|error|missing|failed|please)\b/i
const fine = (said: string, about?: string) => assert.doesNotMatch(said, odd, about)

test('each look is offered, with words and a picture of its own', async () => {
  const [page, styles] = await Promise.all([read('src/screens/join/looks.tsx'), read('src/styles/join.css')])
  assert.match(page, /\{looks\.map\(/, 'The page takes the list from `looks`.')
  for (const one of looks) {
    fine(lookWords[one].name)
    fine(lookWords[one].note)
    assert.match(page, new RegExp(`^  ${one}: \\(`, 'm'), `${one} has a picture.`)
    assert.ok(styles.includes(`.look[data-look=${one}] `), `${one} has its own letters.`)
  }
})

test('an iPhone’s Safari is known by its version, and nothing else is taken for it', () => {
  const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
  assert.equal(safariOf(`${iPhone} Version/27.1 Mobile/15E148 Safari/604.1`, false), 27)
  assert.equal(safariOf(`${iPhone} Version/17.5 Mobile/15E148 Safari/604.1`, false), 17)
  assert.equal(safariOf(`${iPhone} Version/27.1 Mobile/15E148 Safari/604.1`, true), undefined, 'on the Home Screen')
  assert.equal(safariOf(`${iPhone} CriOS/141.0 Mobile/15E148 Safari/604.1`, false), undefined, 'Chrome')
  assert.equal(safariOf(`${iPhone} Mobile/15E148`, false), undefined, 'inside another app')
  assert.equal(safariOf('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36', false), undefined)
  assert.equal(safariOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', false), undefined)
})

test('units go by the country', () => {
  for (const one of ['US', 'LR', 'MM']) assert.deepEqual(unitsIn(one), american)
  for (const one of ['GB', 'CA', 'DE', 'MX', 'AU']) assert.deepEqual(unitsIn(one), metric)
})

test('there are twelve flowers, and two parents get different petals', () => {
  assert.equal(new Set(picks.map((one) => one.colour + one.shape)).size, 12)
  for (const { shape } of picks) assert.notEqual(otherShape(shape), shape)
})

const person = (number: number, name: string) => ({ id: `p${number}`, number, name, colour: flowerColours[number]!, shape: 'round' }) as Person
const phone = (person: number, more = {}) => ({ phone: person, person, role: 'parent', ...more }) as AccessList['phones'][number]
test('a phone that asks is taken for someone only if their own phone isn’t here yet', () => {
  const all = [person(1, 'Robin'), person(2, 'Ash'), person(0, 'Jo')]
  assert.equal(likely(' ash ', all, [phone(1)])?.number, 2)
  assert.equal(likely('Ash', all, [phone(1), phone(2)]), undefined, 'Ash is in already.')
  assert.equal(likely('Ash', all, [phone(1), phone(2, { ended: true })])?.number, 2)
  assert.equal(likely('Jo', all, []), undefined, 'Clover hasn’t given Jo a number yet.')
  assert.equal(likely('Tablet', all, []), undefined)
  assert.ok(sameName('Zoë ', 'zoë'))
})

test('a long name fits what Clover keeps, in any script', () => {
  assert.equal(phoneName(' Ash '), 'Ash')
  for (const name of ['Maximiliana Alexandrina of the Long Hallway', 'अ'.repeat(40), '👩🏽‍🍼'.repeat(12), `${'a'.repeat(59)} b`]) {
    const kept = phoneName(name)
    assert.ok(new TextEncoder().encode(kept).length <= 60 && name.startsWith(kept) && kept === kept.trim(), name)
  }
})

test('a helper may log only what Clover knows, and nothing about the family', () => {
  const all = Object.values(mays).flat()
  assert.equal(new Set(all).size, all.length)
  for (const one of all) assert.ok(one === 'lights' || one in kinds, one)
  for (const one of ['person', 'child', 'contacts', 'family', 'letter', 'pump']) assert.ok(!(all as string[]).includes(one), one)
  assert.deepEqual(Object.keys(words.mayWords), Object.keys(mays))
})

test('a helper’s day ends when the next one begins, also when the clocks change', () => {
  const zone = posixZone('EST5EDT,M3.2.0,M11.1.0')!
  const at = (text: string) => Date.parse(text) / 1000
  // The night of November 1 has an hour more.
  const utc = (hours: number) => utcOf(zone, 2026, 10, 31, hours * 3600)
  assert.equal(endOf('day', utc, 0), at('2026-11-01T00:00-04:00'))
  assert.equal(endOf('day', utc, 240), at('2026-11-01T04:00-05:00'))
  assert.equal(endOf('week', utc, 0), at('2026-11-07T00:00-05:00'))
  assert.equal(endOf('open', utc, 0), null)
})

test('a request is kept for ten minutes', () => {
  const one = { request: 1, secret: 's', phrase: 'sleepy lantern', name: 'Ash', at: 1000 }
  assert.equal(fresh(one, 1000), one)
  assert.equal(fresh(one, 600_999), one)
  assert.equal(fresh(one, 601_000), undefined)
  assert.equal(fresh(one, 999), undefined, 'The phone’s clock was set back.')
  assert.equal(fresh(undefined, 0), undefined)
})

test('whatever comes in the way of joining has its own words', () => {
  assert.equal(stopOf('refused'), 'refused')
  assert.equal(stopOf('not_found'), 'nobody')
  assert.equal(stopOf('wait'), 'wait')
  assert.equal(stopOf('full'), 'full')
  for (const code of ['away', 'starting', 'erasing', 'bad_request'] as const) assert.equal(stopOf(code), 'away')
  for (const [title, more, button] of Object.values(words.stops)) [title, more, button].forEach((one) => fine(one))
})

test('the QR code is the same as the setup page’s, which phones have read', async () => {
  const setup = await read('../firmware/setup-page/setup.js')
  const theirs = new Function(`${/^function qr\(text\) \{[\s\S]*?^\}/m.exec(setup)![0]}\nreturn qr`)() as typeof qr
  for (const length of [1, 17, 18, 32, 33, 53, 54, 78, 79, 106]) {
    const text = 'http://clover.local/#join=36206126'.repeat(4).slice(0, length)
    assert.deepEqual(qr(text), theirs(text), `${length} characters`)
  }
  assert.equal(drawn('http://clover.local').size, 25 + 8)
  assert.match(drawn('http://clover.local').d, /^(M\d+ \d+h1v1h-1z)+$/)
})

test('everything reads well, with a name and without one', () => {
  for (const name of ['Wren', '']) {
    const said = [
      words.pickFlower(name || 'Robin'), words.whenBorn(name), words.whenDue(name), words.whoElse(name), words.add(name), words.howFed(name, true), words.howFed(name, false), words.doctors(name),
      ...words.truthsOf(name).flat(), words.lookingAfter(name), words.helloName(name), words.old('1 day'), words.old('Born today'), words.dueOn('January 9'),
      words.counted(2, 9), words.waitFor(1), words.waitFor(59), words.stillHolds(1), words.stillHolds(12), words.flowerName('iris', 'round'), words.flowerName('sage', 'pointed', 'Ash'),
      words.turnInto('°F', '°C'), words.codeFor('Jo'), words.howToUse('Jo', 'clover.local'), words.wantsIn('Ash'), words.letIn('Ash'), words.letThemIn('Ash'), words.isIn('Ash'), words.notThem('Ash'), words.use('Hills'),
    ]
    for (const one of said) fine(one)
  }
  for (const [is, one] of Object.entries(words)) if (typeof one === 'string') fine(one, is)
  assert.equal(words.whenBorn(''), 'When was the baby born?')
  assert.equal(words.waitFor(1), 'Try again in 1 second.')
  assert.equal(words.old('1 day'), '1 day old')
  assert.equal(words.old('Born today'), 'Born today')
  for (const one of waysToFeed) fine(words.ways[one])
})
