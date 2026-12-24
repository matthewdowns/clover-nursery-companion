// The number keys: one touch writes one number, however quick it is, and nothing moves from under the thumb
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, visit } from './demo.ts'
import { patience } from './phone.ts'

const numbers = { amount: ['2', '5', '1'], temperature: ['1', '0', '0'] } as const

describe('the number keys', { concurrency: 4 }, () => {
  for (const [width, height] of [[390, 844], [320, 568]] as const) for (const text of ['phone', 'largest'] as const) for (const [sheet, keys] of Object.entries(numbers)) {
    test(`${sheet} at ${width} by ${height}, text ${text}`, { timeout: 60_000 * patience }, () => visit({ look: 'hills', width, height, text }, async (page) => {
      await page.goto(`${demo}?at=2026-12-22T14:20`)
      await page.waitForSelector('.page.today .slot', { state: 'attached' })
      await page.evaluate((to) => { location.hash = `#/${to}` }, sheet)
      const pad = page.locator('dialog[open] .digits-pad button')
      await pad.first().waitFor()
      await page.waitForTimeout(700)
      const boxes = () => pad.evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map((one) => [one.left + one.width / 2, one.top + one.height / 2]))
      const before = await boxes()
      let typed = ''
      for (const key of keys) {
        const box = (await page.locator('dialog[open] .digits-pad').getByRole('button', { name: key, exact: true }).boundingBox())!
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
        await page.waitForTimeout(60)
        typed += key
        assert.equal((await page.locator('dialog[open] .typed').innerText()).split(/\s/)[0]!.replace(/\D/g, ''), typed, `after ${key}`)
        const moved = (await boxes()).flat().map((now, i) => Math.abs(now - before.flat()[i]!))
        assert.ok(Math.max(...moved) < 1, `the keys moved by ${Math.max(...moved)} px after ${key}`)
      }
    }))
  }
})
