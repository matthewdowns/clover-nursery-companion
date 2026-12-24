// What the room and its lights promise, tried by hand on the demo page
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'

const phone = { look: 'hills', width: 390, height: 844 } as const

async function open(page: Page, at: string) {
  page.setDefaultTimeout(5000)
  await page.goto('about:blank')
  await page.goto(`${demo}?at=${at}`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
  await page.evaluate(() => (window.demo as Demo).ready)
}

describe('Room', { concurrency: 4 }, () => {
  for (const look of ['bloom', 'blocks'] as const) test(`Today doesn't mention stuffy air at night in ${look}`, () => visit({ ...phone, look }, async (page) => {
    for (const [at, words] of [['2026-12-22T14:20', /^71°\s+Stuffy$/], ['2026-12-23T02:40', /^71°\s*$/]] as const) {
      await open(page, at)
      await page.evaluate(() => (window.demo as Demo).reading({ co2Ppm: 1400, stuffy: true }))
      await page.waitForFunction(() => !/Fresh/.test(document.querySelector<HTMLElement>('.app .room')!.innerText))
      assert.match(await page.locator('.app .room').innerText(), words)
    }
  }))

  for (const place of ['lights', 'room']) test(`flowers that are set differently change one at a time in the ${place}`, () => visit(phone, async (page) => {
    await open(page, '2026-12-22T14:20')
    await page.evaluate(async () => {
      const { clover } = window.demo as Demo
      await clover.api.setLights({ flower: 'left', scene: 'steady', level: 40 })
      await clover.api.setLights({ flower: 'right', scene: 'steady', level: 85 })
    })
    await page.evaluate((place) => { location.hash = `#/${place}` }, place)
    const sheet = page.locator('dialog[open]').last()
    await sheet.getByText('Left at 40% brightness, right at 85% brightness').waitFor()
    await sheet.getByRole('button', { name: 'Right light' }).tap()
    await sheet.getByText('Left at 40% brightness, right off').waitFor()
    if (place === 'lights') assert.ok(await sheet.getByLabel('Right', { exact: true }).isChecked())
  }))
})
