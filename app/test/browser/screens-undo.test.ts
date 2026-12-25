// What Today takes back or puts right: only what this phone did, on the right entry, and never by a finger that bounced
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { Entry, EntrySet, Kind } from '../../src/core/types.ts'
import { demo, visit } from './demo.ts'
import { patience } from './phone.ts'

const phone = { width: 390, height: 844 } as const
const line = (page: Page) => page.locator('.slot .receipt:not(.going), .took, .messages .passes').first()
const said = async (page: Page) => (await line(page).innerText()).replace(/\s+/g, ' ')
const shows = (page: Page, words: string) => page.waitForFunction((words) => [...document.querySelectorAll('.slot .receipt, .took, .messages .passes')].some((one) => (one as HTMLElement).innerText.replace(/\s+/g, ' ').includes(words)), words)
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
const wet = async (page: Page) => { await tap(page, 'Log diaper'); await sheet(page).getByText('Wet', { exact: true }).click(); await tap(page, 'Save wet diaper') }
const act = async (page: Page, name: string | RegExp) => {
  await line(page).getByRole('button', { name, exact: true }).click()
  await pause(page)
}
const newest = (page: Page, kind: Kind) => page.evaluate((kind) => [...(window.demo as Demo).clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind).sort((a, b) => b.at - a.at)[0], kind) as Promise<Entry>
const running = (page: Page) => page.evaluate(() => (window.demo as Demo).clover.running.value.map((one) => one.entry.kind))
async function ashChanges(page: Page, kind: Kind, set: EntrySet) {
  const { id, rev } = await newest(page, kind)
  await page.evaluate(([id, base, set]) => (window.demo as Demo).ash.change({ op: 'edit', id, base, set }), [id, rev, set] as const)
  await page.waitForFunction(([id, rev]) => (window.demo as Demo).clover.entries.value.get(id)!.entry.rev > rev, [id, rev] as const)
}
const onPage = (page: Page, address: string) => page.evaluate((to) => { location.hash = `#/${to}` }, address).then(() => pause(page))
const sheet = (page: Page) => page.locator('dialog[open]').last()
// In the form behind Edit
async function become(page: Page, what: 'Wet' | 'Dirty') {
  await sheet(page).getByText(what, { exact: true }).click()
  await sheet(page).getByRole('button', { name: 'Save changes' }).click()
  await pause(page)
}

const check = (name: string, state: State, work: (page: Page) => Promise<void>) => test(name, { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
  await open(page, state)
  await work(page)
}))

// The quick corrections beside what was saved are on a helper's page only. Parents have the same ones behind Edit.
describe('Undo', { concurrency: 4 }, () => {
  check('what the other parent corrected in between stays', 'usual', async (page) => {
    await wet(page)
    await ashChanges(page, 'diaper', { note: 'New cream' })
    await onPage(page, `entry/${(await newest(page, 'diaper')).id}`)
    await become(page, 'Dirty')
    await shows(page, 'Diaper entry changed')
    await act(page, 'Undo')
    const is = await newest(page, 'diaper') as Entry<'diaper'>
    assert.deepEqual([is.d.what, is.note, !!is.removed], ['wet', 'New cream', false])
  })
  check('an ended sleep goes on, and the entry beside it stays as it is', 'helper', async (page) => {
    await tap(page, 'Start sleep')
    await tap(page, 'Log wet diaper')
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
  check('Undo takes back the last change, not the one before', 'usual', async (page) => {
    await wet(page)
    const { id } = await newest(page, 'diaper')
    await onPage(page, `entry/${id}`)
    await become(page, 'Dirty')
    await onPage(page, `entry/${id}`)
    await become(page, 'Wet')
    await act(page, 'Undo')
    const is = await newest(page, 'diaper') as Entry<'diaper'>
    assert.deepEqual([is.id, is.d.what, !!is.removed], [id, 'dirty', false])
  })
  check('Save without a change says so, and a correction can be undone after the other parent’s', 'usual', async (page) => {
    await onPage(page, `temperature/${(await newest(page, 'temperature')).id}`)
    const before = await newest(page, 'temperature') as Entry<'temperature'>
    await sheet(page).getByRole('button', { name: /^Save/ }).click()
    await shows(page, 'No changes')
    await pause(page)
    await onPage(page, `temperature/${before.id}`)
    for (let i = 0; i < 4; i++) await sheet(page).locator('.erase').click()
    for (const key of ['9', '9', '1']) await sheet(page).getByRole('button', { name: key, exact: true }).click()
    await sheet(page).getByRole('button', { name: /^Save/ }).click()
    await shows(page, 'Temperature changed')
    await ashChanges(page, 'temperature', { at: before.at - 300 })
    await pause(page)
    await act(page, 'Undo')
    const now = await newest(page, 'temperature') as Entry<'temperature'>
    assert.deepEqual([now.d.value, now.at], [before.d.value, before.at - 300])
  })
  check('a finger that bounces undoes one thing', 'usual', async (page) => {
    await wet(page)
    const { x, y, width, height } = (await line(page).getByRole('button', { name: 'Undo' }).boundingBox())!
    for (const wait of [200, 700]) {
      await page.touchscreen.tap(x + width / 2, y + height / 2)
      await page.waitForTimeout(wait)
    }
    await shows(page, 'Wet diaper deleted')
  })
  check('an entry that Clover refused can be restored', 'usual', async (page) => {
    await page.evaluate(() => (window.demo as Demo).fault('refused'))
    await wet(page)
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
    await page.evaluate(() => (window.demo as Demo).away(true))
    await tap(page, 'End sleep')
    await shows(page, 'Sleep ended')
    await shows(page, 'Not synced. It’s only on this phone.')
    await page.evaluate(() => (window.demo as Demo).away(false))
    await page.waitForFunction(() => !document.body.innerText.includes('Not synced'))
    assert.match(await said(page), /^Sleep ended, /)
  })
  check('a sleep that Clover didn’t end isn’t said to have ended', 'asleep', async (page) => {
    await page.evaluate(() => (window.demo as Demo).fault('refused'))
    await tap(page, 'End sleep')
    await page.getByText(/^The sleep from .* wasn’t ended/).first().waitFor()
    assert.equal(await page.getByText(/sleep\sended, /i).count(), 0)
  })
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
    await shows(page, 'Sleep saved, 30 min')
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
      if (time === '1:45') break
      await count(page, '2 added')
      await put(page, 'Wet') // Logged again at the first tap
      await count(page, '3 added')
    }
    await count(page, '2 added')
    await sheet(page).getByRole('button', { name: /^Done/ }).click()
    // The last thing that was done can be taken back.
    await act(page, 'Restore')
    await shows(page, 'Wet diaper')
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

