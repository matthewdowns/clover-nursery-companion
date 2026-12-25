// At night the buttons that log are larger, for a hand that's half asleep.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

describe('at night', { concurrency: 3 }, () => {
  for (const look of tested) test(look, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844, text: 'phone' }, async (page) => {
    await page.goto(`${demo}?at=2026-12-22T02:20`)
    await page.waitForSelector('.front')
    const least = async (of: string, px = 69.5) => {
      const all = await page.locator(of).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height))
      assert.ok(all.length && Math.min(...all) >= px, `${of}: ${all.join(' ')}`)
    }
    await least('.front .main')
    await least('.front .factcard button', 55.5)
    for (const [sheet, name] of [['temperature', 'Temperature'], ['note', 'Note']] as const) {
      await page.evaluate((sheet) => { location.hash = `#/${sheet}` }, sheet)
      await page.getByRole('heading', { name }).waitFor()
      await least('.foot .chief')
    }
  }))
})
