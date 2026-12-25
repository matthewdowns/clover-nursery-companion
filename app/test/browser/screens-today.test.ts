// Today in a browser: the flower beside the room, and what it says or does once
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'
import { patience } from './phone.ts'

// Whoever turned the lights on, Today says so.
const light = (scene: 'steady' | 'off') => (window.demo as unknown as Demo).clover.api.setLights({ scene })

describe('the flowers on the wall', { concurrency: 6 }, () => {
  for (const at of ['2026-12-22T14:10', '2026-12-22T19:40']) {
    test(`at ${at.slice(11)}`, { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
      await page.goto(`${demo}?at=${at}`)
      const room = page.locator('.front header')
      await room.getByRole('button', { name: /71\s°F/ }).waitFor()
      assert.equal(await room.getByText('Lights on').count(), 0)
      await page.evaluate(light, 'steady' as const)
      await room.getByText('Lights on').waitFor()
      await page.evaluate(light, 'off' as const)
      await room.getByText('Lights on').waitFor({ state: 'detached' })
      // Out of reach, nobody knows.
      await page.evaluate(light, 'steady' as const)
      await room.getByText('Lights on').waitFor()
      await page.evaluate(() => (window.demo as unknown as Demo).away(true))
      await room.getByText('Lights on').waitFor({ state: 'detached' })
    }))
  }
})

// The phone is put away, and looked at again so many minutes later.
const putAway = (minutes: number) => {
  const look = (visibilityState: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: visibilityState })
    document.dispatchEvent(new Event('visibilitychange'))
  }
  look('hidden')
  const later = performance.now() + minutes * 60_000
  performance.now = () => later
  ;(window.demo as unknown as Demo).move(minutes * 60)
  look('visible')
}

// A note stands at the top of More.
const more = (page: Page) => page.locator('.mores .news')
const openMore = (page: Page) => page.locator('.tabs').getByRole('button', { name: /^More/ }).click()
const toToday = (page: Page) => page.locator('.tabs').getByRole('button', { name: 'Today' }).click()

test('where not to fall asleep is said in one feed a night', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
  const close = () => toToday(page)
  await page.goto(`${demo}?at=2026-12-22T03:10&state=feeding`)
  const line = more(page).getByText(/^Avoid feeding on a couch/)
  await openMore(page)
  await line.waitFor()
  await close()
  await page.evaluate(putAway, 4)
  await openMore(page)
  await line.waitFor() // For as long as this feed lasts
  await close()
  await page.getByRole('button', { name: 'End feed' }).click()
  await page.evaluate(putAway, 80)
  await page.getByRole('button', { name: 'Log feed' }).click()
  await page.getByRole('button', { name: /^Start feed/ }).click()
  await page.getByRole('button', { name: 'End feed' }).waitFor()
  await page.evaluate(putAway, 11)
  await openMore(page)
  await page.locator('.mores').getByText('Medicine').waitFor()
  await page.waitForTimeout(500)
  assert.equal(await line.count(), 0)
}))

// Somebody sleeps beside this phone.
test('a save buzzes by day, and never at night', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
  for (const [at, buzzes] of [['2026-12-22T14:10', [10]], ['2026-12-22T03:10', []]] as const) {
    await page.goto(`${demo}?at=${at}`)
    await page.evaluate(() => {
      const felt: number[] = []
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => felt.push(ms) })
      Object.assign(window, { felt })
    })
    await page.getByRole('button', { name: 'Log diaper' }).click()
    await page.getByRole('button', { name: 'Save wet diaper' }).click()
    await page.getByRole('button', { name: 'Undo' }).waitFor()
    assert.deepEqual(await page.evaluate(() => (window as unknown as { felt: number[] }).felt), buzzes, at)
  }
}))

test('a pinned note stays at the top of More until it is unpinned', { timeout: 90_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
  page.setDefaultTimeout(9000 * patience)
  await page.goto(`${demo}?at=2026-12-22T14:20&state=usual`)
  const top = page.getByRole('dialog').last()
  const close = () => toToday(page)
  await page.locator('.tabs .new').waitFor()
  // Whoever pins one sees it there, whatever else there was to say.
  await page.evaluate(() => { location.hash = '#/note' })
  await top.getByRole('textbox').fill('Use the bottle in the door')
  await top.getByRole('switch', { name: 'Pin to the top of More' }).click()
  await top.getByRole('button', { name: 'Save note' }).click()
  await page.locator('.passes').getByText('Note pinned').waitFor()
  await openMore(page)
  await more(page).getByText('Your note: “Use the bottle in the door”').waitFor()
  await close()
  // The heart has its turn, once, and it isn't over before anybody saw it. Then the pinned ones are back, also after they were opened.
  await page.evaluate(() => (window.demo as unknown as Demo).move(660))
  await page.evaluate(putAway, 1)
  await openMore(page)
  await more(page).getByText('Ash sent you a heart').waitFor()
  await close()
  await page.evaluate(putAway, 4)
  await openMore(page)
  await more(page).filter({ hasText: '2 pinned notes: “Use the bottle in the door”, “Spare clothes are in the second drawer now.”' }).click()
  await top.getByRole('button', { name: /Spare clothes/ }).click()
  await top.getByRole('switch', { name: 'Pin to the top of More' }).click()
  await top.getByRole('button', { name: 'Save changes' }).click()
  await top.getByRole('button', { name: /Use the bottle/ }).waitFor()
  const pins = top.getByRole('region', { name: 'Pinned to the top of More' }).or(top.locator('.group', { hasText: 'Pinned to the top of More' }))
  await pins.filter({ hasNotText: 'Spare clothes' }).waitFor()
  assert.equal(await top.getByRole('button', { name: /Spare clothes/ }).count(), 1)
}))

// "Diaper 4 h 44 min ago" was a line too long, and everything above it went up.
// It went on to the edge of the screen, as if somebody knew what comes next.
