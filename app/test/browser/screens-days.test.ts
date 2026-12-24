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

  test('there is one handoff at a time, and canceling it says so', () => visit(phone, async (page) => {
    await open(page, 'turn')
    await tap(page, 'Ask Ash to take over')
    await tap(page, 'Done')
    const { id } = (await kept(page, 'turn'))!
    await go(page, 'more')
    await tap(page, 'Ask Ash to take over')
    await sheet(page).getByText(/^You asked Ash to take\sover$/).waitFor()
    await sheet(page).getByText('Ash hasn’t answered yet').waitFor()
    await tap(page, 'Cancel handoff')
    await page.locator('.receipt').getByText('Handoff canceled').waitFor()
    assert.ok((await kept(page, 'turn'))?.id !== id || (await kept(page, 'turn'))?.removed)
    await go(page, 'more')
    await tap(page, 'Ask Ash to take over')
    await sheet(page).getByRole('button', { name: 'Ask Ash to take over' }).waitFor()
  }))

  test('a note that follows a handoff waits for its button too', () => visit(phone, async (page) => {
    await open(page, 'turn')
    const note = () => sheet(page).getByRole('textbox', { name: 'Note' })
    await tap(page, 'Ask Ash to take over')
    await tap(page, 'Done')
    const { id } = (await kept(page, 'turn'))!
    await go(page, `turn/${id}`)
    await note().fill('Bottle at 5')
    await sheet(page).getByText('Your note isn’t sent yet').waitFor()
    await tap(page, 'Close')
    await page.waitForTimeout(400)
    assert.ok(!(await kept(page, 'turn'))!.d.text)
    await go(page, `turn/${id}`)
    await note().fill('Bottle at 5')
    await tap(page, 'Send note')
    await sheet(page).getByRole('button', { name: 'Done' }).waitFor()
    assert.equal((await kept(page, 'turn'))!.d.text, 'Bottle at 5')
  }))

  test('last night is found from the end of today’s list, under the date it had', () => visit(phone, async (page) => {
    await open(page, 'days')
    const days = page.getByRole('region', { name: 'Days' })
    await days.getByRole('button', { name: 'Before 6 am: show last night' }).tap()
    await days.getByRole('heading', { name: 'Yesterday' }).waitFor()
    await days.getByText('Dec 21, 6 am to 6 am').waitFor()
    assert.deepEqual(await days.getByRole('heading', { level: 3 }).allTextContents(), ['After midnight, Tuesday, Dec 22', 'Before midnight, Monday, Dec 21'])
    const hours = await days.locator('.log').first().locator('time').allTextContents()
    assert.ok(hours.length > 0 && hours.every((one) => / am$/.test(one.replace('\u00a0', ' '))), hours.join())
  }))

  test('a letter that was closed before it was saved can be found again', () => visit(phone, async (page) => {
    await open(page, 'us')
    await tap(page, /^Write a letter/)
    await sheet(page).getByRole('textbox', { name: 'Letter' }).fill('Dear Wren, today you laughed.')
    await tap(page, 'Close')
    await sheet(page).getByRole('button', { name: /^Continue letter\s*Draft saved on this phone$/ }).waitFor()
    await tap(page, 'All letters')
    await tap(page, /^Letter for Wren\s*Draft saved on this phone$/)
    assert.equal(await sheet(page).getByRole('textbox', { name: 'Letter' }).inputValue(), 'Dear Wren, today you laughed.')
    await tap(page, 'Choose when it opens')
    await tap(page, 'Save letter')
    await sheet(page).getByText('Letter saved').waitFor()
    await tap(page, 'Done')
    await sheet(page).getByRole('button', { name: /^Write a letter/ }).waitFor()
  }))

  test('the baby book has a button to add at its top, and a day’s picture goes in and out with a word about it', () => visit(phone, async (page) => {
    await open(page, 'book')
    const book = page.getByRole('region', { name: 'Wren’s baby book' })
    await book.getByText('Nothing here yet').waitFor()
    await book.getByRole('button', { name: 'Add to month 1', exact: true }).waitFor()
    await book.getByRole('button', { name: 'Add to month 3', exact: true }).tap()
    await tap(page, 'Picture of a day')
    await sheet(page).getByRole('button', { name: 'Previous day' }).tap()
    await sheet(page).getByRole('textbox', { name: 'Caption' }).fill('Snow')
    await tap(page, 'Add to the baby book')
    await page.waitForTimeout(400)
    await sheet(page).getByText('Baby book · Saved').waitFor()
    assert.equal((await kept(page, 'pressed'))!.d.text, 'Snow')
    await sheet(page).getByRole('button', { name: /^Snow/ }).tap()
    await tap(page, 'Remove from the baby book')
    await page.waitForTimeout(400)
    await tap(page, /Restore/)
    await sheet(page).getByRole('button', { name: /^Snow/ }).waitFor()
    await go(page, 'month/2')
    await sheet(page).getByText('No feeds or sleep were logged in month 2').waitFor()
    await go(page, 'book')
    await book.locator('[data-photo]').first().tap()
    await sheet(page).getByRole('heading', { name: 'Photo', exact: true }).waitFor()
  }))

  test('with twins, the name stays beside the date, and an entry that was moved says where it went', () => visit(phone, async (page) => {
    await open(page, 'days', 'twins')
    const about = page.locator('.picked > header')
    const from = (await about.locator('b').textContent())!
    await page.locator('.log .fed button').first().tap()
    await page.waitForTimeout(400)
    await sheet(page).getByRole('radio', { checked: false }).first().dispatchEvent('click') // The sheet may still move, and the words lie over it.
    const words = (await sheet(page).getByText(/^Moved to \w+ · Saved$/).textContent())!
    await tap(page, 'Close')
    const to = (await about.locator('b').textContent())!
    assert.notEqual(to, from)
    assert.equal(words, `Moved to ${to} · Saved`)
  }))

  test('the search says what it leaves out, and what was deleted is at the end of each day', () => visit(phone, async (page) => {
    await open(page, 'search')
    const box = sheet(page).getByRole('searchbox', { name: 'Search' })
    await box.fill('formula')
    await sheet(page).getByText('Feeds, diapers and sleep are in Days.').waitFor()
    await box.fill('pediatrician')
    await sheet(page).getByRole('button', { name: /^4\s*Fri\s*Doctor’s visit/ }).waitFor()
    await go(page, 'days')
    await page.getByRole('button', { name: 'Show deleted entries' }).tap()
    await sheet(page).getByRole('heading', { name: 'Recently deleted' }).waitFor()
  }))

  // Words that lead somewhere without a sign of it are found only by accident.
  test('a line of the search, a letter and the news on Family have the arrow of a row that opens something', () => visit(phone, async (page) => {
    await open(page, 'search')
    const leading = async (rows: string) => page.locator(rows).evaluateAll((all) => all.map((one) => !!one.querySelector('[data-icon=later]')))
    const lines = await leading('.diary > button:not(.same)')
    assert.ok(lines.length > 5 && lines.every(Boolean), String(lines))
    await go(page, 'us')
    assert.deepEqual(await leading('.spoken > button'), [true])
    await page.evaluate(() => { const { ash, clover } = window.demo as Demo; return ash.log({ kind: 'letter', d: { text: 'Dear Robin', to: 'Robin', opens: clover.now() - 86400 } }) })
    await sheet(page).getByText('Letter from Ash').waitFor()
    assert.deepEqual(await leading('.spoken > button'), [true])
    await go(page, 'us/letters')
    assert.ok((await leading('.signed button')).every(Boolean))
    await go(page, 'us')
    await page.locator('.spoken > button').tap()
    await tap(page, 'Open letter')
    await sheet(page).getByText('Dear Robin').waitFor()
  }))

  test('the report begins at a new doctor’s visit, and Undo gives it back its old beginning', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    await sheet(page).getByText('Last visit: Dec 4').first().waitFor()
    await tap(page, 'Add a doctor’s visit')
    await sheet(page).getByRole('textbox', { name: 'Notes' }).fill('Growing well.')
    await tap(page, 'Save visit')
    await sheet(page).locator('.receipt').getByText('Doctor’s visit', { exact: true }).waitFor()
    await sheet(page).getByText('Last visit: Dec 22').first().waitFor()
    await tap(page, 'Undo')
    await sheet(page).getByText('Last visit: Dec 4').first().waitFor()
  }))

  test('a page that changed something says so when it has closed, and Undo takes back only that', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const visits = async () => (await kept(page, 'visit'))!.d.said
    const before = await visits()
    await sheet(page).getByRole('button', { name: /^Last visit/ }).last().tap()
    await sheet(page).getByRole('textbox', { name: 'Notes' }).fill('Growing well. Back in February.')
    await tap(page, 'Save visit')
    await sheet(page).getByText('Doctor’s visit edited').waitFor()
    assert.equal(await visits(), 'Growing well. Back in February.')
    await tap(page, 'Undo')
    await sheet(page).getByText('Doctor’s visit edited').waitFor({ state: 'detached' })
    assert.equal(await visits(), before)
  }))

  test('a weight goes from the report into the report, without a visit', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    await tap(page, 'Add weight and length')
    for (const digit of ['1', '2', '3']) await tap(page, digit)
    await sheet(page).getByRole('button', { name: /^Save/ }).tap()
    await sheet(page).locator('.receipt').getByText('12 lb 3 oz').waitFor()
    await sheet(page).getByRole('button', { name: /12 lb 3 oz.*Dec 22/ }).waitFor()
    assert.equal((await kept(page, 'visit'))!.at < Date.parse('2026-12-20T00:00Z') / 1000, true)
  }))

  test('Today leads to the first screen, also from a day that the search found', () => visit(phone, async (page) => {
    page.setDefaultTimeout(5000)
    await page.goto(`${demo}?at=2026-12-22T14:10&state=usual`)
    await page.waitForSelector('.page.today .slot', { state: 'attached' })
    const tab = (name: string) => page.locator('.tabs').getByRole('button', { name }).tap()
    const at = () => page.evaluate(() => location.hash)
    await tab('Days')
    await page.getByRole('button', { name: 'Search' }).first().tap()
    await sheet(page).getByRole('button', { name: /Up twice after 3 am/ }).tap()
    await page.waitForFunction(() => location.hash === '#/days/2026-12-18')
    await page.waitForTimeout(600)
    await tab('Today')
    await page.waitForTimeout(600)
    assert.match(await at(), /^(#\/)?$/)
    assert.equal(await page.locator('dialog[open]').count(), 0)
    // The phone's own way back still leads through the search.
    await tab('Days')
    await page.getByRole('button', { name: 'Search' }).first().tap()
    await sheet(page).getByRole('button', { name: /Up twice after 3 am/ }).tap()
    await page.waitForTimeout(600)
    await page.goBack()
    await page.waitForTimeout(600)
    assert.equal(await at(), '#/search')
  }))
})
