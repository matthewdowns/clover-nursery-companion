// A thumb may be on its way already as a message comes or goes. So nothing on Today moves then that can be tapped, and the message
// never lies over a button that logs: by day and at night, at every size of text, with one child and with two.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const times = { day: '2026-12-22T14:20', night: '2026-12-22T02:40' }
const phones = [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 568, height: 320 }, { width: 820, height: 1180 }]
const texts = [{ text: 'phone' }, { text: 'larger' }, { text: 'largest' }, { text: 'phone', twice: true }] as const // The last is the phone's own setting.

type Kept = { button: HTMLElement; box: DOMRect }[]

// Where each button is. The three entries change by themselves.
function keep() {
  const seen = [...document.querySelectorAll<HTMLElement>(':is(.front, .tabs) button:not(.messages *, .recent *)')].filter((one) => one.checkVisibility())
  Object.assign(window, { kept: seen.map((button) => ({ button, box: button.getBoundingClientRect() })) })
}
function moved() {
  return (window as unknown as { kept: Kept }).kept.flatMap(({ button, box }) => {
    const now = button.isConnected ? button.getBoundingClientRect() : box
    const by = Math.max(Math.abs(now.top - box.top), Math.abs(now.left - box.left))
    return by > 2 ? [`moves ${button.ariaLabel || button.textContent} by ${Math.round(by)} px`] : []
  })
}
// What the message is over, of the buttons that log and the tabs
function covered() {
  const over = document.querySelector('.notice.passes')!.getBoundingClientRect()
  return [...document.querySelectorAll<HTMLElement>('.front .do button:not(.recent *), .tabs button')].filter((one) => {
    const box = one.getBoundingClientRect()
    return Math.min(box.right, over.right) - Math.max(box.left, over.left) > 1 && Math.min(box.bottom, over.bottom) - Math.max(box.top, over.top) > 1
  }).map((one) => `lies over ${one.textContent}`)
}

describe('what a thumb is on its way to', { concurrency: 6 }, () => {
  for (const look of tested) for (const [time, at] of Object.entries(times)) {
    test(`${look} by ${time}`, { timeout: 300_000 * patience }, async () => {
      const wrong: string[] = []
      await Promise.all(phones.flatMap((phone) => texts.map(({ text, ...more }) => visit({ look, text, ...phone }, async (page) => {
        for (const state of ['usual', 'twins', 'siblings', 'empty']) {
          await page.goto(`${demo}?state=${state}&at=${at}&still`)
          await page.waitForSelector('.front .main')
          if ('twice' in more) await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
          await page.waitForTimeout(400)
          const where = `${state} at ${phone.width} by ${phone.height}, text ${'twice' in more ? 'twice as large' : text}`
          for (const name of ['Log diaper', 'Log feed']) {
            const button = page.locator('.front .do button', { hasText: name })
            await button.evaluate((one) => one.scrollIntoView({ block: 'center' }))
            await button.click()
            if (state === 'empty' && name === 'Log feed') await page.locator('dialog[open]').getByText('Bottle', { exact: true }).click()
            await page.locator('dialog[open] .foot button').last().click()
            await page.waitForSelector('dialog[open]', { state: 'detached' })
            await page.waitForSelector('.notice.passes')
            await page.waitForTimeout(100)
            const came = await page.evaluate(covered)
            await page.evaluate(keep)
            await page.waitForSelector('.notice.passes', { state: 'detached' })
            await page.waitForTimeout(100)
            wrong.push(...came.map((one) => `${where}: as it comes, it ${one}`), ...(await page.evaluate(moved)).map((one) => `${where}: as it goes, it ${one}`))
          }
        }
      }))))
      assert.ok(!wrong.length, [...new Set(wrong)].join('\n'))
    })
  }
})
