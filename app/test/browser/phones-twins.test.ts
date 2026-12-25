// Twins, two phones and one Clover: whatever both parents tap at once is about the right baby, and what went to the wrong
// one is put right with a tap.
import assert from 'node:assert/strict'
import { describe } from 'node:test'
import { childrenOf } from '../../src/core/kinds.ts'
import { personOf } from '../../src/core/shared.ts'
import type { Api } from '../../src/core/api.ts'
import type { Entry } from '../../src/core/types.ts'
import { family, home, kept, log, logDiaper, minute, sees, startFeed, tap, tellTime, words } from './family.ts'
import { until } from '../page.ts'
import { check, type Kit } from './phone.ts'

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
  for (const one of [all.robin, all.ash]) await sees(one, /Wren Fed .* ago Lark Fed .* ago/)
  return { ...all, now }
}

// "2 left runs", the newest first
async function on(api: Api, ...kinds: Entry['kind'][]) {
  const all = await kept(api, ...kinds)
  return all.map((one) => [childrenOf(one).join('+'), one.kind === 'breast' && one.d.sides?.at(-1)?.side, one.kind === 'diaper' && one.d.what, one.running && 'runs'].filter(Boolean).join(' '))
}
const runs = async (api: Api) => (await on(api, 'breast')).filter((one) => one.endsWith('runs')).sort()

// The row of names in an entry
const pick = (one: Awaited<ReturnType<typeof twins>>['robin'], name: string) => one.page.getByRole('dialog').last().getByRole('radio', { name, exact: true }).locator('xpath=ancestor::label').tap()

// The switch over the flower, and an entry in Recent
const turn = (one: Awaited<ReturnType<typeof twins>>['robin'], name: string) => one.page.locator('.between button').filter({ hasText: name }).tap()
const edit = (one: Awaited<ReturnType<typeof twins>>['robin'], name: RegExp) => one.page.locator('.recent button').filter({ hasText: name }).first().tap()

describe('Twins, on two phones', { concurrency: true }, () => {
  check('both are fed at once from two phones, and two that were mixed up trade', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    await turn(robin, 'Wren')
    await turn(ash, 'Lark')
    await Promise.all([startFeed(robin, 'Wren'), startFeed(ash, 'Lark')])
    await sees(robin, /Breastfeeding now .*Right side, .*End feed for Wren/)
    await sees(ash, /Breastfeeding now .*Left side, .*End feed for Lark/)
    for (const one of [robin, ash]) await sees(one, /Wren Feeding now Lark Feeding now/)
    assert.deepEqual(await runs(api), ['1 right runs', '2 left runs'])

    // It was the other way around.
    await edit(ash, /^Breast, left side/)
    await pick(ash, 'Wren')
    await ash.page.getByRole('dialog').getByText(/Swapped feeds: Wren and Lark/).waitFor()
    await robin.page.waitForTimeout(1500)
    assert.deepEqual(await runs(api), ['1 left runs', '2 right runs'])
    await sees(robin, /Breastfeeding now .*Left side, .*End feed for Wren/)
    assert.doesNotMatch(await words(robin), /wasn’t saved|Not saved|already running/)

    await turn(robin, 'Lark')
    await tap(robin, 'End feed for Lark')
    await sees(ash, /Wren Feeding now Lark Fed/)
    assert.deepEqual(await runs(api), ['1 left runs'])
  })

  check('a feed that isn’t on Clover yet says so for as long as it runs', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    ash.away(true)
    await turn(ash, 'Lark')
    await startFeed(ash, 'Lark')
    await sees(ash, /Not synced/)
    await sees(ash, /Clover box is offline.*1\s+entry is only on this phone/s, 60_000)
    await ash.page.waitForTimeout(7000) // The message about the tap has gone by now, and this one hasn't.
    await sees(ash, /^(?=.*Not synced).*Clover box is offline.*1\s+entry is only on this phone/s)
    assert.deepEqual(await runs(api), [])
    ash.away(false)
    await sees(robin, /Lark Feeding now/, 30_000)
    await sees(ash, /^(?!.*[Nn]ot synced)(?!.*only on this phone).*Breastfeeding now .*Left side/)
    assert.deepEqual(await runs(api), ['2 left runs'])
  })

  check('one form is for both of them, and Undo is about what it saved', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    await turn(robin, 'Wren')
    await tap(robin, 'Log diaper for Wren')
    await pick(robin, 'Wren and Lark')
    await tap(robin, 'Save wet diaper for Wren and Lark')
    await sees(robin, /Wet diaper for Wren and Lark saved/)
    for (const name of ['Wren', 'Lark']) {
      await turn(ash, name)
      await sees(ash, new RegExp(`Last diaper Just now .*Log diaper for ${name}`))
    }
    assert.deepEqual(await on(api, 'diaper'), ['1+2 wet'])

    await logDiaper(robin, 'Dirty', 'Wren')
    await sees(robin, /Dirty diaper for Wren saved/)
    await tap(robin, 'Undo')
    await until(async () => (await on(api, 'diaper')).join() === '1+2 wet', 'only the second is taken back', 15_000)
  })

  check('what went to the wrong one is given to the other, or to both', async (kit) => {
    const { robin, ash, api } = await twins(kit)
    await turn(ash, 'Lark')
    await turn(robin, 'Wren')
    await logDiaper(ash, 'Dirty', 'Lark')
    await sees(ash, /Dirty diaper for Lark saved/)
    await edit(ash, /^Dirty diaper/)
    await pick(ash, 'Wren')
    await sees(robin, /Last diaper Just now/)
    assert.deepEqual(await on(api, 'diaper'), ['1 dirty'])
    await turn(robin, 'Lark')
    await sees(robin, /No diapers yet/)
    await pick(ash, 'Wren and Lark')
    await sees(robin, /Last diaper Just now/)
    assert.deepEqual(await on(api, 'diaper'), ['1+2 dirty'])
  })

  check('a nap that was logged for both ends for one of them', async (kit) => {
    const { robin, ash, api, now } = await twins(kit)
    await log(api, { kind: 'sleep', child: [1, 2], at: now - 40 * minute, running: true, d: {} })
    for (const name of ['Lark', 'Wren']) for (const one of [robin, ash]) {
      await turn(one, name)
      await sees(one, new RegExp(`Sleeping now 4\\d min .*End sleep for ${name}`))
    }
    await tap(ash, 'End sleep for Wren')
    await sees(robin, /Last sleep ended (Just now|\d min ago) .*Start sleep for Wren/)
    await turn(robin, 'Lark')
    await sees(robin, /Sleeping now 4\d min .*End sleep for Lark/)
    const all = await kept(api, 'sleep')
    assert.deepEqual(all.map((one) => [childrenOf(one), !!one.running, one.at]).sort(), [[[1], false, now - 40 * minute], [[2], true, now - 40 * minute]])
    // And if that was the wrong button
    await tap(ash, 'Undo')
    await turn(robin, 'Wren')
    await sees(robin, /Sleeping now 4\d min .*End sleep for Wren/)
  })

  check('a helper turns from one to the other as the parents do, and the parents see whose it was', async (kit) => {
    const { robin, api } = await twins(kit)
    await log(api, { kind: 'person', d: { json: JSON.stringify({ name: 'Jo', colour: 'iris', shape: 'round' }) } as never })
    const person = (await kept(api, 'person')).map((one) => personOf(one as Entry<'person'>)).find(({ name }) => name === 'Jo')!.number
    const { code } = await api.invite({ name: 'Jo', person, may: ['bottle', 'diaper', 'sleep'] })
    const jo = await kit.phone()
    await jo.page.goto(`${home}#join=${code}`)
    await sees(jo, /Log feed for/)
    await turn(jo, 'Lark')
    await logDiaper(jo, 'Wet', 'Lark')
    await turn(robin, 'Lark')
    await sees(robin, /Last diaper Just now/)
    assert.deepEqual(await on(api, 'diaper'), ['2 wet'])
    await turn(jo, 'Wren')
    await tap(jo, 'Start sleep for Wren')
    await jo.page.getByRole('dialog').getByRole('button', { name: /^Start sleep/ }).tap()
    await turn(robin, 'Wren')
    await sees(robin, /Sleeping now (Just now|\d min)/)
    assert.deepEqual(await on(api, 'sleep'), ['1 runs'])
    await tellTime(kit.board, 25 * minute)
    await sees(jo, /Sleeping now 2\d min/)
  })
})
