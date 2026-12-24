// Days, the Book, Family and the page for the doctor: what a tap does, and what's said after it
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Entry, Kind } from '../../src/core/index.ts'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'

const phone = { width: 390, height: 844 }
async function open(page: Page, address: string, state = 'usual') {
  page.setDefaultTimeout(5000)
  await page.goto(`${demo}?at=2026-12-22T14:10&state=${state}#/${address}`)
  await page.waitForSelector('dialog[open], .place')
  await page.evaluate(() => (window.demo as Demo).ready)
}
// A sheet that leaves stays for a moment.
async function go(page: Page, address: string) {
  await page.evaluate((to) => { location.hash = `#/${to}` }, address)
  await page.waitForTimeout(400)
}
const sheet = (page: Page) => page.locator('dialog[open]').last()
const tap = (page: Page, name: string | RegExp) => sheet(page).getByRole('button', { name, exact: typeof name === 'string' }).first().tap()
// The newest that Clover has of a kind, once `is` holds for it
const kept = async <K extends Kind>(page: Page, kind: K) => {
  await page.waitForFunction(() => [...(window.demo as Demo).clover.entries.value.values()].every(({ save }) => save === 'saved'))
  return page.evaluate((kind) => (window.demo as Demo).home.versions.findLast((one) => one.kind === kind), kind) as Promise<Entry<K> | undefined>
}

describe('Days and Family', { concurrency: 4 }, () => {
  test('only its own button sends a message, and what was typed is still there the next time', () => visit(phone, async (page) => {
    await open(page, 'heart')
    const words = () => sheet(page).getByRole('textbox', { name: 'Message' })
    await tap(page, 'Send Ash a heart')
    await sheet(page).getByText('Heart sent to Ash').waitFor()
    await words().fill('The bottle is in the fridge')
    await sheet(page).getByText('Your message is a draft until you send it').waitFor()
    await tap(page, 'Close')
    await page.waitForTimeout(400)
    assert.equal((await kept(page, 'heart'))!.d.text, undefined)
    await go(page, 'heart')
    assert.equal(await words().inputValue(), 'The bottle is in the fridge')
    await tap(page, 'Send heart and message')
    await sheet(page).getByText('Message sent to Ash').waitFor()
    assert.equal((await kept(page, 'heart'))!.d.text, 'The bottle is in the fridge')
    await go(page, 'us')
    await go(page, 'heart')
    assert.equal(await words().inputValue(), '', 'and then no longer')
  }))
})
