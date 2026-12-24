// The signature moments in docs/v2/app.md, tried on the demo page
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import type { Wishes } from '../../demo/visit.ts'
import { demo, visit } from './demo.ts'

const phone = { width: 390, height: 844 }
const at = (words: string) => Date.parse(`${words}-06:00`) / 1000
// This phone was last used at `last`.
async function open(page: Page, now: string, last: string) {
  page.setDefaultTimeout(5000)
  await page.addInitScript((last) => { Object.assign((window.demo as Wishes).kept!, { 'clover.visit': { from: 0, at: last, last, dark: true }, 'clover.quiet': { from: 1320, to: 390 } }) }, at(last))
  await page.goto(`${demo}?at=${now}`)
  await page.waitForSelector('.page.today')
  await page.evaluate(() => (window.demo as Demo).ready)
}

describe('Moments', { concurrency: 4 }, () => {
  test('after a night that was all Ash’s, the note says so, and the phone goes on as always', () => visit(phone, async (page) => {
    await open(page, '2026-12-22T07:10', '2026-12-21T22:40')
    await page.evaluate(async (evening) => {
      const { clover } = window.demo as Demo
      for (const { entry } of [...clover.entries.value.values()]) if ((entry.at > evening && entry.by === 1) || entry.kind === 'note') await clover.remove(entry.id)
    }, at('2026-12-21T21:45'))
    await page.getByText(/^Last night, logged by Ash: /).tap()
    await page.getByRole('button', { name: 'Send a heart' }).tap()
    await page.getByRole('button', { name: 'Send Ash a heart' }).tap()
    await page.waitForFunction(() => (window.demo as Demo).home.versions.at(-1)!.kind === 'heart')
    await page.evaluate(() => { location.hash = '' })
    await page.getByRole('button', { name: 'Wet', exact: true }).tap()
    await page.waitForFunction(() => (window.demo as Demo).home.versions.at(-1)!.kind === 'diaper')
    assert.equal(await page.evaluate(() => (window.demo as Demo).clover.state.value.link), 'live')
  }))

  test('nobody is born before somebody chose the date, and Undo takes it back with the weight', () => visit(phone, async (page) => {
    page.setDefaultTimeout(5000)
    await page.goto(`${demo}?at=2026-12-22T14:20&state=waiting`)
    await page.waitForSelector('.page.today')
    const before = await page.locator('.today .words').innerText()
    await page.getByRole('button', { name: 'Enter birth date' }).tap()
    await page.getByRole('button', { name: 'Save' }).tap()
    await page.getByText('Choose the birth date first').waitFor()
    await page.locator('.announced input[type=date]').fill('2026-12-23') // Not every phone's calendar refuses tomorrow.
    await page.locator('.announced').getByText('today').waitFor()
    await page.getByLabel('Weight in pounds').fill('7')
    await page.getByRole('button', { name: 'Save' }).tap()
    await page.locator('.slot').getByText(/born December 22$/).waitFor()
    await page.locator('.slot').getByRole('button', { name: 'Undo' }).tap()
    await page.getByRole('button', { name: 'Enter birth date' }).waitFor()
    assert.equal(await page.locator('.today .words').innerText(), before)
    assert.ok(await page.evaluate(() => (window.demo as Demo).home.versions.at(-1)!.kind === 'growth' && (window.demo as Demo).home.versions.at(-1)!.removed))
  }))

  test('a tap ends what moves by itself, like the sun on the first day', () => visit(phone, async (page) => {
    page.setDefaultTimeout(5000)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(`${demo}?at=2026-12-22T14:20&state=waiting`)
    await page.waitForSelector('.page.today')
    await page.evaluate(() => { location.hash = '#/born/1' })
    await page.locator('.announced input[type=date]').fill('2026-12-22')
    await page.getByRole('button', { name: 'Save' }).tap()
    await page.waitForTimeout(400)
    await page.touchscreen.tap(195, 330)
    const picture = () => page.locator('.today canvas').evaluate((it: HTMLCanvasElement) => it.toDataURL())
    await page.waitForTimeout(600)
    const then = await picture()
    await page.waitForTimeout(600)
    assert.ok(await picture() === then) // Left alone, it takes three seconds.
  }))
})
