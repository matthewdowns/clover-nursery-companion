import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wrongField } from '../../src/core/kinds.ts'
import { dayStartOf, membersOf, unitsOf } from '../../src/core/shared.ts'
import type { Entry } from '../../src/core/types.ts'
import {
  american, metric, readLength, readTemperature, readVolume, readWeight, showLength, showTemperature, showVolume, showWeight,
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
