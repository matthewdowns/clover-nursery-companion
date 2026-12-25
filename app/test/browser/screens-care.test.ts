// What the health sheets promise, tried by hand on the demo page
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { Entry, EntrySet, Kind } from '../../src/core/types.ts'
import { demo, visit } from './demo.ts'

const phone = { width: 390, height: 844 } as const
async function open(page: Page, address: string, state: State = 'usual') {
  page.setDefaultTimeout(5000)
  await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
  await page.evaluate(() => (window.demo as Demo).ready)
  await go(page, address)
}
async function go(page: Page, address: string) {
  await page.evaluate((to) => { location.hash = `#/${to}` }, address)
  await page.waitForTimeout(300)
}
const sheet = (page: Page) => page.locator('dialog[open]').last()
// The newest entry of a kind, and the day it's from at home
const newest = (page: Page, kind: Kind) => page.evaluate((kind) => {
  const all = [...(window.demo as Demo).clover.entries.value.values()].map((one) => one.entry)
  const { id, at } = all.filter((one) => one.kind === kind && !one.removed).sort((a, b) => b.at - a.at)[0]!
  return { id, day: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(at * 1000) }
}, kind)

// The other parent puts something right in an entry while its page is open here.
const ashEdits = (page: Page, id: string, set: EntrySet) => page.evaluate(async ({ id, set }) => {
  const { ash, clover } = window.demo as Demo
  await ash.change({ op: 'edit', id, base: clover.entries.value.get(id)!.entry.rev, set })
}, { id, set })
const entryOf = (page: Page, id: string) => page.evaluate((id) => (window.demo as Demo).clover.entries.value.get(id)!, id)

describe('Health', { concurrency: 4 }, () => {
  test('Save on a page changes what was changed there, and leaves what the other parent put right meanwhile', () => visit(phone, async (page) => {
    await open(page, '')
    const typing = async (field: string, words: string) => {
      await sheet(page).getByLabel(field).fill(words)
      await page.waitForTimeout(100)
    }
    const pages: [Kind, string, EntrySet, () => Promise<void>, object][] = [
      ['temperature', 'temperature', { d: { value: 38.2, unit: 'C' } }, () => sheet(page).getByText('Forehead').tap(), { value: 38.2, unit: 'C', how: 'forehead' }],
      ['medicine', 'medicine', { d: { amount: '3', unit: 'ml' } }, () => typing('Medicine name', 'Vitamin D drops'), { amount: '3', unit: 'ml', name: 'Vitamin D drops' }],
      ['growth', 'growth', { d: { percentile: '40th' } }, async () => { const more = sheet(page).getByRole('button', { name: 'Add details' }); if (await more.getAttribute('aria-expanded') !== 'true') await more.tap(); await sheet(page).getByText('At the doctor').tap() }, { percentile: '40th', where: 'visit' }],
      ['visit', 'doctor', { d: { with: 'Dr. Lind' } }, () => typing('Notes', 'All is well'), { with: 'Dr. Lind', said: 'All is well' }],
      ['first', 'first', { note: 'In the bath' }, async () => { await sheet(page).getByRole('button', { name: 'Edit' }).tap(); await typing('Title', 'First laugh') }, { title: 'First laugh' }],
    ]
    for (const [kind, address, theirs, mine, d] of pages) {
      await page.evaluate((kind) => (window.demo as Demo).clover.loadKinds(kind), kind)
      const { id } = await newest(page, kind)
      await go(page, `${address}/${id}`)
      const early = kind === 'first' ? mine() : undefined // Its fields come with a tap.
      await early
      const { at } = (await entryOf(page, id)).entry
      await ashEdits(page, id, theirs)
      if (!early) await mine()
      await sheet(page).getByRole('button', { name: /^Save/ }).tap()
      await page.waitForTimeout(400)
      const { entry, save } = await entryOf(page, id)
      assert.equal(save, 'saved', kind)
      assert.deepEqual({ ...entry.d, ...d }, entry.d, kind)
      assert.equal(entry.at, at, kind)
      if (theirs.note) assert.equal(entry.note, theirs.note)
    }
    // The same field, changed by both: Robin is asked, as for any other entry.
    const { id } = await newest(page, 'temperature')
    await go(page, `temperature/${id}`)
    await ashEdits(page, id, { d: { how: 'ear' } })
    await sheet(page).getByText('Mouth (oral)').tap()
    await sheet(page).getByRole('button', { name: /^Save/ }).tap()
    await page.waitForTimeout(400)
    const { entry, held } = await entryOf(page, id)
    assert.deepEqual([(entry as Entry<'temperature'>).d.how, held?.held?.why], ['ear', 'conflict'])

    // A field that somebody only tapped holds no words of theirs.
    const note = await newest(page, 'note')
    await go(page, `entry/${note.id}`)
    await sheet(page).getByLabel('Note').focus()
    await ashEdits(page, note.id, { note: 'Out of wipes' })
    await sheet(page).getByLabel('Note').blur()
    await page.waitForTimeout(300)
    assert.equal(await sheet(page).getByLabel('Note').inputValue(), 'Out of wipes')
    assert.equal((await entryOf(page, note.id)).entry.note, 'Out of wipes')
  }))

  test('an older visit can move to today, and what was measured there goes along', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const { id, day } = await newest(page, 'visit')
    assert.equal(day, '2026-12-04')
    await go(page, `doctor/${id}`)
    await sheet(page).getByText('Today', { exact: true }).tap()
    await sheet(page).getByRole('button', { name: 'Save visit' }).tap()
    await page.waitForTimeout(500)
    assert.deepEqual([(await newest(page, 'visit')).day, (await newest(page, 'growth')).day], ['2026-12-22', '2026-12-22'])
  }))

  test('a question says what a tap on it does, leaves the list once it’s asked, and can come back', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const [all, words] = [sheet(page).getByRole('checkbox'), 'When do we move up a bottle size?']
    const one = all.filter({ hasText: words })
    const is = async (asked: boolean) => assert.equal(await one.getAttribute('aria-checked'), String(asked))
    await sheet(page).getByRole('heading', { name: 'Questions to ask' }).waitFor()
    const before = await all.count()
    await is(false)
    await one.tap()
    await one.getByText('Asked. Tap again to put it back.').waitFor()
    await is(true)
    await one.tap()
    await one.getByText('Asked.').waitFor({ state: 'detached' })
    await is(false)

    // Closing the page takes it off the list. Days still has it, and says that it was asked.
    await one.tap()
    await one.getByText('Asked.').waitFor()
    await go(page, 'days')
    await go(page, 'doctor')
    assert.deepEqual([await all.count(), await one.count()], [before - 1, 0])
    await go(page, 'days')
    await page.waitForTimeout(400)
    await page.getByRole('button', { name: 'Search' }).first().tap()
    await sheet(page).getByRole('button', { name: `Asked the doctor: ${words}` }).waitFor()
    const id = await page.evaluate((words) => [...(window.demo as Demo).clover.entries.value.values()].find((each) => each.entry.note?.endsWith(words))!.entry.id, words)
    await go(page, `entry/${id}`)
    await sheet(page).getByRole('switch', { name: 'Question for the doctor' }).tap()
    await sheet(page).getByRole('button', { name: 'Save changes' }).tap()
    await page.waitForTimeout(400)
    await go(page, 'doctor')
    await is(false)
    assert.equal(await one.innerText(), words) // As it was before it was asked
  }))

  test('a row that stands for several doses opens all of them, each with its day', () => visit(phone, async (page) => {
    await open(page, 'doctor/report')
    const row = sheet(page).getByRole('button', { name: /^Vitamin D, 400 IU/ })
    assert.match(await row.innerText(), /14 times, Dec 9 to Dec 22/)
    await row.tap()
    await sheet(page).getByRole('heading', { name: 'Vitamin D, 400 IU' }).waitFor()
    const doses = sheet(page).locator('.rows').getByRole('button')
    assert.equal(await doses.count(), 14)
    // The rest of them stay when the one that the page was opened with is deleted.
    await doses.first().tap()
    await sheet(page).getByRole('button', { name: 'Delete' }).tap()
    await sheet(page).getByRole('heading', { name: 'Vitamin D, 400 IU' }).waitFor()
    await page.waitForTimeout(500)
    assert.equal(await doses.count(), 13)
  }))

  // Clover never names the first child, and what came without a name stood on every child's page.
  test('with twins, a question stands only on the page of whoever it’s about', () => visit(phone, async (page) => {
    await open(page, 'doctor', 'twins')
    const question = sheet(page).getByRole('checkbox', { name: 'Is the rash on her arm okay?' })
    const turnTo = (name: string) => sheet(page).getByRole('radio', { name }).locator('xpath=..').tap()
    await turnTo('Wren')
    await sheet(page).getByRole('button', { name: 'Add question' }).tap()
    await sheet(page).getByLabel('New question').fill('Is the rash on her arm okay?')
    await sheet(page).getByRole('button', { name: 'Save question' }).tap()
    await question.waitFor()
    await sheet(page).getByRole('checkbox', { name: 'When do we move up a bottle size? About Wren and Lark' }).waitFor()
    await turnTo('Lark')
    await sheet(page).getByRole('checkbox', { name: 'When do we move up a bottle size? About Wren and Lark' }).waitFor()
    assert.equal(await question.count(), 0)
    await turnTo('Wren')
    await question.waitFor()
  }))

  test(`when a weight is from needs no scrolling on a small phone`, () => visit({ width: 390, height: 664 }, async (page) => {
    await open(page, 'growth/new')
    assert.equal(await sheet(page).getByText('Yesterday', { exact: true }).evaluate((el) => el.getBoundingClientRect().bottom < document.querySelector('dialog[open] .foot')!.getBoundingClientRect().top), true)
  }))

  test(`no phone number breaks in two`, () => visit(phone, async (page) => {
    for (const address of ['medicine', 'hard']) {
      await open(page, address)
      const broken = await sheet(page).locator('.call small').evaluateAll((all) => all.flatMap((one) =>
        one.getBoundingClientRect().height > (parseFloat(getComputedStyle(one).lineHeight) + 0.5) * one.textContent!.split('\n').length ? one.textContent! : []))
      assert.deepEqual(broken, [])
    }
  }))

  // Whoever is alone with the child finds it too, with the family's numbers, and nothing there that only a parent can do.
  test('Save with nothing changed closes the page and says so', () => visit(phone, async (page) => {
    await open(page, '')
    for (const kind of ['medicine', 'temperature', 'growth', 'visit'] as const) {
      await page.evaluate((kind) => (window.demo as Demo).clover.loadKinds(kind), kind)
      const address = kind === 'visit' ? 'doctor' : kind
      await go(page, `${address}/${(await newest(page, kind)).id}`)
      await sheet(page).getByRole('button', { name: /^Save/ }).tap()
      await page.getByText('No changes', { exact: true }).first().waitFor()
      await page.locator('dialog[open]').waitFor({ state: 'detached' })
    }
  }))
  test('after their time, a helper can still read the notes and when to call the doctor, for a day', () => visit(phone, async (page) => {
    await open(page, '', 'helper')
    const later = (hours: number) => page.evaluate((s) => (window.demo as Demo).move(s), hours * 3600)
    await later(3.4)
    await page.getByText('After that, these notes, the phone numbers and “When to call the doctor” stay on this phone for 24\u00a0hours.').waitFor()
    await later(1)
    await page.getByText(/^Your access to Clover ended at \d+:00/).waitFor()
    await page.getByRole('button', { name: 'Notes from Robin and Ash' }).tap()
    await sheet(page).getByText(/^About 4 oz every 3 hours/).waitFor()
    await sheet(page).getByRole('button', { name: /^Back/ }).tap()
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: /^When to call the doctor/ }).tap()
    await sheet(page).getByText('Call 911 for any of these:').waitFor()
    assert.equal(await sheet(page).getByRole('link', { name: 'Call Robin' }).getAttribute('href'), 'tel:3125550118')
    // A day later, all of it is gone.
    await later(24)
    await page.locator('dialog[open]').waitFor({ state: 'detached' })
    assert.equal(await page.getByRole('button', { name: /^(Notes from|When to call)/ }).count(), 0)
    assert.equal(await page.getByRole('link', { name: /^Call/ }).count(), 0)
  }))
  test('a helper has the page that says when to call the doctor', () => visit(phone, async (page) => {
    await open(page, '', 'helper')
    await page.getByRole('button', { name: /^When to call the doctor/ }).tap()
    await sheet(page).getByText('Call 911 for any of these:').waitFor()
    assert.equal(await sheet(page).getByRole('link', { name: 'Call 911' }).getAttribute('href'), 'tel:911')
    assert.equal(await sheet(page).getByRole('link', { name: /^Call Wren’s doctor/ }).count(), 1)
    assert.equal(await sheet(page).getByRole('button', { name: /^(Add|US|UK)/ }).count(), 0)
  }))

  test('where the ages differ, each card says whose it is, and the youngest comes first', () => visit(phone, async (page) => {
    await open(page, 'signs', 'siblings')
    assert.deepEqual(await sheet(page).locator('.health h3').allInnerTexts(), ['Lark', 'Lark', 'Lark', 'Wren'])
    await open(page, 'signs', 'twins')
    assert.equal(await sheet(page).locator('.health h3').count(), 0)
  }))

  test('a baby born early has a corrected age for the doctor, on the screen as on paper', () => visit(phone, async (page) => {
    await open(page, 'doctor', 'tube')
    const age = /11 weeks \(6 weeks corrected\)/
    await page.locator('body > .printed').getByText(age).waitFor({ state: 'attached' })
    await go(page, 'doctor/report')
    await sheet(page).getByText(age).waitFor()
  }))

  test('a length without its point says how far a length goes', () => visit(phone, async (page) => {
    await open(page, 'growth/new')
    await sheet(page).getByRole('button', { name: /^Length/ }).tap()
    for (const digit of '225') await sheet(page).getByRole('button', { name: digit, exact: true }).tap()
    await sheet(page).getByText('Up to 78.7 in').waitFor()
    assert.ok(await sheet(page).getByRole('button', { name: 'Save' }).isDisabled())
  }))

  test('beside a reaction to food stands the doctor’s number too, whatever is typed', () => visit(phone, async (page) => {
    await open(page, '')
    const id = await page.evaluate(() => {
      const { ash, clover } = window.demo as Demo
      return ash.log({ kind: 'solids', at: clover.now() - 60, d: { foods: 'Pear', reaction: 'Red cheeks' } })
    })
    await go(page, `entry/${id}`)
    for (const name of [/^Call 911/, /^Call Wren’s doctor/]) await sheet(page).getByRole('link', { name }).waitFor()
  }))
  test('Undo of a visit that moved to another day takes its weight along', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const before = [await newest(page, 'visit'), await newest(page, 'growth')]
    const times = () => page.evaluate(([visit, growth]) => [visit, growth].map((id) => (window.demo as Demo).clover.entries.value.get(id!)!.entry.at), [before[0]!.id, visitsWeight])
    const visitsWeight = await page.evaluate((id) => [...(window.demo as Demo).clover.entries.value.values()].find(({ entry }) => entry.kind === 'growth' && entry.d.visit === id)!.entry.id, before[0]!.id)
    const were = await times()
    await go(page, `doctor/${before[0]!.id}`)
    await sheet(page).getByText('Today', { exact: true }).tap()
    await sheet(page).getByRole('button', { name: 'Save visit' }).tap()
    await page.waitForTimeout(700)
    assert.ok((await times()).every((at, i) => at > were[i]!))
    await go(page, '')
    await page.locator('.messages').getByRole('button', { name: 'Undo' }).tap()
    await page.waitForTimeout(700)
    assert.deepEqual(await times(), were)
  }))
  test('a question that’s being typed stays when the other parent adds one, and an asked one is only on its own page', () => visit(phone, async (page) => {
    await open(page, 'doctor', 'twins')
    const turnTo = (name: string) => sheet(page).getByRole('radio', { name }).locator('xpath=..').tap()
    await turnTo('Wren')
    const own = sheet(page).getByRole('checkbox', { name: /Is the rash on Wren’s cheek/ })
    if (!(await own.count())) await page.evaluate(() => (window.demo as Demo).clover.log({ kind: 'note', note: 'Is the rash on Wren’s cheek eczema?', child: [1], d: { question: true } }))
    await own.tap()
    await own.getByText('Asked.').waitFor()
    await turnTo('Lark')
    await page.waitForTimeout(300)
    assert.equal(await own.count(), 0)
    await sheet(page).getByRole('button', { name: 'Add question' }).tap()
    const field = sheet(page).getByLabel('New question')
    await field.fill('Is the rash on his ch')
    await page.evaluate(() => (window.demo as Demo).ash.log({ kind: 'note', note: 'Shots next time?', child: [2], d: { question: true } }))
    await sheet(page).getByRole('checkbox', { name: /Shots next time/ }).waitFor()
    assert.equal(await field.inputValue(), 'Is the rash on his ch')
  }))
  test('a dose says who logged it, and can be somebody else’s', () => visit(phone, async (page) => {
    await open(page, '')
    const id = await page.evaluate(() => (window.demo as Demo).ash.log({ kind: 'medicine', d: { name: 'Tylenol', amount: '1.25', unit: 'mL' } }))
    await page.waitForFunction((id) => (window.demo as Demo).clover.entries.value.has(id), id)
    await go(page, `medicine/${id}`)
    await sheet(page).getByRole('button', { name: 'Add details' }).tap()
    const who = (name: string) => sheet(page).getByRole('radio', { name })
    assert.ok(await who('Ash').isChecked())
    await who('Robin').locator('xpath=..').tap()
    await sheet(page).getByRole('button', { name: /^Save/ }).tap()
    await page.waitForTimeout(500)
    const { d } = await page.evaluate((id) => (window.demo as Demo).clover.entries.value.get(id)!.entry, id)
    assert.deepEqual(d, { name: 'Tylenol', amount: '1.25', unit: 'mL', givenBy: 1 })
  }))
  test('a weight asks for its percentile once there is a number, and each twin has their own day of birth', () => visit(phone, async (page) => {
    await open(page, 'growth/new', 'twins')
    const percentile = sheet(page).getByRole('textbox', { name: /percentile/i })
    await sheet(page).getByRole('button', { name: 'Add details' }).tap()
    await sheet(page).getByText('At the doctor', { exact: true }).tap()
    assert.equal(await percentile.count(), 0)
    await sheet(page).getByRole('button', { name: '9', exact: true }).tap()
    await sheet(page).getByRole('textbox', { name: /^Weight percentile/ }).waitFor()
    // Lark's weight from that day was never logged.
    await page.evaluate(async () => {
      const { clover } = window.demo as Demo
      const first = [...clover.entries.value.values()].map(({ entry }) => entry).filter((one) => one.kind === 'growth' && one.child?.includes(2)).sort((a, b) => a.at - b.at)[0]!
      await clover.remove(first.id)
    })
    for (const [name, count] of [['Lark', 1], ['Wren', 0]] as const) {
      await sheet(page).getByRole('radio', { name }).locator('xpath=..').tap()
      await page.waitForTimeout(300)
      assert.equal(await sheet(page).getByText('At birth', { exact: true }).count(), count, name)
    }
  }))
  test('yesterday is yesterday in the first hour after a day that was an hour short', () => visit(phone, async (page) => {
    await page.goto(`${demo}?at=2027-03-15T00:30#/growth/new`)
    await sheet(page).getByText('Yesterday', { exact: true }).tap()
    await sheet(page).getByRole('button', { name: '9', exact: true }).tap()
    await sheet(page).getByRole('button', { name: /^Save/ }).tap()
    await page.waitForTimeout(500)
    assert.equal((await newest(page, 'growth')).day, '2027-03-14')
  }))
  test('a dose that a helper’s phone only hears of opens nothing', () => visit(phone, async (page) => {
    await open(page, '', 'helper')
    await page.evaluate(() => (window.demo as Demo).ash.log({ kind: 'medicine', d: { name: 'Tylenol', amount: '1.25 mL' } }))
    await go(page, 'medicine')
    await sheet(page).locator('.given li', { hasText: 'Tylenol' }).waitFor()
    assert.equal(await sheet(page).locator('.given button', { hasText: 'Tylenol' }).count(), 0)
  }))
})
