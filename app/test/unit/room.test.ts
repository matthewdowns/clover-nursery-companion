// The room: what it says about the air and the lights, and the sums behind its pictures.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { posixZone } from '../../src/core/time.ts'
import type { Flower, Lights, Now, Reading, Room } from '../../src/core/types.ts'
import { american, metric } from '../../src/core/units.ts'
import { heightAt } from '../../src/screens/room/curve.ts'
import { amber, candle, flowerLight, foreseen, holds, onScreen, warm } from '../../src/screens/room/light.ts'
import { bands, changeIn, marksIn, partsOf, scaleOf, spanAt, valueAt, type Past } from '../../src/screens/room/sums.ts'
import { feelForWarmth } from '../../src/words/health.ts'
import {
  airNow, airSay, backThen, bandSay, behindSay, changedAt, endsSay, figure, firstHeard, graphSay, lampSay, limitSay, listTitle, markSay, neither, readingSay, silentSay, stretchSay, timeSay,
} from '../../src/words/room.ts'
import type { Local } from '../../src/words/time.ts'

const at = (text: string) => Date.parse(text) / 1000
const [minute, hour, day] = [60, 3600, 86400]
const us: Local = { zone: posixZone('EST5EDT,M3.2.0,M11.1.0')!, units: american, twelve: true, language: 'en-US' }
const uk: Local = { zone: posixZone('GMT0BST,M3.5.0/1,M10.5.0')!, units: metric, twelve: false, language: 'en-GB' }
const now = at('2026-12-22T15:00-05:00') // A Tuesday
const band = [20, 22.2] as const

const good = (value: number, age = 3): Reading => ({ value, quality: 'good', age })
const missing: Reading = { value: null, quality: 'missing', age: null }
const warming: Reading = { value: null, quality: 'warming', age: null }
const heard = (room: Partial<Room>, utc = now) => ({
  utc, room: { temperatureC: good(21.6), humidityPercent: good(42), co2Ppm: good(680), vocIndex: good(100), lux: good(120), pressureHpa: good(1012), stuffy: false, airedAt: null, ...room },
}) as unknown as Now
const say = (room: Partial<Room>, local = us, reached = true, later = 0) => airSay(heard(room), now + later, band, local, reached)

test('one sentence answers how the room is', () => {
  assert.equal(say({}).big, 'Room 71 °F\nFresh air')
  assert.equal(say({}, uk).big, 'Room 21.6 °C\nFresh air')
  assert.equal(say({ temperatureC: good(24) }).big, 'Room 75 °F\nAbove your limit')
  assert.equal(airSay(heard({ temperatureC: good(24) }), now, band, us, true, 'the suggested').big, 'Room 75 °F\nAbove the suggested limit') // Nobody has said what they like yet.
  assert.deepEqual(say({ temperatureC: good(17.8) }), { big: 'Room 64 °F\nBelow your limit', outside: 'below' })
  assert.equal(say({ stuffy: true, co2Ppm: good(1480) }).big, 'Room 71 °F\nStuffy')
  assert.match(say({ stuffy: true, co2Ppm: good(1480) }).more!, /Open a window or a door\.$/)
  assert.deepEqual([say({ stuffy: true, temperatureC: good(24) }).big, say({ stuffy: true, temperatureC: good(17) }).big], ['Room 75 °F\nStuffy and warm', 'Room 63 °F\nStuffy and cool'])
})

test('what people read decides whether it’s outside their band, not what’s behind it', () => {
  // 22.3 is above 22.2, but both are 72 °F.
  assert.ok(!say({ temperatureC: good(22.3) }).outside)
  assert.equal(say({ temperatureC: good(22.3) }, uk).outside, 'above')
})

test('it never says that the air is fresh without knowing', () => {
  assert.equal(say({ co2Ppm: warming }).big, 'Room 71 °F')
  assert.equal(say({ co2Ppm: { value: 700, quality: 'reduced', age: 3 } }).big, 'Room 71 °F')
  assert.deepEqual(say({ temperatureC: { value: 21.6, quality: 'reduced', age: 3 } }), { big: 'Room about 71 °F\nFresh air', more: 'Readings may be less accurate right now' })
})

test('a sensor that wakes up, stops or was never there each has its own sentence', () => {
  assert.equal(say({ temperatureC: warming, co2Ppm: warming }).big, 'Air sensor warming up')
  assert.deepEqual(say({ temperatureC: good(21.6, 500) }), { big: 'Room 71 °F at 2:51 pm', more: 'No newer reading yet' })
  const restart = 'Restart the box in Settings, under Clover box'
  assert.deepEqual(say({ temperatureC: good(21.6, 3600) }), { big: 'Air sensor not responding', more: `Last reading 2:00 pm. ${restart}.` })
  assert.equal(silentSay(-Infinity, now, us).more, restart)
  assert.equal(airNow(heard({ temperatureC: missing, co2Ppm: missing }), now).is, 'never')
  assert.equal(airNow(null, now).is, 'never')
  assert.deepEqual(neither, { big: 'No air sensor or lights connected', more: 'If your Clover box has them, check their plugs inside it' })
})

test('what Clover said keeps getting older while it can’t be reached', () => {
  assert.equal(airNow(heard({}), now + 60).is, 'now')
  assert.equal(airNow(heard({}), now + 600).is, 'old')
  assert.deepEqual(say({}, us, false, 600), { big: 'The Clover box is offline', more: 'Last reading: 71 °F at 2:59 pm' })
  assert.deepEqual(airSay(null, now, band, us, false), { big: 'The Clover box is offline' })
})

test('figures are as exact as their sensor', () => {
  assert.deepEqual(figure('co2Ppm', 1043, us), { n: '1,040', unit: 'ppm' })
  assert.deepEqual(figure('temperatureC', 21.64, us), { n: '71', unit: '°F' })
  assert.deepEqual(figure('temperatureC', 21.64, uk), { n: '21.6', unit: '°C' })
  assert.deepEqual(figure('humidityPercent', 42.5, us), { n: '43', unit: '%' })
})

test('words around the picture', () => {
  assert.deepEqual([graphSay('temperatureC', 'day', us), graphSay('co2Ppm', 'week', us)], ['Temperature, last 24 hours', 'CO₂, last 7 days'])
  const first = Date.parse('2026-12-09T05:00Z') / 1000
  assert.deepEqual([graphSay('temperatureC', 'year', us, first), listTitle('year', us, first), listTitle('year', us)], ['Temperature since Dec 9', 'Room since Dec 9', 'Room, last 12 months'])
  assert.equal(endsSay('temperatureC', [20.6, 21.9], 'day', us), 'Lowest 69 °F, highest 71 °F')
  assert.equal(endsSay('temperatureC', [20.6, 20.6], 'week', us), 'Lowest and highest 69 °F')
  assert.equal(endsSay('co2Ppm', [512, 1104], 'year', us), 'Daily averages: lowest 510 ppm, highest 1,100 ppm')
  assert.deepEqual([behindSay(1), behindSay(3)], ['Behind it: the day before', 'Behind it: the 3 days before'])
  assert.equal(bandSay('temperatureC', band, us), 'Your limits: 68 to 72\u00a0°F')
  assert.equal(bandSay('temperatureC', band, uk), 'Your limits: 20 to 22.2\u00a0°C')
  assert.equal(bandSay('temperatureC', band, us, 'the suggested'), 'The suggested limits: 68 to 72\u00a0°F')
  assert.equal(bandSay('temperatureC', band, us, 'the family’s'), 'The family’s limits: 68 to 72\u00a0°F')
  assert.deepEqual([backThen({ n: '70', unit: '°F' }, '2:55 am', 'day'), backThen(undefined, 'Dec 9, on average', 'year')], ['Room 70 °F\nat 2:55 am', 'Room, no reading\nDec 9, on average'])
  assert.equal(bandSay('co2Ppm', bands(band).co2Ppm, us), 'Stuffy above 1,200 ppm')
  assert.equal(bandSay('humidityPercent', bands(band).humidityPercent, us), 'Suggested: 30 to 50%')
  assert.equal(feelForWarmth(['Wren']).lead, 'To check whether Wren is too warm, feel their chest or the back of their neck.')
  assert.equal(feelForWarmth(['Wren', 'Baby B']).lead, 'To check whether Wren or Baby B is too warm, feel their chest or the back of their neck.')
  assert.equal(feelForWarmth(['']).lead, 'To check whether the baby is too warm, feel their chest or the back of their neck.')
  assert.equal(changedAt(now, us), 'Air quality changed at 3:00 pm. Paint, cleaning or cooking can cause this.')
  assert.equal(readingSay('2:26 am', undefined), 'No reading, 2:26 am')
  assert.deepEqual([firstHeard(now, 'day', us), firstHeard(now, 'week', us)], ['First reading 3:00 pm', 'First reading Tue'])
})

test('the marks under a day are the hours that people know', () => {
  const said = (local: Local) => marksIn(spanAt('day', now, local.zone), 'day', local.zone).map((utc) => markSay(utc, 'day', local).replace('\u00a0', ' '))
  assert.deepEqual(said(us), ['6 pm', 'midnight', '6 am', 'noon'])
  assert.deepEqual(said(uk), ['00:00', '06:00', '12:00', '18:00'])
  assert.deepEqual(marksIn(spanAt('week', now, us.zone), 'week', us.zone).map((utc) => markSay(utc, 'week', us)), ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'])
  assert.deepEqual(marksIn(spanAt('year', now, us.zone), 'year', us.zone).map((utc) => markSay(utc, 'year', us)), ['Jan 1', 'Apr 1', 'Jul 1', 'Oct 1'])
  assert.equal(marksIn({ from: now - 28 * day, to: now, count: 26 }, 'year', us.zone).length, 4)
})

test('the marks stay on the hour through the night the clocks change', () => {
  const [spring, fall] = [at('2026-03-08T15:00-04:00'), at('2026-11-01T15:00-05:00')]
  for (const one of [spring, fall]) assert.deepEqual(marksIn(spanAt('day', one, us.zone), 'day', us.zone).map((utc) => markSay(utc, 'day', us).replace('\u00a0', ' ')), ['6 pm', 'midnight', '6 am', 'noon'])
})

test('a line of the list says what it’s about', () => {
  assert.equal(stretchSay(now, now + hour, 'day', us), '3\u00a0pm')
  const midnight = at('2026-12-22T00:00-05:00')
  assert.equal(stretchSay(midnight, midnight + day, 'week', us), 'Tue\u00a022')
  assert.equal(stretchSay(midnight - 27 * day, midnight + day, 'year', us), 'Nov\u00a025 to\u00a0Dec\u00a022')
  // A week in which the clocks go forward: counted back from tonight, the days before it start an hour early.
  const tonight = at('2027-03-18T00:00-04:00')
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((n) => stretchSay(tonight - n * day, tonight - (n - 1) * day, 'week', us).replace('\u00a0', ' ')),
    ['Wed 17', 'Tue 16', 'Mon 15', 'Sun 14', 'Sat 13', 'Fri 12', 'Thu 11'])
})

test('every picture ends now, on a whole step', () => {
  const span = spanAt('day', now + 25, us.zone)
  assert.deepEqual([span.to - now, span.to - span.from, span.count], [minute, day, 24])
  const year = spanAt('year', now, us.zone)
  assert.equal((year.to + us.zone.offsetAt(now)) % day, 0)
  assert.equal(year.to - year.from, 364 * day)
})

const past = (temperatureC: (number | null)[], more: Partial<Past> = {}): Past => ({ from: 0, step: 60, temperatureC, humidityPercent: [], co2Ppm: [], vocIndex: [], ...more })

test('a part without a reading stays a gap', () => {
  const row = [20, 22, null, null, 21, 25]
  assert.deepEqual(partsOf(row, past(row), 0, 360, 3), [{ low: 20, high: 22, mean: 21 }, null, { low: 21, high: 25, mean: 23 }])
  // Before the first reading, and after the last
  assert.deepEqual(partsOf(row, past(row), -240, 480, 3).map((one) => one?.mean ?? null), [null, 21, 23])
})

test('a finger reads what was there, or right beside it', () => {
  const row = [20, null, null, null, 24]
  assert.equal(valueAt(row, past(row), 30), 20)
  assert.equal(valueAt(row, past(row), 90), null)
  assert.equal(valueAt(row, past(row), 90, 60), 20)
  assert.equal(valueAt(row, past(row), 150, 60), null)
  assert.equal(valueAt(row, past(row), 9999), null)
})

test('the curve never crosses a gap', () => {
  const curve = [0, 1, null, 0.5]
  assert.equal(heightAt(curve, 0.25), 0.5)
  assert.equal(heightAt(curve, 0.625), null)
  assert.equal(heightAt(curve, 1), 0.5)
  assert.equal(heightAt([], 0.5), null)
})

test('a change in the air is worth a word for an hour', () => {
  const row = (from: number, long: number) => Array.from({ length: 240 }, (_, i) => (i >= from && i < from + long ? 240 : 100))
  const changed = (from: number, long: number, later = 0) => changeIn(past([], { vocIndex: row(from, long) }), 240 * minute + later)
  assert.equal(changed(200, 15), 200 * minute)
  assert.equal(changed(200, 2), undefined) // Somebody opened a wet wipe.
  assert.equal(changed(200, 15, hour), undefined)
  assert.equal(changed(300, 0), undefined)
})

test('the picture holds the family’s band and everything there is', () => {
  const part = (low: number, high: number) => ({ low, high, mean: (low + high) / 2 })
  assert.deepEqual(scaleOf('temperatureC', band, [part(20.5, 21.5), null]), [19.4, 22.8])
  const [low, high] = scaleOf('temperatureC', band, [part(15, 21)])
  assert.ok(low < 15 && high === 22.8)
  assert.ok(scaleOf('co2Ppm', bands(band).co2Ppm, [part(600, 3000)])[1] > 3000)
})

const flower = (one: Partial<Flower> = {}): Flower => ({ scene: 'steady', colour: amber, level: 40, offInSeconds: null, showing: 40, ...one })
const off = flower({ scene: 'off', showing: 0 })
const lights = (left: Flower, right?: Flower, limitedBy: Lights['limitedBy'] = null): Lights => ({ flowers: { left, ...(right ? { right } : {}) }, limitedBy })

test('the title is how bright the flowers are', () => {
  assert.equal(lampSay({ left: off, right: off }), 'Both off')
  assert.equal(lampSay({ left: flower(), right: flower() }), 'Both on at 40% brightness')
  assert.equal(lampSay({ left: flower({ scene: 'night', level: 16 }), right: flower({ scene: 'night', level: 16 }) }), 'Night light at 16% brightness')
  assert.equal(lampSay({ left: flower(), right: off }), 'Left at 40% brightness, right off')
  assert.deepEqual([lampSay({ left: off }), lampSay({ left: flower() })], ['Off', 'On at 40% brightness'])
  assert.equal(lampSay({ left: flower({ scene: 'breathing', showing: 22 }), right: flower({ scene: 'breathing', showing: 22 }) }), 'Both fading in and out, up to 22% brightness')
  assert.deepEqual([15, 60].map(timeSay), ['15 min', '1 h'])
})

test('it says when a flower gets as bright as it’s set to, or why it doesn’t', () => {
  assert.equal(limitSay(lights(flower(), flower())), '')
  const held = flower({ showing: 22 })
  assert.equal(limitSay(lights(held, held, 'night'), '6:30 am'), '40% after quiet hours end at 6:30 am, if the room isn’t dark then')
  assert.equal(limitSay(lights(held, off, 'night'), '6:30 am'), 'brighter after quiet hours end at 6:30 am, if the room isn’t dark then')
  assert.equal(limitSay(lights(held, held, 'night')), '40% when the room isn’t dark')
  assert.equal(limitSay(lights(flower({ level: 100, showing: 73 }), undefined, 'cap')), 'not 100%, because of the Clover box’s power limit')
  assert.equal(limitSay(lights(flower({ level: 100, showing: 60 }), undefined, 'supply')), 'not 100%, because the charger is weak')
  assert.equal(limitSay(lights(off, off, 'night')), '')
  assert.equal(limitSay(lights(flower({ why: 'feeding', showing: 5 }), off)), 'The left light is on for this feed')
  assert.equal(limitSay(lights(off, flower({ why: 'feeding', showing: 5 }))), 'The right light is on for this feed')
  assert.equal(limitSay(lights(flower({ why: 'feeding' }), flower({ why: 'feeding' }))), 'Both lights are on for this feed')
})

test('the screen shows a wish as Clover will', () => {
  const around = { own: { colour: flowerLight.iris.light, level: 65 }, nightLevel: 16, most: 100 }
  const night = foreseen(flower(), { scene: 'night' }, around)
  assert.deepEqual([night.colour, night.level, night.showing], [candle, 16, 16])
  // After the night light, a flower gets its own look back.
  const back = foreseen(night, { scene: 'steady' }, around)
  assert.deepEqual([back.colour, back.level], [flowerLight.iris.light, 65])
  assert.deepEqual(foreseen(flower({ offInSeconds: 600 }), { scene: 'off' }, around), flower({ scene: 'off', showing: 0 }))
  assert.equal(foreseen(flower(), { offInMinutes: 30 }, around).offInSeconds, 1800)
  assert.equal(foreseen(flower(), { level: 80 }, { ...around, most: 18 }).showing, 18)
  assert.equal(foreseen(flower({ why: 'feeding' }), { level: 80 }, around).why, undefined)
})

test('nothing is asked for twice', () => {
  assert.ok(holds(flower(), { level: 40 }) && holds(flower(), { scene: 'steady', colour: [...amber] }))
  assert.ok(!holds(flower(), { level: 45 }) && !holds(flower(), { colour: candle }) && !holds(flower(), { offInMinutes: null }) && !holds(undefined, {}))
})

test('every light has a color on screen, at its brightest', () => {
  for (const light of [...Object.values(warm), ...Object.values(flowerLight).map((one) => one.light)]) {
    const colour = onScreen(light)
    assert.match(colour, /^#[0-9a-f]{6}$/)
    assert.ok(colour.includes('ff'), colour)
  }
})
