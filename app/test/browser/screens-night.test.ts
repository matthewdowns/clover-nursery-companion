// At night the buttons that log are larger, for a hand that's half asleep, and a phone beside a sleeping baby doesn't buzz.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

async function buzzes(page: Page) {
  await page.addInitScript(() => { navigator.vibrate = () => { document.documentElement.toggleAttribute('data-buzzed', true); return true } })
  return async () => {
    await page.getByRole('button', { name: 'Wet', exact: true }).click()
    await page.waitForFunction(() => (window.demo as Demo).home.versions.at(-1)!.kind === 'diaper')
    return page.evaluate(() => document.documentElement.hasAttribute('data-buzzed'))
  }
}
const heights = (page: Page, of: string) => page.locator(of).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height))

describe('at night', { concurrency: 3 }, () => {
  for (const look of tested) test(look, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844, text: 'phone' }, async (page) => {
    const logs = await buzzes(page)
    await page.goto(`${demo}?at=2026-12-22T02:20`)
    await page.waitForSelector('.page.today')
    const least = async (of: string) => {
      const all = await heights(page, of)
      assert.ok(all.length && Math.min(...all) >= 69.5, `${of}: ${all.join(' ')}`)
    }
    await least(':is(.dock, .buttons) button:not(.opens)')
    assert.equal(await logs(), false)
    for (const [sheet, name] of [['temperature', 'Temperature'], ['note', 'Note']] as const) {
      await page.evaluate((sheet) => { location.hash = `#/${sheet}` }, sheet)
      await page.getByRole('heading', { name }).waitFor()
      await least('.foot .chief')
    }
  }))

  test('and by day it buzzes', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844, text: 'phone' }, async (page) => {
    const logs = await buzzes(page)
    await page.goto(`${demo}?at=2026-12-22T14:20`)
    assert.equal(await logs(), true)
  }))
})
