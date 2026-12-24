// Evenings with two phones and one Clover: what one parent logs, the other sees, and nothing is lost or counted twice,
// whatever the Wi-Fi, the plug and the parents do.
import assert from 'node:assert/strict'
import { describe } from 'node:test'
import { family, holds, home, kept, minute, sees, settled, tap, tellTime, words } from './family.ts'
import type { Entry } from '../../src/core/types.ts'
import { until } from '../page.ts'
import { check, patience } from './phone.ts'

const saved = / · Saved/
const waiting = /Not synced/

describe('An evening with two phones', { concurrency: true }, () => {
  check('one tap logs, and the other phone knows', async (kit) => {
    const { robin, ash, api, ashApi } = await family(kit)
    await settled(robin, ash)
    await tap(robin, /^Log .*bottle$/)
    await sees(robin, saved)
    assert.ok(await sees(ash, /Fed Just now 3 oz bottle at \d+:\d\d [ap]m, by Robin/) < 2000 * patience)
    await robin.page.waitForTimeout(500)
    // A change that comes in the middle of a round is worth one more round.
    for (const [who, what] of [[robin, ['GET /api/v2/changes', 'GET /api/v2/now', 'POST /api/v2/changes']], [ash, ['GET /api/v2/changes', 'GET /api/v2/now']]] as const) {
      const asked = who.asked()
      if (['GET /api/v2/live', 'GET /'].some((one) => asked.includes(one))) continue // On a slow machine its stream has only just begun, or broke.
      assert.ok(asked.every((one) => (what as readonly string[]).includes(one)) && asked.length <= what.length + 2, asked.join(', '))
    }
    assert.equal((await kept(api, 'bottle')).length, 2)

    await tap(robin, 'Undo')
    await sees(ash, /Fed 2 h 1\d min ago/)
    assert.equal((await kept(api, 'bottle')).length, 1)

    await tap(robin, 'Wet')
    await sees(robin, /Wet diaper .* Undo/)
    await sees(robin, saved)
    const [{ id, rev }] = await kept(api, 'diaper') as [Entry]
    await ashApi.save([{ op: 'remove', id, base: rev }])
    await sees(robin, /^(?!.*Undo)/)
  })

  check('both log the same bottle, and only the second is asked', async (kit) => {
    const { robin, ash, api } = await family(kit)
    await settled(robin, ash)
    await tap(robin, /^Log .*bottle$/)
    await sees(ash, /Fed Just now/)
    await ash.page.waitForTimeout(1100) // Of two in the same second, either one may be asked.
    await tap(ash, /^Log .*bottle$/)
    await sees(ash, /Logged twice\? Robin also logged a bottle at \d+:\d\d [ap]m\. Merge into one Keep both/)
    await until(async () => (await kept(api, 'bottle')).length === 3, 'both bottles are on Clover', 15_000)
    assert.doesNotMatch(await words(robin), /Logged twice/)
    await tap(ash, 'Merge into one')
    await sees(ash, /^(?!.*Logged twice)/)
    await sees(robin, /Fed (Just now|1 min ago) 3 oz bottle at/)
    await until(async () => (await kept(api, 'bottle')).length === 2, 'only one bottle stays', 15_000) // Robin's. The other is from before.
  })

  check('either parent can stop the other’s feed', async (kit) => {
    const { robin, ash, api } = await family(kit)
    await tap(robin, /^Breastfeed, start right/)
    await sees(ash, /Feeding/)
    await tellTime(kit.board, 15 * minute)
    await sees(ash, /1\d min/)
    await tap(ash, /^End feed/)
    await sees(ash, saved)
    await sees(robin, /Last feed started 1[45] min ago \d+:\d\d (am )?to \d+:\d\d (am|pm), right side/)
    assert.doesNotMatch(await words(robin), /Undo|earlier/) // Nothing is left to undo there.
    const [feed] = await kept(api, 'breast')
    assert.ok(feed && !feed.running && Math.abs(feed.end! - feed.at - 890) < 30, JSON.stringify(feed))
    assert.equal(feed.kind === 'breast' && feed.d.sides?.length, 1)
  })

  check('somebody sleepy can pass the watch on without a ring, while the other one has Clover open', async (kit) => {
    const { robin, ash } = await family(kit)
    await robin.page.evaluate(() => { location.hash = '#/sleepy'; dispatchEvent(new PopStateEvent('popstate')) })
    await tap(robin, /Ask Ash to take.over/)
    await sees(ash, /Robin asked you to take over/)
    await tap(ash, /asked you to take over/)
    await tap(ash, 'Take over')
    await sees(ash, /You took over from Robin at \d/)
    await sees(robin, /Ash took over/)
    await tap(robin, 'Close')
    await sees(robin, /Ash took over/) // In Today, where the receipt was
  })

  check('out of reach, a phone keeps what is logged and brings it back', async (kit) => {
    const { robin, ash, api } = await family(kit)
    ash.away(true)
    await tap(ash, 'Wet')
    await sees(ash, waiting)
    await tap(ash, /^Log .*bottle$/)
    await sees(ash, waiting)
    assert.deepEqual((await kept(api, 'diaper', 'bottle')).length, 1)
    ash.away(false)
    await sees(ash, saved, 30_000)
    await sees(robin, /Fed (Just now|\d min ago) 3 oz bottle at \d+:\d\d [ap]m, by Ash/)
    assert.deepEqual((await kept(api, 'diaper', 'bottle')).map(({ kind }) => kind).sort(), ['bottle', 'bottle', 'diaper'])
  })

  check('the plug is pulled in the middle of a tap', async (kit) => {
    const { robin, ash, api } = await family(kit)
    for (const [i, pause] of [0, 4, 9, 15, 25, 60].entries()) {
      await tap(robin, i % 2 ? /^Log .*bottle$/ : 'Dirty')
      await robin.page.waitForTimeout(pause)
      await kit.board.kill()
      await kit.board.boot()
      await tellTime(kit.board, (i + 1) * minute)
      const there = async () => (await kept(api, 'diaper', 'bottle').catch(() => [])).length === i + 2 // It may still be starting.
      await until(there, `after a pause of ${pause} ms, it's on Clover`, 40_000).catch(async (error: Error) => {
        throw new Error(`${error.message}\n${await holds(robin)}`)
      })
      await robin.page.waitForTimeout(1600) // A second tap within that time would be the same one.
    }
    await sees(ash, /Fed (Just now|\d min ago) 3 oz bottle at \d+:\d\d [ap]m, by Robin/, 30_000)
  })

  check('closed right after a tap, nothing is lost', async (kit) => {
    const { robin, api } = await family(kit)
    for (const [i, pause] of [0, 5, 20, 80].entries()) {
      await tap(robin, i % 2 ? /^Log .*bottle$/ : 'Dirty')
      if (pause) await robin.page.waitForTimeout(pause)
      await robin.page.goto('about:blank')
      await robin.page.goto(home)
      await sees(robin, /Fed (Just now|\d|2 h)/)
      await until(async () => (await kept(api, 'diaper', 'bottle')).length === i + 2, `after a pause of ${pause} ms, it's on Clover`, 15_000)
      await robin.page.waitForTimeout(1600) // A second tap within that time would be the same one.
    }
  })

  check('both parents correct the same bottle', async (kit) => {
    const { robin, ash, api } = await family(kit)
    const id = (await kept(api, 'bottle'))[0]!.id
    const correct = async (one: typeof ash, ...more: string[]) => {
      await one.page.goto(`${home}#/entry/${id}`)
      for (const step of more) await one.page.getByRole('dialog').getByRole('button', { name: step, exact: true }).tap()
    }
    ash.away(true)
    await correct(ash, 'More', 'More')
    await correct(robin, 'More')
    ash.away(false)
    await sees(ash, /Robin also edited this/, 30_000)
    await ash.page.getByRole('dialog').getByRole('button', { name: 'Keep my version' }).tap()
    await sees(robin, /4 oz bottle/)
    const [bottle] = await kept(api, 'bottle')
    assert.ok(bottle?.kind === 'bottle' && Math.round(bottle.d.ml! / 29.57) === 4, JSON.stringify(bottle))
  })

  check('a note pinned for the other parent stands in their Today', async (kit) => {
    const { robin, ash } = await family(kit)
    await tap(robin, 'More')
    await tap(robin, 'Add note')
    await robin.page.getByRole('dialog').getByRole('textbox').fill('Spare clothes are in the second drawer')
    await sees(robin, /Ash can read this in the Days tab/)
    await tap(robin, /^Pin to the Today screen/)
    await sees(robin, /Ash sees this on the Today screen when they open Clover/)
    await tap(robin, 'Save note')
    await sees(ash, /Spare clothes are in the second drawer/)
  })

  check('Today can be used after six requests, before Clover has answered anything else', async (kit) => {
    const { robin, ash } = await family(kit)
    await settled(robin, ash)
    const others = /\/api\/|\/(everyone|rest)-/
    const answer = robin.hold(others)
    await robin.reopen()
    await tap(robin, 'Wet')
    await sees(robin, waiting)
    const asked = robin.asked().filter((one) => !others.test(one))
    assert.ok(asked.length <= 6, asked.join(', '))
    answer()
    await sees(robin, saved)
  })

  check('nothing is asked while nothing happens', async (kit) => {
    const { robin, ash } = await family(kit)
    await settled(robin, ash)
    await robin.page.waitForTimeout(3000 * patience)
    robin.asked(), ash.asked()
    await robin.page.waitForTimeout(12_000)
    const asked = [robin.asked(), ash.asked()]
    assert.ok(asked.every((all) => all.length <= 1), JSON.stringify(asked))
  })
})
