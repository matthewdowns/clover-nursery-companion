// Clover itself, the copies of the log, putting one back, and starting over: what's wrong and which of it comes first, the
// words for it, the picture of the days, the spreadsheet, and what somebody is asked.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { singleIds } from '../../src/core/kinds.ts'
import { makePlan, type Here } from '../../src/core/plan.ts'
import type { Ready } from '../../src/core/restore.ts'
import type { SyncState } from '../../src/core/sync.ts'
import { posixZone } from '../../src/core/time.ts'
import type { Details, Entry, Kind, Room } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { logged, rowOf, shapes } from '../../src/screens/data/days.ts'
import { daysLeft, ills, partNames, stopped, waves, type Health, type Ill } from '../../src/screens/data/health.ts'
import { endsOf, nextQuestion } from '../../src/screens/data/questions.ts'
import { cameOf, sumUp, type Sums } from '../../src/screens/data/sums.ts'
import { tableOf } from '../../src/screens/data/table.ts'
import { illSay, maybeThere, notJoined, numbersInside, partsInside, percent, size } from '../../src/words/clover.ts'
import * as words from '../../src/words/data.ts'
import type { Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour, day] = [60, 3600, 86400]
const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00') // A Tuesday

// Whole sentences, with nothing missing in them, and none that judges
// One line without a period, or sentences
const sentence = /^[A-Z“\d][^.?]*(\.[^.? ][^.?]*)*([.?:]( [A-Z\d][^.?]*(\.[^.? ][^.?]*)*[.?:])*)?$/
const odd = /undefined|NaN|null|\[object|\s\s|!|\b(should|missed|overdue|1 (are|were|entries|photos|changes|lines|more days|more weeks))\b/i
const fine = (text: string) => {
  assert.match(text, sentence)
  assert.doesNotMatch(text, odd)
}

let made = 0
const entry = <K extends Kind>(kind: K, when: number, d: Details[K] = {}, more: Partial<Entry> = {}) =>
  ({ id: String(++made).padStart(16, '0'), kind, at: when, zone: 0, rev: 1, by: 1, d, ...more }) as unknown as Entry<K>
const shared = (kind: 'person' | 'child', number: number, name: string) => entry(kind, now, { number, json: JSON.stringify({ name }) } as Details['person'])

const well: Health = {
  version: '2.0.0', upSeconds: 9 * day, restartReason: 'power on', slowestLoopMicros: 3100, timeQuality: 'synced',
  parts: { pod: { state: 'ok', errors: 0 }, light: { state: 'ok', errors: 0 }, voc: { state: 'ok', errors: 0 }, clock: { state: 'ok', errors: 0 } },
  power: { millivolts: 5040, lightCapPercent: 100 },
  wifi: { address: '192.168.1.50', signalDbm: -55 },
  storage: { state: 'ready', readOnly: 'no', entries: 1204, used: 400_000, total: 1_500_000, badBytes: 0, lostFiles: 0, missing: 0, flashUsed: 500_000, flashTotal: 1_700_000 },
  memory: { free: 120_000, freePsram: 7_900_000 },
}
const home: Pick<SyncState, 'link' | 'records' | 'timeQuality'> = { link: 'live', records: 'fine', timeQuality: 'synced' }
const part = (name: keyof Health['parts'], state: Health['parts']['pod']['state']): Health => ({ ...well, parts: { ...well.parts, [name]: { state, errors: 14 } } })
const kept = (more: Partial<Health['storage']>): Health => ({ ...well, storage: { ...well.storage, ...more } })

// ---- Clover itself ----

test('one thing is wrong at a time, and nothing is before Clover has said so', () => {
  const cases: [Ill[] | undefined, Partial<typeof home>, Health | undefined][] = [
    [[], {}, well],
    [undefined, {}, undefined],
    [['away'], { link: 'away' }, well],
    [['waking'], { link: 'waking' }, undefined],
    [['erasing'], { records: 'erasing' }, well],
    [['erasing'], { link: 'waking', records: 'erasing' }, well],
    [['damaged'], { records: 'damaged' }, undefined],
    [['damaged'], {}, kept({ state: 'damaged' })],
    [['older'], { records: 'damaged' }, kept({ readOnly: 'newer' })],
    [['unreadable'], { records: 'damaged' }, kept({ readOnly: 'unreadable' })],
    [['full'], { records: 'full' }, kept({ used: 1_490_000 })],
    [['notSaving'], { records: 'notSaving' }, well],
    [['nearlyFull'], {}, kept({ used: 1_200_000 })],
    [[], {}, kept({ used: 1_199_000 })],
    [['time'], { timeQuality: 'unknown' }, well],
    [['lost'], {}, kept({ missing: 3 })],
    [['power'], {}, { ...well, power: { millivolts: 4410, lightCapPercent: 50 } }],
    [[], {}, { ...well, power: { millivolts: 0, lightCapPercent: 50 } }], // The wire that measures it isn't there.
    [['wifi'], {}, { ...well, wifi: { address: null, signalDbm: -76 } }],
    [[], {}, { ...well, wifi: { address: null, signalDbm: -75 } }],
    [['parts'], {}, part('voc', 'faulty')],
    [[], {}, part('voc', 'absent')], // Not everybody builds it in.
    [[], {}, part('light', 'starting')],
  ]
  for (const [want, state, health] of cases) assert.deepEqual(ills({ ...home, ...state }, health), want, JSON.stringify([want, state]))
})

test('what keeps Clover from saving comes first, then what someone can do something about', () => {
  const health = { ...part('pod', 'faulty'), power: { millivolts: 4300, lightCapPercent: 20 }, wifi: { address: null, signalDbm: -90 }, storage: kept({ used: 1_400_000, missing: 2 }).storage }
  assert.deepEqual(ills({ link: 'live', records: 'notSaving', timeQuality: 'unknown' }, health), ['notSaving', 'power', 'parts', 'wifi', 'time', 'nearlyFull', 'lost'])
  assert.deepEqual(stopped(health), ['pod'])
})

test('every trouble has a short sentence, and says what helps', () => {
  const every: Ill[] = ['away', 'waking', 'erasing', 'older', 'unreadable', 'damaged', 'full', 'notSaving', 'power', 'parts', 'wifi', 'time', 'nearlyFull', 'lost']
  for (const local of [us, uk]) {
    for (const health of [well, ...partNames.map((name) => part(name, 'faulty')), { ...well, power: { millivolts: 4700, lightCapPercent: 50 } }]) {
      for (const ill of every) {
        const { say, more, act } = illSay(ill, { health, heardAt: now - 3 * hour, now, local })
        fine(say)
        fine(more)
        assert.ok(say.length <= 62, say)
        assert.ok(!act || act.length <= 30, act)
      }
    }
  }
  assert.equal(illSay('parts', { health: part('pod', 'faulty'), heardAt: now, now, local: us }).say, 'Air sensor not responding')
  assert.equal(illSay('nearlyFull', { health: kept({ used: 1_250_000 }), heardAt: now, now, local: us }).say, 'Clover box storage is 83% full')
  assert.match(illSay('away', { health: undefined, heardAt: now - 3 * hour, now, local: us }).more, /^Last connected 12:00 pm\. New entries stay on this phone/)
})

test('on a Clover built without lights, nothing speaks of them', () => {
  const lights = /flower|\blights?\b/i
  const weak = { ...well, power: { millivolts: 4410, lightCapPercent: 50 } }
  const said = (lit: boolean) => {
    const { say, more } = illSay('power', { health: weak, heardAt: now, now, local: us, lit })
    const charger = [weak, { ...weak, power: { millivolts: 0, lightCapPercent: 50 } }].map((health) => partsInside(health, undefined, now, us, lit).at(-1)!.note ?? '')
    return [`${say} ${more}`, ...charger, ...words.staysSay(lit)].filter((one) => lights.test(one)).length
  }
  assert.equal(said(false), 0)
  assert.equal(said(true), 4)
})

test('inside, every part says what it reads, in the family’s units', () => {
  const reading = (value: number) => ({ value, quality: 'good', age: 4 })
  const room = { co2Ppm: reading(678.4), temperatureC: reading(21.6), humidityPercent: reading(48.2), vocIndex: reading(104), noxIndex: reading(1), lux: reading(6.24), stuffy: false, airedAt: null } as unknown as Room
  const inside = partsInside(well, room, now, us)
  assert.equal(inside.length, 7) // The drawing has seven numbers.
  const shown = Object.fromEntries(inside.map(({ name, value, note }) => [name, note ? `${value}, ${note}` : value]))
  assert.equal(shown['Air sensor'], 'CO₂ 678 ppm, 70.9 °F, humidity\u00a048%')
  assert.equal(shown.Light, '6.2 lux')
  assert.equal(shown.Antenna, '−55 dBm, Strong. Below\u00a0−75\u00a0is\u00a0weak.')
  assert.equal(shown.Charger, '5.04 V, Below 4.6 V is low')
  assert.equal(shown.Clock, '3:00 pm, Set from the internet')
  assert.match(partsInside(well, room, now, uk)[3]!.note!, /^21\.6 °C/)
  // In its first minute the air sensor says 0 for everything.
  assert.deepEqual(partsInside(well, { ...room, vocIndex: reading(0), noxIndex: reading(0) } as unknown as Room, now, us)[5], { name: 'Air quality', part: 'SGP41', value: 'Working' })
  for (const state of ['absent', 'starting', 'faulty'] as const) {
    for (const name of partNames) {
      const facts = partsInside({ ...part(name, state), power: { millivolts: 0, lightCapPercent: 50 }, wifi: { address: null, signalDbm: null }, timeQuality: 'unknown' }, undefined, now, us)
      assert.equal(facts.length, 7)
      for (const { value, note = '' } of facts) assert.doesNotMatch(`${value} ${note}`, /undefined|NaN|null/)
    }
  }
})

test('the other numbers are there for whoever built it', () => {
  const facts = numbersInside(well, now, us, 'clover.local')
  assert.deepEqual(facts.map((one) => one.name), ['Software version', 'Address', 'Uptime', 'Log', 'Flash', 'Memory free', 'Slowest loop'])
  assert.equal(facts[3]!.value, '400 kB of 1.5 MB')
  assert.equal(numbersInside(kept({ missing: 14, badBytes: 3120, lostFiles: 1 }), now, us, 'clover.local')[4]!.note, '3,120 bytes, 1 file')
  for (const restartReason of ['power on', 'crash', 'watchdog', 'brownout', 'other']) {
    for (const upSeconds of [20, 50 * minute, 30 * hour, 40 * day]) {
      for (const { value, note = '' } of numbersInside({ ...well, restartReason, upSeconds }, now, uk, 'clover.local')) assert.doesNotMatch(`${value} ${note}`, /undefined|NaN|null/)
    }
  }
  assert.deepEqual([size(12), size(999_499), size(999_500), percent(0.999), percent(1.2)], ['1 kB', '999 kB', '1.0 MB', '99%', '100%'])
})

test('how well it hears the Wi-Fi, and why it couldn’t join one', () => {
  assert.deepEqual([null, -90, -76, -75, -61, -60, -30].map(waves), [0, 1, 1, 2, 2, 3, 3])
  for (const result of ['wrong_password', 'not_found', 'no_address', 'refused', 'not_saved'] as const) {
    for (const [was, band] of [['Oak House', 'auto'], ['', '2.4']]) {
      const { say, more } = notJoined(result, 'Blackbird', was, band)
      fine(say)
      if (more) fine(more)
      assert.equal(more.includes('The box is still on Oak House'), was !== '')
    }
  }
  fine(maybeThere('Blackbird').more)
})

test('how long there’s room is only said once it’s more than a guess', () => {
  assert.equal(daysLeft({ used: 800, total: 1000 }, 13), undefined)
  assert.equal(daysLeft({ used: 0, total: 1000 }, 100), undefined)
  assert.equal(daysLeft({ used: 800, total: 1000 }, 200), 50)
  for (const days of [undefined, 0, 1, 13, 14, 50, 400]) fine(words.fullSay(0.83, days).more)
  assert.match(words.fullSay(0.83, 1).more, /about 1 more day\./)
  assert.match(words.fullSay(0.83, 50).more, /about 7 more weeks\./)
})

// ---- The log as a picture ----

test('an entry counts once, as it is now, and settings and removed ones don’t', () => {
  const [feed, wet] = [entry('bottle', now, { ml: 90 }), entry('diaper', now, { what: 'wet' })]
  const later = { ...feed, rev: 3, at: now - hour } as Entry
  const got = logged([feed, later, { ...feed, rev: 2 } as Entry, wet, { ...wet, rev: 2, removed: true } as Entry, shared('person', 1, 'Robin'), entry('item', now, {} as Details['item']), entry('units', now, { json: '{}' })])
  assert.deepEqual(got, [later])
})

test('each day is a shape as high as what’s in it, and each week once there are many', () => {
  const on = (days: number, n = 1) => Array.from({ length: n }, () => entry('diaper', now - days * day, { what: 'wet' }))
  const none = rowOf([], [], us.zone, now)
  assert.deepEqual([none.here.length, Math.max(...none.all)], [7, 0])

  const row = rowOf([...on(0, 5), ...on(9, 1)], on(3, 10), us.zone, now)
  assert.equal(row.here.length, 10)
  assert.equal(row.first, now - 9 * day)
  assert.deepEqual([row.here[9], row.all[9], row.all[6], row.here[6], row.here[5]], [0.55, 0.55, 1, 0, 0])
  assert.ok(row.here[0]! > 0.1) // Even one can be seen.
  row.all.forEach((high, i) => assert.ok(high >= row.here[i]!))

  // While they come back, those that are there grow to where they'll end up.
  const half = rowOf(on(0, 5), [...on(3, 10), ...on(2, 10)], us.zone, now, 15)
  assert.deepEqual([half.all[3], half.all[4], half.here[6]], [1, 0.55, 0.55])
  assert.deepEqual(rowOf(on(0, 5), on(3, 10), us.zone, now, 0).all, rowOf(on(0, 5), [], us.zone, now).here.map((high) => (high ? 0.55 : 0)))

  assert.equal(rowOf(on(119), [], us.zone, now).here.length, 120)
  const weeks = rowOf([...on(365), ...on(0, 3)], [], us.zone, now)
  assert.equal(weeks.here.length, 53)
  assert.ok(weeks.here[0]! > 0 && weeks.here[52] === 1)
  assert.equal(rowOf(on(-1), [], us.zone, now).here.at(-1), 1) // From a phone whose clock is ahead
  // Late in the evening is still that day here, though it's the next one in UTC.
  assert.equal(rowOf([entry('bath', at('2026-12-21T23:30-05:00'))], [], us.zone, now).here[5], 1)
})

test('every look draws any row of days without a hole', () => {
  for (const draw of Object.values(shapes)) {
    for (const heights of [[0], [1], [0, 0, 1], Array.from({ length: 120 }, (_, i) => (i * 7 % 11) / 10)]) {
      const path = draw(heights)
      assert.doesNotMatch(path, /undefined|NaN|e-/)
      assert.match(path, /^(M[\d. ].*Z)?$/)
    }
  }
})

// ---- The spreadsheet ----

const lines = (table: string) => table.replace(/^\ufeff/, '').split('\r\n')
const names = {
  person: (number: number | undefined) => ({ 1: 'Robin', 2: 'Ash' })[number ?? 0] ?? '', child: (one: Entry) => (one.child ?? [1]).map((number) => ({ 1: 'Wren', 2: 'Jo' })[number]).join(', '),
  item: () => ({ name: 'Physio, left leg', unit: 'times' }),
}

test('each entry is a line that a spreadsheet can add up', () => {
  const table = tableOf([
    entry('bottle', at('2026-12-21T23:50-05:00'), { ml: 118.294, contents: 'formula' }, { note: 'Said "more", twice', child: [1, 2] }),
    entry('sleep', at('2026-12-22T00:10-05:00'), { place: 'Crib' }, { end: at('2026-12-22T02:40-05:00'), by: 2 }),
    entry('sleep', now - hour, {}, { running: true }),
    entry('custom', now, { value: 12, what: 'a' }),
    entry('temperature', now, { value: 100.4, unit: 'F', how: 'ear' }),
    entry('medicine', now, { name: 'Vitamin D', amount: '1', unit: 'drop' }),
    entry('letter', now, { text: 'Dear Wren,\nhello' }),
  ], names, now, us)
  assert.ok(table.startsWith('\ufeffDate,Start,End,Minutes,') && table.endsWith('\r\n'))
  assert.deepEqual(lines(table).slice(1, -1), [
    '2026-12-21,23:50,,,Bottle,"4 oz, formula",4,oz,"Said ""more"", twice",Robin,"Wren, Jo"',
    '2026-12-22,00:10,02:40,150,Sleep,"2 h 30 min, Crib",,,,Ash,Wren',
    '2026-12-22,14:00,,,Sleep,1 h,,,,Robin,Wren',
    '2026-12-22,15:00,,,"Physio, left leg",12 times,12,times,,Robin,Wren',
    '2026-12-22,15:00,,,Temperature,"100.4 °F, ear",100.4,°F,,Robin,Wren',
    '2026-12-22,15:00,,,Vitamin D,1 drop,1,drop,,Robin,Wren',
    '2026-12-22,15:00,,,Letter,,,,"Dear Wren,\nhello",Robin,Wren',
  ])
})

test('nothing anybody typed becomes a formula', () => {
  for (const note of ['=HYPERLINK("http://example.com")', '+1', '-2 hours', '@now', '\tcold', ' =1+1', '\n=1+1', '\u3000＝1+1', '＠now']) {
    const [, line] = lines(tableOf([entry('note', now, {}, { note })], names, now, uk))
    assert.ok(line!.includes(/["\n]/.test(note) ? `"'${note.replaceAll('"', '""')}"` : `,'${note},`), line)
  }
})

// ---- Putting entries back ----

type Asked = Parameters<typeof nextQuestion>[0]
const match = (from: number, name: string, to: number | null, toName: string | null, why: string) => ({ from, name, to, toName, why }) as unknown as Ready['people'][number]
const hereWith = (...all: Entry[]) => ({ entries: new Map(all.map((one) => [one.id, one])) }) as unknown as Ready['here']

test('nobody is asked who someone is when that’s plain', () => {
  const plain: Asked = { askYou: false, people: [match(1, 'Robin', 1, 'Robin', 'same'), match(2, 'Ash', 2, 'Ash', 'name'), match(3, 'Jo', 3, null, 'free')], children: [match(1, 'Wren', 1, 'Wren', 'name')], here: hereWith(shared('person', 1, 'Robin'), shared('person', 2, 'Ash'), shared('child', 1, 'Wren')) }
  assert.equal(nextQuestion(plain, {}), undefined)
  // Their number is taken, but everybody here is somebody else in the file. So this one is new.
  assert.equal(nextQuestion({ ...plain, people: [...plain.people.slice(0, 2), match(3, 'Jo', 4, null, 'moved')] }, {}), undefined)
})

test('first who this phone is, then one question for each who isn’t plain, and each only once', () => {
  const asked: Asked = {
    askYou: true, people: [match(1, 'Kim', 3, null, 'moved'), match(2, 'Alex', 4, null, 'moved'), match(3, '', null, null, 'full')],
    children: [match(1, 'Peanut', 2, null, 'moved')], here: hereWith(shared('person', 1, 'Robin'), shared('person', 2, 'Ash'), shared('person', 5, ''), shared('child', 1, 'Wren')),
  }
  const you = nextQuestion(asked, {})!
  assert.deepEqual([you.who, you.options.map((one) => one.name)], ['you', ['Kim', 'Alex']])
  assert.deepEqual([you.answer(2), you.answer('none')], [{ you: 2 }, { you: 0 }])
  const child = nextQuestion(asked, { you: 0 })!
  assert.deepEqual([child.who, child.name, child.options], ['children', 'Peanut', [{ number: 1, name: 'Wren' }]])
  const next = child.answer(1)
  assert.deepEqual(next, { you: 0, children: { 1: 1 } })
  const kim = nextQuestion(asked, next)!
  assert.deepEqual([kim.name, kim.options.map((one) => one.name)], ['Kim', ['Robin', 'Ash']])
  const alex = nextQuestion(asked, kim.answer('none'))!
  assert.equal(alex.name, 'Alex')
  assert.deepEqual(alex.answer(2), { you: 0, children: { 1: 1 }, people: { 1: 'new', 2: 2 } })
  assert.equal(nextQuestion(asked, alex.answer(2)), undefined)
})

// The core's own plan, and what it comes down to
const later = (one: Entry, more: Partial<Entry> = {}) => ({ ...one, rev: one.rev + 1, ...more }) as Entry
function planned(versions: Entry[], here: Entry[], more: Partial<Here> = {}) {
  const at: Here = { storeId: 'a', previousStoreId: null, you: 1, used: [1], untouched: {}, entries: new Map(here.map((one) => [one.id, one])), ...more }
  const plan = makePlan({ storeId: 'a', versions }, at)
  return { ...sumUp({ ...plan, here: at }), ...plan.summary }
}
const tally = (more: Partial<Record<'added' | 'updated' | 'here' | 'kept' | 'refused' | 'leftOut', number>>) => ({ added: 0, updated: 0, here: 0, kept: 0, refused: 0, leftOut: 0, ...more })
const nothing: Sums = { fresh: 0, newer: 0, same: 0, gone: 0, names: 0, adds: 0, updates: 0, leftOut: 0 }

test('names and settings come along, but are never counted as entries', () => {
  const [feed, never, bath, diaper, note, letter] = [entry('bottle', now), entry('tummy', now), entry('bath', now), entry('diaper', now), entry('note', now), entry('letter', now)]
  const [robin, jo] = [shared('person', 1, 'Robin'), shared('person', 2, 'Jo')]
  const { fresh, sums } = planned(
    [jo, robin, later(robin), feed, never, later(never, { removed: true }), bath, diaper, later(diaper), note, letter],
    [robin, bath, diaper, later(note, { removed: true }), later(letter, { removed: true, textDropped: true })],
  )
  assert.deepEqual(fresh, [feed])
  assert.deepEqual(sums, { fresh: 1, newer: 1, same: 1, gone: 2, names: 2, adds: 3, updates: 2, leftOut: 0 })
  const came = (more: Parameters<typeof tally>[0]) => cameOf(tally(more), sums)
  assert.equal(came({ added: 2 }).back, 0) // Those that nobody sees go first.
  assert.deepEqual(came({ added: 3, updated: 2, here: 1, kept: 2 }), { back: 1, newer: 1, stayed: 1, refused: 0, leftOut: 0 })
  assert.equal(came({ added: 2, updated: 1, here: 1, kept: 4 }).stayed, 3) // Another phone was faster.
  assert.equal(came({ added: 2, updated: 2, here: 1, kept: 2, refused: 1 }).stayed, 1)
})

test('the units of a new Clover are nothing that’s older there', () => {
  const units = (volume: string) => ({ ...entry('units', now, { json: JSON.stringify({ volume }) }), id: singleIds.units }) as Entry
  const { sums, updates } = planned([units('ml'), entry('bottle', now)], [units('oz')], { storeId: 'b', untouched: { units: { volume: 'oz' } } })
  assert.deepEqual([updates, sums.newer, sums.names, sums.fresh], [1, 0, 1, 1])
  assert.deepEqual(words.planSay({ ...sums, unknown: 0, waiting: 0 }, 0, us), ['Names and settings that are missing on the Clover box will be added'])
  assert.deepEqual(words.tallySay(cameOf(tally({ added: 1, updated: 1 }), sums), 0, us), [])
})

test('how far it is says only what Clover took', () => {
  const sums = { ...nothing, fresh: 1400, adds: 1404 }
  const back = (added: number, of?: Sums) => cameOf(tally({ added, here: 1781 }), of).back
  assert.deepEqual([back(0, sums), back(3, sums), back(40, sums), back(1404, sums), back(40)], [0, 0, 36, 1400, 40])
  assert.equal(words.addingSay(36, sums, us), '36 of 1,400 entries restored')
  assert.equal(words.addingSay(1, undefined, us), '1 entry restored')
  for (const n of [0, 2, 1204]) fine(words.addingSay(n, undefined, uk))
  for (const newer of [0, 3]) fine(words.addingSay(0, { ...nothing, newer }, us))
  // Each entry is counted once, however the core arrives at it.
  assert.equal(cameOf(tally({ kept: 1771 }), { ...nothing, same: 1760 }).stayed, 1760)
})

test('everybody who is new here is named in one sentence', () => {
  const [wren, ash, jo] = [match(1, 'Wren', 1, '', 'free'), match(2, 'Ash', 3, '', 'moved'), match(3, 'Jo', 4, '', 'free')]
  const rest = [match(1, 'Robin', 1, 'Robin', 'same'), match(5, '', 5, '', 'free'), match(6, 'Kim', null, '', 'full')]
  assert.deepEqual(words.matchesSay(rest), [])
  assert.deepEqual(words.matchesSay([wren, ...rest]), ['Wren will be added'])
  assert.deepEqual(words.matchesSay([wren, jo]), ['Wren and Jo will be added'])
  assert.deepEqual(words.matchesSay([wren, ash, ...rest, jo, match(7, 'Alex', 2, 'Alexandra', 'chosen')]), ['Alex is Alexandra on the Clover box', 'Wren, Ash and Jo will be added'])
})

test('something that never ended can only have ended when it could', () => {
  const sleep = entry('sleep', now - 100 * minute, {}, { running: true })
  assert.deepEqual(endsOf(sleep, now).map((one) => one.minutes), [15, 30, 60])
  const feed = entry('breast', now - 2 * day, { sides: [{ side: 'left', at: now - 2 * day, end: now - 2 * day + 12 * minute }, { side: 'right', at: now - 2 * day + 31 * minute }] }, { running: true })
  assert.deepEqual(endsOf(feed, now).map((one) => one.minutes), [60, 120, 240, 480])
  assert.equal(endsOf(feed, now)[0]!.end, now - 2 * day + hour)
})

test('a plan and what came of it are said right for none, for one and for many', () => {
  assert.deepEqual(words.planSay({ ...nothing, unknown: 0, waiting: 0 }, 0, us), [])
  for (const n of [1, 2, 1204]) {
    for (const local of [us, uk]) {
      const sums: Sums = { fresh: n, newer: n, same: n, gone: n, names: n, adds: n, updates: n, leftOut: n }
      const plan = words.planSay({ ...sums, unknown: n, waiting: n }, n, local)
      const end = words.tallySay({ back: n, newer: n, stayed: n, refused: n, leftOut: n }, n, local)
      assert.deepEqual([plan.length, end.length], [8, 5])
      fine(words.lackingSay(n))
      for (const one of [...plan, ...end]) fine(one)
      for (const back of [true, false]) fine(words.addsSay(n, back, local))
      fine(words.addedSay(n, local))
      fine(words.addingSay(0, sums, local))
    }
  }
  for (const trouble of ['cutShort', 'damaged'] as const) for (const n of [0, 1, 1204]) for (const one of Object.values(words.troubleSay(trouble, n, us))) fine(one)
  for (const { say, more } of Object.values(words.notAFile)) for (const one of [say, more]) fine(one)
  fine(words.addsSay(0, true, us))
  fine(words.addedSay(0, us))
  assert.equal(words.addingSay(412, { ...nothing, fresh: 1204 }, us), '412 of 1,204 entries restored')
  for (const why of ['full', 'damaged', 'notSaving', 'notAllowed', 'otherClover', 'stopped', 'failed'] as const) {
    const { say, more } = words.pausedSay(why, '412 of 1,204 entries restored')
    fine(say)
    fine(more)
    // Nobody has to wonder what's there by now. If it's a different Clover, none of them is there.
    assert.equal(`${say} ${more}`.includes('412 of 1,204'), why !== 'otherClover')
  }
})

// ---- The copy on this phone ----

test('how much there is, where it is, and how old this phone’s copy is', () => {
  const copy = { whole: true, n: 1204, from: at('2026-10-05T09:00-04:00'), of: 1215, copiedAt: now - 30, unsent: 0 }
  assert.deepEqual(words.copySay(copy, now, us), { say: '1,204 entries since October 5', more: 'Stored on the Clover box and on this phone' })
  assert.deepEqual(words.copySay({ ...copy, whole: false, n: 860, copiedAt: now - 5 * hour, unsent: 1 }, now, us), {
    say: 'About 1,215 entries', more: 'Stored on the Clover box. This phone has 860 entries since October 5. Last synced 10:00 am. 1\u00a0entry not synced.',
  })
  assert.equal(words.copySay({ ...copy, n: 1, from: at('2025-12-30T09:00-05:00') }, now, us).say, '1 entry since December 30, 2025')
  assert.equal(words.copySay({ ...copy, n: 0 }, now, us).say, 'No entries')
  for (const local of [us, uk]) {
    for (const whole of [true, false]) {
      for (const known of [undefined, 5, 900]) {
        for (const unsent of [0, 1, 7]) {
          const { say, more } = words.copySay({ whole, n: 12, from: now - 40 * day, of: known, copiedAt: null, unsent }, now, local)
          fine(say)
          fine(more)
        }
      }
    }
  }
})

test('what somebody reads before and after everything is erased', () => {
  assert.equal(words.goesSay(1770, 1, 0, us).join(' | '), 'All 1,770 entries, including letters and milestones | Names, birth dates, contacts, care notes and what you track | Room history | Access for all other phones, which then have to join again | This phone’s copy and 1 photo')
  for (const n of [0, 1]) assert.match(words.goesSay(n, 0, 0, us)[0]!, /^All entries,/)
  // What a backup can't have is named by itself.
  assert.equal(words.goesSay(1770, 0, 3, us)[1], '3 entries that aren’t synced, which a backup doesn’t have')
  assert.deepEqual([1, 3].map((n) => words.without(n, us)), ['A backup won’t have 1 entry that isn’t synced.', 'A backup won’t have 3 entries that aren’t synced.'])
  assert.deepEqual([1, 3].map((n) => words.notInIt(n, us)), ['1 entry that isn’t synced isn’t in it.', '3 entries that aren’t synced aren’t in it.'])
  for (const why of ['late', 'restoring', 'unsure', 'damaged', 'no'] as const) {
    fine(words.notErased(why).say)
    // Whether anything is erased is never left open, unless nobody can know.
    assert.match(words.notErased(why).more, why === 'unsure' ? /may have started/ : /Nothing was erased/)
  }
  assert.equal(words.holdTo('Erase everything'), 'Hold to erase everything')
  for (const [added, known, strange] of [[1, 0, 0], [3, 1, 0], [0, 2, 1], [0, 0, 4]] as const) {
    const { say, more } = words.photosSay({ added, known, strange })
    fine(say)
    if (more) fine(more)
  }
})
