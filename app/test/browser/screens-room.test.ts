// What the room and its lights promise, tried by hand on the demo page
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'
import { patience } from './phone.ts'

const phone = { width: 390, height: 844 } as const

async function open(page: Page, at: string, state = 'usual') {
  page.setDefaultTimeout(5000)
  await page.goto('about:blank')
  await page.goto(`${demo}?at=${at}&state=${state}`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
  await page.evaluate(() => (window.demo as Demo).ready)
}

describe('Room', { concurrency: 4 }, () => {
  test(`Today doesn't mention stuffy air at night`, () => visit(phone, async (page) => {
    for (const [at, words] of [['2026-12-22T14:20', /^Room\s+71\s°F\s+stuffy$/i], ['2026-12-23T02:40', /^Room\s+71\s°F$/]] as const) {
      await open(page, at)
      await page.evaluate(() => (window.demo as Demo).reading({ co2Ppm: 1400, stuffy: true }))
      await page.waitForTimeout(300)
      assert.match(await page.locator('.front .room').innerText(), words)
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
    await sheet.getByRole('button', { name: 'Color and more' }).tap()
    await sheet.getByText('Right', { exact: true }).tap()
    await sheet.getByRole('slider', { name: 'Brightness, right light' }).fill('5')
    await sheet.getByText('Left at 40% brightness, right off').waitFor()
    // The switch is for both.
    await sheet.getByRole('switch', { name: /^Lights/ }).tap()
    await sheet.getByText('Both off').waitFor()
  }))

  test('the graph of a new box says when its first reading came, and before that that there are none yet', () => visit(phone, async (page) => {
    for (const [ago, words] of [[-60, 'No readings yet'], [480, 'First reading 2:12 pm']] as const) {
      await open(page, '2026-12-22T14:20')
      await page.evaluate((ago) => {
        const { home } = window.demo as Demo
        home.since = home.utc - ago
        location.hash = 'air/graph'
      }, ago)
      await page.locator('.readat', { hasText: words }).waitFor()
    }
  }))

  test('the graph says its lowest and highest, and since when', () => visit(phone, async (page) => {
    await open(page, '2026-12-22T14:20')
    await page.evaluate(() => { location.hash = '#/air/graph' })
    const name = page.locator('dialog[open]').last().locator('.graphname')
    await name.getByText(/^Lowest \d+ °F, highest \d+ °F$/).waitFor()
    await page.evaluate(() => {
      const { home } = window.demo as Demo
      home.since = home.utc - 20 * 86400
    })
    await page.getByText('Week', { exact: true }).tap()
    await name.getByText('Temperature, last 7 days').waitFor()
    assert.equal(await name.getByText('Behind it').count(), 0)
    await page.getByText('Year', { exact: true }).tap()
    await name.getByText('Temperature since Dec 2').waitFor()
    await name.getByText(/^Daily averages: lowest/).waitFor()
    await page.getByRole('button', { name: 'Show as numbers' }).tap()
    await page.getByRole('heading', { name: 'Room since Dec 2' }).waitFor()
  }))

  test('while a finger reads the graph, it says what time its numbers are from', () => visit(phone, async (page) => {
    await open(page, '2026-12-22T14:20')
    await page.evaluate(() => { location.hash = '#/air/graph' })
    const sheet = page.locator('dialog[open]').last()
    await sheet.getByRole('slider').waitFor()
    await page.waitForTimeout(800) // Until it has come up
    const { x, y, width } = (await sheet.getByRole('slider').boundingBox())!
    assert.equal(await sheet.locator('.readat').count(), 0)
    await page.mouse.move(x + width / 2, y + 60)
    await page.waitForTimeout(100)
    assert.match(await sheet.locator('.readat').innerText(), /^\d+:\d\d\sam$/)
    await page.mouse.move(x + width / 2, y - 60)
    await sheet.locator('.readat').waitFor({ state: 'detached' })
  }))

  test('the room says in words how it is, and its numbers are one tap away', () => visit(phone, async (page) => {
    await open(page, '2026-12-22T14:20')
    await page.evaluate(() => { location.hash = '#/room' })
    const sheet = page.locator('dialog[open]').last()
    await sheet.getByText(/^Between \d+ and \d+\s°F in the last 24 hours$/).waitFor()
    await page.evaluate(() => (window.demo as Demo).reading({ co2Ppm: 1400, stuffy: true }))
    await sheet.getByText('CO₂ is high. Open a window or a door.').waitFor()
    await sheet.getByRole('button', { name: 'Show last 24 hours' }).tap()
    await page.getByRole('heading', { name: 'Room, last 24 hours' }).waitFor()
    await page.getByRole('button', { name: 'Show graph' }).tap()
    await page.getByRole('slider', { name: 'Temperature' }).waitFor()
  }))

  test('at night the color is marked that a tap will turn on, and the brightness is the one that’s there now', () => visit(phone, async (page) => {
    await open(page, '2026-12-23T02:40')
    await page.evaluate(() => { location.hash = '#/lights' })
    const sheet = page.locator('dialog[open]').last()
    await sheet.getByText('Both off').waitFor()
    await sheet.getByRole('button', { name: 'Color and more' }).tap()
    const marked = () => sheet.locator('.hues label:has(:checked)').innerText()
    const before = await marked()
    await sheet.getByRole('switch', { name: /^Lights/ }).tap()
    await sheet.getByText(/^Night light at \d+% brightness/).waitFor()
    assert.deepEqual([before.replace(/\s/, ' '), await marked()], ['Warm white', before])
    await sheet.getByText('Fade in and out', { exact: true }).tap()
    await sheet.getByText(/^Both fading in and out, up to 2\d% brightness, 40% after quiet hours end at 6:30\sam, if the room isn’t dark then$/).waitFor()
  }))

  test('a light that a feed turned on can be turned off, for this feed or for all of them, and the next feed has it again', () => visit(phone, async (page) => {
    await open(page, '2026-12-22T14:20', 'feeding')
    await page.evaluate(() => { location.hash = '#/lights' })
    const sheet = page.locator('dialog[open]').last()
    const says = (words: string | RegExp) => sheet.locator('.lamps .toggle').filter({ hasText: words }).waitFor()
    // `unseen` is one that's too weak to be seen.
    const now = () => page.evaluate(async () => {
      const { left, right } = (await (window.demo as Demo).clover.api.lights()).flowers
      return [left, right!].map(({ scene, showing }) => (showing ? 'on' : scene === 'off' ? 'off' : 'unseen'))
    })
    const are = async (what: 'on' | 'unseen' | 'off') => {
      let both = await now()
      for (const end = Date.now() + 10_000 * patience; both.some((one) => one !== what) && Date.now() < end; both = await now()) await page.waitForTimeout(100)
      assert.deepEqual(both, [what, what])
    }
    await says('The left light is on for this feed. It turns on by itself during feeds.')
    // Also the switch turns it off, and it doesn't come back as the light for the feed.
    for (const off of [() => sheet.getByRole('button', { name: 'Turn off for this feed' }).tap(), () => sheet.getByRole('switch').tap()]) {
      await off()
      await says(/Both off for this feed$/)
      await are('unseen')
      await sheet.getByRole('switch').tap()
      await says(/Both on at 40% brightness until you turn them off$/)
      await are('on')
    }
    await sheet.getByRole('switch').tap()
    await says(/Both off for this feed$/)
    await page.evaluate(async () => {
      const { clover } = window.demo as Demo
      await clover.stop(clover.running.value[0]!.entry.id)
    })
    await says(/Both off$/)
    await page.waitForTimeout(3000)
    await are('off')

    await open(page, '2026-12-22T14:20', 'feeding')
    await page.evaluate(() => { location.hash = '#/lights' })
    await sheet.getByRole('button', { name: 'Turn off for all feeds' }).tap()
    await says('Turned off for all feeds. You can turn it on again in Settings for room and lights.')
    await are('off')
  }))
})
