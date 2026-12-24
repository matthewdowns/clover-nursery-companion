// What the health sheets promise, tried by hand on the demo page
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { Kind } from '../../src/core/types.ts'
import { demo, tested, visit } from './demo.ts'

const phone = { look: 'hills', width: 390, height: 844 } as const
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

describe('Health', { concurrency: 4 }, () => {
  test('an older visit can move to today, and what was measured there goes along', () => visit(phone, async (page) => {
    await open(page, 'doctor')
    const { id, day } = await newest(page, 'visit')
    assert.equal(day, '2026-12-04')
    await go(page, `doctor/${id}`)
    await sheet(page).getByText('Today', { exact: true }).tap()
    await sheet(page).getByRole('button', { name: 'Save' }).tap()
    await page.waitForTimeout(500)
    assert.deepEqual([(await newest(page, 'visit')).day, (await newest(page, 'growth')).day], ['2026-12-22', '2026-12-22'])
  }))

  for (const look of tested) test(`where and when a weight is from need no scrolling on a small phone in ${look}`, () => visit({ look, width: 390, height: 664 }, async (page) => {
    await open(page, 'growth/new')
    assert.equal(await sheet(page).locator('.body').evaluate((el) => el.scrollHeight - el.clientHeight), 0)
  }))

  for (const look of tested) test(`no phone number breaks in two in ${look}`, () => visit({ ...phone, look }, async (page) => {
    for (const address of ['medicine', 'hard']) {
      await open(page, address)
      const broken = await sheet(page).locator('.call small').evaluateAll((all) => all.flatMap((one) =>
        one.getBoundingClientRect().height > (parseFloat(getComputedStyle(one).lineHeight) + 0.5) * one.textContent!.split('\n').length ? one.textContent! : []))
      assert.deepEqual(broken, [])
    }
  }))

  // Whoever is alone with the child finds it too, with the family's numbers, and nothing there that only a parent can do.
  test('a helper has the page that says when to call the doctor', () => visit(phone, async (page) => {
    await open(page, '', 'helper')
    await page.getByRole('button', { name: 'When to call the doctor' }).tap()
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
    await sheet(page).getByText(age).waitFor()
  }))

  test('a length without its point says how far a length goes', () => visit(phone, async (page) => {
    await open(page, 'growth/new')
    await sheet(page).getByRole('button', { name: 'Length' }).tap()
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
})
