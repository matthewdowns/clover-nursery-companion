// What Settings says before anyone opens a page of it, and the small sums behind its pages.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import type { ErrorCode } from '../../src/core/api.ts'
import type { Child, Contacts } from '../../src/core/shared.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Kind, PhoneInList } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { includes, inC, inF, inFeet, inMeters, clockOf, minutesOf, offsetFor, putBackAt, quietIn, swapped } from '../../src/screens/settings/sums.ts'
import { looks, type Choices } from '../../src/ui/choices.ts'
import { lookWords } from '../../src/words/looks.ts'
import {
  besideSay, cant, cardsSay, contactsSay, dataSay, daySay, familySay, lookSay, offSay, quietSay, quietWhy, seenSay, spelled, together, trackSay, untilSay,
} from '../../src/words/settings.ts'
import { hourSay, type Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const us: Local = { zone: posixZone('CST6CDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-06:00')

// ---- The first page ----

test('a list ends as someone would say it, and a long one says how many more there are', () => {
  const names = ['Robin', 'Ash', 'Jo', 'Wren', 'Lou', 'Sam']
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => together(names.slice(0, n))), [
    '', 'Robin', 'Robin and Ash', 'Robin, Ash and Jo', 'Robin, Ash, Jo and Wren', 'Robin, Ash, Jo and 2 more', 'Robin, Ash, Jo and 3 more',
  ])
})

test('the family is its children and their day, before and after they are here', () => {
  const child = (some: Partial<Child>) => ({ name: '', born: null, due: null, ...some }) as Child
  const say = (children: Partial<Child>[], paused = false) => familySay(children.map(child), paused, now, us)
  assert.equal(say([{ name: 'Wren', born: '2026-10-05' }]), 'Wren, born October 5')
  assert.equal(say([{ name: 'Wren', born: '2026-10-05' }, { name: 'Robin', born: '2026-10-05' }]), 'Wren and Robin, born October 5')
  assert.equal(say([{ name: 'Wren', born: '2026-10-05', number: 1 }, { born: '2026-10-05', number: 2 }]), 'Wren and Baby 2, born October 5')
  const apart = [{ name: 'Wren', born: '2024-06-20', number: 1 }, { name: 'Lark', born: '2026-12-11', number: 2 }]
  assert.deepEqual([say(apart), say(apart, true)], ['Wren and Lark', 'Wren and Lark, paused'])
  assert.equal(say([{ name: 'Wren', due: '2027-01-30' }]), 'Wren, due January 30')
  assert.equal(say([{ due: '2027-01-30' }]), 'A baby, due January 30')
  assert.equal(say([]), 'A baby, still on the way')
  assert.equal(say([{ name: 'Wren', born: '2026-10-05' }], true), 'Wren, paused')
  assert.equal(daySay('2025-10-05', now, us), 'October 5, 2025') // Its year, once that isn't plain
  assert.equal(daySay('2026-10-05', now, uk), '5 October')
})

test('what a family tracks is said the shorter way', () => {
  const say = (...off: Kind[]) => trackSay(new Set(off))
  assert.equal(say(), 'Everything')
  assert.equal(say('solids'), 'Everything but solids')
  assert.equal(say('solids', 'pump', 'tube'), 'Everything but pumping and solids') // Breast and bottle are feeds too.
  assert.equal(say('sleep', 'pump', 'solids', 'medicine', 'temperature', 'bath', 'tummy', 'note', 'photo', 'heart'), 'Feeds and diapers')
  assert.equal(say('breast', 'bottle', 'tube', 'diaper', 'sleep', 'pump', 'solids', 'medicine', 'temperature', 'bath', 'tummy', 'note', 'photo', 'heart'), 'Nothing right now')
})

test('another thermometer puts Clover’s right, also a second time and in °F', () => {
  assert.equal(offsetFor(0, 21.8, 20.6), -1.2)
  assert.equal(offsetFor(-1.2, 20.6, 20.9), -0.9)
  for (let typed = 60; typed < 80; typed += 0.1) {
    const reads = 21.8 // The sensor itself, in °C
    const says = reads + offsetFor(0, reads, (typed - 32) / 1.8)
    assert.ok(Math.abs(says * 1.8 + 32 - typed) < 0.1, `${typed} is ${says * 1.8 + 32}`)
  }
  const plain = (...one: Parameters<typeof besideSay>) => besideSay(...one).replaceAll('\u00a0', ' ')
  assert.equal(plain(21.8, 0, { units: american }), 'Clover says 71.2 °F. If the other one is right, write down what it says.')
  assert.equal(plain(20.8, -1, { units: american }), 'Clover says 69.4 °F. 1.8 °F is taken off what its sensor reads.')
  assert.equal(plain(18.5, 0.4, { units: metric }), 'Clover says 18.5 °C. 0.4 °C is added to what its sensor reads.')
})

test('an hour is short when it can be', () => {
  const minutes = [0, 5, 390, 720, 750, 1140, 1439]
  assert.deepEqual(minutes.map((one) => hourSay(one, us).replace('\u00a0', ' ')), ['midnight', '12:05 am', '6:30 am', 'noon', '12:30 pm', '7 pm', '11:59 pm'])
  assert.deepEqual(minutes.map((one) => hourSay(one, uk)), ['00:00', '00:05', '06:30', '12:00', '12:30', '19:00', '23:59'])
  assert.equal(quietSay(1140, 420, uk), 'Quiet from 19:00 to 07:00')
  assert.equal(quietSay(1140, 1140, us), 'No quiet hours')
  assert.deepEqual([[true, true], [true, false], [false, true], [false, false]].map(([flowers, sees]) => quietWhy(flowers!, sees!)), [
    'The flowers stay dim then, and phones turn dark once the room is.', 'The flowers stay dim then, and phones turn dark.',
    'Phones turn dark once the room is.', 'Phones turn dark then.',
  ])
})

test('numbers to call, cards and keys say who and what they are, or that there are none yet', () => {
  const contacts = (some: Partial<Contacts>): Contacts => ({ doctor: null, outOfHours: null, parents: [], others: [], ...some })
  assert.equal(contactsSay(contacts({})), 'None yet')
  assert.equal(contactsSay(contacts({ doctor: { name: '', phone: '1' }, outOfHours: { name: '', phone: '2' }, parents: [{ name: 'Robin', phone: '' }] })), 'The doctor and after hours')
  assert.equal(contactsSay(contacts({ outOfHours: { name: '', phone: '2' }, others: [{ name: 'Jo', phone: '3' }] })), 'After hours and Jo')
  assert.equal(cardsSay([]), 'Nothing written yet')
  assert.equal(cardsSay([{ title: 'Sleep', text: '' }, { title: '', text: 'No nuts.' }, { title: 'Going out', text: '' }]), 'Sleep and going out')
  assert.equal(spelled('0123456789abcdef0123456789abcdef'), '0123 4567 89ab cdef 0123 4567 89ab cdef')
})

test('Your data says about how many entries there are', () => {
  assert.deepEqual([undefined, 0, 19, 24, 1234].map((entries) => dataSay(entries, us)), ['Copies, and starting over', 'A few entries', 'A few entries', 'About 20 entries', 'About 1,230 entries'])
})

// ---- People, phones and keys ----

test('a phone says when it was last here, and what stays when it goes', () => {
  const phone = (some: Partial<PhoneInList>) => ({ phone: 3, role: 'helper', person: 3, name: 'Jo', seen: 4, ...some }) as PhoneInList
  const seen = [4, 60, 3600, 86400, 3 * 86400 + 5, null].map((one) => seenSay(phone({ seen: one })))
  assert.deepEqual(seen, ['Here now', 'Here 1 min ago', 'Here 1 h ago', 'Here a day ago', 'Here 3 days ago', 'Not here since Clover started'])
  assert.deepEqual([90, 86400, null].map((one) => seenSay(phone({ role: 'key', seen: one }))), ['Used 2 min ago', 'Used a day ago', 'Not used since Clover started'])
  assert.equal(seenSay(phone({ waiting: true })), 'Not used yet')
  assert.equal(seenSay(phone({ ended: true })), 'Their time is over')
  assert.equal(untilSay(null, now, us), 'Until we remove them')
  assert.match(untilSay(now + 3600, now, us), /^Until .*4:00 pm$/)
  assert.match(offSay({ role: 'helper' }, 'Jo', false), /What Jo wrote stays\. To come back, they need a new code\.$/)
  assert.match(offSay({ role: 'parent' }, 'Ash', false), /keeps the copy it has\. What Ash wrote stays\. To come back, they ask to join again\.$/)
  assert.match(offSay({ role: 'parent' }, 'Robin', true), /^This phone can’t see or log anything new then\./)
  assert.equal(offSay({ role: 'helper', waiting: true }, 'Jo', false), 'The code stops working.')
  assert.equal(offSay({ role: 'key' }, 'Home Assistant', false), 'Home Assistant can’t do anything here from then on. What it logged stays.')
})

test('whatever Clover answers, there is a sentence for it', () => {
  const codes: ErrorCode[] = ['away', 'late', 'strange', 'last_parent', 'not_found', 'full', 'not_allowed', 'bad_request', 'not_saved']
  for (const code of codes) assert.match(cant(code), /^[A-Z][^!?]+\.$/, code)
})

// ---- Looks ----

test('there is one list of looks, and both Settings and setup show all of it', () => {
  assert.deepEqual(Object.keys(lookWords).sort(), [...looks].sort())
  for (const look of looks) for (const night of ['amber', 'red'] as const) {
    assert.match(lookSay({ look, night } as Choices), new RegExp(`^${lookWords[look].name}, (warm amber|deep red) at night$`))
  }
  const screens = join(import.meta.dirname, '../../src/screens')
  const read = (...file: string[]) => readFileSync(join(screens, ...file), 'utf8')
  assert.match(read('join', 'looks.tsx'), /\blooks\.map\(/)
  const having = (part: RegExp) => (readdirSync(screens, { recursive: true }) as string[]).filter((file) => file.endsWith('.tsx') && part.test(read(file)))
  assert.deepEqual(having(/<LookChooser/).sort(), ['join/me.tsx', 'settings/look.tsx'])
  assert.deepEqual(having(/'(hills|bloom|blocks)',\s*'(hills|bloom|blocks)'/), []) // None is typed by hand.
})

// ---- Sums ----

test('what someone types comes back the same', () => {
  for (let minutes = 0; minutes < 1440; minutes++) assert.equal(minutesOf(clockOf(minutes)), minutes)
  assert.equal(clockOf(390), '06:30')
  for (let feet = -1300; feet <= 16400; feet++) {
    const back = inFeet(inMeters(feet))
    assert.ok(feet % 10 ? inMeters(back) === inMeters(feet) : back === feet, `${feet} feet came back as ${back}`)
  }
  for (let fahrenheit = 41; fahrenheit <= 104; fahrenheit++) assert.equal(inF(inC(fahrenheit)), fahrenheit)
})

test('quiet hours are in one piece in a day from noon to noon, unless they go over noon', () => {
  assert.deepEqual(quietIn(1320, 390), [[10, 18.5]])
  assert.deepEqual(quietIn(0, 720), [[12, 24]])
  assert.deepEqual(quietIn(720, 60), [[0, 13]])
  assert.deepEqual(quietIn(660, 780), [[0, 1], [23, 24]])
})

test('a change to a list finds the one it is about, wherever another phone has moved it', () => {
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((title) => ({ title }))
  assert.deepEqual(swapped([a, b, c], { title: 'b' }, d), [a, d, c])
  assert.deepEqual(swapped([c, b, a], { title: 'b' }), [c, a])
  assert.deepEqual(swapped([a, c], { title: 'b' }, d), [a, c, d]) // It was removed there, and changed here: nothing written is lost.
  assert.deepEqual(swapped([a, c], { title: 'b' }), [a, c])
  assert.deepEqual(swapped([a, d], undefined, { title: 'd' }), [a, d]) // Twice is as good as once.
  assert.deepEqual(putBackAt([a, c], 1, b!), [a, b, c])
  assert.deepEqual(putBackAt([a], 5, b!), [a, b])
  assert.deepEqual(putBackAt([a, b], 0, { title: 'b' }), [a, b])
  assert.ok(includes([a, b], { title: 'a' }) && !includes([a, b], c))
})
