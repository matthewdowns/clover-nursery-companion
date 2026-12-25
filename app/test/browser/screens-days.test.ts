// Days, the Book, Family and the page for the doctor: what a tap does, and what's said after it
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Entry, Kind } from '../../src/core/index.ts'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'
import { faint } from './faults.ts'
import { patience } from './phone.ts'

const phone = { width: 390, height: 844 }
async function open(page: Page, address: string, state = 'usual', time = '14:10') {
  page.setDefaultTimeout(5000)
  await page.goto(`${demo}?at=2026-12-22T${time}&state=${state}#/${address}`)
  await page.waitForSelector('dialog[open], .place, .tabpage')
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
    await sheet(page).getByText('The heart is sent. Your message isn’t sent yet.').waitFor()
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
    await go(page, 'turn')
    await sheet(page).getByText(/^You asked Ash to take\sover$/).waitFor()
    await sheet(page).getByText('Ash hasn’t answered yet').waitFor()
    await tap(page, 'Cancel handoff')
    await page.locator('.passes').getByText('Handoff canceled').waitFor()
    assert.ok((await kept(page, 'turn'))?.id !== id || (await kept(page, 'turn'))?.removed)
    await go(page, 'turn')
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

  test('a day goes from midnight to midnight, also at 3 at night', () => visit(phone, async (page) => {
    await open(page, 'days', 'usual', '03:00')
    const days = page.getByRole('region', { name: 'Journal' })
    await days.getByRole('heading', { name: 'Today' }).waitFor()
    await days.getByText('December 22').waitFor()
    const hours = () => days.locator('.entries small').allTextContents()
    assert.ok((await hours()).every((one) => /^(Since )?(12|1|2|3):\d\d.*am/.test(one.replace('\u00a0', ' '))), (await hours()).join())
    await days.getByRole('button', { name: 'Previous day' }).tap()
    await days.getByRole('heading', { name: 'Yesterday' }).waitFor()
    await days.locator('.thatday .date').getByText('December 21').waitFor()
    assert.match((await hours())[0]!, /^11:\d\d/)
  }))

  test('a day is chosen in a month, and one tap goes to it', () => visit(phone, async (page) => {
    await open(page, 'days')
    await page.getByRole('button', { name: /Choose a day/ }).tap()
    await sheet(page).getByText('December 2026').waitFor()
    await tap(page, 'Previous month')
    await sheet(page).getByText('November 2026').waitFor()
    assert.equal(await page.evaluate(() => location.hash), '#/choose', 'looking around chooses nothing')
    await page.waitForTimeout(600)
    await tap(page, 'Next month')
    await page.waitForTimeout(600)
    await sheet(page).getByRole('button', { name: /^Saturday, December 19, / }).tap()
    await page.locator('.thatday').getByText('December 19').waitFor()
    assert.equal(await page.evaluate(() => location.hash), '#/days/2026-12-19')
    assert.equal(await page.locator('dialog[open]').count(), 0)
  }))

  test('what Ash wrote with a handoff stays in Family once it’s accepted', () => visit(phone, async (page) => {
    await open(page, 'us')
    await page.evaluate(() => (window.demo as Demo).ash.log({ kind: 'turn', d: { text: 'There’s a bottle in the fridge' } }))
    await tap(page, /There’s a bottle in the fridge/)
    await tap(page, 'Take over')
    await tap(page, /^Done/)
    await sheet(page).getByRole('button', { name: /^“There’s a bottle in the fridge”\s*You took over from Ash at/ }).waitFor()
  }))

  test('a letter that was closed before it was saved can be found again', () => visit(phone, async (page) => {
    await open(page, 'us')
    await tap(page, /^Write a letter/)
    await sheet(page).getByRole('textbox', { name: 'Letter' }).fill('Dear Wren, today you laughed.')
    await tap(page, 'Close')
    await sheet(page).getByRole('button', { name: /^Continue letter\s*Draft saved on this phone$/ }).waitFor()
    await tap(page, 'All letters')
    await tap(page, /^Letter to Wren\s*Draft saved on this phone$/)
    assert.equal(await sheet(page).getByRole('textbox', { name: 'Letter' }).inputValue(), 'Dear Wren, today you laughed.')
    await tap(page, 'Choose when it opens')
    await tap(page, 'Save letter')
    await sheet(page).getByText('Letter saved').waitFor()
    await tap(page, 'Done')
    await sheet(page).getByRole('button', { name: /^Write a letter/ }).waitFor()
  }))

  test('a letter from the baby book begins with its greeting, says that the draft is kept, and is in the book once it’s saved', () => visit(phone, async (page) => {
    await open(page, 'addbook')
    await tap(page, 'Letter')
    const paper = sheet(page).getByRole('textbox', { name: 'Letter' })
    const next = sheet(page).getByRole('button', { name: 'Choose when it opens' })
    assert.equal(await paper.inputValue(), 'Dear Wren,\n')
    assert.ok(await next.isDisabled()) // A greeting isn't a letter yet.
    await paper.pressSequentially('Today you laughed.')
    await sheet(page).getByText('Draft saved on this phone').waitFor()
    await next.tap()
    await tap(page, 'Save letter')
    await sheet(page).getByText(/In the baby book, month\s3, and under Family, All\sletters/).waitFor()
    assert.equal((await kept(page, 'letter'))!.d.text, 'Dear Wren,\nToday you laughed.')
    await tap(page, 'Done')
    await go(page, 'book')
    await page.locator('.book').getByRole('button', { name: /^Letter to Wren\s*From Robin, opens October\s5,\s2044$/ }).waitFor()
  }))

  // Its only button was "Choose when it opens", with a date that was chosen long ago. Nobody found where to save.
  test('a letter that’s put right is saved with one tap, and when it opens has a button of its own', () => visit(phone, async (page) => {
    await open(page, 'month/3')
    const { id, d: { opens } } = await page.evaluate(() => {
      const { clover } = window.demo as Demo
      return clover.log({ kind: 'letter', child: [1], d: { text: 'Dear Wren,\nToday you laughd.', to: 'Wren', opens: clover.now() + 9 * 365 * 86400 } }).then((done) => (done.ok ? { id: done.id, d: { opens: clover.now() + 9 * 365 * 86400 } } : { id: '', d: { opens: 0 } }))
    })
    await go(page, `letter/${id}`)
    await tap(page, 'Edit letter')
    await sheet(page).getByRole('textbox', { name: 'Letter' }).fill('Dear Wren,\nToday you laughed.')
    await tap(page, 'Save letter')
    await sheet(page).getByText('Letter saved').waitFor()
    const saved = (await kept(page, 'letter'))!
    assert.equal(saved.d.text, 'Dear Wren,\nToday you laughed.')
    assert.ok(Math.abs(saved.d.opens! - opens) < 5, 'it still opens when it did')
    await tap(page, 'Done')
    await page.waitForTimeout(400)
    await go(page, `letter/${id}`)
    await tap(page, /^Change when it opens/)
    await sheet(page).getByRole('radio', { name: 'Now' }).locator('xpath=..').tap()
    await tap(page, 'Save letter')
    await sheet(page).getByText('Letter saved').waitFor()
    assert.ok(!(await kept(page, 'letter'))!.d.opens)
  }))

  test('with twins, the greeting follows whoever the letter is for, and the saved one says whose book it’s in', () => visit(phone, async (page) => {
    await open(page, 'letter', 'twins')
    const paper = sheet(page).getByRole('textbox', { name: 'Letter' })
    await paper.waitFor()
    for (const name of ['Wren', 'Lark', 'Ash']) {
      await sheet(page).getByRole('combobox', { name: 'To' }).selectOption(name)
      assert.equal(await paper.inputValue(), `Dear ${name},\n`)
    }
    await sheet(page).getByRole('combobox', { name: 'To' }).selectOption('Lark')
    await paper.pressSequentially('Today you laughed.')
    await tap(page, 'Choose when it opens')
    await tap(page, 'Save letter')
    await sheet(page).getByText(/In Lark’s baby book, month\s3, and under Family, All\sletters/).waitFor()
  }))

  test('the baby book has a button to add at its top, and a day’s picture goes in and out with a word about it', () => visit(phone, async (page) => {
    await open(page, 'book')
    const book = page.getByRole('region', { name: 'Baby book' })
    await book.getByRole('button', { name: 'Add to baby book', exact: true }).tap()
    for (const name of ['Milestone', 'Photo', 'Letter', /^Note for month/]) await sheet(page).getByRole('button', { name }).waitFor()
    await go(page, 'keep')
    await sheet(page).getByRole('button', { name: 'Previous day' }).tap()
    await sheet(page).getByRole('textbox', { name: 'Words under the drawing' }).fill('Snow')
    await tap(page, 'Add to the baby book')
    await page.waitForTimeout(400)
    await page.locator('.passes').getByText(/^Added to the baby book/).waitFor()
    await page.locator('.passes').getByText(/^Drawing of December \d+, Saved$/).waitFor()
    assert.equal((await kept(page, 'pressed'))!.d.text, 'Snow')
    await go(page, 'book')
    await page.waitForTimeout(600)
    await book.getByRole('button', { name: /^Snow Drawing of December/ }).tap()
    await tap(page, 'Remove from the baby book')
    await page.locator('.passes').getByText(/^Removed from the baby book/).waitFor()
    await page.waitForTimeout(400)
    await page.locator('.passes').getByRole('button', { name: /Restore/ }).tap()
    await book.getByRole('button', { name: /^Snow/ }).waitFor()
    await go(page, 'month/2')
    await sheet(page).getByText(/None were logged in month\s2/).waitFor()
    await go(page, 'book')
    await book.getByRole('button', { name: /^Snow Drawing of December/ }).waitFor()
    await book.locator('[data-photo]').first().tap()
    await sheet(page).getByRole('heading', { name: 'Photo', exact: true }).waitFor()
  }))

  // It has no button, so somebody thought that the words were lost. What it says instead mustn't move the buttons below.
  test('a note in the baby book says when it’s saved, and then that it is, and nothing moves', () => visit(phone, async (page) => {
    await open(page, 'month/3')
    await sheet(page).locator('.proof, canvas').first().waitFor()
    const field = sheet(page).getByRole('textbox', { name: /^Note for month/ }).first()
    await sheet(page).getByRole('button', { name: 'Save or print drawing' }).waitFor()
    const top = async () => (await sheet(page).getByRole('button', { name: 'Save or print drawing' }).boundingBox())!.y
    const before = await top()
    await field.fill('She laughed')
    await sheet(page).getByText('Saved when you close this page', { exact: true }).waitFor()
    assert.equal(await top(), before)
    await field.blur()
    await sheet(page).getByText('Saved', { exact: true }).waitFor()
    assert.equal(await top(), before)
    assert.equal((await kept(page, 'month'))!.d.text, 'She laughed')
    // Closing the page is enough.
    await field.fill('She laughed twice')
    await sheet(page).locator('.back').tap()
    await page.waitForTimeout(400)
    assert.equal((await kept(page, 'month'))!.d.text, 'She laughed twice')
  }))

  test('the page for the doctor has the daily averages', () => visit(phone, async (page) => {
    await open(page, 'doctor/report')
    await sheet(page).getByRole('table', { name: 'Daily average' }).waitFor()
  }))

  test('with twins, it shows whose day it is, and an entry that was moved says where it went', () => visit(phone, async (page) => {
    await open(page, 'days', 'twins')
    const whose = () => page.locator('.days .ofwhom label:has(:checked)').innerText().then((one) => one.split('\n')[0]!)
    const from = await whose()
    await page.locator('.days .entries button').first().tap()
    await page.waitForTimeout(400)
    await sheet(page).getByRole('radio', { checked: false }).first().dispatchEvent('click') // The sheet may still move, and the words lie over it.
    const words = (await sheet(page).getByText(/^Moved to \w+ · Saved$/).textContent())!
    await tap(page, 'Close')
    const to = await whose()
    assert.notEqual(to, from)
    assert.equal(words, `Moved to ${to} · Saved`)
  }))

  // "9 feeds, 17¾ oz by bottle" was read as a day of bottles with too little milk.
  test('the day’s numbers count every feed, and more about the day says how each was', () => visit(phone, async (page) => {
    await open(page, 'days/2026-12-21', 'twins')
    const said = async () => (await page.locator('.journal').innerText()).replaceAll('\u00a0', ' ').replace(/\s+/g, ' ')
    assert.match(await said(), /Feeds \d+ Diapers \d+ Sleep \d+ h \d+ min/)
    await page.getByRole('button', { name: 'More about this day' }).tap()
    assert.match(await said(), /[\d¼½¾]+ oz in \d bottles [\d hmin]+ in \d breastfeeds Longest sleep/)
  }))

  test('two bottles in the same minute are both there, and so is what the parents sent each other', () => visit(phone, async (page) => {
    await open(page, 'days')
    await page.evaluate(async () => {
      const { ash, clover } = window.demo as Demo
      const at = clover.now() - 70 * 60
      for (const one of [clover, ash]) await one.log({ kind: 'bottle', at, end: at, d: { ml: 88.7 } })
      await clover.log({ kind: 'heart', d: {} })
    })
    const line = (name: RegExp) => page.locator('.days .entries').getByRole('button', { name })
    await line(/Bottle, 3 oz 1:00 pm, Ash/).waitFor()
    await line(/Bottle, 3 oz 1:00 pm, Robin/).waitFor()
    await page.getByText('Feeds less than 30 min apart count as one').waitFor()
    await line(/Heart to Ash/).tap()
    await sheet(page).getByText('Heart sent to Ash').waitFor()
  }))

  test('an empty day says that nothing was logged on it, and has nothing to draw for the baby book', () => visit(phone, async (page) => {
    await open(page, 'days/2026-09-20')
    await page.locator('.days').getByText('Nothing logged on this day').waitFor()
    await page.getByRole('button', { name: 'More about this day' }).tap()
    assert.equal(await page.getByRole('button', { name: 'Add a drawing of this day to the baby book' }).count(), 0)
    await go(page, 'days/2026-12-20')
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: 'Add a drawing of this day to the baby book' }).waitFor()
  }))

  test('a day that’s picked while another one still comes in stays picked, and its month is in view', () => visit(phone, async (page) => {
    await open(page, 'days/2026-09-20')
    for (const [day, wait] of [['2026-12-20', 0], ['2026-10-04', 30], ['2026-12-18', 60], ['2026-09-21', 100], ['2026-12-19', 140]] as const) {
      await go(page, `days/${day}`)
      await page.waitForTimeout(wait)
    }
    await page.waitForTimeout(1200)
    assert.match(page.url(), /days\/2026-12-19$/)
    await page.getByRole('button', { name: /Choose a day/ }).tap()
    await page.waitForTimeout(600)
    const middle = await page.locator('.choose [aria-pressed=true]').first().evaluate((el) => { const { left, right } = el.getBoundingClientRect(); return (left + right) / 2 })
    assert.ok(middle > 0 && middle < phone.width, `the picked day is at ${middle}`)
  }))

  test('the search says what it leaves out, and what was deleted is at the end of each day', () => visit(phone, async (page) => {
    await open(page, 'search')
    const box = sheet(page).getByRole('searchbox', { name: 'Search' })
    await box.fill('formula')
    await sheet(page).getByText('To see feeds, diapers and sleep, close the search and choose a day.').waitFor()
    await box.fill('pediatrician')
    await sheet(page).getByRole('button', { name: /^Doctor’s visit.*Dec 4/ }).waitFor()
    await go(page, 'days')
    await page.getByRole('button', { name: 'Recently deleted' }).tap()
    await sheet(page).getByRole('heading', { name: 'Recently deleted' }).waitFor()
  }))

  test('the search finds letters, photos, hearts and handoffs by their words, but not what’s inside a letter that waits', () => visit(phone, async (page) => {
    await open(page, 'search')
    await page.evaluate(() => {
      const { ash, clover } = window.demo as Demo
      const [now, year] = [clover.now(), 365 * 86400]
      ash.log({ kind: 'turn', at: now - 7200, d: { text: 'The marmalade is in the fridge.' } })
      ash.log({ kind: 'heart', at: now - 8000, d: { text: 'Marmalade and coffee' } })
      ash.log({ kind: 'letter', at: now - 9000, d: { to: 'Wren', text: 'You love marmalade.', opens: now + year } }) // Folded, and by somebody else
      ash.log({ kind: 'letter', at: now - 9100, d: { to: 'Robin', text: 'More marmalade.', opens: now + year } }) // Still a surprise
      return clover.log({ kind: 'letter', at: now - 9200, d: { to: 'Wren', text: 'Your own marmalade.', opens: now + year } })
    })
    const lines = sheet(page).locator('.diary').getByRole('button')
    const line = (name: RegExp) => sheet(page).locator('.diary').getByRole('button', { name }).waitFor()
    await sheet(page).getByRole('searchbox', { name: 'Search' }).fill('marmalade')
    await line(/^Handoff from Ash The marmalade is in the fridge\. .*, not accepted$/)
    await line(/^Heart from Ash Marmalade and coffee /)
    await line(/^Letter to Wren Your own marmalade\. .*Robin, opens December 22, 2027$/)
    assert.equal(await lines.count(), 3)
    await sheet(page).getByRole('searchbox', { name: 'Search' }).fill('')
    await sheet(page).getByRole('combobox', { name: 'Show' }).selectOption('Letters')
    await line(/^Letter to Wren .*Ash, opens December 22, 2027$/)
    assert.equal(await sheet(page).getByText('marmalade').count(), 1) // Your own
    await sheet(page).locator('.diary li button').first().tap()
    await page.waitForFunction(() => /^#\/letter\//.test(location.hash))
  }))

  test('with a kind still chosen, no results says so, and one tap searches everything', () => visit(phone, async (page) => {
    await open(page, 'search')
    await sheet(page).getByRole('combobox', { name: 'Show' }).selectOption('Weight and length')
    await sheet(page).getByRole('searchbox', { name: 'Search' }).fill('bottle')
    await sheet(page).getByText('No results in “Weight and length”').waitFor()
    await tap(page, 'Search everything')
    await sheet(page).getByRole('button', { name: /When do we move up a bottle size/ }).waitFor()
    assert.equal(await sheet(page).getByRole('combobox', { name: 'Show' }).inputValue(), '')
    await sheet(page).getByRole('searchbox', { name: 'Search' }).fill('xyzzy')
    await sheet(page).locator('.none').getByText('No results', { exact: true }).waitFor()
    assert.equal(await sheet(page).getByRole('button', { name: 'Search everything' }).count(), 0)
  }))

  // Words that lead somewhere without a sign of it are found only by accident.
  test('a line of the search, a letter and the news on Family have the arrow of a row that opens something', () => visit(phone, async (page) => {
    await open(page, 'search')
    const leading = async (rows: string) => page.locator(rows).evaluateAll((all) => all.map((one) => !!one.querySelector('[data-icon=later]')))
    const lines = await leading('.diary li button:not(.same)')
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
    await sheet(page).getByText('Last visit: Dec 4').waitFor()
    await tap(page, 'Add visit results')
    await sheet(page).getByRole('textbox', { name: 'Notes' }).fill('Growing well.')
    await tap(page, 'Save visit')
    await sheet(page).locator('.passes').getByText(/^Doctor’s visit/).waitFor()
    await sheet(page).getByText('Last visit: Dec 22').waitFor()
    await tap(page, 'Undo')
    await sheet(page).getByText('Last visit: Dec 4').waitFor()
    await page.waitForTimeout(600)
    await tap(page, 'Show whole report')
    await sheet(page).getByText('Visit on Dec 4', { exact: true }).waitFor()
  }))

  test('Undo of a visit takes back what was measured there too, and Restore brings back both', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const weight = sheet(page).getByRole('button', { name: /^55 lb 0 oz/ })
    await tap(page, 'Add visit results')
    await sheet(page).getByRole('textbox', { name: 'Weight, lb' }).fill('55')
    await tap(page, 'Save visit')
    await tap(page, 'Undo')
    await sheet(page).getByText('Measurements deleted too').waitFor()
    await sheet(page).getByText('Last visit: Dec 4').waitFor()
    await page.waitForTimeout(600) // The second of two quick taps on one button isn't for the next one.
    await tap(page, 'Restore')
    await sheet(page).getByText('Last visit: Dec 22').waitFor()
    await tap(page, 'Show whole report')
    await weight.waitFor()
    await sheet(page).getByText('Visit on Dec 22', { exact: true }).waitFor()
  }))

  for (const [button, said, weights] of [
    ['Delete visit only', 'Measurements still saved: 10 lb 13 oz, 22.5 in, head 15.1 in', 1], ['Delete visit and measurements', 'Measurements deleted too', 0],
  ] as const) test(`${button} does that to an older one, and the receipt says so`, () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const last = sheet(page).getByRole('button', { name: /^Last visit/ })
    await last.tap()
    await sheet(page).getByRole('button', { name: new RegExp(`^${button}`) }).tap()
    await sheet(page).getByText(said).waitFor()
    assert.equal(await last.count(), 0)
    assert.equal(await page.evaluate(() => [...(window.demo as Demo).clover.entries.value.values()].filter(({ entry }) => entry.kind === 'growth' && entry.d.visit).length), weights)
  }))

  test('saving today’s visit keeps the appointment that’s still to come, and emptying the field removes it', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const appointment = sheet(page).getByRole('button', { name: /^Next visit Thursday, February 4/ })
    await appointment.waitFor()
    await tap(page, 'Add visit results')
    assert.equal(await sheet(page).getByLabel('Next visit').inputValue(), '2027-02-04')
    assert.ok(await sheet(page).getByRole('button', { name: 'Save visit' }).isDisabled()) // So far it only says what was there.
    await sheet(page).getByRole('textbox', { name: 'Weight, lb' }).fill('9')
    await tap(page, 'Save visit')
    await sheet(page).getByText('Last visit: Dec 22').waitFor()
    await appointment.waitFor()
    await tap(page, 'Add visit results')
    await sheet(page).getByLabel('Next visit').fill('')
    await tap(page, 'Save visit')
    await appointment.waitFor({ state: 'detached' })
  }))

  test('a fever from the day of the visit is still on the page once the visit is saved, and an empty page says since when', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const log = (hours: number) => page.evaluate((hours) => {
      const { clover } = window.demo as Demo
      return clover.log({ kind: 'temperature', at: clover.now() - hours * 3600, d: { value: 100.9, unit: 'F', how: 'rectal' } })
    }, hours)
    const remove = (kinds: readonly string[]) => page.evaluate(async (kinds) => {
      const { clover } = window.demo as Demo
      for (const { entry } of [...clover.entries.value.values()]) if (kinds.includes(entry.kind) && !entry.removed) await clover.remove(entry.id)
    }, kinds)
    await remove(['medicine', 'temperature', 'custom'])
    await log(4)
    await tap(page, 'Add visit results')
    await sheet(page).getByRole('textbox', { name: 'Weight, lb' }).fill('9')
    await tap(page, 'Save visit')
    await page.waitForTimeout(600)
    await tap(page, 'Show whole report')
    await sheet(page).getByText('Visit on Dec 22', { exact: true }).waitFor()
    await sheet(page).getByRole('button', { name: /^100\.9/ }).waitFor()
    // Only from the days before
    await remove(['temperature'])
    await sheet(page).getByText('No medicine or temperature logged since the visit on Dec 22', { exact: true }).waitFor()
    await log(50)
    await sheet(page).getByText('No medicine or temperature logged since the visit on Dec 22. “7 days ago” shows earlier entries.').waitFor()
    await sheet(page).getByText('7 days ago', { exact: true }).tap()
    await sheet(page).getByRole('button', { name: /^100\.9/ }).waitFor()
  }))

  test('nothing on the page after a visit moves when a number is tapped, so every digit lands where it was meant to', () => visit(phone, async (page) => {
    await open(page, 'doctor/after')
    await page.waitForFunction(() => document.getAnimations().every((one) => one.playState !== 'running')) // It slides in.
    const all = await sheet(page).locator('button, textarea, input').elementHandles()
    const spots = () => page.evaluate((all) => all.map((one) => (one.isConnected ? (one as Element).getBoundingClientRect().top : undefined)), all)
    const before = await spots()
    const field = (name: string) => sheet(page).getByRole('textbox', { name })
    for (const [name, value] of [['Weight, oz', '4'], ['Length, in', '2'], ['Weight, lb', '1']] as const) {
      await field(name).fill(value)
      assert.ok((await spots()).every((top, i) => top === undefined || Math.abs(top - before[i]!) < 2), name)
    }
    for (const [name, value] of [['Weight, lb', '1'], ['Weight, oz', '4'], ['Length, in', '2']] as const) assert.equal(await field(name).inputValue(), value)
  }))

  test('with twins each keeps what was typed for them, and one tap saves both visits', () => visit(phone, async (page) => {
    await open(page, 'doctor/after', 'twins')
    const turn = (name: string) => sheet(page).locator('.ofwhom label', { hasText: name }).tap()
    const pounds = (n: number) => sheet(page).getByRole('textbox', { name: 'Weight, lb' }).inputValue().then((is) => assert.equal(is, n ? String(n) : ''))
    await turn('Wren')
    await sheet(page).getByRole('textbox', { name: 'Weight, lb' }).fill('9')
    await sheet(page).getByRole('textbox', { name: 'Notes' }).fill('Growing well.')
    await turn('Lark')
    await pounds(0)
    assert.equal(await sheet(page).getByRole('textbox', { name: 'Notes' }).inputValue(), '')
    await sheet(page).getByRole('button', { name: 'Save visit for Wren' }).waitFor()
    await sheet(page).getByRole('textbox', { name: 'Weight, lb' }).fill('8')
    await turn('Wren')
    await pounds(9)
    await tap(page, 'Save visits for Wren and Lark')
    await page.waitForFunction(() => (window.demo as Demo).home.versions.filter((one) => one.kind === 'growth').at(-1)?.d.visit !== undefined)
    await page.waitForTimeout(400)
    const saved = await page.evaluate(() => {
      const { versions } = (window.demo as Demo).home
      const of = (kind: string) => versions.filter((one) => one.kind === kind).slice(-2) as unknown as { child?: number[]; id: string; d: { said?: string; grams?: number; visit?: string } }[]
      return { visits: of('visit'), sizes: of('growth') }
    })
    const own = saved.visits.map((one) => ({ child: one.child ?? [1], said: one.d.said, grams: Math.round(saved.sizes.find(({ d }) => d.visit === one.id)!.d.grams!) }))
    assert.deepEqual(own.sort((a, b) => a.child[0]! - b.child[0]!), [{ child: [1], said: 'Growing well.', grams: 4082 }, { child: [2], said: undefined, grams: 3629 }])
  }))

  test('a footnote leads to the entries it’s about, and what was put right leaves the list', () => visit(phone, async (page) => {
    await open(page, 'doctor/report')
    const note = (count: number) => sheet(page).getByRole('button', { name: `${count} diapers weren’t marked wet or dirty` })
    const rows = sheet(page).locator('.rows button')
    const mine = rows.filter({ hasText: 'Dec 21, 8:10 am' })
    await note(4).waitFor()
    await page.evaluate(() => { const { clover } = window.demo as Demo; return clover.log({ kind: 'diaper', at: clover.now() - 30 * 3600, d: {} }) })
    await note(5).tap()
    await sheet(page).getByRole('heading', { name: 'Not marked wet or dirty' }).waitFor()
    await mine.waitFor()
    assert.equal(await rows.count(), 5)
    await mine.tap()
    await sheet(page).getByText('Wet', { exact: true }).tap()
    await tap(page, 'Save changes')
    await page.waitForTimeout(400)
    await sheet(page).getByRole('heading', { name: 'Not marked wet or dirty' }).waitFor()
    assert.deepEqual([await rows.count(), await mine.count()], [4, 0])
  }))

  test('every weight has a way to it: the page for the doctor leads to Growth', () => visit(phone, async (page) => {
    await open(page, 'doctor/report')
    await sheet(page).getByRole('button', { name: /^Growth/ }).tap()
    await sheet(page).getByRole('heading', { name: 'Growth' }).waitFor()
    await tap(page, 'Show graph')
    await sheet(page).locator('.graph').waitFor()
  }))

  // An address opens its page over Today, so this goes by the tab: the ground below the Book has a colour of its own.
  for (const time of ['2026-12-22T14:10', '2026-12-22T20:40', '2026-12-23T02:40']) {
    test(`what was just saved can be read above the baby book, at ${time.slice(11)}`, { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
      page.setDefaultTimeout(5000 * patience)
      await page.goto(`${demo}?at=${time}&state=usual#/book`)
      await page.getByRole('button', { name: 'Add to baby book' }).tap()
      await tap(page, 'Milestone')
      await tap(page, 'First laugh')
      await tap(page, /^Save/)
      await page.locator('.passes').getByText('First laugh').waitFor()
      await page.evaluate(() => { const now = performance.now(); performance.now = () => now }) // So that it stays until it's measured
      await sheet(page).getByText('Added by Robin').waitFor()
      await tap(page, 'Close')
      await page.locator('.passes').last().getByRole('button', { name: 'Undo' }).tap({ trial: true }) // Nothing lies over it.
      assert.deepEqual(await faint(page, '.passes'), [])
    }))
  }

  test('a page that changed something says so when it has closed, and Undo takes back only that', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const visits = async () => (await kept(page, 'visit'))!.d.said
    const before = await visits()
    await sheet(page).getByRole('button', { name: /^Last visit/ }).last().tap()
    await sheet(page).getByRole('textbox', { name: 'Notes' }).fill('Growing well. Back in February.')
    await tap(page, 'Save visit')
    await sheet(page).getByText('Doctor’s visit changed').waitFor()
    assert.equal(await visits(), 'Growing well. Back in February.')
    await tap(page, 'Undo')
    await sheet(page).getByText('Doctor’s visit changed').waitFor({ state: 'detached' })
    assert.equal(await visits(), before)
  }))

  test('a weight goes from the report into the report, without a visit', () => visit(phone, async (page) => {
    await open(page, 'doctor/report')
    await sheet(page).getByRole('button', { name: /^Growth/ }).tap()
    await page.waitForTimeout(600)
    await tap(page, 'Add weight and length')
    for (const digit of ['1', '2', '3']) await tap(page, digit)
    await sheet(page).getByRole('button', { name: /^Save/ }).tap()
    await sheet(page).locator('.passes').getByText('12 lb 3 oz').waitFor()
    await page.waitForTimeout(600)
    await page.goBack()
    await sheet(page).getByRole('button', { name: /12 lb 3 oz.*Dec 22/ }).waitFor()
    assert.equal((await kept(page, 'visit'))!.at < Date.parse('2026-12-20T00:00Z') / 1000, true)
  }))

  test('Today leads to the first screen, also from a day that the search found', () => visit(phone, async (page) => {
    page.setDefaultTimeout(5000)
    await page.goto(`${demo}?at=2026-12-22T14:10&state=usual`)
    await page.waitForSelector('.front')
    const tab = (name: string) => page.locator('.tabs').getByRole('button', { name }).tap()
    const at = () => page.evaluate(() => location.hash)
    await tab('Journal')
    await page.getByRole('button', { name: 'Search' }).first().tap()
    await sheet(page).getByRole('button', { name: /Up twice after 3 am/ }).tap()
    await page.waitForFunction(() => location.hash === '#/days/2026-12-18')
    await page.waitForTimeout(600)
    await tab('Today')
    await page.waitForTimeout(600)
    assert.match(await at(), /^(#\/)?$/)
    assert.equal(await page.locator('dialog[open]').count(), 0)
    // The phone's own way back still leads through the search.
    await tab('Journal')
    await page.getByRole('button', { name: 'Search' }).first().tap()
    await sheet(page).getByRole('button', { name: /Up twice after 3 am/ }).tap()
    await page.waitForTimeout(600)
    await page.goBack()
    await page.waitForTimeout(600)
    assert.equal(await at(), '#/search')
  }))
  test('a child with fewer days opens, also after the other one’s first days were in view', () => visit(phone, async (page) => {
    await open(page, 'days', 'siblings')
    await page.locator('.days .ofwhom label', { hasText: 'Wren' }).tap()
    for (let i = 0; i < 3; i++) {
      await go(page, `days/2026-${['11-20', '10-20', '10-05'][i]}`)
      await page.waitForTimeout(600)
    }
    for (const name of ['Today', 'Journal']) {
      await page.locator('.tabs').getByRole('button', { name }).tap()
      await page.waitForTimeout(600)
    }
    await page.waitForFunction(() => /December 22/.test(document.querySelector('.days')?.textContent ?? ''))
  }))
  test('no average of the milk is said while an amount is missing', () => visit(phone, async (page) => {
    await open(page, 'days', 'bottle')
    await page.getByRole('button', { name: 'More about today' }).tap()
    await page.getByText(/^Average per day, last 7 days: .* by bottle$/).waitFor()
    await page.evaluate(async () => {
      const { clover } = window.demo as Demo
      const one = [...clover.entries.value.values()].map(({ entry }) => entry).filter(({ kind }) => kind === 'bottle').sort((a, b) => b.at - a.at)[8]!
      await clover.edit(one.id, { d: { ml: null } })
    })
    await page.getByText(/^Average per day, last 7 days: [\d.]+\sfeeds$/).waitFor()
  }))
  test('the search has each entry under its own date, also after midnight', () => visit(phone, async (page) => {
    await open(page, 'days')
    await page.evaluate(async () => {
      const { clover } = window.demo as Demo
      const night = Date.parse('2026-12-20T08:00Z') / 1000 // 2 am at home
      await clover.log({ kind: 'note', at: night, note: 'Blue hat', d: {} })
      await clover.log({ kind: 'medicine', at: night - 9000, d: { name: 'Blue drops' } })
    })
    await page.getByRole('button', { name: 'Search' }).first().tap()
    await sheet(page).getByRole('searchbox').or(sheet(page).getByRole('textbox')).first().fill('blue')
    await sheet(page).getByText('drops').first().waitFor()
    const dates = await sheet(page).locator('.diary small').allInnerTexts()
    assert.deepEqual(dates.slice(0, 2).map((one) => one.slice(0, 3)), ['Sun', 'Sat'])
  }))
  test('a day has no frame after one of its entries was opened', () => visit(phone, async (page) => {
    await open(page, 'days')
    await page.locator('.days .journal li button').first().tap()
    await tap(page, 'Close')
    await page.waitForTimeout(500)
    assert.equal(await page.locator('.days .journal').evaluate((one) => getComputedStyle(one).outlineStyle), 'none')
  }))
  test('a heart counts as read once it was shown, and not behind a letter', () => visit(phone, async (page) => {
    await open(page, 'more')
    await page.evaluate(async () => {
      const { ash, clover } = window.demo as Demo
      await ash.log({ kind: 'letter', d: { text: 'Dear Robin', to: 'Robin', opens: clover.now() - 60 } })
      await ash.log({ kind: 'heart', d: { text: 'Proud of you' } })
    })
    await go(page, 'us')
    await sheet(page).getByText('Letter from Ash').waitFor()
    await page.waitForTimeout(500)
    const { gone } = await page.evaluate(() => JSON.parse(localStorage.getItem('clover.told') ?? '{}') as { gone?: string[] })
    assert.deepEqual((gone ?? []).filter((one) => one.startsWith('heart:')), [])
  }))
  test('the message of a sent heart can be taken out', () => visit(phone, async (page) => {
    await open(page, 'heart')
    await sheet(page).getByRole('textbox').fill('Miss you')
    await tap(page, 'Send heart and message')
    await sheet(page).getByText('Message sent to Ash').waitFor()
    await sheet(page).getByRole('textbox').fill('')
    await sheet(page).getByText('The message isn’t removed yet').waitFor()
    await tap(page, 'Remove message')
    await sheet(page).getByText('Heart sent to Ash').waitFor()
    assert.equal((await kept(page, 'heart'))!.d.text, undefined)
  }))
  test('a letter to Ash stays Ash’s while they have no phone here', () => visit(phone, async (page) => {
    await open(page, 'more')
    const id = await page.evaluate(async () => {
      const { clover, home } = window.demo as Demo
      const { places } = home.phones
      places.splice(0, places.length, ...places.filter(({ person }) => person !== 2))
      const done = await clover.log({ kind: 'letter', at: clover.now() - 86400, d: { text: 'Happy birthday', to: 'Ash', opens: clover.now() - 3600 } })
      return done.ok ? done.id : ''
    })
    await go(page, 'us')
    await sheet(page).getByRole('button', { name: /^Write a letter/ }).first().waitFor() // It knows that Ash has none.
    await go(page, `letter/${id}`)
    await sheet(page).getByRole('button', { name: 'Edit letter' }).waitFor()
    assert.equal(await sheet(page).getByRole('button', { name: 'Open letter' }).count(), 0)
  }))
  test('last night has its sleep in the picture', () => visit(phone, async (page) => {
    await open(page, 'away/1797912000')
    await sheet(page).getByRole('heading', { name: 'Last night' }).waitFor()
    assert.ok(await sheet(page).locator('.passed .slept').count() > 1) // One is in the key.
  }))
  test('a caption waits for the day of the child it was typed for', () => visit(phone, async (page) => {
    await open(page, 'days', 'twins')
    const turn = (name: string) => page.locator('.days .ofwhom label', { hasText: name }).tap()
    await turn('Wren')
    await go(page, 'keep/2026-12-20')
    await sheet(page).getByRole('textbox').fill('Wren rolled over')
    await go(page, 'days')
    await turn('Lark')
    await go(page, 'keep/2026-12-20')
    assert.equal(await sheet(page).getByRole('textbox').inputValue(), '')
  }))
  test('each twin’s printed book has their own birth weight', () => visit(phone, async (page) => {
    await open(page, 'book', 'twins')
    for (const [name, weight] of [['Lark', '6 lb 15 oz'], ['Wren', '7 lb 6 oz']] as const) {
      await page.locator('.book .ofwhom label', { hasText: name }).tap()
      await go(page, 'printed')
      await page.locator('.bound .filled p', { hasText: weight }).first().waitFor({ state: 'attached' })
      await go(page, 'book')
    }
  }))
})
