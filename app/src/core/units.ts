// Clover stores millilitres, grams and millimetres, and a temperature just as it was typed. Units only
// change what people see and type.
//
// The rule that keeps typed numbers safe: `read…` takes a number only if `show…` gives the same one
// back. A finer one is turned down as `too fine`, never quietly rounded.
import { round } from './kinds.ts'

export interface Units {
  volume: 'ml' | 'oz' // US fluid ounces
  temperature: 'C' | 'F'
  weight: 'kg' | 'lb'
  length: 'cm' | 'in'
}
export const metric: Units = { volume: 'ml', temperature: 'C', weight: 'kg', length: 'cm' }
export const american: Units = { volume: 'oz', temperature: 'F', weight: 'lb', length: 'in' }

export interface Shown {
  text: string // Without its unit
  unit: string
  exact: boolean // False if the stored number falls between two that can be typed
}
export type Read = { value: number } | { why: 'empty' | 'not a number' | 'too fine' | 'too big' }

const mlInOunce = 29.5735295625
const gramsInOunce = 28.349523125
const mmInInch = 25.4

const plain = (value: number) => String(round(value, 3))

// The simplest whole number, tenth or quarter that's stored as this value.
function show(stored: number, one: number, decimals: number, unit: string): Shown {
  const wanted = stored / one
  for (const step of [1, 0.1, 0.25]) {
    const near = round(Math.round(wanted / step) * step, 2)
    if (round(near * one, decimals) === stored) return { text: plain(near), unit, exact: true }
  }
  return { text: plain(round(wanted, 1)), unit, exact: false }
}

function parse(words: string): number | Read {
  const text = words.trim().replace(',', '.')
  if (!text) return { why: 'empty' }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return { why: 'not a number' }
  return Number(text)
}

function read(words: string, one: number, decimals: number, most: number): Read {
  const typed = parse(words)
  if (typeof typed !== 'number') return typed
  const value = round(typed * one, decimals)
  if (value > most) return { why: 'too big' }
  const back = show(value, one, decimals, '')
  return back.exact && Number(back.text) === typed ? { value } : { why: 'too fine' }
}

export const showVolume = (ml: number, units: Units): Shown =>
  units.volume === 'ml' ? { text: plain(ml), unit: 'ml', exact: true } : show(ml, mlInOunce, 1, 'oz')

export function readVolume(words: string, units: Units): Read {
  if (units.volume === 'oz') return read(words, mlInOunce, 1, 999.9)
  return readPlain(words, 1, 1, 999.9)
}

// The next half ounce or 10 ml up, or down with -1: from 3¼ oz it's 3½ or 3. Less stops at one step, and leaves what's
// smaller as it is.
export function stepVolume(ml: number, steps: number, { volume }: Units): number {
  // Small bottles are measured in fives.
  const one = volume === 'oz' ? mlInOunce / 2 : ml < 150 || (steps < 0 && ml === 150) ? 5 : 10
  const had = Math.round((ml / one) * 100) / 100
  return steps < 0 && had <= 1 ? ml : round(Math.max(1, steps > 0 ? Math.floor(had) + steps : Math.ceil(had) + steps) * one, 1)
}

// Each amount typed in ounces was rounded to be stored, so together they can be 0.1 ml off what they make.
export function addVolumes(a: number, b: number, units: Units): number {
  const all = round(a + b, 1)
  return [all, round(all - 0.1, 1), round(all + 0.1, 1)].find((ml) => showVolume(ml, units).exact) ?? all
}

function readPlain(words: string, one: number, decimals: number, most: number): Read {
  const typed = parse(words)
  if (typeof typed !== 'number') return typed
  const value = round(typed * one, decimals)
  if (value > most) return { why: 'too big' }
  return Math.abs(value - typed * one) < 1e-6 ? { value } : { why: 'too fine' }
}

export const showLength = (mm: number, units: Units): Shown =>
  units.length === 'cm' ? { text: plain(mm / 10), unit: 'cm', exact: true } : show(mm, mmInInch, 0, 'in')

export const readLength = (words: string, units: Units, most = 1999): Read =>
  units.length === 'cm' ? readPlain(words, 10, 0, most) : read(words, mmInInch, 0, most)

// Pounds and ounces are two fields. The second is empty for kilograms.
export function showWeight(grams: number, units: Units): [Shown] | [Shown, Shown] {
  if (units.weight === 'kg') return [{ text: plain(grams / 1000), unit: 'kg', exact: true }]
  const all = show(grams, gramsInOunce, 0, 'oz')
  const ounces = Number(all.text)
  const pounds = Math.floor(ounces / 16)
  return [
    { text: String(pounds), unit: 'lb', exact: all.exact },
    { text: plain(ounces - pounds * 16), unit: 'oz', exact: all.exact },
  ]
}

export function readWeight(units: Units, first: string, ounces = ''): Read {
  if (units.weight === 'kg') return readPlain(first, 1000, 0, 99999)
  if (!first.trim() && !ounces.trim()) return { why: 'empty' }
  const pounds = parse(first || '0')
  const rest = parse(ounces || '0')
  if (typeof pounds !== 'number') return pounds
  if (typeof rest !== 'number') return rest
  // Half a pound belongs in the ounces, or it wouldn't come back as it was typed.
  if (!Number.isInteger(pounds)) return { why: 'too fine' }
  if (rest >= 16) return { why: 'too big' }
  return read(plain(pounds * 16 + rest), gramsInOunce, 0, 99999)
}

export interface Temperature {
  value: number
  unit: 'C' | 'F'
}
export interface ShownTemperature extends Shown {
  typed: boolean // False if it was converted from the other unit, so it can be shown as "about"
}

// Never leave out the typed one: a converted temperature is rounded.
export function showTemperature(taken: Temperature, units: Units): ShownTemperature {
  if (taken.unit === units.temperature) {
    return { text: taken.value.toFixed(1), unit: `°${taken.unit}`, exact: true, typed: true }
  }
  const value = taken.unit === 'C' ? taken.value * 1.8 + 32 : (taken.value - 32) / 1.8
  return { text: value.toFixed(1), unit: `°${units.temperature}`, exact: false, typed: false }
}

// Gives what to store with `unit` beside it.
export const readTemperature = (words: string): Read => readPlain(words, 1, 1, 110)
