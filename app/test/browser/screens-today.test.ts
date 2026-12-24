// Today in a browser: looking back on the picture, and the flower beside the room
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const slider = (page: Page) => page.getByRole('slider', { name: 'Look back' })
// What an eye finds on the picture. A note from the other parent stands below it.
const seen = async (page: Page) => (await page.locator('.picture, .fed').first().innerText()).replace(/\s+/g, ' ')

// Places to touch: along the land, around the dial, or on every mark of the strip
const places = (look: string) => {
  const box = (one: Element) => one.getBoundingClientRect()
  if (look === 'blocks') return [...document.querySelectorAll('.fed .strip .fed')].map((one) => [box(one).left + 2, box(one).top + 9])
  const [words, all] = [document.querySelector<HTMLElement>('.words')!, box(document.querySelector('.lookback')!)]
  if (look === 'hills') return Array.from({ length: 40 }, (_, i) => [(i / 40) * all.width, all.bottom - 60])
  const dial = 130 * Number(words.style.getPropertyValue('--dial'))
  return Array.from({ length: 48 }, (_, i) => [all.width / 2 + dial * Math.cos(i * 0.131), all.top + parseFloat(words.style.top) + dial * Math.sin(i * 0.131)])
}

describe('looking back', { concurrency: 6 }, () => {
  for (const look of tested) for (const [width, height] of [[320, 568], [390, 844]] as const) {
    test(`${look}, ${width} by ${height}`, { timeout: 90_000 * patience }, () => visit({ look, width, height }, async (page) => {
      await page.goto(`${demo}?at=2026-12-22T14:10`)
      await slider(page).waitFor()

      // A touch goes to the feed that is drawn there.
      const found = new Set<string>()
      for (const [x, y] of await page.evaluate(places, look)) {
        await page.mouse.click(x!, y!)
        await page.waitForTimeout(60)
        found.add(await slider(page).getAttribute('aria-valuetext') ?? '')
        await slider(page).press('Escape')
      }
      assert.ok(found.has('Earlier today 9:58 am. Left then right, 20 min'), [...found].join('\n'))
      if (look === 'blocks') assert.ok([...found].every((one) => !/asleep|awake/i.test(one)), [...found].join('\n'))

      // Whatever the time in view, what went on then can be read.
      for (let i = 0; i < 24; i++) {
        await slider(page).press('PageDown')
        const [time, what] = (await slider(page).getAttribute('aria-valuetext'))!.split('. ')
        const words = await seen(page)
        assert.ok(words.includes(what!), `${time}: "${what}" isn't in "${words}"`)
      }

      // A button logs now all the same.
      await page.getByRole('button', { name: 'Wet', exact: true }).click()
      await page.locator('.receipt', { hasText: '2:10 pm' }).waitFor()
      assert.equal(await slider(page).getAttribute('aria-valuenow'), '0')
    }))
  }
})

// Whoever turned the flowers on: they're part of the app, so Today says that they give light.
const light = (scene: 'steady' | 'off') => (window.demo as unknown as Demo).clover.api.setLights({ scene })

describe('the flowers on the wall', { concurrency: 6 }, () => {
  for (const look of tested) for (const at of ['2026-12-22T14:10', '2026-12-22T19:40']) {
    test(`${look} at ${at.slice(11)}`, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
      await page.goto(`${demo}?at=${at}`)
      const room = page.getByRole('button', { name: /^71° Fresh/ })
      await room.waitFor()
      assert.equal(await room.locator('svg').count(), 0)
      await page.evaluate(light, 'steady' as const)
      await page.getByRole('button', { name: /flowers on$/ }).locator('svg').waitFor()
      await page.evaluate(light, 'off' as const)
      await room.locator('svg').waitFor({ state: 'detached' })
      // Out of reach, nobody knows.
      await page.evaluate(light, 'steady' as const)
      await room.locator('svg').waitFor()
      await page.evaluate(() => (window.demo as unknown as Demo).away(true))
      await room.locator('svg').waitFor({ state: 'detached' })
    }))
  }
})
