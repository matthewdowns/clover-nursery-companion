// One entry and the sheets around it: moving what lasted, typed times, the headline, the hours to fill in, and foods.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kinds, wrongField } from '../../src/core/kinds.ts'
import { civil, dayNamed, posixZone, utcNear, utcOf } from '../../src/core/time.ts'
import type { Details, Entry, EntrySet, Kind, Side, SideSpell } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { random } from '../../src/look/day.ts'
import { firsts, foodsOf, joined, known } from '../../src/screens/entry/foods.ts'
import {
  between, flipped, knobsOf, lastTouch, minutesOn, moved, onSide, setOf, shifted, sidesFor, sideToo, spanOf, tidy, type Span,
} from '../../src/screens/entry/spells.ts'
import { hoursOf, hoursSince, putAt, sleptIn, startedIn } from '../../src/screens/entry/table.ts'
import { changeWords, editing, diaper, endWords, factWords, guessWords, headline, late, note, otherBottle, plain, pump, rest, solids, told } from '../../src/words/entry.ts'
import { details } from '../../src/words/entries.ts'
import { amountAsk, feedAsk } from '../../src/words/feed.ts'
import { openNames, ownOpen, ownTap, tapNames } from '../../src/words/more.ts'
import { begun, clockTime, saysNothing, type Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour] = [60, 3600]
const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00')

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: when, zone: -300, d, rev: 1, ...more }) as Entry<K>

// A feed from its spells, such as 'l12 r8'
function fed(words: string, from = now - hour, running = false): Entry<'breast'> {
  let to = from
  const sides = words.split(' ').map((one): SideSpell => {
    const spell = { side: (one[0] === 'l' ? 'left' : 'right') as Side, at: to, end: to + Number(one.slice(1)) * minute }
    to = spell.end
    return spell
  })
  if (running) delete sides.at(-1)!.end
  return entry('breast', from, { sides }, running ? { running: true } : { end: to })
}
const written = (span: Span) => span.sides.map((one, i) => `${one.side[0]}${minutesOn(span)[i]}`).join(' ')
const spanned = (words: string) => spanOf(fed(words), now)!

test('the ends and the changes of side can be moved, and nobody adds up minutes', () => {
  const feed = spanned('l12 r8')
  const [start, change, end] = knobsOf(feed) as [number, number, number]
  assert.equal(written(moved(feed, 2, end + 5 * minute, now)), 'l12 r13')
  assert.equal(written(moved(feed, 1, change - 4 * minute, now)), 'l8 r12')
  assert.equal(written(moved(feed, 0, start + 2 * minute, now)), 'l10 r8')
  assert.equal(written(tidy(moved(feed, 2, change - 3 * minute, now))), 'l9', 'an end pulled past a side takes it along')
  assert.equal(written(tidy(moved(feed, 1, end, now))), 'l20', 'a side squeezed to nothing is gone')
  assert.equal(moved(feed, 2, now + hour, now).end, now, 'nothing ends later than now')
  assert.equal(written(shifted(feed, start - 10 * minute, now)), 'l12 r8')
  assert.equal(shifted(feed, now, now).end, now)
})

test('the minutes of both sides add up to the times beside them', () => {
  const [start, change, end] = [at('2026-12-22T12:54:40-05:00'), at('2026-12-22T13:06:10-05:00'), at('2026-12-22T13:14:05-05:00')]
  const feed = entry('breast', start, { sides: [{ side: 'left', at: start, end: change }, { side: 'right', at: change, end }] }, { end })
  assert.equal(written(spanOf(feed, now)!), 'l12 r8')
  assert.equal(plain(headline(feed, now, us)), 'Fed 20 min, both sides')
})

test('sides can be swapped, added and put right', () => {
  assert.equal(written(flipped(spanned('l12 r8'))), 'r12 l8')
  assert.equal(written(flipped(spanned('l12 r8'), 1)), 'l20', 'two on the same side are one')
  assert.equal(written(flipped(spanned('l5 r5 l5'), 1)), 'l15')
  assert.equal(written(sideToo(spanned('l13'))!), 'l6 r7')
  assert.equal(sideToo(spanned('l1')), undefined)
  assert.equal(written(onSide(spanOf(entry('breast', now - hour, {}, { end: now - hour + 9 * minute }), now)!, 'right')), 'r9')
})

test('a running feed keeps its last side open, and stops where its end is pulled to', () => {
  const span = spanOf(fed('l12 r8', now - 20 * minute, true), now)!
  assert.equal(span.end, now)
  assert.deepEqual(setOf(span).d!.sides!.map((one) => 'end' in one), [true, false])
  assert.equal('end' in setOf(span), false)
  const back = moved(span, 2, now - 5 * minute, now)
  assert.deepEqual([back.running, written(back)], [false, 'l12 r3'])
  assert.equal(moved(span, 2, now, now).running, true)
})

test('whatever is pulled where, the minutes add up and the spells touch', () => {
  const chance = random(7)
  const pick = (n: number) => Math.floor(chance() * n)
  for (let i = 0; i < 400; i++) {
    let span = spanOf(fed(Array.from({ length: 1 + pick(5) }, (_, k) => `${(k + i) % 2 ? 'l' : 'r'}${1 + pick(25)}`).join(' '), now - 5 * hour), now)!
    for (let step = 0; step < 6; step++) {
      const knobs = knobsOf(span)
      const does = pick(4)
      if (does === 0) span = flipped(span, pick(span.sides.length))
      else if (does === 1) span = sideToo(span) ?? span
      else span = tidy(moved(span, pick(knobs.length), knobs[pick(knobs.length)]! + (pick(80) - 40) * minute + pick(60), now))
      assert.ok(span.end <= now && span.end - span.at >= minute, `it lasted a minute at least, and is over: ${clock(span.at)} to ${clock(span.end)}`)
      assert.equal(span.sides[0]!.at, span.at)
      assert.equal(span.sides.at(-1)!.end, span.end)
      span.sides.forEach((one, k) => k && assert.equal(one.at, span.sides[k - 1]!.end))
      assert.equal(minutesOn(span).reduce((a, b) => a + b, 0), Math.floor((span.end - span.at) / minute))
      assert.equal(wrongField({ ...entry('breast', span.at), ...setOf(span) } as Entry), null)
    }
  }
})

test('typed ends take the sides along', () => {
  const feed = spanned('l12 r8')
  assert.equal(written(tidy(between(feed, feed.at, feed.end + 10 * minute))), 'l12 r18')
  assert.equal(written(tidy(between(feed, feed.at - 5 * hour, feed.end - 5 * hour))), 'l12 r8', 'as long, and earlier')
  assert.equal(written(tidy(between(feed, feed.at - 5 * hour, feed.at - 5 * hour + 6 * minute))), 'l6', 'somewhere else, and shorter')
})

const clock = (utc: number | null, local = us) => {
  if (utc === null) return null
  const { month, day, hour: h, minute: m } = civil(utc, local.zone)
  return `${month}/${day} ${h}:${String(m).padStart(2, '0')}`
}
test('digits that aren’t a whole time yet are known', () => {
  // "20" is on its way to 2:05, unless this family's clock goes to 24.
  assert.deepEqual(['', '2', '20', '205', '1205'].map(begun), [false, true, true, false, false])
  assert.deepEqual(['2', '12', '13', '20'].map((one) => saysNothing(one, true)), [false, false, true, true])
  assert.equal(saysNothing('20', false), false)
})

const says = (one: Entry, local = us, item?: { name: string; unit?: string }) => plain(headline(one, now, local, item))
test('the headline says what happened', () => {
  assert.equal(says(fed('l12 r8')), 'Fed 20 min, both sides')
  assert.equal(says(fed('r8', now - 8 * minute, true)), 'Feeding 8 min, right side')
  assert.equal(says(entry('breast', now, { sides: [{ side: 'left', at: now, end: now }] })), 'Fed, left side')
  assert.equal(says(entry('bottle', now, { ml: 118.3 })), '4 oz bottle')
  assert.equal(says(entry('bottle', now, { ml: 120 }), uk), '120 ml bottle')
  assert.equal(says(entry('bottle', now)), 'Bottle, add amount')
  assert.equal(says(entry('tube', now, { ml: 60 }), uk), '60 ml by tube')
  assert.equal(says(entry('diaper', now, { what: 'both' })), 'Wet and dirty diaper')
  assert.equal(says(entry('sleep', now - 80 * minute, {}, { end: now })), 'Slept 1 h 20 min')
  assert.equal(says(entry('pump', now, { leftMl: 59.1, rightMl: 66.5 }, { end: now + 1 })), 'Pumped 4¼ oz')
  assert.equal(says(entry('solids', now, { foods: 'avocado, oats' })), 'Avocado, oats')
  assert.equal(says(entry('custom', now, { what: 'x', value: 5 }), us, { name: 'Drops', unit: 'ml' }), 'Drops, 5 ml')
  assert.equal(says(entry('medicine', now, { name: 'Vitamin D', amount: '400', unit: 'IU' })), 'Vitamin D, 400 IU')
  // One that was deleted while it ran doesn't count on.
  const deleted = (one: Entry) => says({ ...one, removed: true })
  assert.equal(deleted(fed('r8', now - 8 * minute, true)), `Breastfeed, started ${clockTime(now - 8 * minute, us)}`)
  assert.equal(deleted(entry('sleep', now - 80 * minute, {}, { end: now })), 'Slept 1 h 20 min')
})

test('every kind has a headline, however little is known', () => {
  for (const kind of Object.keys(kinds) as Kind[]) {
    for (const more of [{}, { running: true as const }, { end: now + 30 * minute }]) {
      const one = entry(kind, now, {}, more)
      assert.match(says(one), /^[A-Z0-9]/, kind)
      assert.doesNotMatch(`${says(one)} ${told(one, us)}`, /undefined|NaN|null|, $|^,|!/, kind)
    }
  }
})

test('what the headline leaves out is said once, and a letter stays closed', () => {
  assert.equal(told(entry('growth', now, { grams: 5300 }), us), '')
  assert.equal(told(entry('growth', now, { grams: 5300, headMm: 390 }), uk), '5.3 kg, head 39 cm')
  assert.equal(told(entry('letter', now, { text: 'Dear Wren' }), us), '')
})

test('a change reads as what it is now, and what it was', () => {
  const facts = (of: string, a: Entry, b: Entry, local = us) => changeWords(factWords(of, b, now, local), factWords(of, a, now, local))
  assert.equal(facts('ml', entry('bottle', now, { ml: 118.3 }), entry('bottle', now, { ml: 88.7 })), '3 oz (was 4 oz)')
  assert.equal(facts('colour', entry('diaper', now), entry('diaper', now, { colour: 'grey' })), 'Gray, added')
  assert.equal(facts('colour', entry('diaper', now, { colour: 'green' }), entry('diaper', now, { colour: 'unknown' })), 'Green, removed')
  assert.equal(facts('what', entry('diaper', now, { what: 'wet' }), entry('diaper', now, { what: 'both' })), 'Wet and dirty (was wet)')
  assert.equal(facts('when', entry('sleep', now - hour, {}, { end: now }), entry('sleep', now - 2 * hour, {}, { end: now })), '1:00 to 3:00 pm (was 2:00 to 3:00 pm)')
  const named = (of: string, a: Entry, b: Entry) => changeWords(factWords(of, b, now, us), factWords(of, a, now, us), of)
  assert.equal(named('start', entry('sleep', now - hour, {}, { end: now }), entry('sleep', now - 2 * hour, {}, { end: now })), 'Start 1:00 pm (was 2:00 pm)')
  assert.equal(named('end', entry('sleep', now - hour, {}, { running: true }), entry('sleep', now - hour, {}, { end: now })), 'End 3:00 pm, added')
  assert.equal(named('time', entry('bottle', now - hour, { ml: 90 }), entry('bottle', now, { ml: 90 })), 'Time 3:00 pm (was 2:00 pm)')
})

test('a form says what it edits, and the bottle beside it whose it is', () => {
  const kinds: [Kind, string][] = [['breast', 'Edit feed'], ['bottle', 'Edit feed'], ['tube', 'Edit feed'], ['diaper', 'Edit diaper'], ['sleep', 'Edit sleep'], ['pump', 'Edit pumping'], ['bath', 'Edit bath'], ['tummy', 'Edit tummy time']]
  for (const [kind, words] of kinds) assert.equal(editing.title(entry(kind, now)), words)
  assert.equal(editing.title(entry('custom', now, { value: 2 }), 'Vitamin D'), 'Edit Vitamin D')
  assert.equal(plain([otherBottle(entry('bottle', now, { ml: 88.7 }) as Entry<'bottle'>, 'Ash', us)]), 'Ash logged another 3 oz bottle at 3:00 pm')
  assert.deepEqual(['wet', 'dirty', 'both', 'unknown', undefined].map(diaper.size), ['How much pee', 'How much poop', 'How much poop', 'How much', 'How much'])
  assert.deepEqual([rest.latch('Wren'), rest.latch('')], ['How Wren latched on', 'How the baby latched on'])
})

test('ending is not an edit, unless somebody else ended it', () => {
  const touched = (more: Partial<Entry>, d = {}) => lastTouch({ ...entry(d && 'sides' in d ? 'breast' : 'sleep', now - hour, d), loggedAt: now - hour, by: 1, editedBy: 1, ...more } as Entry)
  assert.equal(touched({ rev: 1, running: true }), undefined)
  assert.equal(touched({ rev: 2, end: now, editedAt: now }), undefined)
  assert.equal(touched({ rev: 2, end: now - 15 * minute, editedAt: now }), undefined) // It ended 15 minutes ago.
  assert.equal(touched({ rev: 4, end: now, editedAt: now + 5 }), undefined) // A place was noted while it ran.
  assert.equal(touched({ rev: 3, end: now, editedAt: now + 600 }), 'edited')
  assert.equal(touched({ rev: 2, end: now, editedAt: now, editedBy: 2 }), 'ended')
  assert.equal(touched({ rev: 2, running: true, editedAt: now, editedBy: 2 }), 'edited')
  assert.equal(touched({ rev: 3, end: now - 300, editedAt: now }, { sides: [{ side: 'left', at: now - hour }, { side: 'right', at: now - 600 }] }), undefined)
  assert.equal(touched({ rev: 2, end: now - 2 * hour, editedAt: now }), 'edited') // Logged after it was over
})

test('the table shows the hours since the last entry, four at least and a day at most', () => {
  const clocks = (hours: number[], local = us) => hours.map((one) => clock(one, local)!.split(' ')[1])
  const last = entry('diaper', at('2026-12-22T09:40-05:00'))
  assert.deepEqual(clocks(hoursSince([last], now + 5 * minute, us.zone)), ['9:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'])
  assert.deepEqual(clocks(hoursSince([entry('diaper', now - minute)], now, us.zone)), ['12:00', '13:00', '14:00', '15:00'])
  assert.equal(hoursSince([], now, us.zone).length, 24)
  assert.equal(hoursSince([last], now, us.zone, 40).length, 24)
  const india: Local = { ...uk, zone: posixZone('IST-5:30')! }
  assert.ok(clocks(hoursSince([], now, india.zone), india).every((one) => one!.endsWith(':00')))
})

test('an earlier day has all its hours, and today the ones that have come', () => {
  const newYork = posixZone('EST5EDT,M3.2.0,M11.1.0')!
  const rows = (date: string, time = now) => hoursOf(dayNamed(date, newYork), time, newYork)
  assert.equal(rows('2026-12-19').length, 24)
  assert.equal(rows('2026-10-31').length, 25) // The clocks go back in the night that belongs to it.
  assert.equal(rows('2026-03-07').length, 23)
  assert.equal(rows('2026-12-22').at(-1), Math.floor(now / hour) * hour)
})

test('a quarter of an hour knows what began in it, and who slept through it', () => {
  const nap = entry('sleep', now - hour, {}, { end: now - 30 * minute })
  assert.deepEqual([-60, -45, -30].map((m) => sleptIn([nap], now + m * minute, now)), [true, true, false])
  assert.equal(sleptIn([entry('sleep', now - hour, {}, { running: true })], now, now + minute), true)
  assert.equal(startedIn([nap], now - hour).length, 1)
  assert.equal(startedIn([nap], now - 45 * minute).length, 0)
  for (const what of ['left', 'right', 'bottle', 'tube', 'wet', 'dirty', 'both'] as const) assert.equal(wrongField({ ...entry('diaper', now), ...putAt(what, now) } as Entry), null)
  assert.equal(putAt('sleep', now - hour, now).end, now)
  assert.equal(putAt('sleep', now - hour).running, true)
})

test('foods are known by name, and a first time is noticed', () => {
  assert.deepEqual(foodsOf(' avocado , Oats,avocado,, '), ['avocado', 'Oats'])
  assert.equal(joined(['avocado', 'oats']), 'Avocado, oats')
  const meals = [entry('solids', now - 9 * hour, { foods: 'Oats, banana' }), entry('solids', now - hour, { foods: 'Avocado, Oats' }), entry('solids', now, { foods: 'Peas' })]
  assert.deepEqual(known(meals, 3), ['Peas', 'Avocado', 'Oats'])
  assert.deepEqual(firsts(meals[1]!, meals), ['Avocado'])
  assert.deepEqual(firsts(entry('solids', now + 1, { foods: 'peas, BANANA' }), meals), [])
})

test('a button that saves at once says what it does', () => {
  for (const words of Object.values(tapNames)) assert.match(words, /^(Log|Start) /)
  for (const words of [...Object.values(openNames), ownOpen('Formula scoops')]) assert.match(words, /^(Add|Send) /)
  assert.equal(ownTap('Walk', true, false), 'Start walk\u00a0timer')
  assert.equal(ownTap('Walk', true, true), 'End walk\u00a0timer')
  assert.equal(ownTap('Nail trim', false, false), 'Log nail trim')
  assert.equal(ownTap('TV time', false, false), 'Log TV time')
})

test('what ends a timer names it', () => {
  const running = (kind: Kind, d = {}) => entry(kind, now - 600, d, { running: true })
  assert.deepEqual((['sleep', 'breast', 'pump', 'bath', 'tummy'] as const).map((kind) => endWords(running(kind))), ['End sleep', 'End feed', 'End pumping', 'End bath', 'End tummy time'])
  assert.equal(endWords(running('custom', { what: 'walk' }), 'Walk'), 'End walk\u00a0timer')
})

test('a button that saves says how much, or what and when', () => {
  assert.deepEqual([amountAsk.save('4 oz'), amountAsk.save()], ['Save 4 oz', 'Save'])
  assert.deepEqual([amountAsk.change('4 oz'), amountAsk.fix('2:42 am', 'bottle')], ['Change 4 oz', 'Change the 2:42 am bottle'])
  assert.equal(amountAsk.tooHigh('tube feed'), 'This number is too high for one tube feed. Check it.')
  assert.deepEqual([amountAsk.most.oz, amountAsk.most.ml, amountAsk.log('4 oz')], ['Up to 12 oz. Type 2.5 for 2½ oz.', 'Up to 360 ml', 'Log 4 oz'])
  assert.deepEqual([pump.save('4¼ oz', true), pump.save('2 oz', false), pump.save('', false)], ['Save 4¼ oz in total', 'Save 2 oz', 'Save'])
  const sleeps = [entry('sleep', now - 2 * hour, {}, { end: now - hour }), entry('sleep', now - hour / 2, {}, { running: true })]
  assert.equal(late.already(sleeps.slice(0, 1), us), 'A sleep from 1:00 to 2:00 pm is already logged')
  assert.equal(late.already(sleeps, us), 'Sleeps from 1:00 to 2:00 pm and from 2:30 pm to now are already logged')
  for (const words of [feedAsk.left, feedAsk.right]) assert.match(words, /^Start (left|right) side$/)
  for (const words of [feedAsk.bottle, feedAsk.tube]) assert.match(words, /^Log /)
})

test('a note says who else sees it, and where', () => {
  assert.deepEqual([note.seen(['Ash'], false), note.seen(['Jo', 'Ash'], false), note.seen([], true)], ['Ash can read this in the Journal\u00a0tab', 'Jo and Ash can read this in the Journal\u00a0tab', false])
  assert.deepEqual([note.seen(['Ash'], true), note.seen(['Jo', 'Ash'], true)], ['Ash sees this at the top of More', 'Jo and Ash see this at the top of More'])
})

test('what the app filled in says that it’s saved and where it’s from, and its button what it confirms', () => {
  const asks = (kind: 'bottle' | 'tube', assumed: string[]) => guessWords(entry(kind, now, { ml: 118.3, contents: 'milk' }, { assumed }), us)
  assert.deepEqual(asks('bottle', ['ml', 'contents']), { words: 'Saved with 4 oz of breast milk, as in the previous bottle. Is that right?', yes: 'Yes, 4 oz of breast milk' })
  assert.deepEqual(asks('tube', ['ml']), { words: 'Saved with 4 oz, as in the previous tube feed. Is that right?', yes: 'Yes, 4 oz' })
  assert.deepEqual(asks('bottle', ['contents']), { words: 'Saved with breast milk, as in the previous bottle. Is that right?', yes: 'Yes, breast milk' })
  assert.equal(asks('bottle', []), undefined)
  // The button for a feed says which side before the tap.
  assert.equal(guessWords(entry('breast', now, { sides: [{ side: 'left', at: now }] }, { assumed: ['sides'] }), us), undefined)
})

test('a choice is clear without the page around it', () => {
  assert.deepEqual(diaper.kinds.map(([, words]) => words), ['Wet', 'Dirty', 'Wet and dirty'])
  assert.deepEqual(diaper.sizes.map(([, words]) => words), ['A little', 'Medium', 'A lot'])
  assert.equal(details(entry('diaper', now, { what: 'dirty', size: 'large', colour: 'grey', rash: true }), now, us), 'a lot, gray, rash or red skin')
  assert.equal(details(entry('diaper', now), now, us), 'not marked wet or dirty')
})

test('a first time names the new food, as long as something else was in the bowl', () => {
  assert.equal(solids.first(['Banana'], 'Wren'), 'This is the first time Wren has had banana')
  assert.equal(solids.first(['Banana', 'Pear'], ''), 'This is the first time the baby has had banana and pear')
})

const sidesOf = (set: EntrySet) => (set as EntrySet<'breast'>).d!.sides!
test('new times leave the sides of a feed as they were', () => {
  const start = at('2026-12-22T00:10:23-05:00')
  const sides: SideSpell[] = [{ side: 'left', at: start, end: start + 7 * minute + 11 }, { side: 'right', at: start + 9 * minute + 31, end: start + 15 * minute }, { side: 'left', at: start + 15 * minute + 8, end: start + 18 * minute + 2 }]
  const feed = entry('breast', start, { sides }, { end: start + 18 * minute + 2 })
  assert.deepEqual(sidesFor(feed, feed.at, feed.end!, false, now), { d: { sides } }, 'the same times change nothing')
  const by = -40 * minute // To the day before
  assert.deepEqual(sidesOf(sidesFor(feed, feed.at + by, feed.end! + by, false, now)), sides.map((one) => ({ ...one, at: one.at + by, end: one.end! + by })), 'moved, it keeps its pauses and seconds')
  assert.deepEqual(sidesFor(entry('sleep', start), start - 60, start, false, now), {})
  const later = sidesOf(sidesFor(feed, feed.at, feed.end! + 5 * minute, false, now))
  assert.deepEqual(later.map((one) => one.side), ['left', 'right', 'left'])
  assert.equal(later.at(-1)!.end, feed.end! + 5 * minute)
})

test('of an hour that comes twice, a time is the one nearer to where it was', () => {
  const [first, second] = [at('2026-11-01T01:30:00-04:00'), at('2026-11-01T01:30:00-05:00')]
  const said = (near: number) => utcNear(us.zone, near, 2026, 11, 1, 90 * minute)
  assert.deepEqual([said(first), said(second), said(second + 20 * minute), said(first - 5 * hour)], [first, second, second, first])
  assert.equal(utcNear(us.zone, 0, 2026, 12, 22, 90 * minute), at('2026-12-22T01:30:00-05:00'))
  assert.equal(utcNear(us.zone, now, 2026, 3, 8, 150 * minute), utcOf(us.zone, 2026, 3, 8, 150 * minute), 'an hour that is left out')
  assert.equal(utcNear(uk.zone, at('2026-10-25T01:30:00Z'), 2026, 10, 25, 90 * minute), at('2026-10-25T01:30:00Z'))
})
