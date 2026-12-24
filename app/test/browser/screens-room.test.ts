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
    for (const [at, words] of [['2026-12-22T14:20', /^Room\s+71°\s+stuffy$/], ['2026-12-23T02:40', /^Room\s+71°$/]] as const) {
      await open(page, at)
      await page.evaluate(() => (window.demo as Demo).reading({ co2Ppm: 1400, stuffy: true }))
      await page.waitForTimeout(300)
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

  test('the graph of a new box says when its first reading came, and before that that there are none yet', () => visit(phone, async (page) => {
    for (const [ago, words] of [[-60, 'No readings yet'], [480, 'First reading 2:12 pm']] as const) {
      await open(page, '2026-12-22T14:20')
      await page.evaluate((ago) => {
        const { home } = window.demo as Demo
        home.since = home.utc - ago
        location.hash = 'room'
      }, ago)
      await page.locator('.readat', { hasText: words }).waitFor()
    }
  }))

  test('while a finger reads the graph, the title says what time its numbers are from', () => visit(phone, async (page) => {
    await open(page, '2026-12-22T14:20')
    await page.evaluate(() => { location.hash = '#/room' })
    const sheet = page.locator('dialog[open]').last()
    const title = sheet.getByRole('heading', { level: 2 })
    await title.waitFor()
    await page.waitForTimeout(800) // Until it has come up
    const { x, y, width } = (await sheet.getByRole('slider').boundingBox())!
    assert.match(await title.innerText(), /^Room \d+\s°F\nFresh air$/)
    await page.mouse.move(x + width / 2, y + 60)
    await page.waitForTimeout(100)
    assert.match(await title.innerText(), /^Room \d+\s°F\nat \d+:\d\d\sam$/)
    await page.mouse.move(x + width / 2, y - 60)
    await page.waitForTimeout(800)
    assert.match(await title.innerText(), /Fresh air$/)
  }))

  test('at night the color is marked that a tap will turn on, and the brightness is the one that’s there now', () => visit(phone, async (page) => {
    await open(page, '2026-12-23T02:40')
    await page.evaluate(() => { location.hash = '#/lights' })
    const sheet = page.locator('dialog[open]').last()
    await sheet.getByText('Both off').waitFor()
    const marked = () => sheet.locator('.hues label:has(:checked)').innerText()
    const before = await marked()
    await sheet.getByRole('button', { name: 'Left light' }).tap()
    await sheet.getByText(/^Night light at \d+% brightness/).waitFor()
    assert.deepEqual([before.replace(/\s/, ' '), await marked()], ['Warm white', before])
    await sheet.getByText('Slow fade', { exact: true }).tap()
    await sheet.getByText(/^Slow fade at 2\d% brightness, 40% after quiet hours end at 6:30\sam$/).waitFor()
  }))
})
