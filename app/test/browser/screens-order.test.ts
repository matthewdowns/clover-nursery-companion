// By keyboard and by screen reader, Today goes from the baby and the room to the buttons, the last entries, a message and the tabs.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const parts = { top: '.top', twins: '.between', feed: '.main', cards: '.factcard', recent: '.recent', message: '.messages', tabs: '.tabs' }

describe('the order of Today', { concurrency: 3 }, () => {
  for (const look of tested) test(look, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844, text: 'phone' }, async (page) => {
    await page.goto(`${demo}?at=2026-12-22T14:20&state=twins`)
    await page.getByRole('button', { name: /^Log diaper/ }).click()
    await page.getByRole('button', { name: /^Save wet diaper/ }).click()
    await page.waitForSelector('.messages .passes')
    const met = await page.evaluate((parts) => {
      const order = [...document.querySelectorAll('.app button')].map((one) => Object.entries(parts).find(([, of]) => one.closest(of))?.[0]).filter((one) => one !== undefined)
      return order.filter((one, i) => one !== order[i - 1])
    }, parts)
    assert.deepEqual(met, Object.keys(parts))
  }))
})
