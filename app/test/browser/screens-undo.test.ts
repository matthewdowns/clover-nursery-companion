// What Today takes back or puts right: only what this phone did, on the right entry, and never by a finger that bounced
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { Entry, EntrySet, Kind } from '../../src/core/types.ts'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const phone = { look: 'hills', width: 390, height: 844 } as const
const line = (page: Page) => page.locator('.slot .receipt:not(.going), .took').first()
const said = async (page: Page) => (await line(page).innerText()).replace(/\s+/g, ' ')
const shows = (page: Page, words: string) => page.waitForFunction((words) => [...document.querySelectorAll('.slot .receipt, .took')].some((one) => (one as HTMLElement).innerText.replace(/\s+/g, ' ').includes(words)), words)
const offers = async (page: Page) => (await line(page).locator('button:not(.about, [aria-haspopup])').allInnerTexts()).map((one) => one.replace(/\s+/g, ' ').trim())
async function open(page: Page, state: State = 'usual') {
  page.setDefaultTimeout(6000 * patience)
  await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
  await page.evaluate(() => (window.demo as Demo).ready)
}
// Nobody taps twice within a moment and means it.
const pause = (page: Page) => page.waitForTimeout(700)
async function tap(page: Page, name: string | RegExp) {
  await page.getByRole('button', { name, exact: typeof name === 'string' }).first().click()
  await pause(page)
}
const act = async (page: Page, name: string) => {
  await line(page).getByRole('button', { name, exact: true }).click()
  await pause(page)
}
const newest = (page: Page, kind: Kind) => page.evaluate((kind) => [...(window.demo as Demo).clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind).sort((a, b) => b.at - a.at)[0], kind) as Promise<Entry>
const start = (page: Page, ...kinds: ('pump' | 'tummy' | 'sleep')[]) => page.evaluate(async (kinds) => {
  const { clover } = window.demo as Demo
  for (const [i, kind] of kinds.entries()) await clover.log({ kind, at: clover.now() - 900 + i * 300, running: true, d: {} })
}, kinds)
const running = (page: Page) => page.evaluate(() => (window.demo as Demo).clover.running.value.map((one) => one.entry.kind))
async function ashChanges(page: Page, kind: Kind, set: EntrySet) {
  const { id, rev } = await newest(page, kind)
  await page.evaluate(([id, base, set]) => (window.demo as Demo).ash.change({ op: 'edit', id, base, set }), [id, rev, set] as const)
  await page.waitForFunction(([id, rev]) => (window.demo as Demo).clover.entries.value.get(id)!.entry.rev > rev, [id, rev] as const)
}
const onPage = (page: Page, address: string) => page.evaluate((to) => { location.hash = `#/${to}` }, address).then(() => pause(page))
const sheet = (page: Page) => page.locator('dialog[open]').last()

const check = (name: string, state: State, work: (page: Page) => Promise<void>) => test(name, { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
  await open(page, state)
  await work(page)
}))

describe('Undo', { concurrency: 4 }, () => {
  check('what the other parent corrected in between stays', 'usual', async (page) => {
    await tap(page, /^Log 3 oz bottle/)
    await ashChanges(page, 'bottle', { note: 'Warmed up', d: { ml: 147.9 } })
    await shows(page, '5 oz')
    await act(page, '½ oz more')
    await shows(page, '5½ oz')
    await act(page, 'Undo change')
    await shows(page, '5 oz')
    assert.equal((await offers(page)).at(-1), 'Delete entry')
    const { note, d } = await newest(page, 'bottle') as Entry<'bottle'>
    assert.deepEqual([note, Math.round(d.ml!)], ['Warmed up', 148])
  })
  check('two taps with a correction between them are two steps', 'usual', async (page) => {
    await tap(page, /^Log 3 oz bottle/)
    await act(page, '½ oz more')
    await ashChanges(page, 'bottle', { note: 'Warmed up' })
    await act(page, '½ oz more')
    await act(page, 'Undo change')
    await act(page, 'Undo change')
    await shows(page, '3 oz')
    assert.equal((await newest(page, 'bottle')).note, 'Warmed up')
  })
  check('an ended sleep goes on, and the entry beside it stays as it is', 'asleep', async (page) => {
    await tap(page, 'Wet')
    await act(page, 'Also dirty')
    await act(page, 'End sleep')
    await shows(page, 'sleep ended')
    await act(page, 'Undo change')
    assert.deepEqual(await running(page), ['sleep'])
    assert.doesNotMatch(await said(page), /sleep ended/)
    const { d, end } = await newest(page, 'diaper') as Entry<'diaper'>
    assert.deepEqual([d.what, end], ['both', undefined])
    await act(page, 'Undo change')
    await shows(page, 'Wet diaper')
    // Ash can resume it as well. Then there's nothing to take back.
    await act(page, 'End sleep')
    await ashChanges(page, 'sleep', { running: true })
    await line(page).getByRole('button', { name: 'End sleep' }).waitFor()
    assert.equal((await offers(page)).at(-1), 'Undo')
  })
  check('what was put back already isn’t there to take back', 'usual', async (page) => {
    await tap(page, 'Wet')
    const { id } = await newest(page, 'diaper')
    await onPage(page, `entry/${id}`)
    await sheet(page).getByRole('button', { name: 'Dirty', exact: true }).click()
    await pause(page)
    await sheet(page).getByRole('button', { name: 'Wet', exact: true }).click()
    await pause(page)
    await sheet(page).getByRole('button', { name: 'Close' }).click()
    await pause(page)
    await act(page, 'Undo')
    await shows(page, 'Wet diaper deleted')
  })
  check('Save without a change leaves no line, and a correction can be undone after the other parent’s', 'usual', async (page) => {
    await onPage(page, `temperature/${(await newest(page, 'temperature')).id}`)
    const before = await newest(page, 'temperature') as Entry<'temperature'>
    await sheet(page).getByRole('button', { name: /^Save/ }).click()
    await pause(page)
    assert.equal(await line(page).count(), 0)
    await onPage(page, `temperature/${before.id}`)
    for (let i = 0; i < 4; i++) await sheet(page).locator('.erase').click()
    for (const key of ['9', '9', '1']) await sheet(page).getByRole('button', { name: key, exact: true }).click()
    await sheet(page).getByRole('button', { name: /^Save/ }).click()
    await shows(page, 'Temperature edited')
    await ashChanges(page, 'temperature', { at: before.at - 300 })
    await pause(page)
    await act(page, 'Undo')
    const now = await newest(page, 'temperature') as Entry<'temperature'>
    assert.deepEqual([now.d.value, now.at], [before.d.value, before.at - 300])
  })
  check('a finger that bounces undoes one thing', 'usual', async (page) => {
    await tap(page, 'Wet')
    const { x, y, width, height } = (await line(page).getByRole('button', { name: 'Undo' }).boundingBox())!
    for (const wait of [200, 700]) {
      await page.touchscreen.tap(x + width / 2, y + height / 2)
      await page.waitForTimeout(wait)
    }
    await shows(page, 'Wet diaper deleted')
  })
  check('an entry that Clover refused can be restored', 'usual', async (page) => {
    await page.evaluate(() => (window.demo as Demo).fault('refused'))
    await tap(page, 'Wet')
    await shows(page, 'Not saved')
    await act(page, 'Undo')
    await act(page, 'Restore')
    await shows(page, 'Wet diaper')
    await page.waitForFunction(() => (window.demo as Demo).clover.waiting.value + (window.demo as Demo).clover.held.value.length === 0)
    assert.ok((await newest(page, 'diaper')).rev > 0)
  })
})

describe('What the line says', { concurrency: 4 }, () => {
  check('an ended sleep is saved once Clover has it', 'asleep', async (page) => {
    await tap(page, 'Wet')
    await page.evaluate(() => (window.demo as Demo).away(true))
    await act(page, 'End sleep')
    await shows(page, 'sleep ended · Not synced')
    await page.evaluate(() => (window.demo as Demo).away(false))
    await shows(page, 'sleep ended · Saved')
  })
  check('a sleep that Clover didn’t end isn’t said to have ended', 'asleep', async (page) => {
    await tap(page, 'Wet')
    await page.evaluate(() => (window.demo as Demo).fault('refused'))
    await act(page, 'End sleep')
    await page.getByText(/^The sleep from .* wasn’t ended$/).waitFor()
    assert.equal(await page.getByText(/sleep\sended/).count(), 0)
  })
  check('“Same for” is there after a correction, and gone once it goes on', 'twins', async (page) => {
    await page.evaluate(async () => {
      const { clover } = window.demo as Demo
      for (const child of [1, 2]) await clover.log({ kind: 'sleep', at: clover.now() - 3000, running: true, child: [child], d: {} })
    })
    await tap(page, /^Wren.*end sleep$/i)
    await act(page, 'End 5\u00a0min earlier'.replace('\u00a0', ' '))
    assert.deepEqual(await offers(page), ['End 5 min earlier', 'Undo change', 'Same for Lark'])
    await act(page, 'Undo change')
    await act(page, 'Resume sleep')
    assert.deepEqual(await offers(page), ['Undo'])
    assert.deepEqual(await running(page), ['sleep', 'sleep'])
  })
  for (const look of tested) test(`with two timers, each End stays where it is, in ${look}`, { timeout: 60_000 * patience }, () => visit({ ...phone, look }, async (page) => {
    await open(page)
    await start(page, 'pump', 'tummy')
    const place = async (name: string) => {
      const { x, y, width, height } = (await page.locator('.slot').getByRole('button', { name }).boundingBox())!
      return [x + width / 2, y + height / 2] as const
    }
    const [first, second] = [await place('End tummy time'), await place('End pumping')]
    await page.touchscreen.tap(...first)
    await page.waitForTimeout(900)
    await page.touchscreen.tap(...second)
    await pause(page)
    assert.deepEqual(await running(page), [])
    // The first of two taps ends the last one, and the second one doesn't resume it.
    await start(page, 'pump')
    await pause(page)
    const end = await place('End pumping')
    await page.touchscreen.tap(...end)
    await page.waitForTimeout(250)
    await page.touchscreen.tap(...end)
    await pause(page)
    assert.deepEqual(await running(page), [])
  }))
  check('a helper who ended a parent’s sleep isn’t offered to undo that', 'helper', async (page) => {
    await page.evaluate(() => (window.demo as Demo).ash.log({ kind: 'sleep', at: (window.demo as Demo).clover.now() - 1800, running: true, d: {} }))
    await page.getByRole('button', { name: /End sleep$/i }).first().waitFor()
    await tap(page, 'Log wet diaper')
    await act(page, 'End sleep')
    await shows(page, 'sleep ended · Saved')
    assert.deepEqual(await offers(page), ['Also dirty', 'Delete entry'])
    // The time of their own can be changed.
    await onPage(page, `when/${(await newest(page, 'diaper')).id}/at`)
    await sheet(page).getByRole('button', { name: /^Save/ }).waitFor()
  })
})

describe('Past entries', { concurrency: 4 }, () => {
  const at = async (page: Page, time: string) => { await sheet(page).getByRole('button', { name: new RegExp(`^${time}`) }).click(); await page.waitForTimeout(300) }
  const put = async (page: Page, name: string) => { await sheet(page).locator('.palette').getByRole('button', { name, exact: true }).click(); await page.waitForTimeout(400) }
  const count = (page: Page, words: string) => sheet(page).getByText(words, { exact: true }).waitFor()
  check('another end puts a sleep right', 'usual', async (page) => {
    await onPage(page, 'catchup')
    for (const [from, to] of [['1:30', '1:45'], ['1:30', '2:00']] as const) {
      await at(page, from)
      await put(page, 'Sleep')
      await at(page, to)
    }
    await count(page, '1 added')
    const { at: from, end } = await newest(page, 'sleep')
    assert.equal(end! - from, 1800)
    await sheet(page).getByRole('button', { name: /^Done/ }).click()
    await shows(page, 'Slept 30 min')
  })
  check('one that’s deleted on its page is no longer counted', 'usual', async (page) => {
    await onPage(page, 'catchup')
    for (const time of ['1:15', '1:30', '1:45']) {
      await at(page, time)
      await put(page, 'Wet')
    }
    for (const time of ['1:15', '1:45']) {
      await at(page, time)
      await sheet(page).getByRole('button', { name: 'Wet diaper', exact: true }).click()
      await pause(page)
      await sheet(page).getByRole('button', { name: 'Delete' }).click()
      await pause(page)
      await sheet(page).getByRole('button', { name: 'Done' }).click()
      await pause(page)
      if (time === '1:45') break
      await count(page, '2 added')
      await put(page, 'Wet') // Logged again at the first tap
      await count(page, '3 added')
    }
    await count(page, '2 added')
    await sheet(page).getByRole('button', { name: /^Done/ }).click()
    await shows(page, '2 entries added')
  })
  check('a food that was typed is logged with the one that was tapped', 'usual', async (page) => {
    await page.evaluate(() => (window.demo as Demo).clover.log({ kind: 'solids', at: (window.demo as Demo).clover.now() - 7200, d: { foods: 'Banana' } }))
    await onPage(page, 'solids')
    await sheet(page).getByLabel('Other food').fill('Avocado')
    await sheet(page).getByRole('button', { name: 'Banana' }).click()
    await pause(page)
    assert.equal((await newest(page, 'solids') as Entry<'solids'>).d.foods, 'Avocado, Banana')
  })
})

describe('Looking back in Blocks, and notes that were read', () => {
  test('with twins the whole strip looks back, and then the large time opens the entry it’s about', () => visit({ ...phone, look: 'blocks' }, async (page) => {
    await open(page, 'twins')
    const taken = await page.evaluate(() => [...document.querySelectorAll('.band')].map((band) => {
      const [all, strip] = ['.lookback', '.ago'].map((one) => band.querySelector(one)!.getBoundingClientRect()) as [DOMRect, DOMRect]
      let others = 0
      for (let x = strip.left + 2; x < strip.right; x += 4) for (let y = all.top + 1; y < all.bottom; y += 2) if (document.elementFromPoint(x, y)?.closest('.opens')) others++
      return others
    }))
    assert.deepEqual(taken, [0, 0])
    const band = page.locator('.band').first()
    const mark = (await band.locator('.strip .fed').nth(-3).boundingBox())!
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2)
    await pause(page)
    const time = (await band.locator('.fed .digits').first().boundingBox())!
    await page.mouse.click(time.x + time.width * 0.8, time.y + time.height / 2)
    await page.waitForFunction(() => location.hash.startsWith('#/entry/'))
  }))
  test('the note about the picture stays away after many others were read', () => visit(phone, async (page) => {
    await page.addInitScript(() => { Object.assign(window, { demo: { kept: { 'clover.told': { gone: ['picture:hills', ...Array.from({ length: 79 }, (_, i) => `month:${i + 100}`)], day: '', shown: [] } } } }) })
    await open(page)
    await page.locator('.slot button.line').first().click()
    await pause(page)
    const { gone } = await page.evaluate(() => JSON.parse(localStorage.getItem('clover.told')!) as { gone: string[] })
    assert.ok(gone.length > 80 && gone.includes('picture:hills'), gone.join())
  }))
})
