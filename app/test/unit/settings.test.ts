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
  besideSay, cant, cardsSay, contactsSay, daySay, familySay, lookSay, nightWhy, numberOf, offSay, quietSay, quietWhy, removedSay, seenSay, spelled, stillIn, together, trackSay,
  untilSay,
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
  assert.deepEqual([say(apart), say(apart, true)], ['Wren and Lark', 'Wren and Lark, ages hidden'])
  assert.equal(say([{ name: 'Wren', due: '2027-01-30' }]), 'Wren, due January 30')
  assert.equal(say([{ due: '2027-01-30' }]), 'Baby, due January 30')
  assert.equal(say([]), 'Baby, not born yet')
  assert.equal(say([{ name: 'Wren', born: '2026-10-05' }], true), 'Wren, age hidden')
  assert.equal(daySay('2025-10-05', now, us), 'October 5, 2025') // Its year, once that isn't plain
  assert.equal(daySay('2026-10-05', now, uk), '5 October')
})

test('night mode says that it turns on by itself, and when colors get darker', () => {
  assert.equal(nightWhy(1140, 420, true, us).replaceAll('\u00a0', ' '), 'Night mode is a black screen with dim text. It turns on by itself during quiet hours, 7 pm to 7 am, once the room is dark. You can also turn it on and off in More. From 5 pm, colors are darker.')
  assert.match(nightWhy(60, 420, false, us).replaceAll('\u00a0', ' '), /quiet hours, 1 am to 7 am\. .* From 11 pm, colors are darker\.$/)
  assert.equal(nightWhy(420, 420, true, us), 'Night mode is a black screen with dim text. You can turn it on in More.')
})

test('whose number was removed still has access, and it says so', () => {
  assert.equal(removedSay(numberOf('Jo'), stillIn('Jo')), 'Removed Jo’s number. Jo still has access to Clover.')
  assert.equal(removedSay(numberOf('')), 'Removed')
})

test('what a family tracks is said the shorter way', () => {
  const say = (...off: Kind[]) => trackSay(new Set(off))
  assert.equal(say(), 'Everything')
  assert.equal(say('solids'), 'Everything except solids')
  assert.equal(say('solids', 'pump', 'tube'), 'Everything except pumping and solids') // Breast and bottle are feeds too.
  assert.equal(say('growth'), 'Everything except weight')
  assert.equal(trackSay(new Set(['sleep', 'pump', 'solids', 'medicine', 'temperature', 'growth', 'bath', 'tummy', 'note', 'photo', 'heart']), false), 'Feeds and diapers')
  assert.equal(say('breast', 'bottle', 'tube', 'diaper', 'sleep', 'pump', 'solids', 'medicine', 'temperature', 'growth', 'bath', 'tummy', 'note', 'photo', 'heart'), 'Crying')
  assert.deepEqual([trackSay(new Set(), false), trackSay(new Set(['solids']), false)], ['Everything except crying', 'Everything except solids and crying'])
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
  assert.equal(plain(21.8, 0, { units: american }), 'The Clover box measures 71.2 °F. If another thermometer in the room shows something else, enter that here. The box then corrects its own readings.')
  assert.equal(plain(20.8, -1, { units: american }), 'The Clover box measures 69.4 °F, with a correction of −1.8 °F')
  assert.equal(plain(18.5, 0.4, { units: metric }), 'The Clover box measures 18.5 °C, with a correction of +0.4 °C')
})

test('an hour is short when it can be', () => {
  const minutes = [0, 5, 390, 720, 750, 1140, 1439]
  assert.deepEqual(minutes.map((one) => hourSay(one, us).replace('\u00a0', ' ')), ['midnight', '12:05 am', '6:30 am', 'noon', '12:30 pm', '7 pm', '11:59 pm'])
  assert.deepEqual(minutes.map((one) => hourSay(one, uk)), ['00:00', '00:05', '06:30', '12:00', '12:30', '19:00', '23:59'])
  assert.equal(quietSay(1140, 420, uk), 'Quiet hours 19:00 to 07:00')
  assert.equal(quietSay(1140, 1140, us), 'Quiet hours off')
  assert.deepEqual([[true, true], [true, false], [false, true], [false, false]].map(([flowers, sees]) => quietWhy(flowers!, sees!)), [
    'During these hours, lights that are on get dimmer, but don’t go off. The app goes into night mode when the room is dark.',
    'During these hours, lights that are on get dimmer, but don’t go off. The app goes into night mode.',
    'During these hours, the app goes into night mode when the room is dark', 'During these hours, the app goes into night mode',
  ])
})

test('numbers to call, cards and keys say who and what they are, or that there are none yet', () => {
  const contacts = (some: Partial<Contacts>): Contacts => ({ doctor: null, outOfHours: null, parents: [], others: [], ...some })
  assert.equal(contactsSay(contacts({})), 'None added')
  assert.equal(contactsSay(contacts({ doctor: { name: '', phone: '1' }, outOfHours: { name: '', phone: '2' }, parents: [{ name: 'Robin', phone: '' }] })), 'Doctor and number for nights')
  assert.equal(contactsSay(contacts({ outOfHours: { name: '', phone: '2' }, others: [{ name: 'Jo', phone: '3' }] })), 'Number for nights and Jo')
  assert.equal(cardsSay([]), 'None added')
  assert.equal(cardsSay([{ title: 'Sleep', text: '' }, { title: '', text: 'No nuts.' }, { title: 'Going out', text: '' }]), 'Sleep and going out')
  assert.equal(spelled('0123456789abcdef0123456789abcdef'), '0123 4567 89ab cdef 0123 4567 89ab cdef')
})

// ---- People, phones and keys ----

test('a phone says when it was last here, and what stays when it goes', () => {
  const phone = (some: Partial<PhoneInList>) => ({ phone: 3, role: 'helper', person: 3, name: 'Jo', seen: 4, ...some }) as PhoneInList
  const say = (some: Partial<PhoneInList>) => seenSay(phone(some)).replaceAll('\u00a0', ' ')
  const seen = [4, 60, 3600, 86400, 3 * 86400 + 5, null].map((one) => say({ seen: one }))
  assert.deepEqual(seen, ['Online', 'Last online 1 min ago', 'Last online 1 h ago', 'Last online 1 day ago', 'Last online 3 days ago', 'Not online since the Clover box last restarted'])
  assert.deepEqual([90, 86400, null].map((one) => say({ role: 'key', seen: one })), ['Last used 2 min ago', 'Last used 1 day ago', 'Not used since the Clover box last restarted'])
  assert.equal(seenSay(phone({ seen: null }), '2:36 pm'), 'Not online since 2:36 pm')
  assert.equal(say({ waiting: true }), 'Not used yet')
  assert.equal(say({ ended: true }), 'Access ended')
  assert.equal(untilSay(null, now, us), 'Access has no end date')
  assert.match(untilSay(now + 3600, now, us), /^Access until .*4:00 pm$/)
  assert.match(offSay({ role: 'helper' }, 'Jo', false), /^If you remove it, Jo can’t open Clover on that phone\. Entries by Jo are kept\.$/)
  assert.match(offSay({ role: 'parent' }, 'Ash', false), /The entries already on it stay there\. Entries by Ash are kept\.$/)
  assert.match(offSay({ role: 'parent' }, 'Robin', true), /^If you remove it, you can’t open Clover on this phone\. Your entries stay on the Clover box\./)
  assert.equal(offSay({ role: 'helper', waiting: true }, 'Jo', false), 'Jo can’t join with this code anymore')
  assert.equal(offSay({ role: 'key' }, 'Home Assistant', false), 'Home Assistant loses access. Its entries are kept.')
})

test('whatever Clover answers, there is a sentence for it', () => {
  const codes: ErrorCode[] = ['away', 'late', 'strange', 'last_parent', 'not_found', 'full', 'not_allowed', 'bad_request', 'not_saved']
  for (const code of codes) assert.match(cant(code), /^[A-Z][^!?]+$/, code)
})

// ---- Looks ----

test('there is one list of looks, and both Settings and setup show all of it', () => {
  assert.deepEqual(Object.keys(lookWords).sort(), [...looks].sort())
  for (const look of looks) for (const night of ['amber', 'red'] as const) {
    assert.match(lookSay({ look, night } as Choices), new RegExp(`^Design: ${lookWords[look].name}\\. Night\\smode: (warm amber|deep red)$`))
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
