// The family's color: every one of them can be read as well as terracotta, and what has a meaning keeps its own.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { familyColours, type FamilyColour } from '../../src/core/shared.ts'
import { inkOf } from '../../src/look/bloom.ts'
import { lightOf, toned } from '../../src/look/family.ts'
import { labOf } from '../../src/look/ink.ts'
import { file, follows, made, styles, terracotta } from '../../tools/colours.ts'

const full = (hex: string) => hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3')
const contrast = (a: string, b: string) => {
  const [dark, bright] = [lightOf(full(a)), lightOf(full(b))].sort((x, y) => x - y) as [number, number]
  return (bright + 0.05) / (dark + 0.05)
}
const care = await readFile(join(styles, 'care.css'), 'utf8')
const written = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n')

// What a page has in one colour at one time of day, as the browser puts it together. A dark phone has the evening's all day.
const times = ['day', 'evening'] as const
async function page(colour: FamilyColour, time: (typeof times)[number]) {
  const all = new Map([...(await terracotta('day')), ...(time === 'day' ? [] : await terracotta(time))])
  const own = new RegExp(`\\[data-color=${colour}\\]\\[data-time=${time}\\] {([^}]*)}`).exec(written)?.[1] ?? ''
  const [, urgent] = [...care.matchAll(/\.care\.urgent { (--urgent: [^}]*)}/g)][times.indexOf(time)]! // The part that says to call 911 has its own.
  for (const [, name, value] of `${urgent} ${own}`.matchAll(/--([a-z-]+): ([^;]+)/g)) all.set(name!, value!)
  return (name: string) => all.get(name) ?? assert.fail(`no --${name}`)
}

const grounds: Record<string, string[]> = { // Words on what they lie on
  ink: ['paper', 'cream', 'sheet', 'soft-tint', 'hub', 'hub-low', 'pad-fed'],
  'paper-soft': ['paper', 'cream', 'hub', 'hub-low'],
  'sheet-ink': ['sheet', 'line', 'soft-tint'], 'sheet-soft': ['sheet', 'line'],
  'on-clay': ['clay', 'clay-top', 'tab-ground', 'plaster', 'plaster-low'],
  'chief-ink': ['chief'], 'soft-key-ink': ['soft-key'], 'side-ink': ['side'], 'urgent-ink': ['urgent'],
  link: ['paper', 'cream', 'sheet', 'soft-tint', 'pad-fed', 'pad-changed', 'pad-slept'],
  'receipt-ink': ['receipt'], 'receipt-soft': ['receipt'], alarm: ['sheet'],
}
const signs: Record<string, string[]> = { // Buttons, switches and what's chosen
  chief: ['paper', 'cream', 'sheet', 'soft-key', 'soft-tint'], urgent: ['cream', 'paper'], link: ['line'],
}

for (const colour of familyColours) test(`${colour} can be read by day and in the evening`, async () => {
  for (const time of times) {
    const of = await page(colour, time)
    const low = (pairs: Record<string, string[]>, least: number) =>
      Object.entries(pairs).flatMap(([a, all]) => all.map((b) => [`${time}: ${a} on ${b}`, contrast(of(a), of(b))] as const)).filter(([, is]) => is < least)
    assert.deepEqual(low(grounds, 4.5), [])
    assert.deepEqual(low(signs, 3), [])
    if (time === 'evening') assert.ok(contrast(of('notice-link'), of('receipt')) >= 4.5)
  }
})

test('each color is as light as terracotta, so what is measured there holds for all', async () => {
  for (const time of times) {
    const now = await terracotta(time)
    for (const colour of familyColours) for (const name of follows[time]) {
      const [was, is] = [now.get(name)!, toned(now.get(name)!, colour)]
      assert.ok(contrast(was, is) < 1.03, `${time} --${name} in ${colour}: ${was} ${is}`)
    }
  }
})

test('the styles are the ones that tools/colours.ts makes', async () => {
  assert.equal(written, await made(), 'Run: node tools/colours.ts')
})

test('what has a meaning is the same in every color, and night is too', () => {
  for (const name of ['urgent', 'urgent-ink', 'alarm', 'slept', 'changed', 'pad-changed', 'pad-slept', 'light', 'dark', 'petal', 'hue', 'red'])
    assert.ok(!written.includes(`--${name}:`), name)
  assert.ok(!written.includes('night'))
  const at = (colour: FamilyColour) => inkOf({ dusk: 0, night: 1, red: false, colour })
  for (const colour of familyColours) assert.deepEqual(at(colour), at('terracotta'))
})

test('the part that says to call 911 looks different from every button', async () => {
  const away = (a: string, b: string) => Math.hypot(...labOf(full(a)).map((one, i) => one - labOf(full(b))[i]!))
  for (const time of times) for (const colour of familyColours.filter((one) => one !== 'terracotta')) {
    const of = await page(colour, time)
    assert.ok(away(of('urgent'), of('chief')) > 0.06, `${time} ${colour}: ${away(of('urgent'), of('chief'))}`)
    assert.ok(away(of('urgent'), of('soft-key')) > 0.2)
  }
})

test('the drawings of a day are in the family’s color, and those in terracotta are as they were', () => {
  const at = (colour: FamilyColour, dusk = 0) => inkOf({ dusk, night: 0, red: false, colour })
  assert.deepEqual(at('terracotta').last, ['#ffcfae', '#ec7f4e'])
  const all = familyColours.map((one) => at(one).last[1])
  assert.equal(new Set(all).size, familyColours.length)
  for (const colour of familyColours) for (const dusk of [0, 1]) assert.equal(at(colour, dusk).sleep, at('terracotta', dusk).sleep)
})
