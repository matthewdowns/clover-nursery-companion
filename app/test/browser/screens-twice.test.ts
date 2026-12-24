// Two quick taps do what one does, also where a sheet has just come or gone under the finger.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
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
  for (const look of tested) test(look, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844, text: 'phone' }, async (page) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' }) // On its way up, a sheet isn't under the finger yet.
    await page.goto(`${demo}?at=2026-12-22T14:20`)
    await page.waitForSelector('.page.today')
    await twice(page, page.locator('.baby'))
    await page.getByRole('heading', { name: 'Family', exact: true }).waitFor({ timeout: 1000 }) // It would close again at once.
    await page.getByRole('button', { name: 'Close' }).click()
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.waitForTimeout(600)
    await twice(page, page.getByRole('button', { name: 'Log bath', exact: true }))
    assert.deepEqual(await page.evaluate(kinds), ['bath']) // What's below it on Today may be the button that begins a feed.
  }))
})

// The picture hears a finger first, since it may also look back. The words above it still open what they're about.
describe('a tap on the large time', { concurrency: 3 }, () => {
  for (const look of tested) test(look, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844, text: 'phone' }, async (page) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    for (const state of ['usual', 'feeding', 'twins']) {
      await page.goto(`${demo}?at=2026-12-22T14:20&state=${state}`)
      const time = page.locator('.page.today :is(.big, .digits p)').first()
      await time.waitFor()
      await page.waitForTimeout(700)
      const { x, y, width, height } = (await time.boundingBox())!
      await page.touchscreen.tap(x + width / 2, y + height / 2)
      await page.waitForTimeout(700)
      assert.ok(await page.getByRole('dialog').isVisible(), `The entry behind the time stays open (${state}).`)
    }
  }))
})
