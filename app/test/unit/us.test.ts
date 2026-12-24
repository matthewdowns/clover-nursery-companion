// What passes between the parents: hearts, turns and letters, and how a first and a photo read.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Child } from '../../src/core/shared.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { arrived, birthdayAt, isFor, isOpen, lettersOf, opening, yearsAt, type Way, type Wish } from '../../src/day/letters.ts'
import { logOf } from '../../src/day/log.ts'
import { between, readyOf, sinceThen } from '../../src/day/us.ts'
import type { Local } from '../../src/words/time.ts'
import type { Here } from '../../src/words/today.ts'
import {
  arrivedWords, away, betweenWords, factsOf, factsReady, foundIn, firstsFor, heart, heartFor, heartWords, letterRow, livedWith, opensWords, savedWords, sentSmall, sentWords, together, tookIn, turn, whoIsIn, writtenAt,
} from '../../src/words/us.ts'

const [minute, hour, day] = [60, 3600, 86400]
const at = (text: string) => Date.parse(`${text}:00-05:00`) / 1000
const zone = posixZone('EST5EDT,M3.2.0,M11.1.0')!
const us: Local = { zone, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T14:00')
const quiet = { quietStartMinute: 19 * 60, quietEndMinute: 7 * 60 }
const [robin, ash, jo] = [1, 2, 3]
const nameOf = (person: number | undefined) => ['', 'Robin', 'Ash', 'Jo'][person ?? 0] ?? ''
const wren: Child = { id: 'c', number: 1, name: 'Wren', born: '2026-10-05', bornAt: null, due: null, mark: '' }

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: `e${++made}`, kind, at: when, zone: 0, by: ash, rev: 1, d, ...more }) as unknown as Entry<K>
const newest = (...all: Entry[]) => all.sort((a, b) => b.at - a.at)
const said = (all: Entry[], local = us) => {
  const one = between(all, robin, now)
  return one && betweenWords(one, 'saved', nameOf, 'Ash', robin, now, local)
}

// ---- Hearts and turns ----

test('the last thing one of you said stands first, and a turn that waits for you before anything', () => {
  const heart = entry('heart', now - 10 * minute, { text: 'Go to bed' })
  const turn = entry('turn', now - hour, { text: 'Bottle’s in the fridge door' })
  assert.deepEqual(said(newest(heart, turn)), { big: '“Bottle’s in the fridge door”', small: 'Ash asked you to take over, 1:00 pm' })
  assert.deepEqual(said(newest(heart, entry('turn', now - hour, { takenAt: now - 50 * minute, takenBy: robin }))), { big: '“Go to bed”', small: 'Heart from Ash, 1:50 pm' })
  assert.deepEqual(said([entry('turn', now - hour)]), { big: 'Ash asked you to take over', small: '1:00 pm' })
  assert.deepEqual(said([entry('heart', now - 30 * hour)]), { big: 'Heart from Ash', small: 'Mon 8:00 am' })
  assert.equal(said([]), undefined)
})

test('a handoff says who gets what and when, and then what has become of it', () => {
  assert.equal(turn.tell('Ash'), 'Ask Ash to take\u00a0over')
  assert.equal(turn.gets('Ash', true), 'Ash will see your request right away, with the last feed, diaper and sleep')
  assert.equal(turn.gets('Ash', false), 'Ash will see your request on opening the app, with the last feed, diaper and sleep. No notification is sent.')
  assert.equal(turn.told('Ash'), 'You asked Ash to take\u00a0over')
  assert.equal(turn.waits('Ash', true), 'Ash hasn’t answered yet')
  assert.equal(turn.waits('Ash', false), 'Ash hasn’t answered yet. Ash will see it on opening the app.')
  assert.equal(turn.from('Ash'), 'Handoff from Ash')
  assert.deepEqual([turn.at('2:09 pm'), turn.at('Mon 2:09 pm')], ['Asked at 2:09 pm', 'Asked Mon 2:09 pm'])
  assert.deepEqual([turn.took('Ash', '2:40 am'), turn.took('', 'Mon 2:40 am')], ['You took over from Ash at 2:40 am', 'You took over Mon 2:40 am'])
})

test('what happened while somebody was away says whose entries they are and since when', () => {
  assert.equal(away.since('8:00 pm', ['Ash']), 'Logged by Ash since 8:00 pm')
  assert.equal(away.since('8:00 pm', ['Ash', 'Jo']), 'Logged by Ash and Jo since 8:00 pm')
  assert.equal(away.all(8), 'Show all 8 entries')
})

test('your own turn says how far it has come', () => {
  const mine = (d: Details['turn'] = {}, more: Partial<Entry> = {}) => said([entry('turn', now - hour, d, { by: robin, ...more })])
  // "You handed off to Ash" was read as: Ash is there now, and I can go.
  assert.deepEqual(mine(), { big: 'You asked Ash to take over', small: 'Ash hasn’t answered yet\n1:00 pm' })
  assert.deepEqual(mine({ text: 'Bottle’s in the fridge door' }), { big: 'You asked Ash to take over', small: 'Ash hasn’t answered yet\n1:00 pm, “Bottle’s in the fridge door”' })
  assert.deepEqual(mine({ takenAt: now - 5 * minute, takenBy: ash }), { big: 'Ash took over at 1:55 pm' })
  // Until Clover has it, it has no name. It's still yours, and nothing to answer.
  assert.equal(between([entry('turn', now, {}, { rev: 0, by: undefined })], robin, now)?.is, 'waits')
  assert.equal(between([entry('heart', now, {}, { rev: 0, by: undefined })], robin, now), undefined)
})

test('whoever took over still sees from whom, and when', () => {
  assert.deepEqual(said([entry('turn', now - hour, { takenAt: now - 5 * minute, takenBy: robin })]), { big: 'You took over from Ash at 1:55 pm' })
  assert.equal(said([entry('turn', now - 9 * hour, { takenAt: now - 7 * hour, takenBy: robin })]), undefined, 'and hours later it’s no news')
  // Where the bottle is, somebody still has to know after they took over.
  const bottle = (hours: number, more = {}) => said([entry('turn', now - hours * hour - 600, { text: 'There’s a bottle in the fridge', takenAt: now - hours * hour, takenBy: robin, ...more })])
  assert.deepEqual(bottle(1), { big: '“There’s a bottle in the fridge”', small: 'You took over from Ash at 1:00 pm' })
  assert.equal(bottle(30)?.big, '“There’s a bottle in the fridge”')
  assert.equal(bottle(49), undefined)
  assert.equal(bottle(1, { takenBy: jo })?.small, 'Jo took over at 1:00 pm')
})

test('a letter to you that nobody has opened says who it’s from, and one to a child who it’s for', () => {
  const [mine, wrens] = [entry('letter', now - 7 * 24 * hour, { to: 'Robin', opens: now - 7 * 24 * hour }), entry('letter', now - hour, { to: 'Wren', opens: now - hour })]
  assert.deepEqual(arrivedWords(mine, 'Ash', true, now, us), { big: 'Letter from Ash', small: 'Dec 15, 2:00 pm, not opened yet' })
  assert.deepEqual(arrivedWords(wrens, 'Ash', false, now, us), { big: 'Letter to Wren', small: 'From Ash, ready to open' })
})

test('a heart that wasn’t shown yet says that it’s new', () => {
  const [plain, spoken] = [entry('heart', now - hour), entry('heart', now - hour, { text: 'Go to bed' })]
  assert.deepEqual(heartWords(plain, nameOf, now, us, true), { big: 'New heart from Ash', small: '1:00 pm' })
  assert.deepEqual(heartWords(spoken, nameOf, now, us, true), { big: '“Go to bed”', small: 'New heart from Ash, 1:00 pm' })
})

test('a day later a turn has passed, and two days later a heart', () => {
  assert.equal(between([entry('turn', now - 25 * hour)], robin, now), undefined)
  assert.equal(between([entry('heart', now - 47 * hour)], robin, now)?.is, 'heart')
  assert.equal(between([entry('heart', now - 49 * hour)], robin, now), undefined)
})

test('a heart never claims to be further than it is', () => {
  assert.equal(sentSmall({}, 'waiting', 'Ash'), 'Sending…')
  assert.equal(sentSmall({ late: true }, 'waiting', 'Ash'), 'Not synced yet. Ash will get it when the Clover box is back online.')
  assert.equal(sentSmall({ late: true }, 'waiting', ''), 'Not synced yet')
  assert.equal(sentSmall({}, 'saved', 'Ash'), 'Sent to Ash')
  assert.equal(sentSmall({}, 'saved', 'Ash', 'Heart'), 'Heart sent to Ash', 'where a field with words that nobody sent stands above it')
  assert.equal(sentSmall({ glows: true }, 'saved', 'Ash'), 'Sent to Ash. The nursery lights glow in Ash’s color for a moment.')
  assert.equal(sentSmall({ glows: true }, 'saved', 'Ash and Sam'), 'Sent to Ash and Sam. The nursery lights glow in their colors for a moment.')
  assert.match(sentSmall({ glows: true }, 'notSaved', 'Ash'), /^Not saved\./)
  assert.equal(sentSmall({ wrong: 'Clover’s memory is full.' }, undefined, 'Ash'), 'Clover’s memory is full.')
  assert.equal(sentWords({ wrong: 'Clover’s memory is full.' }, undefined, 'Ash').more, undefined) // There's nothing to add words to.
  assert.deepEqual(sentWords({ glows: true }, 'saved', 'Ash', 'Thank you'), { big: '“Thank you”', small: 'Sent to Ash. The nursery lights glow in Ash’s color for a moment.' })
})

test('a heart says before the tap who sees it and what glows, and at night that nothing rings', () => {
  assert.equal(heart.will('Ash', false), 'Ash will see it in the app. The nursery lights glow for a moment.')
  assert.equal(heart.will('Ash', true), 'Ash will see it in the app. Ash’s phone makes no sound.')
  assert.equal(heart.will('Ash and Sam', true), 'Ash and Sam will see it in the app. Their phones make no sound.')
  assert.equal(sentSmall({ night: true }, 'saved', 'Ash', 'Heart'), 'Heart sent to Ash. Ash will see it in the app. Ash’s phone makes no sound.', 'and after it too')
  assert.deepEqual([heart.draft(true), heart.draft(false)], ['The heart is sent. Your message isn’t sent yet.', 'Not sent yet'])
})

test('names are put together, and a long one doesn’t push a button away', () => {
  assert.equal(together(['Ash', 'Sam', 'Jo']), 'Ash, Sam and Jo')
  assert.equal(heartFor(['Ash']), 'Send Ash a heart')
  for (const names of [['Maximiliana'], ['Ash', 'Sam'], [''], []]) assert.equal(heartFor(names), 'Send a heart')
})

test('how long it has been, with or without a name, and before the birth', () => {
  assert.equal(livedWith([wren], now, us), 'Wren, 11\u00a0weeks')
  assert.equal(livedWith([{ ...wren, name: '' }], now, us), '11 weeks')
  assert.equal(livedWith([{ ...wren, born: '2026-12-22' }], now, us), 'Wren, born today')
  assert.equal(livedWith([wren, { ...wren, name: 'Kit', born: '2026-12-22' }].map((one) => ({ ...one, born: '2026-12-22' })), now, us), 'Wren and Kit, born today')
  assert.equal(livedWith([{ ...wren, born: null }], now, us), 'Expecting Wren')
  assert.equal(livedWith([], now, us), 'Expecting')
  // More than one: since they've all been here
  const older = { ...wren, name: 'Ash', born: '2024-06-20' }
  assert.equal(livedWith([older, wren], now, us), 'Ash and Wren, 11\u00a0weeks')
  assert.equal(livedWith([older, { ...wren, born: null }], now, us), 'Expecting Wren')
})

test('who else is in', () => {
  assert.equal(whoIsIn([{ name: 'Jo', ends: at('2026-12-22T18:10') }], now, us), 'Jo can use Clover until 6:10 pm')
  assert.equal(whoIsIn([{ name: 'Jo' }, { name: 'Sam', ends: now + hour }], now, us), 'Jo and Sam can use Clover')
  assert.equal(whoIsIn([{ name: 'Jo' }, { name: 'Jo' }], now, us), 'Jo can use Clover') // On two phones
  assert.equal(whoIsIn([], now, us), '')
})

// ---- Taking over ----

const here = (entries: Entry[], local = us): Here => ({ log: logOf(newest(...entries), 1), now, local, me: robin, nameOf })
const spoken = (facts: ReturnType<typeof factsOf>) => facts.map(({ name, big, small }) => [name, big.map(({ n, unit }) => `${n} ${unit}`.trim()).join(' '), small ?? ''].filter(Boolean).join(' | '))

test('whoever takes over reads the feed, the diaper and the sleep, and less of it at night', () => {
  const all = [
    entry('bottle', now - 75 * minute, { ml: 118 }), entry('diaper', now - 80 * minute, { what: 'both' }), entry('sleep', now - 3 * hour, {}, { end: now - 90 * minute }),
  ]
  assert.deepEqual(spoken(factsOf(here(all), false)), ['Fed | 1 h 15 min ago | 4 oz bottle, by Ash', 'Diaper | 1 h 20 min ago | Wet and dirty, 12:40 pm', 'Awake | 1 h 30 min | Since 12:30 pm'])
  assert.deepEqual(spoken(factsOf(here(all), true)).slice(1), ['Diaper | 1 h 20 min ago | Wet and dirty', 'Awake | 1 h 30 min'])
  // Beside a twin's there's no room for "ago".
  assert.deepEqual(spoken(factsOf(here(all), false, true)).slice(0, 2).map((one) => one.split(' | ')[1]), ['1 h 15 min', '1 h 20 min'])
  assert.deepEqual(factsOf(here([]), false), [])
})

test('and what’s ready: today’s medicines, milk that’s still good, and pinned notes', () => {
  const all = newest(
    entry('medicine', now - 6 * hour, { name: 'Vitamin D' }), entry('medicine', now - 25 * hour, { name: 'Tylenol' }),
    entry('milk', now - day, { ml: 120, state: 'ready', where: 'fridge' }), entry('milk', now - day, { ml: 60, state: 'ready' }), entry('milk', now - day, { ml: 90, state: 'ready', where: 'freezer' }),
    entry('milk', now - 5 * day, { ml: 500, state: 'ready', where: 'fridge', until: now - 1 }), entry('milk', now - day, { ml: 500, state: 'used' }),
    entry('note', now - 9 * day, { pinned: true }, { note: 'Spare clothes are in the second drawer.' }), entry('note', now - hour, {}, { note: 'Sunny' }),
  )
  const ready = readyOf(all, now)
  assert.deepEqual([ready.medicines.length, ready.milk, ready.pinned.length], [1, { fridge: 180, freezer: 90 }, 1])
  assert.deepEqual(spoken(factsReady(ready, now, uk, false)), ['Medicine | Vitamin D | given at 13:00', 'Milk | 180 ml in the fridge | and 90 ml in the freezer', 'Note | Spare clothes are in the second drawer.'])
  assert.deepEqual(factsReady({ medicines: [], milk: { fridge: 0, freezer: 0 }, pinned: [] }, now, us, false), [])
  assert.deepEqual(spoken(factsReady({ medicines: [], milk: { fridge: 0, freezer: 90 }, pinned: [] }, now, uk, true)), ['Milk | 90 ml in the freezer'])
})

test('with more than one child it says whose medicine that was, in the order they were born', () => {
  const whose = ({ child: [number = 1] = [] }: Entry) => ['Wren', 'Lark'][number - 1]!
  const vitamin = { name: 'Vitamin D', amount: '400', unit: 'IU' }
  const all = newest(
    entry('medicine', now - hour, vitamin, { child: [2] }), entry('medicine', now - 2 * hour, vitamin, { child: [1] }), entry('note', now, { pinned: true }, { note: 'The left ear', child: [2] }),
  )
  assert.deepEqual(spoken(factsReady(readyOf(all, now), now, us, false, whose)).map((one) => one.replaceAll('\u00a0', ' ')), [
    'Medicine | Vitamin D for Wren | given at 12:00 pm, 400 IU', 'Medicine | Vitamin D for Lark | given at 1:00 pm, 400 IU', 'Note | The left ear | for Lark',
  ])
})

test('while you were away it’s what the others did, and of a night what anyone did', () => {
  const evening = at('2026-12-21T19:00')
  const all = newest(
    entry('sleep', evening + hour), entry('bottle', evening + 4 * hour), entry('diaper', evening + 5 * hour, {}, { by: robin }), entry('diaper', now - 4 * hour),
    entry('diaper', now - 2 * hour, {}, { by: robin }), entry('bath', now - hour), entry('heart', now - hour), entry('diaper', now - 5 * minute, {}, { rev: 0, by: undefined }),
  )
  const since = (from: number) => sinceThen(from, { entries: all, me: robin, now, quiet, zone })
  assert.deepEqual([since(evening).night, since(evening).entries.map((one) => one.kind)], [true, ['diaper', 'bottle']])
  assert.deepEqual([since(now - 5 * hour).night, since(now - 5 * hour).entries.map((one) => one.kind)], [false, ['bath', 'diaper']])
  // Without quiet hours there's no night to tell of.
  assert.equal(sinceThen(evening, { entries: all, me: robin, now, quiet: { ...quiet, quietEndMinute: quiet.quietStartMinute }, zone }).night, false)
})

// ---- Letters ----

const letter = (opens: number | undefined, more: Partial<Entry> = {}, d: Details['letter'] = {}) => entry('letter', now - 9 * day, { to: 'Wren', text: 'Dear Wren,\n\nyou slept.', ...(opens ? { opens } : {}), ...d }, more)

test('a letter waits, opens by itself, and is read', () => {
  assert.ok(isOpen(letter(undefined), now) && isOpen(letter(now), now) && !isOpen(letter(now + 1), now))
  assert.ok(arrived(letter(now), now))
  assert.ok(!arrived(letter(undefined), now) && !arrived(letter(now + 1), now) && !arrived(letter(now, {}, { openedAt: now }), now))
  // The children's are for each parent, but not what one of them wrote to the other.
  assert.ok(isFor(letter(now), ['Ash']) && isFor(letter(now, {}, { to: undefined }), ['Ash']) && isFor(letter(now, {}, { to: 'Robin' }), ['Ash']))
  assert.ok(!isFor(letter(now, {}, { to: 'Ash' }), ['Ash']))
})

test('the next to open comes first, and one for you stays a surprise', () => {
  const [far, near, there, read, surprise, mine] = [
    letter(now + 90 * day), letter(now + day), letter(now - hour), letter(undefined), letter(now + day, {}, { to: 'Robin' }), letter(now + 2 * day, { by: robin }, { to: 'Ash' }),
  ]
  const all = [far, near, there, read, surprise, mine]
  const lists = (number: number, name: string) => lettersOf(all, { number, name }, now)
  assert.deepEqual(lists(robin, 'Robin').folded, [there, near, mine, far])
  assert.deepEqual(lists(robin, 'Robin').read, [read])
  assert.ok(lists(ash, 'Ash').folded.includes(surprise)) // Ash wrote it.
  assert.ok(!lists(ash, 'Ash').folded.includes(mine))
})

test('birthdays start in the morning, at home, whatever the clocks do', () => {
  assert.equal(birthdayAt(wren, 1, zone), Date.parse('2027-10-05T08:00-04:00') / 1000)
  assert.equal(birthdayAt({ born: '2027-02-28', due: null }, 1, zone), at('2028-02-28T08:00'))
  assert.equal(birthdayAt({ born: null, due: '2027-03-01' }, 2, zone), at('2029-03-01T08:00'))
  assert.equal(birthdayAt({ born: null, due: null }, 1, zone), undefined)
  assert.equal(yearsAt(wren, birthdayAt(wren, 18, zone)!, zone), 18)
  assert.equal(yearsAt(wren, birthdayAt(wren, 18, zone)! + day, zone), 0)
})

const around = { child: wren as Child | undefined, paused: false, now, zone, quiet }
const wish = (way: Way, more: Partial<Wish> = {}): Wish => ({ way, years: 18, date: '', ...more })

test('only the ways that make sense are offered', () => {
  assert.deepEqual(opening(wish('age'), around).ways, ['age', 'date', 'now'])
  assert.deepEqual(opening(wish('night'), { ...around, child: undefined }).ways, ['night', 'date', 'now'])
  // At night somebody is up already, and after a loss nobody counts birthdays.
  assert.deepEqual(opening(wish('night'), { ...around, child: undefined, now: at('2026-12-22T03:00') }).ways, ['date', 'now'])
  assert.deepEqual(opening(wish('age'), { ...around, paused: true }).ways, ['date', 'now'])
  // One that isn't there falls back to the first that is.
  assert.equal(opening(wish('night'), around).way, 'age')
  assert.equal(opening(wish('age'), { ...around, child: { ...wren, born: '2023-01-02' } }).least, 4)
})

test('a letter opens when the words say it does', () => {
  assert.equal(opening(wish('age'), around).opens, birthdayAt(wren, 18, zone))
  assert.equal(opening(wish('date', { date: '2027-03-14' }), around).opens, Date.parse('2027-03-14T08:00-04:00') / 1000)
  assert.equal(opening(wish('night'), { ...around, child: undefined }).opens, at('2026-12-22T19:00'))
  assert.equal(opening(wish('night'), { ...around, child: undefined, quiet: { quietStartMinute: 0, quietEndMinute: 0 } }).opens, at('2026-12-22T22:00'))
  for (const past of [wish('now'), wish('date', { date: '2026-12-01' }), wish('date')]) assert.equal(opening(past, around).opens, 0)
})

test('and the words say it plainly', () => {
  const words = (way: Way | undefined, opens: number, more: Partial<Parameters<typeof opensWords>[0]> = {}) => opensWords({ way, opens, to: 'Wren', child: wren, paused: false, ...more }, { local: us, now, quiet })
  const [first, grown] = [birthdayAt(wren, 1, zone)!, birthdayAt(wren, 18, zone)!]
  assert.deepEqual(words('age', grown), { big: 'Opens when Wren turns 18', small: 'October\u00a05, 2044\nYou can read it before then' })
  assert.equal(words('age', first).big, 'Opens on Wren’s first birthday')
  assert.equal(words('age', first, { to: '' }).big, 'Opens on the first birthday')
  assert.equal(words('age', grown, { to: '' }).big, 'Opens when the baby turns 18')
  assert.equal(words('date', first, { paused: true }).big, 'Opens on Oct\u00a05,\u00a02027') // The same day, without the birthday
  assert.equal(words('night', at('2026-12-22T19:00'), { to: 'Ash', child: undefined }).big, 'Opens tonight')
  assert.equal(words('date', 0).big, 'Choose a date in the future')
  assert.deepEqual(words('now', 0), { big: 'Opens now', small: 'Everyone in the family can read it' })
  assert.deepEqual(words('now', 0, { to: 'Ash', child: undefined }), { big: 'Opens now', small: 'Ash will see it in the app' })
  assert.equal(words(undefined, 0).big, 'Letter to Wren')
  // Until it opens, a letter to the other parent is hidden from them, and one to a child from nobody.
  assert.match(words('date', now + 9 * day, { to: 'Ash', child: undefined }).small ?? '', /^Hidden from Ash until then$/)
  assert.match(words('date', now + 9 * day).small ?? '', /^You can read it before then$/)
})

test('a letter that was just saved says where it is', () => {
  const words = (opens: number, to: string, found: string) => opensWords({ opens, to, child: to === 'Ash' ? undefined : wren, paused: false, found }, { local: us, now, quiet }).small
  const [inBook, listed] = [foundIn('Month 3'), foundIn()].map((one) => one.replaceAll('\u00a0', ' '))
  assert.equal(inBook, 'In the baby book, month 3, and under Family, All letters')
  assert.equal(foundIn('Before birth', 'Lark').replaceAll('\u00a0', ' '), 'In Lark’s baby book, before birth, and under Family, All letters')
  assert.equal(listed, 'Under Family, All letters') // What the parents write to each other never gets into the book.
  assert.equal(words(birthdayAt(wren, 18, zone)!, 'Wren', inBook!), `October\u00a05, 2044\n${inBook}`)
  assert.equal(words(0, 'Wren', inBook!), `Everyone in the family can read it\n${inBook}`)
  assert.equal(words(now + 9 * day, 'Ash', listed!), listed)
})

test('a letter is only saved once Clover has it', () => {
  const lines = { big: 'Opens now', small: 'Everyone in the family can read it' }
  assert.deepEqual(savedWords('saved', false, lines), { big: 'Letter saved', small: 'Opens now\nEveryone in the family can read it' })
  assert.deepEqual((['waiting', 'notSaved'] as const).map((save) => savedWords(save, true, lines).big), ['Letter not synced yet', 'Letter not saved'])
  assert.equal(savedWords('waiting', false, lines).big, 'Saving…')
})

test('a letter in the list has a name while it waits, and its first words once it’s read', () => {
  const row = (one: Entry<'letter'>, folded: boolean) => letterRow(one, folded, 'Ash', now, us)
  assert.deepEqual(row(letter(birthdayAt(wren, 1, zone)), true), { big: 'Letter to Wren', small: 'From Ash, opens October\u00a05,\u00a02027' })
  assert.equal(row(letter(at('2026-12-22T19:00')), true).small, 'From Ash, opens at 7:00 pm')
  assert.equal(row(letter(now - 1), true).small, 'From Ash, ready to open')
  assert.deepEqual(row(letter(undefined), false), { big: 'Dear Wren, you slept.', small: 'Ash to Wren, December 13, 2026' })
  const long = row(letter(undefined, {}, { text: 'word '.repeat(40) }), false).big
  assert.ok(long.endsWith('word…') && long.length <= 140)
})

// ---- Firsts and photos ----

test('what a first could be called follows the age, and leaves out the ones they have', () => {
  const firsts = (child: Partial<Child>, used: string[] = []) => firstsFor({ ...wren, ...child }, used, now, us)
  assert.deepEqual(firsts({}), ['First trip', 'First laugh', 'First smile', 'Met the grandparents', 'First walk outside', 'First bath'])
  assert.ok(!firsts({}, ['first laugh']).includes('First laugh'))
  assert.ok(!firsts({ born: '2026-12-20' }).some((one) => /smile|laugh|word|steps/.test(one)))
  // Born early, it's the due date that counts.
  assert.ok(!firsts({ due: '2026-12-10' }).includes('First laugh'))
  for (const born of ['2026-12-20', '2026-06-01', '2025-06-01', null]) assert.ok([5, 6].includes(firsts({ born }).length), String(born))
})

test('a day is written with the age on it, unless there’s none to tell', () => {
  assert.equal(writtenAt(at('2026-12-19T11:12'), wren, us, true), 'December 19, 2026, 11:12 am, at 10 weeks')
  assert.equal(writtenAt(at('2026-12-19T11:12'), undefined, us), 'December 19, 2026')
  assert.equal(writtenAt(at('2026-09-01T11:12'), wren, us), 'September 1, 2026')
  assert.equal(writtenAt(at('2026-12-19T11:12'), wren, us, false, 'Wren and Lark'), 'Wren and Lark, December 19, 2026, at 10 weeks')
})

test('a file with photos says what came of it', () => {
  assert.equal(tookIn({ added: 1, known: 0, strange: 0 }), '1 photo added')
  assert.equal(tookIn({ added: 3, known: 2, strange: 1 }), '3 photos added. 1 couldn’t be added.')
  assert.equal(tookIn({ added: 0, known: 2, strange: 0 }), 'These photos are already on this phone')
  assert.equal(tookIn({ added: 0, known: 0, strange: 2 }), 'Couldn’t add the photos. They may be from a different Clover, or this phone may be full.')
  assert.equal(tookIn({ added: 0, known: 0, strange: 0 }), 'This file has no photos')
})

test('a helper is no parent, but their turn has a name', () => {
  assert.equal(said([entry('turn', now - hour, { takenAt: now - minute, takenBy: jo }, { by: robin })])?.big, 'Jo took over at 1:59 pm')
})
