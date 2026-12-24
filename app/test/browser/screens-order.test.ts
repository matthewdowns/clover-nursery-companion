// By keyboard and by screen reader, Today goes from the sentence to its picture, the slot, the buttons and the tabs. In Blocks the
// slot is below the buttons.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const parts = { sentence: '.words, .fed > .opens', picture: '[role=slider]', slot: '.slot', buttons: '.dock, .buttons', tabs: '.tabs' }

describe('the order of Today', { concurrency: 3 }, () => {
  for (const look of tested) test(look, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844, text: 'phone' }, async (page) => {
    await page.goto(`${demo}?at=2026-12-22T14:20`)
    await page.waitForSelector('.page.today .slot button')
    const met = await page.evaluate((parts) => {
      const all = [...document.querySelectorAll('.app :is(button, [role=slider])')]
      const order = all.map((one) => Object.entries(parts).find(([, of]) => one.closest(of))?.[0]).filter((one) => one !== undefined)
      return order.filter((one, i) => one !== order[i - 1])
    }, parts)
    assert.deepEqual(met, look === 'blocks' ? ['sentence', 'picture', 'buttons', 'slot', 'tabs'] : ['sentence', 'picture', 'slot', 'buttons', 'tabs'])
  }))
})
