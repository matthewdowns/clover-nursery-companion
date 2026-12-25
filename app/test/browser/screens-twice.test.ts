// Two quick taps do what one does, also where a sheet has just come or gone under the finger.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'
import { patience } from './phone.ts'

const kinds = () => {
  const { clover } = (window as unknown as { demo: Demo }).demo
  return [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.at >= clover.now() - 60).map((one) => one.kind)
}

async function twice(page: Page, button: Locator) {
  const { x, y, width, height } = (await button.boundingBox())!
  for (const wait of [100, 700]) {
    await page.touchscreen.tap(x + width / 2, y + height / 2)
    await page.waitForTimeout(wait)
  }
}

describe('two quick taps', { concurrency: 3 }, () => {
  test('do what one does', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844, text: 'phone' }, async (page) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' }) // On its way up, a sheet isn't under the finger yet.
    await page.goto(`${demo}?at=2026-12-22T14:20`)
    await page.waitForSelector('.front')
    await twice(page, page.locator('.baby'))
    await page.getByRole('heading', { name: 'Family', exact: true }).waitFor({ timeout: 1000 }) // It would close again at once.
    await page.getByRole('button', { name: /^Back/ }).click()
    await page.getByRole('button', { name: /^More/ }).click()
    await page.getByRole('button', { name: /^Pumping/ }).click()
    await page.waitForTimeout(600)
    await twice(page, page.getByRole('button', { name: 'Start pumping', exact: true }))
    assert.deepEqual(await page.evaluate(kinds), ['pump'])
    await page.evaluate(() => { location.hash = '' })
    // A form saves once, and nothing below its button on Today hears the second tap.
    await page.getByRole('button', { name: 'Log diaper', exact: true }).click()
    await page.waitForTimeout(600)
    await twice(page, page.getByRole('button', { name: 'Save wet diaper', exact: true }))
    assert.deepEqual((await page.evaluate(kinds)).sort(), ['diaper', 'pump'])
    assert.equal(await page.getByRole('dialog').count(), 0)
  }))
})

// End takes the place of Log feed while a feed runs. The second of two quick taps on it doesn't open the form for the next one.
test('two quick taps on End feed end it, and that’s all', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
  await page.goto(`${demo}?at=2026-12-22T14:20&state=feeding`)
  await page.waitForSelector('.front')
  await twice(page, page.getByRole('button', { name: 'End feed', exact: true }))
  assert.equal(await page.getByRole('dialog').count(), 0)
  assert.equal(await page.evaluate(() => (window as unknown as { demo: Demo }).demo.clover.running.value.length), 0)
  await page.getByRole('button', { name: 'Log feed', exact: true }).waitFor()
}))
