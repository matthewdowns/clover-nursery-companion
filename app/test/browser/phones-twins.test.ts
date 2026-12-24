// Twins, two phones and one Clover: whatever both parents tap at once is about the right baby, and what went to the wrong
// one is put right with a tap.
import assert from 'node:assert/strict'
import { describe } from 'node:test'
import { childrenOf } from '../../src/core/kinds.ts'
import { personOf } from '../../src/core/shared.ts'
import type { Api } from '../../src/core/api.ts'
import type { Entry } from '../../src/core/types.ts'
import { family, home, kept, log, minute, sees, tap, tellTime, words } from './family.ts'
import { check, type Kit } from './phone.ts'

const saved = / · Saved/

// Lark came right after Wren. Wren's last feed at the breast began on the left, and Lark's on the right.
async function twins(kit: Kit) {
  const all = await family(kit)
  const { utc } = await all.api.hello()
  const now = utc!
  await log(
    all.api,
    { kind: 'child', at: now, d: { json: JSON.stringify({ name: 'Lark', born: '2026-10-05', mark: 'Yellow hat' }) } },
    { kind: 'breast', child: [2], at: now - 120 * minute, end: now - 100 * minute, d: { sides: [{ side: 'right', at: now - 120 * minute, end: now - 100 * minute }] } },
  )
  for (const one of [all.robin, all.ash]) await sees(one, /Wren fed .* ago (Show )?Breastfeed Start right side.*Lark fed .* ago Yellow hat (Show )?Breastfeed Start left side/)
  return { ...all, now }
}

// "2 left runs", the newest first
async function on(api: Api, ...kinds: Entry['kind'][]) {
  const all = await kept(api, ...kinds)
  return all.map((one) => [childrenOf(one).join('+'), one.kind === 'breast' && one.d.sides?.at(-1)?.side, one.kind === 'diaper' && one.d.what, one.running && 'runs'].filter(Boolean).join(' '))
}
const runs = async (api: Api) => (await on(api, 'breast')).filter((one) => one.endsWith('runs')).sort()

// The row of names in an entry
const pick = (one: Awaited<ReturnType<typeof twins>>['robin'], name: string) => one.page.getByRole('dialog').getByRole('radio', { name, exact: true }).locator('xpath=ancestor::label').tap()

describe('Twins, on two phones', { concurrency: true }, () => {
  check('both are fed at once from two phones, and two that were mixed up trade', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    await Promise.all([tap(robin, /^Wren: Breastfeed, start/i), tap(ash, /^Lark: Breastfeed, start/i)])
    await Promise.all([sees(robin, /Wren: feeding .*Right side/), sees(ash, /Lark: feeding .*Left side/)])
    for (const one of [robin, ash]) await sees(one, /Wren feeding .* End feed Right side.*Lark feeding .* End feed Left side/)
    assert.deepEqual(await runs(api), ['1 right runs', '2 left runs'])

    // It was the other way around.
    await tap(ash, /^Lark: Breastfeed started/)
    await pick(ash, 'Wren')
    await sees(ash, /Swapped feeds: Wren and Lark/)
    await robin.page.waitForTimeout(1500)
    assert.deepEqual(await runs(api), ['1 left runs', '2 right runs'])
    await sees(robin, /Wren: feeding .*Left side/)
    assert.doesNotMatch(await words(robin), /wasn’t saved|Not saved|already running/)

    await tap(robin, /^Lark: End feed/)
    await sees(ash, /Wren feeding .* End feed Left side.*Lark .* Breastfeed Start/)
    assert.deepEqual(await runs(api), ['1 left runs'])
  })

  check('a feed that isn’t on Clover yet says so for as long as it runs', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    ash.away(true)
    await tap(ash, /^Lark: Breastfeed, start/i)
    await sees(ash, /Not synced/)
    await sees(ash, /Clover box is offline.*1\s+entry is only on this phone/s, 60_000) // Once the receipt has gone
    assert.deepEqual(await runs(api), [])
    ash.away(false)
    await sees(robin, /Lark: feeding/, 30_000)
    await sees(ash, /^(?!.*[Nn]ot synced).*Lark feeding .* End feed Left side/)
    assert.deepEqual(await runs(api), ['2 left runs'])
  })

  check('one tap says that the other one had it too, and Undo is about one of them', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    await tap(robin, 'Wren, wet diaper')
    await sees(robin, /Wren: Wet diaper .* · Saved/)
    await tap(robin, 'Same for Lark')
    await sees(robin, /Lark: Wet diaper .* · Saved/)
    await sees(ash, /Wren fed (?:[^A-Z]|Yellow hat|Show)*diaper just now .*Lark fed (?:[^A-Z]|Yellow hat|Show)*diaper just now/)
    assert.deepEqual((await on(api, 'diaper')).sort(), ['1 wet', '2 wet'])

    await tap(robin, /^Wren, fed/)
    await sees(robin, /Wren: Wet diaper .* · Saved/)
    await tap(robin, 'Undo')
    await sees(ash, /^(?!.*Wren fed (?:[^A-Z]|Yellow hat|Show)*diaper just now).*Lark fed (?:[^A-Z]|Yellow hat|Show)*diaper just now/)
    assert.deepEqual(await on(api, 'diaper'), ['2 wet'])
  })

  check('what went to the wrong one is given to the other, or to both', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    await tap(ash, 'Lark, dirty diaper')
    await sees(ash, saved)
    await tap(ash, /^Lark: Dirty diaper .*Saved/)
    await pick(ash, 'Wren')
    await sees(robin, /Wren fed (?:[^A-Z]|Yellow hat|Show)*diaper just now/)
    assert.doesNotMatch(await words(robin), /Lark fed (?:[^A-Z]|Yellow hat|Show)*diaper just now/)
    assert.deepEqual(await on(api, 'diaper'), ['1 dirty'])
    await pick(ash, 'Wren and Lark')
    await sees(robin, /Wren fed (?:[^A-Z]|Yellow hat|Show)*diaper just now .*Lark fed (?:[^A-Z]|Yellow hat|Show)*diaper just now/)
    assert.deepEqual(await on(api, 'diaper'), ['1+2 dirty'])
  })

  check('a nap that was logged for both ends for one of them', async (kit) => {
    const { robin, ash, api, now } = await twins(kit)
    await log(api, { kind: 'sleep', child: [1, 2], at: now - 40 * minute, running: true, d: {} })
    for (const one of [robin, ash]) await sees(one, /Wren .*asleep 4\d min .*Lark .*asleep 4\d min/)
    await tap(ash, 'Wren, end sleep')
    await sees(robin, /Wren .*awake (just now|\d min) .*Lark .*asleep 4\d min/)
    const all = await kept(api, 'sleep')
    assert.deepEqual(all.map((one) => [childrenOf(one), !!one.running, one.at]).sort(), [[[1], false, now - 40 * minute], [[2], true, now - 40 * minute]])
    // And if that was the wrong button
    await ash.page.waitForTimeout(600) // A second tap within a moment is the same one.
    await tap(ash, /^Resume/)
    await sees(robin, /Wren .*asleep 4\d min .*Lark .*asleep 4\d min/)
  })

  check('a helper has both of them on one page, and the parents see whose it was', async (kit) => {
    const { robin, api } = await twins(kit)
    await log(api, { kind: 'person', d: { json: JSON.stringify({ name: 'Jo', colour: 'iris', shape: 'round' }) } as never })
    const person = (await kept(api, 'person')).map((one) => personOf(one as Entry<'person'>)).find(({ name }) => name === 'Jo')!.number
    const { code } = await api.invite({ name: 'Jo', person, may: ['bottle', 'diaper', 'sleep'] })
    const jo = await kit.phone()
    await jo.page.goto(`${home}#join=${code}`)
    await sees(jo, /Today .* Wren .* Lark Yellow hat /)
    await tap(jo, /^Lark: Wet/)
    await sees(robin, /Lark fed .* diaper just now/)
    assert.deepEqual(await on(api, 'diaper'), ['2 wet'])
    await tap(jo, /^Wren: Start sleep/)
    await sees(robin, /Wren .*asleep (just now|\d min)/)
    assert.deepEqual(await on(api, 'sleep'), ['1 runs'])
    await tellTime(kit.board, 25 * minute)
    await sees(jo, /Asleep .*2\d min/)
  })
})
