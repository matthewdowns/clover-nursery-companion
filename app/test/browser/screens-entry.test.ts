// What must not lead to a wrong entry: a number that goes to the other child, a slip on the number keys, a button under
// the thumb that has become another one
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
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
  await page.evaluate((to) => { location.hash = `#/${to}` }, address)
  await page.waitForTimeout(400)
}
const sheet = (page: Page) => page.locator('dialog[open]').last()
const title = (page: Page) => sheet(page).getByRole('heading', { level: 2 })
const button = (page: Page, name: string | RegExp) => sheet(page).getByRole('button', { name, exact: true })
const turn = (page: Page, name: string) => sheet(page).locator('.ofwhom label', { hasText: name }).first().tap()
// Where the button stands, without scrolling to it first
async function tapOn(page: Page, one: Locator) {
  const { x, y, width, height } = (await one.boundingBox())!
  await page.touchscreen.tap(x + width / 2, y + height / 2)
}
async function type(page: Page, digits: string) {
  for (const key of digits) await tapOn(page, button(page, key === '.' ? 'Decimal point' : key))
}
// What was logged since the page was opened, the first one first
const logged = (page: Page, kind: Kind) => page.evaluate((kind) => {
  const { clover } = window.demo as Demo
  const all = [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind && (one.loggedAt ?? one.at) >= clover.now() - 60)
  return all.map(({ child, d }) => ({ child: child?.join(), d: d as Record<string, unknown> })).sort((a, b) => (a.child ?? '').localeCompare(b.child ?? ''))
}, kind)

describe('With twins', { concurrency: 4 }, () => {
  test('a weight stays with whoever it was typed for, and one Save keeps both', () => visit(phone, async (page) => {
    await open(page, 'growth/new', 'twins')
    await turn(page, 'Wren')
    await type(page, '9')
    await button(page, 'Weight, 0 oz').tap()
    await type(page, '4')
    await button(page, 'Save 9 lb 4 oz for Wren').waitFor()
    await turn(page, 'Lark')
    assert.equal(await title(page).innerText(), 'Weight and length for Lark')
    await button(page, 'Weight, 0 lb').waitFor()
    await button(page, 'Save 9 lb 4 oz for Wren').waitFor() // It isn't left behind, and it isn't Lark's.
    await type(page, '8')
    await button(page, 'Weight, 0 oz').tap()
    await type(page, '14')
    await turn(page, 'Wren')
    await button(page, 'Weight, 9 lb').waitFor()
    await button(page, 'Save 9 lb 4 oz for Wren and 8 lb 14 oz for Lark').tap()
    await page.waitForTimeout(500)
    assert.deepEqual((await logged(page, 'growth')).map(({ child, d }) => [child, d.grams]), [['1', 4196], ['2', 4026]])
  }))

  test('a temperature stays with whoever it was typed for, and one Save keeps both', () => visit(phone, async (page) => {
    await open(page, 'temperature', 'twins')
    await turn(page, 'Wren')
    await type(page, '1009')
    await turn(page, 'Lark')
    await button(page, 'Save 100.9 °F for Wren').waitFor()
    await type(page, '99')
    assert.ok(await button(page, 'Save 100.9 °F for Wren and 99.0 °F for Lark').isEnabled())
    await type(page, '1')
    await button(page, 'Save 100.9 °F for Wren and 99.1 °F for Lark').tap()
    await page.waitForTimeout(500)
    assert.deepEqual((await logged(page, 'temperature')).map(({ child, d }) => [child, d.value]), [['1', 100.9], ['2', 99.1]])
  }))

  test('a dose stays with whoever it was typed for, and one that may be there already is asked about first', () => visit(phone, async (page) => {
    await open(page, 'medicine', 'twins')
    const dose = async (name: string, amount: string) => {
      const other = button(page, 'Other medicine')
      if (await other.count()) await other.tap()
      await sheet(page).getByLabel('Medicine name').fill(name)
      await sheet(page).getByLabel('Dose', { exact: true }).fill(amount)
    }
    await turn(page, 'Wren')
    await dose('Gas drops', '0.3 mL')
    await turn(page, 'Lark')
    await button(page, 'Save Gas drops, 0.3 mL for Wren').waitFor()
    assert.ok(!(await sheet(page).getByLabel('Medicine name').count()) || !(await sheet(page).getByLabel('Medicine name').inputValue()))
    // Somebody else has just given Wren the same.
    await page.evaluate(() => {
      const { ash, clover } = window.demo as Demo
      return ash!.log({ kind: 'medicine', child: [1], at: clover.now() - 120, d: { name: 'Gas drops', amount: '0.3 mL' } } as Parameters<typeof clover.log>[0])
    })
    await sheet(page).getByText('Check what you entered for Wren').waitFor()
    await dose('Vitamin D', '1 drop')
    await turn(page, 'Wren')
    await sheet(page).getByText(/Ash logged Gas drops at .* Did you give it a second time?/).waitFor()
    await button(page, 'Yes, log it').tap()
    assert.deepEqual(await logged(page, 'medicine'), [{ child: '1', d: { name: 'Gas drops', amount: '0.3 mL' } }])
    await button(page, 'Save Gas drops, 0.3 mL for Wren and Vitamin D, 1 drop for Lark').tap()
    await page.waitForTimeout(500)
    assert.deepEqual((await logged(page, 'medicine')).map(({ child, d }) => [child, d.name]), [['1', 'Gas drops'], ['1', 'Gas drops'], ['2', 'Vitamin D']])
  }))
})

describe('How much was in the bottle', { concurrency: 4 }, () => {
  const newest = (page: Page) => page.evaluate(() => {
    const all = [...(window.demo as Demo).clover.entries.value.values()].map((one) => one.entry)
    return all.filter((one) => one.kind === 'bottle' && !one.removed).sort((a, b) => b.at - a.at)[0]!.id
  })

  test('a point that was left out isn’t saved, and the page says how to type a half', () => visit(phone, async (page) => {
    await open(page, 'amount')
    await sheet(page).getByText('Recent amounts').waitFor()
    await type(page, '25')
    await sheet(page).getByText('Up to 12 oz. Type 2.5 for 2½ oz.').waitFor()
    assert.equal(await button(page, /^(Save|Log)/).count(), 0)
    await type(page, '5')
    await sheet(page).getByText('Up to 12 oz. Type 2.5 for 2½ oz.').waitFor()
    for (const key of ['Delete', 'Delete', 'Decimal point', '5']) await tapOn(page, button(page, key))
    await button(page, 'Save 2½ oz').tap()
    await page.waitForTimeout(500)
    assert.deepEqual((await logged(page, 'bottle')).map(({ d }) => d.ml), [73.9])
  }))

  test('in milliliters it goes up to 360', () => visit(phone, async (page) => {
    await open(page, 'amount', 'metric')
    await type(page, '361')
    await sheet(page).getByText('Up to 360 ml').waitFor()
    await button(page, 'Delete').tap()
    await type(page, '0')
    assert.ok(await button(page, 'Save 360 ml').isEnabled())
  }))

  test('one that’s there shows its amount until another is typed, and says whose it is', () => visit(phone, async (page) => {
    await open(page, '', 'twins')
    const id = await newest(page)
    const its = await page.evaluate((id) => {
      const { ml } = (window.demo as Demo).clover.entries.value.get(id)!.entry.d as { ml: number }
      return Math.round(ml / 29.5735295625 * 4) / 4
    }, id)
    await page.evaluate((id) => { location.hash = `#/amount/${id}` }, id)
    await page.waitForTimeout(400)
    assert.match(await title(page).innerText(), /^Change the .* bottle for (Wren|Lark)$/)
    const shown = async () => (await sheet(page).locator('.typed').innerText()).replace('¼', '.25').replace('½', '.5').replace('¾', '.75').replace(/\s+/g, ' ').trim()
    assert.equal(await shown(), `${its} oz`)
    await type(page, '4')
    assert.equal(await shown(), '4 oz')
  }))
})

describe('Nothing that can be tapped moves because of the last tap', { concurrency: 4 }, () => {
  const places = async (page: Page) => {
    await page.waitForTimeout(500) // A button that was just pressed is a little smaller for a moment.
    return sheet(page).locator(':is(button, label):not(.group *):visible').evaluateAll((all) => all.map((one) => {
      const { x, y } = one.getBoundingClientRect()
      return { name: one.getAttribute('aria-label')?.replace(/, \d+/, '') ?? one.textContent!.replace(/^Save.*/, 'Save'), x, y }
    }))
  }
  const stay = async (page: Page, before: Awaited<ReturnType<typeof places>>) => {
    const after = await places(page)
    assert.deepEqual(after.map(({ name }) => name), before.map(({ name }) => name))
    assert.deepEqual(after.filter(({ x, y }, i) => Math.hypot(x - before[i]!.x, y - before[i]!.y) > 2), []) // One digit may be a little wider.
  }
  for (const look of tested) for (const [width, height] of [[390, 844], [320, 568]] as const) {
    test(`while a temperature is typed, in ${look} at ${width}×${height}`, () => visit({ look, width, height }, async (page) => {
      await open(page, 'temperature')
      const before = await places(page)
      await type(page, '1009')
      await stay(page, before)
    }))
  }
  // Save says more and more, on a phone where the page isn't as tall as it could be.
  for (const look of tested) test(`while both twins get their numbers, in ${look}`, () => visit({ look, width: 430, height: 932 }, async (page) => {
    for (const [address, one, two] of [['temperature', '1009', '991'], ['growth/new', '9', '8']] as const) {
      await open(page, address, 'twins')
      await turn(page, 'Wren')
      const before = await places(page)
      await type(page, one)
      await stay(page, before)
      await turn(page, 'Lark')
      await type(page, two)
      await button(page, /^Save .* for Wren and .* for Lark$/).waitFor()
      await stay(page, before)
    }
  }))
})
