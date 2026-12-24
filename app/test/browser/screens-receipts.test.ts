// What Today says about a tap, and what its buttons do, with a clock that goes on
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const phone = { width: 390, height: 844 }
async function open(page: Page, state: State = 'usual') {
  page.setDefaultTimeout(6000 * patience)
  await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20`)
  await page.waitForSelector('.page.today .slot', { state: 'attached' })
  await page.evaluate(() => (window.demo as unknown as Demo).ready)
}
const tap = async (page: Page, name: string) => {
  await page.getByRole('button', { name, exact: true }).first().click()
  await page.waitForTimeout(400) // A second tap within a moment is the same one.
}
// So many minutes go by, with the phone in a hand
const pass = async (page: Page, minutes: number) => {
  await page.evaluate((minutes) => {
    const now = performance.now.bind(performance)
    performance.now = () => now() + minutes * 60_000
    return (window.demo as unknown as Demo).move(minutes * 60)
  }, minutes)
  await page.waitForTimeout(200)
}
const slot = (page: Page) => page.locator('.page.today .slot')
const receipt = (page: Page) => slot(page).locator('.receipt')
const says = (page: Page, words: string) => receipt(page).getByText(words, { exact: true }).waitFor()
// What Clover has of the last hour
const has = (page: Page) => page.evaluate(() => {
  const { clover } = window.demo as unknown as Demo
  return [...clover.entries.value.values()].map((one) => one.entry).filter((one) => !one.removed && one.at > clover.now() - 1800)
    .sort((a, b) => a.at - b.at).map((one) => (one.kind === 'diaper' ? `${one.kind} ${one.d.what}` : one.kind === 'bottle' ? `${one.kind} ${Math.round(one.d.ml ?? 0)}` : one.kind))
})

describe('what was just logged', { concurrency: 6 }, () => {
  for (const look of tested) {
    test(`Undo takes back one tap at a time, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, ...phone }, async (page) => {
      await open(page)
      await tap(page, 'Wet')
      await says(page, 'Wet diaper')
      await tap(page, 'Also dirty')
      await says(page, 'Wet and dirty diaper')
      assert.deepEqual(await has(page), ['diaper both'])
      await tap(page, 'Undo')
      await says(page, 'Wet diaper')
      assert.deepEqual(await has(page), ['diaper wet'])
      await tap(page, 'Undo')
      await says(page, 'Wet diaper deleted')
      assert.deepEqual(await has(page), [])
      await tap(page, 'Restore')
      await says(page, 'Wet diaper')
      assert.deepEqual(await has(page), ['diaper wet'])
    }))
  }

  test('a second bottle within minutes says that it is another one', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    const bottle = page.locator('.dock').getByRole('button', { name: /bottle/i }).first()
    await bottle.click()
    await says(page, 'Bottle, 3 oz')
    await pass(page, 4)
    await bottle.click()
    await says(page, 'Another bottle, 3 oz')
    await page.getByRole('button', { name: '½ oz more' }).click()
    await says(page, 'Another bottle, 3½ oz')
    assert.deepEqual(await has(page), ['bottle 89', 'bottle 104'])
    await tap(page, 'Undo')
    await says(page, 'Another bottle, 3 oz')
    await tap(page, 'Undo')
    await says(page, '3 oz bottle deleted')
    assert.deepEqual(await has(page), ['bottle 89'])
  }))

  // Undo would take the other parent's correction along, so the button is called what it does.
  test('where somebody else changed it since, Undo becomes Delete', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    await tap(page, 'Wet')
    await says(page, 'Wet diaper')
    await page.evaluate(async () => {
      const { clover, ash } = window.demo as unknown as Demo
      const [one] = [...clover.entries.value.values()].map((it) => it.entry).filter((it) => it.kind === 'diaper' && !it.removed).sort((a, b) => b.at - a.at)
      await ash.change({ op: 'edit', id: one!.id, base: one!.rev, set: { d: { what: 'both' } } })
    })
    await says(page, 'Wet and dirty diaper')
    await receipt(page).getByRole('button', { name: 'Delete', exact: true }).waitFor()
    assert.equal(await receipt(page).getByRole('button', { name: 'Undo' }).count(), 0)
  }))

  test('it says when a feed began, how long it took and from when to when', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    await page.locator('.feed .main').click()
    await says(page, 'Feed started')
    await tap(page, 'Started 5 min ago')
    await receipt(page).getByText('2:15 pm').waitFor()
    await pass(page, 8)
    await page.getByRole('button', { name: /^End feed/ }).click()
    await says(page, 'Fed for 13 min')
    await receipt(page).getByText('2:15 to 2:28 pm').waitFor()
    await page.locator('.today .words').getByText('Last feed started').waitFor()
  }))

  test('it makes room for a note after a minute, and without one it goes after ten', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    const note = slot(page).getByText(/^Ash sent you a heart/)
    await note.waitFor()
    await tap(page, 'Wet')
    await pass(page, 0.5)
    await says(page, 'Wet diaper')
    await pass(page, 1)
    await note.waitFor()
    assert.equal(await receipt(page).count(), 0)
    // The family of day 4 has only one, and it's gone once it has been opened.
    await open(page, 'day4')
    await slot(page).getByText('Day 4: what to expect').click()
    await page.getByRole('button', { name: 'Close' }).click()
    await tap(page, 'Wet')
    await pass(page, 5)
    await says(page, 'Wet diaper')
    await pass(page, 6)
    await receipt(page).waitFor({ state: 'detached' })
  }))

  test('an older receipt is gone once somebody turns to the other child', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page, 'twins')
    const turn = (name: string) => page.locator('.shelf').filter({ hasText: name }).locator('.turn').click()
    await page.getByRole('button', { name: 'Wren, wet diaper' }).click()
    await says(page, 'Wren, wet diaper')
    await pass(page, 2)
    await turn('Lark')
    await page.waitForTimeout(400)
    await turn('Wren')
    await page.waitForTimeout(400)
    assert.equal(await receipt(page).count(), 0)
  }))

  test('a temperature leads to when to call the doctor, and never says that it is a good one', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    await page.evaluate(() => { location.hash = '#/temperature' })
    for (const key of ['9', '8', '6']) await page.getByRole('button', { name: key, exact: true }).click()
    await page.getByRole('button', { name: /^Save/ }).click()
    await says(page, '98.6 °F')
    await page.waitForTimeout(500)
    await tap(page, 'When to call the doctor')
    await page.getByRole('heading', { name: 'When to call the doctor' }).waitFor()
    await page.locator('dialog[open]').getByText('Call 911 for any of these:').waitFor()
  }))
})

describe('the picture', { concurrency: 3 }, () => {
  const firstWords = { hills: /^The hills show the last 24 hours/, bloom: /^The flower shows the last 12 hours/, blocks: /^The strip shows the last 24 hours/ }
  for (const look of tested) test(`a new phone reads what ${look} shows, once, and a finger brings the key`, { timeout: 60_000 * patience }, () => visit({ look, ...phone, fresh: true }, async (page) => {
    await open(page)
    const words = slot(page).getByText(firstWords[look])
    await words.waitFor()
    const key = page.locator('.key')
    assert.equal(await key.evaluate((el) => getComputedStyle(el).opacity), '0')
    const { x, y, width, height } = (await page.locator('.lookback').first().boundingBox())!
    await page.locator('.lookback').first().dispatchEvent('pointerdown', { pointerId: 1, bubbles: true, clientX: x + width / 2, clientY: y + height / 2, button: 0, isPrimary: true, pointerType: 'touch' })
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.key')!).opacity) > .9)
    await key.getByText(look === 'bloom' ? 'Diaper' : 'Feed', { exact: true }).waitFor()
    await page.locator('.lookback').first().dispatchEvent('pointerup', { pointerId: 1, bubbles: true, clientX: x + width / 2, clientY: y + height / 2, pointerType: 'touch' })
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.key')!).opacity) < .1)
    // Once the phone has been put away, it was read.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await words.waitFor({ state: 'detached' })
  }))
})
