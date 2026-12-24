// With larger text every button that logs is on the screen, on a tall phone and in the browser of one. With text twice as large
// the ones for a feed are, and the page scrolls to the others.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const cut = (which: string) => {
  const floor = Math.min(innerHeight, document.querySelector('.tabs')!.getBoundingClientRect().top)
  const buttons = [...document.querySelectorAll<HTMLElement>(which)]
  return { count: buttons.length, cut: buttons.filter((one) => one.getBoundingClientRect().bottom > floor + 0.5).map((one) => one.innerText) }
}

describe('the buttons that log, with large text', { concurrency: 6 }, () => {
  for (const look of tested) for (const [height, larger] of [[664, 130], [844, 150]] as const) for (const [time, at] of [['day', '2026-12-22T14:20'], ['night', '2026-12-22T02:40']] as const) {
    test(`${look} by ${time}, ${height} px high`, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height }, async (page) => {
      for (const [size, which, least] of [[larger, ':is(.dock, .buttons) button', 6], [200, ':is(.feed, .fed .buttons) button', 3]] as const) {
        await page.goto(`${demo}?at=${at}`)
        await page.waitForSelector('.page.today .slot', { state: 'attached' })
        await page.addStyleTag({ content: `html { font-size: ${size}% !important }` })
        await page.waitForTimeout(400)
        const seen = await page.evaluate(cut, which)
        assert.ok(seen.count >= least, `${size} %: ${seen.count} buttons`)
        assert.deepEqual(seen.cut, [], `${size} %`)
      }
    }))
  }
})
