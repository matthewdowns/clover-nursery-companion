import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wrongField } from '../../src/core/kinds.ts'
import { dayStartOf, membersOf, unitsOf } from '../../src/core/shared.ts'
import type { Entry } from '../../src/core/types.ts'
import {
  addVolumes, american, metric, readLength, readTemperature, readVolume, readWeight, showLength, showTemperature, showVolume, showWeight, stepVolume,
} from '../../src/core/units.ts'

const value = (read: ReturnType<typeof readVolume>) => ('value' in read ? read.value : read.why)

test('a typed amount always comes back as it was typed', () => {
  for (let tenths = 0; tenths <= 330; tenths++) {
    const typed = String(tenths / 10)
    assert.equal(showVolume(value(readVolume(typed, american)) as number, american).text, typed)
  }
  for (let quarters = 0; quarters <= 128; quarters++) {
    const typed = String(quarters / 4)
    assert.equal(showVolume(value(readVolume(typed, american)) as number, american).text, typed)
  }
  for (let tenths = 0; tenths <= 9999; tenths += 7) {
    const typed = String(tenths / 10)
    assert.equal(showVolume(value(readVolume(typed, metric)) as number, metric).text, typed)
  }
  for (let quarters = 0; quarters <= 160; quarters++) {
    const typed = String(quarters / 4)
    for (const units of [american, metric]) {
      assert.equal(showLength(value(readLength(units === metric ? String(quarters / 10) : typed, units)) as number, units).text,
        units === metric ? String(quarters / 10) : typed)
    }
  }
  for (let pounds = 0; pounds < 40; pounds++) {
    for (let tenths = 0; tenths < 160; tenths++) {
      const grams = value(readWeight(american, String(pounds), String(tenths / 10))) as number
      assert.deepEqual(showWeight(grams, american).map((one) => one.text), [String(pounds), String(tenths / 10)])
    }
  }
  assert.equal(showWeight(value(readWeight(metric, '3.415')) as number, metric)[0].text, '3.415')
})

test("what couldn't come back is turned down, not rounded", () => {
  assert.equal(value(readVolume('2.33', american)), 'too fine')
  assert.equal(value(readVolume('60.55', metric)), 'too fine')
  assert.equal(value(readWeight(american, '7.5', '')), 'too fine')
  assert.equal(value(readWeight(american, '7', '16')), 'too big')
  assert.equal(value(readVolume('1200', metric)), 'too big')
  assert.equal(value(readVolume(' ', metric)), 'empty')
  for (const words of ['1e3', '-5', 'two', '1.2.3', '<b>', '.']) assert.equal(value(readVolume(words, metric)), 'not a number', words)
  assert.equal(value(readVolume('2,5', american)), value(readVolume('2.5', american)))
})

test('a temperature keeps the unit it was taken in', () => {
  assert.deepEqual(showTemperature({ value: 98.6, unit: 'F' }, metric), { text: '37.0', unit: '°C', exact: false, typed: false })
  assert.deepEqual(showTemperature({ value: 36.8, unit: 'C' }, metric), { text: '36.8', unit: '°C', exact: true, typed: true })
  assert.equal(value(readTemperature('98.6')), 98.6)
  assert.equal(value(readTemperature('36.85')), 'too fine')
})

test("one that's between two typed numbers says so", () => {
  assert.equal(showVolume(100, american).exact, false)
  assert.equal(showVolume(100, american).text, '3.4')
  assert.equal(showVolume(59.1, american).exact, true)
})

const ounces = (many: number) => value(readVolume(String(many), american)) as number

test('a step up or down goes to the next half ounce', () => {
  for (const parts of [10, 4]) {
    for (let i = parts; i <= 16 * parts; i++) {
      const halves = (i * 2) / parts
      assert.equal(stepVolume(ounces(i / parts), 1, american), ounces((Math.floor(halves) + 1) / 2), `${i / parts} oz`)
      assert.equal(stepVolume(ounces(i / parts), -1, american), ounces((Math.ceil(halves) - 1) / 2), `${i / parts} oz`)
    }
  }
  assert.deepEqual([1, -1].map((step) => stepVolume(ounces(3.25), step, american)), [ounces(3.5), ounces(3)])
  // Many taps don't add up to a little off.
  let ml = ounces(0.5)
  for (let taps = 2; taps <= 40; taps++) assert.equal(ml = stepVolume(ml, 1, american), ounces(taps / 2))
})

test('a step up or down goes to the next 5 or 10 ml', () => {
  assert.deepEqual([60, 62.3, 5, 145, 150, 155].map((ml) => stepVolume(ml, 1, metric)), [65, 65, 10, 150, 160, 160])
  assert.deepEqual([60, 62.3, 20, 150, 160, 155].map((ml) => stepVolume(ml, -1, metric)), [55, 60, 15, 145, 150, 150])
  assert.equal(stepVolume(60, 3, metric), 75)
})

test('less never makes it more, and stops at one step', () => {
  assert.deepEqual([15, 10, 5, 0].map((ml) => stepVolume(ml, -1, metric)), [10, 5, 5, 0])
  assert.deepEqual([0.75, 0.5, 0.25, 0].map((many) => stepVolume(ounces(many), -1, american)), [0.5, 0.5, 0.25, 0].map(ounces))
  for (const units of [american, metric]) {
    for (let tenths = 0; tenths <= 1500; tenths++) assert.ok(stepVolume(tenths / 10, -1, units) <= tenths / 10, `${tenths / 10} ml`)
    assert.equal(stepVolume(0, 1, units), units === metric ? 5 : ounces(0.5))
  }
})

test('two amounts in ounces add up as anyone would add them', () => {
  for (const parts of [10, 4]) {
    for (let a = 0; a <= 8 * parts; a++) {
      for (let b = a; b <= 8 * parts; b++) {
        const { text, exact } = showVolume(addVolumes(ounces(a / parts), ounces(b / parts), american), american)
        assert.deepEqual([Number(text), exact], [(a + b) / parts, true], `${a / parts} + ${b / parts} oz`)
      }
    }
  }
  assert.equal(addVolumes(62.3, 10.1, metric), 72.4)
  assert.equal(addVolumes(0.1, 0.2, metric), 0.3)
})

const entry = (kind: string, d: object, more: object = {}) =>
  ({ id: '1'.repeat(16), rev: 0, kind, at: 1798000000, zone: 0, source: 'app', loggedAt: 1798000000, d, ...more }) as unknown as Entry

test('shared settings that are missing or odd fall back', () => {
  assert.deepEqual(unitsOf(undefined, 'en-US'), american)
  assert.deepEqual(unitsOf(undefined, 'en-GB'), metric)
  assert.deepEqual(unitsOf(entry('units', { json: '{"volume":"ml","weight":"stone"}' }), 'en-US'), { ...american, volume: 'ml' })
  for (const json of ['', '[]', 'null', '{', '"x"']) assert.deepEqual(membersOf(entry('units', { json })), {})
  assert.equal(dayStartOf(entry('family', { json: '{"dayStart":300}' })), 300)
  for (const odd of ['-1', '1440', '"6"', '5.5']) assert.equal(dayStartOf(entry('family', { json: `{"dayStart":${odd}}` })), 360)
})

test('mistakes are found before they are sent', () => {
  const at = 1798000000
  assert.equal(wrongField(entry('bottle', { ml: 60, contents: 'milk' })), null)
  assert.equal(wrongField(entry('bottle', { ml: 60.55 })), 'ml')
  assert.equal(wrongField(entry('bottle', { contents: 'juice' })), 'contents')
  assert.equal(wrongField(entry('diaper', { size: 'huge' })), 'size')
  assert.equal(wrongField(entry('diaper', {}, { end: at + 5 })), 'end')
  assert.equal(wrongField(entry('sleep', {}, { end: at - 5 })), 'end')
  assert.equal(wrongField(entry('note', {}, { note: 'é'.repeat(481) })), 'note')
  assert.equal(wrongField(entry('note', {}, { note: 'é'.repeat(480) })), null)
  const sides = [{ side: 'left', at, end: at + 60 }, { side: 'right', at: at + 60 }]
  assert.equal(wrongField(entry('breast', { sides }, { running: true })), null)
  assert.equal(wrongField(entry('breast', { sides }, { end: at + 90 })), 'sides')
})
