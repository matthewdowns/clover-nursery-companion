// What the sheets about care say and count. A mistake here could hurt someone, so the rules are written out.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { logOf } from '../../src/day/log.ts'
import { amountOf } from '../../src/words/entries.ts'
import { givenBefore, givenLately, maybeSame, type Dose } from '../../src/screens/care/given.ts'
import { agesOf, pointsOf, scaleOf, type Measure } from '../../src/screens/care/points.ts'
import { fits, inRange, isWhole, pointed } from '../../src/screens/care/reading.ts'
import { countDays, dosesOf, type Notes } from '../../src/screens/care/sums.ts'
import * as care from '../../src/words/care.ts'
import * as health from '../../src/words/health.ts'
import type { Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour, day] = [60, 3600, 86400]
const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00')
const plain = (words: string) => words.replaceAll('\u00a0', ' ')

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: when, zone: 0, rev: 1, d, ...more }) as unknown as Entry<K>
const dose = (name: string, ago: number, more: Partial<Entry> = {}, amount = '2.5 mL') => entry('medicine', now - ago, { name, amount }, { by: 1, ...more }) as Dose

// ---- Health texts ----

const countries = ['US', 'GB', 'FR', null]
const ways = ['breast', 'bottle', 'both', 'tube', 'see', undefined] as const
const lines = (told: health.Told) => [told.lead, ...(told.then ? [told.then] : []), ...told.signs ?? [], ...told.lines]
const cards = (country: string | null): health.Told[] => [
  ...[0, 3, 6, 7].flatMap((months) => (['C', 'F'] as const).map((unit) => health.temperatureCard(country, months, 'Wren', unit))),
  health.medicineFoot(country, 'Wren'), ...[health.feverMedicine(country, 2, 'Wren') ?? []].flat(), health.diaperCard(country), health.coloursWorthACall(country), health.reaction(country),
  ...health.emergencySigns(country), ...health.newbornSigns(country, 0),
  health.sleepCard(country), health.earlyWeight(country), health.sleepyFeed(country, 'Wren'), health.feelForWarmth(['Wren']),
]
const days = (country: string | null) => Array.from({ length: health.lastFirstDay + 1 }, (_, n) => n).flatMap((n) =>
  ways.flatMap((feeds) => [false, true].map((early) => health.whatToExpect(country, n, { name: 'Wren', feeds, early } as never))))

test('every health text says whose words they are, with a page to read and the day it was checked', () => {
  const official = /^https:\/\/([a-z0-9-]+\.)*(nhs\.uk|nice\.org\.uk|healthychildren\.org|aap\.org|poison\.org|poisonhelp\.org|988lifeline\.org|womenshealth\.gov|postpartum\.net|samaritans\.org|cry-sis\.org\.uk|findahelpline\.com|iasp\.info|gov\.uk|hrsa\.gov|cdc\.gov|fda\.gov|lullabytrust\.org\.uk)\//
  for (const country of countries) {
    const hard = health.hardNow(country, 'Wren')
    const from = [...cards(country).flatMap((one) => [...one.from, ...one.calls.map((call) => call.from)]), ...days(country).flatMap((one) => one.from), ...hard.from, ...health.helplines(country).map((one) => one.from)]
    assert.ok(from.length > 20)
    for (const one of from) {
      assert.match(one.url, official, one.page)
      assert.match(one.checked, /^20\d\d-\d\d-\d\d$/)
      assert.ok(one.by && one.page, one.url)
      assert.match(one.country, /^(US|GB|)$/) // Empty for the list of every country's helplines
    }
    if (country !== 'FR' && country !== null) for (const one of cards(country)) assert.ok(one.from.length, one.lead)
  }
})

test('beside medicines stands what the temperature card says about fever medicine, until they’re 3 months old', () => {
  const words = (country: string | null, months: number, name = 'Wren') => health.feverMedicine(country, months, name)?.lines.join()
  assert.deepEqual([words('US', 0), words('US', 2, ''), words('US', 3), words(null, 0), words('FR', 0)], [
    'Don’t give Wren any fever medicine before a doctor has seen Wren.', 'Don’t give your baby any fever medicine before a doctor has seen your baby.', undefined, undefined, undefined,
  ])
  for (const country of ['US', 'GB']) {
    const [card, here] = [health.temperatureCard(country, 2, 'Wren', 'F'), health.feverMedicine(country, 2, 'Wren')!]
    assert.ok(here.from.every((one) => card.from.includes(one)) && here.lines.every((one) => card.lines.includes(one)))
  }
})

test('a health text says whose words it has', () => {
  assert.deepEqual([health.medicineFoot('US', '').from, health.diaperCard('GB').from, [...health.medicineFoot('US', '').from, ...health.diaperCard('US').from]].map(health.saidBy), [
    'Source: Poison Control', 'Source: NHS', 'Sources: Poison Control and American Academy of Pediatrics',
  ])
})

test('when to call goes by what there is to do: an ambulance first, and the signs of a newborn up to 12 weeks', () => {
  const leads = (country: string | null, months: number) => [...health.emergencySigns(country), ...health.newbornSigns(country, months)].map((one) => plain(one.lead))
  assert.deepEqual(leads('US', 2), ['Call 911 for any of these:', 'Go to the emergency room for any of these:', 'Call the doctor right away for any of these:'])
  assert.deepEqual(leads('US', 3), ['Call 911 for any of these:'])
  // At every age, and in every country
  for (const country of countries) assert.ok(health.emergencySigns(country, 'Wren')[0]!.lines.some((sign) => /^Wren (has|is having) a seizure/.test(sign)), `${country}`)
  const uk = ['Call 999 or go to A&E for any of these:', 'Call 111 if you’re worried about any symptom, or don’t know what to do.']
  assert.deepEqual(leads('GB', 0), [...uk, 'Ask for an urgent GP or midwife appointment, or call 111, for any of these:'])
  assert.deepEqual(leads('GB', 1), uk)
  // Where nobody has said which country it is, there's no number that could be the wrong one.
  for (const country of ['FR', null]) for (const one of [...health.emergencySigns(country), ...health.newbornSigns(country, 0)]) assert.doesNotMatch(lines(one).join(), /\d{3}/)
})

// What a page says to do about each sign: one in a list goes with the line above it, and a sentence has its own.
const advice = (one: health.Told) => [one.lead, ...(one.signs ?? []).map((sign) => `${one.then ?? one.lead} ${sign}`), ...one.lines.map((line) => (one.lead.endsWith(':') && !one.signs ? `${one.lead} ${line}` : line))].map(plain)
const sameEverywhere: Record<string, [sign: RegExp, todo: RegExp][]> = {
  US: [
    [/can’t be woken up/, /^Call 911 /],
    [/has a seizure/, /^Call 911 /],
    [/hard to wake up/, /go to the emergency room/i],
    [/used to wake up to eat|doesn’t want to eat|unusually fast|turn yellow|bleeds more than/, /call the doctor right away|^Also call right away/i],
    [/yellow.* doesn’t finish feeds/, /go to the emergency room/i],
  ],
  GB: [
    [/can’t be woken up|hard to wake up|limp, floppy/, /^Call 999 or go to A&E /],
    [/used to wake up for feeds|eyes look yellow|turn yellow later/, /ask for an urgent GP or midwife appointment, or call 111/i],
    [/first 24 hours after|sleepier than normal/, /call 999 or go to A&E/i],
  ],
}

test('a sign has the same thing to do on both pages, and both say when waking a newborn isn’t one', () => {
  for (const [country, signs] of Object.entries(sameEverywhere)) {
    const call = [...health.emergencySigns(country, 'Wren'), ...health.newbornSigns(country, 0, 'Wren')].flatMap(advice)
    for (let day = 0; day <= health.lastFirstDay; day++) for (const feeds of ['breast', 'bottle', 'both'] as const) {
      const expected = health.whatToExpect(country, day, { name: 'Wren', feeds, early: false })
      const expect = [...expected.parts.flatMap((part) => plain(part.words).split(/(?<=\.) /)), ...advice(expected.call)]
      for (const page of [call, expect]) {
        for (const [sign, todo] of signs) {
          const those = page.filter((words) => sign.test(words))
          assert.ok(those.length, `${country}, day ${day}: ${sign}`)
          for (const words of those) assert.match(words, todo)
        }
        assert.ok(page.some((words) => /you may need to wake|some babies may need to be woken/.test(words)))
      }
    }
  }
  // How often somebody with a feeding tube is fed is up to their care team.
  const tube = [...health.newbornSigns('US', 0, 'Wren', true), health.whatToExpect('US', 3, { name: 'Wren', feeds: 'tube', early: false }).call].flatMap(advice).join(' ')
  assert.doesNotMatch(tube, /need to wake/)
})

test('no health text has a hole in it, shouts, or promises that a baby is well', () => {
  const never = /undefined|null|NaN|\[object|\s\s|!|\b(don.t worry|nothing to worry|is fine|perfectly|should be (ok|fine)|all is well|normal for (him|her)|safe dose|next dose|too soon)\b/i
  for (const country of countries) {
    const all = [...cards(country).flatMap(lines), ...days(country).flatMap((one) => [one.early ?? '', ...one.parts.flatMap((part) => [part.title, part.words]), ...lines(one.call)]), ...Object.values(health.hardNow(country, 'Wren')).slice(0, 3).flat() as string[]]
    for (const words of all) assert.doesNotMatch(words, never)
  }
  // Without a name there's still a sentence.
  for (const country of countries) for (const one of [health.temperatureCard(country, 0, '', 'F'), health.medicineFoot(country, ''), ...health.emergencySigns(country), ...health.newbornSigns(country, 0), health.whatToExpect(country, 1, { name: '', feeds: 'both', early: false }).call]) {
    for (const words of lines(one)) assert.doesNotMatch(words, /\s\s|^\s|(^|\. )[a-z]/)
  }
})

test('the lines beside a diaper name each sign, say that one is enough, and open for each colour they name', () => {
  const all = (country: string, days?: number) => lines(health.diaperCard(country, 'Wren', days)).map(plain)
  const [lead, right, ...rest] = ['Signs of too little water in the body (dehydration)', 'Call the doctor right away if you see even one of these:', 'Wren’s pee is dark', 'Wren’s mouth is very dry', 'Wren cries with fewer tears than usual']
  assert.deepEqual(all('US'), [lead, right, 'Wren hasn’t peed for more than 8 hours', ...rest])
  assert.deepEqual(all('GB'), ['Call 999 or go to A&E if Wren hasn’t peed in the past 12 hours.'])
  // In the first days there are only two or three wet ones, so a long time without one says less.
  for (const days of [0, 4]) assert.deepEqual(all('US', days), [lead, 'In the first 4 days after birth, call the doctor within 24 hours if Wren hasn’t peed for more than 8 hours. Call right away if you see even one of these:', ...rest])
  // The NHS has the same 12 hours for them, and says beside it how few to expect.
  for (const days of [0, 2]) assert.deepEqual(all('GB', days), [...all('GB'), 'In the first 48 hours after the birth, only 2 or 3 wet nappies are likely. If you’re worried that Wren isn’t peeing enough, call your midwife or 111.'])
  assert.deepEqual([all('US', 5), all('GB', 3)], [all('US'), all('GB')])
  for (const country of ['US', 'GB']) assert.match(health.coloursWorthACall(country).signs!.join(' '), country === 'US' ? /White or light gray.*Red poop, or black/ : /Pale or creamy.*red or black/)
  assert.deepEqual(['white', 'grey', 'red', 'black', 'yellow', 'brown', 'green', 'orange'].map((one) => health.worthACall.has(one)), [true, true, true, true, false, false, false, false])
  assert.deepEqual([care.callDoctor('Wren'), care.callDoctor(''), care.callOutOfHours('Nurse line'), care.callOutOfHours('HealthLink')], ['Call Wren’s doctor', 'Call the doctor', 'Call nurse line', 'Call HealthLink'])
})

test('the temperature card goes by country and age, and there is no way to give it a reading', () => {
  assert.equal(health.temperatureCard.length, 4)
  const lead = (country: string | null, months: number, unit: 'C' | 'F' = 'F') => plain(health.temperatureCard(country, months, 'Wren', unit).lead)
  assert.equal(lead('US', 0), '100.4 °F (38 °C) or higher: call the doctor right away, day or night.')
  assert.equal(lead('US', 2, 'C'), '38 °C (100.4 °F) or higher: call the doctor right away, day or night.')
  assert.match(lead('GB', 2, 'C'), /^38 °C or higher: call 999 or go to A&E\.$/)
  assert.match(lead('GB', 4, 'C'), /^39 °C or higher/)
  assert.match(lead('FR', 0), /Call the doctor for any temperature that worries you/)
  assert.equal(lead(null, 0), 'Call the doctor for any temperature that worries you.') // Nobody has said yet, which isn't the same
  // The youngest get the strictest one, whichever way their age is counted.
  const early = { born: '2026-09-15', due: '2026-11-10' }
  assert.equal(health.cardMonths(early, now, us), 1)
  assert.equal(health.cardMonths({ born: '2026-09-15', due: null }, now, us), 3)
  assert.equal(health.cardMonths({ born: null, due: null }, now, us), 0)
  assert.equal(health.cardMonths(undefined, now, us), 0)
  // On the day they turn 3 months, it's still the younger card.
  assert.equal(health.cardMonths({ born: '2026-09-22', due: null }, now, us), 2)
})

test('numbers to call are written as they are dialled', () => {
  const numbers = countries.flatMap((country) => [...cards(country).flatMap((one) => one.calls), ...health.helplines(country)])
  for (const { number, url } of numbers) assert.ok(number ? /^[\d\s-]+$/.test(number) : /^https:/.test(url ?? ''))
  const of = (country: string) => health.helplines(country).map((one) => one.number)
  assert.ok(of('US').includes('988') && of('US').includes('1-833-852-6262'))
  assert.ok(of('GB').includes('116 123'))
  assert.ok(health.medicineFoot('US', 'Wren').calls.some((one) => one.number === '1-800-222-1222'))
  assert.deepEqual(health.medicineFoot('GB', 'Wren').calls.map((one) => one.number), ['999', '111'])
})

test('each of the first 15 days has something to read, for every way of feeding', () => {
  for (const country of countries) for (const one of days(country)) {
    assert.ok(one.parts.length >= 2)
    for (const part of one.parts) assert.match(part.words, /[.?]$/)
    assert.ok(one.call.lead)
  }
  const words = (feeds: string) => Array.from({ length: 15 }, (_, n) => health.whatToExpect('US', n, { name: 'Wren', feeds, early: false } as never).parts.map((part) => part.words).join(' ')).join(' ')
  assert.doesNotMatch(words('bottle'), /\bbreast\b/i)
})

test('what was logged that day comes with its number, and a kind nobody logged says so', () => {
  const { feeds, wet, dirty } = care.loggedOf
  assert.deepEqual([feeds(12), wet(1), dirty(2)], ['12 feeds', '1 wet diaper', '2 dirty diapers'])
  assert.equal(dirty(0), 'No dirty diapers logged')
})

test('a baby born in the evening is still in their first 24 hours on day 1', () => {
  const skin = (country: string, day: number) => plain(health.whatToExpect(country, day, { name: 'Wren', feeds: 'breast', early: false }).parts.find((part) => part.title.startsWith('Yellow skin'))!.words)
  for (const day of [0, 1]) assert.match(skin('GB', day), /^If Wren’s skin or eyes turn yellow in the first 24 hours after the birth, call 999 or go to A&E\./)
  for (let day = 1; day <= health.lastFirstDay; day++) assert.match(skin('GB', day), /not feeding, call 999 or go to A&E\.$/)
  for (let day = 0; day <= health.lastFirstDay; day++) assert.match(skin('US', day), /^If Wren’s skin or eyes turn yellow.*, call the doctor right away\./)
})

test('a page that was checked long ago says so', () => {
  const from = [{ country: 'US', by: 'the AAP', page: 'Fever', url: 'https://www.healthychildren.org/', checked: '2026-12-21' }]
  assert.equal(health.gettingOld(from, at('2027-12-01T12:00Z'), us), '')
  assert.match(plain(health.gettingOld(from, at('2028-01-15T12:00Z'), us)), /^Checked on December 21, 2026/)
})

// ---- Medicine ----

test('what was given in the past 24 hours, from this phone and from Clover, once each', () => {
  const [a, b, old, theirs] = [dose('Vitamin D', 6 * hour), dose('Tylenol', 2 * hour), dose('Tylenol', 25 * hour), dose('Ibuprofen', hour, { by: 2 })]
  const none = new Set<string>()
  assert.deepEqual(givenLately([a, b, old], [], none, 1, now), [b, a])
  assert.deepEqual(givenLately([a, b, old], [b, theirs], none, 1, now), [theirs, b, a])
  // This phone's own change of it is newer than what Clover said a moment ago.
  const changed = { ...b, d: { ...b.d, amount: '5 mL' } } as Dose
  assert.equal(amountOf(givenLately([changed], [b], none, 1, now)[0]!), '5 mL')
  // One that was here and has gone was removed.
  assert.deepEqual(givenLately([a], [theirs], new Set([theirs.id]), 1, now), [a])
  assert.deepEqual(givenLately([], [dose('Zinc', hour, { removed: true } as never)], none, 1, now), [])
  assert.deepEqual(givenLately([dose('Zinc', hour, { child: [2] })], [], none, 1, now), [])
})

test('it asks about a dose that may be the same one, and only then', () => {
  const ask = (doses: Dose[], name: string, ago = 0, me = 1, id?: string) => maybeSame(doses, { name, at: now - ago, ...(id ? { id } : {}) }, now, me)
  const mine = dose('Infant Tylenol', 5 * hour)
  assert.equal(ask([mine], 'infant tylenol '), mine)
  assert.equal(ask([mine], 'Tylenol'), mine)
  assert.equal(ask([mine], 'Ibuprofen'), undefined)
  assert.equal(ask([mine], ''), undefined)
  assert.equal(ask([dose('Tylenol', 6 * hour)], 'Tylenol'), undefined)
  // It works both ways, for a dose that's written down later.
  assert.equal(ask([dose('Tylenol', hour)], 'Tylenol', 5 * hour)?.d.name, 'Tylenol')
  // Whatever somebody else logged a moment ago, under any name, and also if nobody knows who it was
  assert.equal(ask([dose('Paracetamol', 10 * minute, { by: 2 })], 'Tylenol')?.d.name, 'Paracetamol')
  assert.equal(ask([dose('Paracetamol', 10 * minute, { by: undefined } as never)], 'Tylenol')?.d.name, 'Paracetamol')
  assert.equal(ask([dose('Paracetamol', 20 * minute, { by: 2 })], 'Tylenol'), undefined)
  assert.equal(ask([dose('Paracetamol', 3 * hour, { by: 2, loggedAt: now - 60 })], 'Tylenol')?.d.name, 'Paracetamol')
  assert.equal(ask([dose('Paracetamol', 10 * minute)], 'Tylenol'), undefined)
  // Never about itself
  assert.equal(ask([mine], 'Infant Tylenol', 5 * hour, 1, mine.id), undefined)
})

test('what was given before fills in the form as it was, the latest first', () => {
  const all = [dose('Vitamin D', hour, {}, '400 IU'), dose('Tylenol', 2 * hour), dose('vitamin d', day, {}, '400 iu'), dose('Tylenol', 2 * day, {}, '5 mL'), dose('', hour)]
  assert.deepEqual(givenBefore(all, 1), [{ name: 'Vitamin D', amount: '400 IU' }, { name: 'Tylenol', amount: '2.5 mL' }, { name: 'Tylenol', amount: '5 mL' }])
  assert.equal(givenBefore(Array.from({ length: 20 }, (_, i) => dose(`Drops ${i}`, i)), 1).length, 6)
  assert.equal(amountOf(entry('medicine', now, { amount: '2.5', unit: 'mL' }) as Dose), '2.5 mL')
})

test('nothing about medicine gives advice', () => {
  const never = /next dose|\bsafe|\bdue\b|too soon|\btotal|overdue|\bmax|allowed|\bwait\b/i
  const said = [
    ...(Object.entries(care).flatMap(([name, one]) => (typeof one === 'string' && name !== 'sleepy' && name !== 'nextDose' ? one : [])) as string[]),
    care.sameDose({ name: 'Tylenol', at: now, sure: true }, 'Ash', us), care.mayMiss(now - hour, now, us), care.mayMiss(null, now, us),
  ]
  for (const words of said) assert.doesNotMatch(words, never)
  assert.equal(care.nextDose, 'Clover doesn’t know when the next dose is allowed. Read the label or ask the doctor.')
  assert.equal(plain(care.sameDose({ name: 'Tylenol', at: now - 50 * minute, sure: true }, 'Ash', us)), 'Ash logged Tylenol at 2:10 pm. Did you give it a second time?')
  assert.equal(care.sameDose({ name: 'Tylenol', at: now, sure: false }, 'you', us, 'Vitamin D'), 'You logged Tylenol. Did you give Vitamin D as well?')
  assert.equal(plain(care.mayMiss(now - 105 * minute, now, us)), 'The Clover box is offline. Some entries after 1:15 pm may be missing.')
})

// ---- Temperature ----

test('nothing given is never claimed, just what was logged, and where', () => {
  assert.equal(care.nothingFor(''), 'No medicine logged in the last 24 hours')
  assert.equal(care.nothingFor('Lark'), 'No medicine logged for Lark in the last 24 hours')
  assert.equal(care.nothingHereFor('Lark'), 'No medicine logged for Lark on this phone in the last 24 hours')
})

test('both answers about a second dose say what happens then', () => {
  assert.deepEqual([care.same, care.different(), care.different(true)], ['No, it’s already logged', 'Yes, log it', 'Yes, save it'])
})

test('the last days in short leave out what wasn’t logged', () => {
  assert.deepEqual(care.inShort(7, '9.1', '5.6', '3.9'), { title: 'Last 7 days', lines: ['9.1 feeds a day', '5.6 wet and 3.9 dirty diapers a day'] })
  assert.deepEqual(care.inShort(1, '9', '', ''), { title: 'Last 24 hours', lines: ['9 feeds a day'] })
})

test('digits become a reading, as a thermometer shows it', () => {
  const type = (keys: string, unit: 'C' | 'F') => pointed([...keys].reduce((was, key) => (fits[unit].test(was + key) ? was + key : was), ''), unit)
  assert.deepEqual(['986', '1004', '98.6', '99', '100', '10044'].map((one) => type(one, 'F')), ['98.6', '100.4', '98.6', '99', '100', '100.4'])
  assert.deepEqual(['379', '37.9', '38', '3799'].map((one) => type(one, 'C')), ['37.9', '37.9', '38', '37.9'])
  assert.ok(inRange(100.4, 'F') && !inRange(37.9, 'F') && inRange(37.9, 'C') && !inRange(100.4, 'C'))
  assert.ok(!isWhole('10', 'F') && isWhole('98', 'F') && isWhole('38', 'C') && !isWhole('3', 'C'))
})

// ---- For the doctor ----

const dayStart = 6 * 60
// Eight feeds and six diapers a day, with a sleep, for so many days before today
function household(count: number, skip: (back: number, what: 'feeds' | 'diapers') => boolean = () => false): Entry[] {
  const out: Entry[] = []
  for (let back = 0; back <= count; back++) {
    const from = at('2026-12-22T06:00-05:00') - back * day
    if (!skip(back, 'feeds')) for (let i = 0; i < 8; i++) out.push(entry('bottle', from + i * 3 * hour + 60, { ml: 100 }))
    if (!skip(back, 'diapers')) for (let i = 0; i < 6; i++) out.push(entry('diaper', from + i * 4 * hour + 120, { what: i === 0 ? 'both' : i < 5 ? 'wet' : 'dirty' }))
    out.push(entry('sleep', from + 14 * hour, {}, { end: from + 14 * hour + (2 + (back === 5 ? 2 : 0)) * hour }))
  }
  return out.filter((one) => one.at <= now)
}
const count = (entries: Entry[], then = now) => countDays(logOf(entries, 1), then, us.zone, dayStart, [3, 7])
const said = (notes: Notes) => care.footnotes(notes, us).map(({ words }) => words)

test('averages are over whole days, and always say how many', () => {
  const { counted: [three, seven], notes } = count(household(10))
  assert.deepEqual(three, { of: 3, days: 3, feeds: 8, bottle: 800, wet: 5, dirty: 2, longest: 2 * hour })
  assert.deepEqual(seven, { of: 7, days: 7, feeds: 8, bottle: 800, wet: 5, dirty: 2, longest: 4 * hour })
  assert.deepEqual(notes, { milk: [{ way: 'bottle', carried: [], noAmount: [] }, { way: 'tube', carried: [], noAmount: [] }], noKind: [], joined: [], left: [] })
})

test('a day nobody wrote down is left out and said, never counted as zero', () => {
  const { counted: [three, seven], notes } = count(household(10, (back, what) => back === 2 || (back === 4 && what === 'diapers')))
  assert.deepEqual([three!.days, seven!.days], [2, 5])
  assert.deepEqual([three!.feeds, three!.wet, seven!.feeds, seven!.wet], [8, 5, 8, 5])
  const morning = at('2026-12-22T06:00-05:00')
  assert.deepEqual(notes.left, [{ days: [morning - 2 * day], why: 'both' }, { days: [morning - 4 * day], why: 'diapers' }])
  assert.deepEqual(said(notes), ['Dec 20 has no feeds or diapers logged, so it isn’t counted', 'Dec 18 has no diapers logged, so it isn’t counted'])
  const lacking = (...back: number[]) => said(count(household(10, (day) => back.includes(day))).notes)[0]
  assert.equal(lacking(2, 3), 'Dec 19 and Dec 20 have no feeds or diapers logged, so they aren’t counted')
  assert.equal(lacking(2, 3, 4, 5), '4 days have no feeds or diapers logged, so they aren’t counted')
  // A family that never logs diapers doesn't lose its days for that.
  assert.equal(count(household(10, (_, what) => what === 'diapers')).counted[1]!.days, 7)
})

test('the last 24 hours stand by themselves, once the log is that old', () => {
  const { lately } = count(household(10))
  assert.deepEqual(lately, { of: 1, days: 1, feeds: 8, bottle: 800, wet: 5, dirty: 2, longest: 2 * hour })
  const now0 = at('2026-12-22T06:00-05:00') + 20 * hour
  assert.equal(count(household(0), now0).lately, undefined)
  assert.equal(count(household(10).filter((one) => one.at < now - 2 * day)).lately, undefined) // Nobody wrote anything down
  const milk = household(10).filter((one) => one.kind !== 'diaper' || one.at < now - 2 * day)
  assert.equal(count(milk).lately!.wet, undefined) // Never counted as zero
})

test('today and the day the log began are not whole days', () => {
  assert.deepEqual(count(household(0)).counted.map((one) => one.days), [0, 0])
  assert.deepEqual(count(household(2)).counted.map((one) => one.days), [1, 1])
  assert.deepEqual(count([]).counted.map((one) => one.days), [0, 0])
})

test('what the numbers can’t say by themselves is said below them', () => {
  const back = at('2026-12-21T10:00-05:00')
  const more = [
    entry('breast', back, { sides: [{ side: 'left', at: back }] } as never, { end: back + 20 * minute }),
    entry('bottle', back + 40 * minute, { ml: 30 }, { assumed: ['ml'] } as never), entry('bottle', back + 4 * hour, {}), entry('diaper', back, {}), entry('diaper', back + hour, { what: 'unknown' }),
  ]
  const { counted, notes } = count([...household(10), ...more].sort((a, b) => a.at - b.at))
  const [, guessed, none, unmarked, unknown] = more.map((one) => one.id)
  assert.deepEqual(notes, { milk: [{ way: 'bottle', carried: [guessed], noAmount: [none] }, { way: 'tube', carried: [], noAmount: [] }], noKind: [unknown, unmarked], joined: [guessed], left: [] })
  assert.equal(counted[0]!.feeds, (24 + 2) / 3)
  assert.deepEqual(said(notes), [
    '2 bottles were logged without an amount. For 1 of them, the amount of the bottle before is used. The other isn’t in the total.',
    '2 diapers weren’t marked wet or dirty',
    '1 feed started less than 30 minutes after another feed ended. Feeds that close count as one.',
  ])
  // Each of them leads to its entries, so that a tap can add what's missing.
  const each = care.footnotes(notes, us)
  assert.deepEqual(each.map(({ ids }) => ids), [[guessed, none], [unknown, unmarked], [guessed]])
  assert.ok(each.every(({ key }) => care.isFootnote(key) && care.thoseTitle(key) && care.thoseHint(key)))
  assert.ok(!['', 'after', 'both', 'feeds', '0000000000000001', '0000000000000001-1797969600'].some(care.isFootnote))
  const without = (carried: number, noAmount: number) =>
    said({ ...notes, milk: [{ way: 'bottle', carried: Array<string>(carried).fill('1'), noAmount: Array<string>(noAmount).fill('2') }], noKind: [], joined: [] })
  assert.deepEqual([[2, 0], [0, 1], [0, 2], [2, 3], [0, 0]].map(([a, b]) => without(a!, b!)[0]), [
    '2 bottles were logged without an amount, so the amount of the bottle before is used',
    '1 bottle was logged without an amount, so it isn’t in the total', '2 bottles were logged without an amount, so they aren’t in the total',
    '5 bottles were logged without an amount. For 2 of them, the amount of the bottle before is used. The other 3 aren’t in the total.', undefined,
  ])
})

test('a question that was asked says so in Days, and is itself again when it’s put back', () => {
  const [open, asked] = ['Is the red skin a diaper rash?', 'Asked the doctor: Is the red skin a diaper rash?']
  assert.deepEqual([care.askedDoctor(open), care.questionIn(asked), care.questionIn(open)], [asked, open, open])
  assert.equal(care.askedDoctor(asked), asked) // Marked as a question again, and asked again
})

test('milk by tube is never called a bottle', () => {
  const back = at('2026-12-21T10:00-05:00')
  const more = [entry('tube', back, { ml: 60 }, { assumed: ['ml'] } as never), entry('tube', back + 4 * hour, {})]
  const { counted: [three], notes } = count([...household(10), ...more].sort((a, b) => a.at - b.at))
  assert.deepEqual([three!.bottle, three!.tube], [800, 20])
  assert.deepEqual(said(notes), [
    '2 tube feeds were logged without an amount. For 1 of them, the amount of the tube feed before is used. The other isn’t in the total.',
  ])
})

test('medicines are written out with their times, and never added up', () => {
  const all = [dose('Tylenol', hour), dose('Vitamin D', 2 * hour, {}, '400 IU'), dose('Tylenol', 6 * hour), dose('Tylenol', 30 * day)]
  const said = dosesOf(all, now - 7 * day, (one) => `${one.d.name}, ${amountOf(one)}`)
  assert.deepEqual(said.map((one) => [one.what, one.times.length]), [['Tylenol, 2.5 mL', 2], ['Vitamin D, 400 IU', 1]])
  assert.equal(plain(care.givenTimes(said[0]!.times, us)), 'Dec 22, 9:00 am, 2:00 pm')
  assert.equal(plain(care.givenTimes(Array.from({ length: 14 }, (_, i) => now - i * day), us)), '14 times, Dec 9 to Dec 22')
})

test('averages are rounded to what a bottle shows', () => {
  assert.deepEqual([care.milkBy('tube', uk), care.milkADay(801, uk)], ['Milk by tube,\u00a0ml', '800'])
  assert.deepEqual([care.milkBy('bottle', us), care.milkADay(800, us), care.milkADay(100, us)], ['Milk by bottle,\u00a0oz', '27', '3.5'])
  assert.equal(care.tenths(8), '8')
  assert.equal(care.tenths(26 / 3), '8.7')
})

// ---- Growth ----

const sizes = (...all: [when: string, d: Details['growth']][]) => all.map(([when, d]) => entry('growth', at(`${when}T12:00Z`), d))

test('a graph has the family’s own points and nothing else', () => {
  const all = sizes(['2026-12-01', { grams: 4000, where: 'visit' }], ['2026-10-05', { grams: 3345, lengthMm: 495 }], ['2026-12-10', { grams: 4300, where: 'home', percentile: ' 38th ' }], ['2026-12-11', { headMm: 380 }])
  assert.deepEqual(pointsOf(all, 'weight').map(({ value, home, percentile }) => [value, home, percentile]), [[3345, false, undefined], [4000, false, undefined], [4300, true, '38th']])
  assert.deepEqual(pointsOf(all, 'length').map((one) => one.value), [495])
  assert.deepEqual(pointsOf(all, 'weight', 2), [])
  // Nobody can say later what a bare percentile was of.
  const visit = sizes(['2026-12-04', { grams: 4905, lengthMm: 571.5, headMm: 383.5, where: 'visit', percentile: '38th' }])
  assert.deepEqual((['weight', 'length', 'head'] as const).map((of) => pointsOf(visit, of)[0]!.percentile), ['38th', undefined, undefined])
  assert.equal(care.sizesLine(visit[0]!.d as never, us).replaceAll('\u00a0', ' '), '10 lb 13 oz (38th percentile), length 22.5 in, head 15.1 in')
  const named = (percentile: string) => care.sizesLine({ grams: 4905, percentile }, us).replaceAll('\u00a0', ' ')
  assert.deepEqual(['38', '22', '3', '11', '50th percentile', 'between 25 and 50'].map(named).map((one) => one.slice(13, -1)), ['38th percentile', '22nd percentile', '3rd percentile', '11th percentile', '50th percentile', 'percentile between 25 and 50'])
  assert.equal(care.itsSizes, 'The measurements stay in “Growth”')
  assert.deepEqual([[], ['Lark'], ['Wren', 'Lark']].map(care.saveVisit), ['Save visit', 'Save visit for Lark', 'Save visits for Wren and Lark'])
  assert.deepEqual([false, true].map((before) => care.noneSinceVisit(now, before, us)), [
    'No medicine or temperature logged since the visit on Dec 22', 'No medicine or temperature logged since the visit on Dec 22. “7 days ago” shows earlier entries.',
  ])
  assert.equal(care.sizesLine({ lengthMm: 571.5 }, us).replaceAll('\u00a0', ' '), 'length 22.5 in')
})

test('a weight says how old they were, when and where, and its graph says what it shows', () => {
  const [home, visit, birth] = (['2026-12-18', '2026-12-04', '2026-10-05'] as const).map((day, i) => ({ id: day, at: at(`${day}T18:00Z`), value: 4900, home: !i, where: i === 2 ? undefined : i ? 'visit' as const : 'home' as const }))
  const wren = { born: '2026-10-05', due: null }
  const say = (one: typeof home, when = '2026-12-22') => care.pointWords(one!, wren, at(`${when}T18:00Z`), us).replaceAll('\u00a0', ' ')
  assert.equal(say(home), 'At 10 weeks, Dec 18, at home')
  assert.equal(say(visit), 'At 8 weeks, Dec 4, at the doctor')
  assert.equal(say(birth), 'At birth, Oct 5')
  assert.equal(say(home, '2028-01-05'), 'At 10 weeks, December 18, 2026, at home', 'a year later the year is said')
  assert.equal(care.byAge.head, 'Head size by age')
})

test('round lines beside the points, and a small change never fills the graph', () => {
  const scale = (values: number[], measure: Measure, units = american) => scaleOf(values.map((value, i) => ({ id: String(i), at: i, value, home: false })), measure, units)
  assert.deepEqual(scale([3345, 3150, 3430, 3900, 4900], 'weight').marks.map((one) => one.text), ['8 lb', '10 lb'])
  assert.deepEqual(scale([3345, 4900], 'weight', metric).marks.map((one) => one.text), ['3.5 kg', '4 kg', '4.5 kg', '5 kg'])
  const ranges = { weight: [[600, 610], [3000, 3100], [3000, 9000], [2500, 24000]], length: [[330, 331], [490, 560], [480, 1190]], head: [[240, 241], [340, 390], [330, 520]] } as const
  for (const units of [american, metric]) for (const measure of ['weight', 'length', 'head'] as const) for (const [low, high] of ranges[measure]) {
    const { marks, low: from, high: to } = scale([low, high], measure, units)
    assert.ok(marks.length >= 1 && marks.length <= 5, `${measure} ${low} ${high}: ${marks.length}`)
    assert.ok(from <= low && to >= high)
    for (const one of marks) assert.ok(one.value >= from && one.value <= to && /^\d+(\.5)? (lb|kg|in|cm)$/.test(one.text), one.text)
  }
  const { low, high } = scale([3345, 3150], 'weight')
  assert.ok(195 / (high - low) < 0.15)
})

test('ages below the points, in the words a family uses', () => {
  const ages = (from: string, to: string, most = 4) => agesOf('2026-10-05', at(`${from}T12:00Z`), at(`${to}T12:00Z`), us.zone, most).map((one) => one.text)
  assert.deepEqual(ages('2026-10-05', '2026-10-08'), ['1 day', '2 days'])
  assert.deepEqual(ages('2026-10-05', '2026-12-18'), ['1 month', '2 months'])
  assert.deepEqual(ages('2026-10-05', '2027-10-06'), ['6 months', '1 year'])
  assert.ok(ages('2026-10-05', '2036-10-05', 3).length <= 3)
})
