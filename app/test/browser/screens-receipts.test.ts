// What Today says once something was saved, and what Undo does, with a clock that goes on
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'
import { patience } from './phone.ts'

const phone = { width: 390, height: 844 }
async function open(page: Page, state: State = 'usual') {
  page.setDefaultTimeout(6000 * patience)
  await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20`)
  await page.waitForSelector('.front')
  await page.evaluate(() => (window.demo as unknown as Demo).ready)
}
const tap = async (page: Page, name: string) => {
  await page.getByRole('button', { name, exact: true }).first().click()
  await page.waitForTimeout(600) // A second tap within a moment is the same one.
}
// So many minutes go by, with the phone in a hand
const pass = async (page: Page, minutes: number) => {
  await page.evaluate((minutes) => {
    const now = performance.now.bind(performance)
    performance.now = () => now() + minutes * 60_000
    return (window.demo as unknown as Demo).move(minutes * 60)
  }, minutes)
  await page.waitForTimeout(200)
}
const message = (page: Page) => page.locator('.messages .passes')
const says = (page: Page, words: string) => message(page).getByText(words).waitFor()
const undo = async (page: Page, name = 'Undo') => {
  await message(page).getByRole('button', { name, exact: true }).click()
  await page.waitForTimeout(600)
}
// Opens the form behind a button on Today, chooses in it, and saves
async function log(page: Page, button: string, choices: string[], save: string) {
  await page.locator('.front').getByRole('button', { name: button, exact: true }).click()
  for (const one of choices) await page.getByRole('dialog').locator('label').filter({ has: page.getByText(one, { exact: true }) }).click()
  await page.getByRole('dialog').getByRole('button', { name: save, exact: true }).click()
  await page.waitForSelector('dialog[open]', { state: 'detached' })
}
// What Clover has of the last hour
const has = (page: Page) => page.evaluate(() => {
  const { clover } = window.demo as unknown as Demo
  return [...clover.entries.value.values()].map((one) => one.entry).filter((one) => !one.removed && one.at > clover.now() - 1800)
    .sort((a, b) => a.at - b.at).map((one) => (one.kind === 'diaper' ? `${one.kind} ${one.d.what}` : one.kind === 'bottle' ? `${one.kind} ${Math.round(one.d.ml ?? 0)}` : one.kind))
})

describe('what was just logged', { concurrency: 6 }, () => {
  for (const how of ['Done', 'Close']) test(`after several past entries Today says how many, with ${how}`, { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page)
    await page.goto(`${demo}?state=usual&at=2026-12-22T14:20#/catchup`)
    const sheet = page.getByRole('dialog')
    await sheet.waitFor()
    await sheet.locator('.cell:enabled').last().click()
    for (const name of ['Wet', 'Bottle', 'Left side']) {
      await sheet.getByRole('button', { name, exact: true }).click()
      await sheet.locator('.palette [aria-pressed=true]', { hasText: name }).waitFor()
    }
    // The same tap takes one back.
    await page.waitForTimeout(1600)
    await sheet.getByRole('button', { name: 'Left side', exact: true }).click()
    await sheet.getByText('2 added').waitFor()
    await sheet.getByRole('button', { name: new RegExp(`^${how}`) }).click()
    await says(page, '2 entries added')
    assert.match(await message(page).innerText(), /Last: 3 oz breast milk/)
    assert.deepEqual((await has(page)).sort(), ['bottle 89', 'diaper wet'])
    await page.waitForTimeout(400)
    await undo(page, 'Undo last entry')
    await says(page, '3 oz bottle deleted')
    assert.deepEqual(await has(page), ['diaper wet'])
  }))
  test('Undo takes back what was saved, and Restore puts it there again', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page)
    await log(page, 'Log diaper', ['Wet and dirty'], 'Save wet and dirty diaper')
    await says(page, 'Wet and dirty diaper saved')
    assert.deepEqual(await has(page), ['diaper both'])
    await undo(page)
    await says(page, 'Wet and dirty diaper deleted')
    assert.deepEqual(await has(page), [])
    await undo(page, 'Restore')
    await says(page, 'Wet and dirty diaper saved')
    assert.deepEqual(await has(page), ['diaper both'])
  }))

  // Undo would take the other parent's correction along, so the button is called what it does.
  test('where somebody else changed it since, Undo becomes Delete', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page)
    await log(page, 'Log diaper', ['Wet'], 'Save wet diaper')
    await says(page, 'Wet diaper saved')
    await page.evaluate(async () => {
      const { clover, ash } = window.demo as unknown as Demo
      const [one] = [...clover.entries.value.values()].map((it) => it.entry).filter((it) => it.kind === 'diaper' && !it.removed).sort((a, b) => b.at - a.at)
      await ash.change({ op: 'edit', id: one!.id, base: one!.rev, set: { d: { what: 'both' } } })
    })
    await says(page, 'Wet and dirty diaper saved')
    await message(page).getByRole('button', { name: 'Delete entry', exact: true }).waitFor()
    assert.equal(await message(page).getByRole('button', { name: 'Undo' }).count(), 0)
  }))

  test('a feed that began 10 minutes ago says so, and at its end how long it took', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page)
    await log(page, 'Log feed', ['10 min ago'], 'Start feed on right side')
    await says(page, 'Feed started on right side, 2:10 pm')
    await pass(page, 8)
    await tap(page, 'End feed')
    await says(page, 'Feed ended, 18 min')
    await page.locator('.front .hub').getByText('Last feed started').waitFor()
    await undo(page) // It goes on, from when it began.
    await page.locator('.front .hub').getByText('Breastfeeding now').waitFor()
    await page.locator('.front .hub').getByText('Right side, since 2:10 pm').waitFor()
  }))

  test('what was ended too early goes on', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page, 'asleep')
    const began = () => page.evaluate(() => (window.demo as unknown as Demo).clover.running.value.map((one) => one.entry.at))
    const before = await began()
    await tap(page, 'End sleep')
    assert.deepEqual(await began(), [])
    await message(page).getByText(/^Sleep ended, /).waitFor()
    await undo(page)
    await page.locator('.front').getByText('Sleeping now').first().waitFor()
    assert.deepEqual(await began(), before)
  }))

  test('a timer from More says that it began, and is first in Recent until it has ended', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page)
    await page.getByRole('button', { name: /^More/ }).click()
    await page.getByRole('button', { name: /^Bath, tummy time/ }).click()
    await page.getByRole('button', { name: 'Start timer: Tummy time' }).click()
    await message(page).getByText('Tummy time started').last().waitFor()
    await page.evaluate(() => { location.hash = '' })
    await page.locator('.recent li').first().getByRole('button', { name: /^Tummy time/ }).waitFor()
    await page.waitForTimeout(1600) // A second tap within a moment is the same one.
    await page.locator('.recent li').first().getByRole('button', { name: /^End/ }).click()
    await page.waitForFunction(() => !(window.demo as unknown as Demo).clover.running.value.length)
  }))

  test('with twins every button says whose it is, and saves for them', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 664 }, async (page) => {
    await open(page, 'twins')
    const chosen = (name: string) => page.locator('.between').getByRole('button', { name: new RegExp(`^${name}`) })
    const whose = () => page.evaluate(() => {
      const { clover } = window.demo as unknown as Demo
      return [...clover.entries.value.values()].map((one) => one.entry).filter((one) => !one.removed && one.at > clover.now() - 60).map((one) => `${one.kind} ${one.child?.join() ?? 1}`).sort()
    })
    await chosen('Lark').click()
    await log(page, 'Log feed for Lark', ['Bottle'], 'Save bottle for Lark')
    await message(page).getByText(/^Bottle for Lark saved, /).waitFor()
    await chosen('Wren').click()
    await page.getByRole('heading', { name: 'Wren' }).first().waitFor()
    await log(page, 'Log diaper for Wren', ['Dirty'], 'Save dirty diaper for Wren')
    await says(page, 'Dirty diaper for Wren saved')
    assert.deepEqual(await whose(), ['bottle 2', 'diaper 1'])
    // One for both of them is chosen in the form, and Save says so.
    await log(page, 'Log diaper for Wren', ['Wren and Lark'], 'Save wet diaper for Wren and Lark')
    await says(page, 'Wet diaper for Wren and Lark saved')
    // The switch is easy to read: exactly one is chosen.
    assert.deepEqual(await page.locator('.between button').evaluateAll((all) => all.map((one) => one.ariaPressed)), ['true', 'false'])
  }))

  test(`a helper with two babies sees beside each name what was logged, and can change the amount`, { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    page.setDefaultTimeout(6000 * patience)
    await page.goto(`${demo}?state=twinshelper&at=2026-12-22T14:20`)
    const box = (name: string) => page.getByRole('region', { name, exact: true })
    const notice = (name: string) => box(name).locator('.took')
    const reads = async (name: string) => (await notice(name).innerText()).replaceAll('\u00a0', ' ').split('\n').map((one) => one.trim()).filter(Boolean)
    const places = () => page.locator('.kid .buttons button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ x, y }) => [Math.round(x), Math.round(y)]))
    await box('Lark').waitFor()
    const before = await places()
    await box('Lark').getByRole('button', { name: 'Lark: Log bottle, 3¼ oz' }).click()
    await notice('Lark').getByText('3¼ oz breast milk').waitFor()
    await page.waitForFunction(() => !document.querySelector('[data-pressed]')) // A pressed button is a little smaller.
    await page.waitForTimeout(200)
    assert.deepEqual(await places(), before, 'Nothing moves.')
    assert.equal(await notice('Wren').count(), 0)
    await notice('Lark').getByText('Edit entry').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Less' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click()
    await notice('Lark').getByText('3 oz breast milk').waitFor()
    assert.deepEqual((await has(page)).sort(), ['bottle 89'])

    // Once it's for both of them, it stands in both boxes.
    await page.evaluate(() => {
      const { clover } = window.demo as unknown as Demo
      const last = [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === 'bottle').sort((a, b) => b.at - a.at)[0]!
      return clover.edit(last.id, () => ({ child: [1, 2] }))
    })
    await notice('Wren').waitFor()
    assert.deepEqual(await reads('Wren'), await reads('Lark'))
    assert.match((await reads('Wren')).join(' '), /^3 oz breast milk each .*For both · Edit entry Undo change$/)
    // Undo goes back tap by tap: for both of them, the amount, the bottle.
    const undo = async (name: string, says: string) => {
      await page.waitForTimeout(600)
      await notice(name).getByRole('button', { name: says, exact: true }).click()
    }
    await undo('Wren', 'Undo change')
    await notice('Wren').waitFor({ state: 'detached' })
    await notice('Lark').getByText('3 oz breast milk', { exact: true }).waitFor()
    await undo('Lark', 'Undo change')
    await notice('Lark').getByText('3¼ oz breast milk').waitFor()
    await undo('Lark', 'Undo')
    await notice('Lark').getByText('3¼ oz bottle deleted').waitFor()
    assert.deepEqual(await has(page), [])
  }))

  for (const state of ['helper', 'twinshelper']) {
    test(`a helper who ends a parent\u2019s sleep is offered only what Clover would save, ${state}`, { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
      page.setDefaultTimeout(6000 * patience)
      await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20`)
      await page.locator('.app > *').first().waitFor()
      await page.evaluate(() => {
        const { ash, clover } = window.demo as unknown as Demo
        return ash.log({ kind: 'sleep', at: clover.now() - 1800, running: true, d: {} })
      })
      const said = page.locator('.took, .receipt').first()
      const buttons = () => said.getByRole('button').evaluateAll((all) => all.map((one) => (one as HTMLElement).innerText.replaceAll('\u00a0', ' ').trim()))
      await page.getByRole('button', { name: /End sleep$/i }).first().click()
      await said.getByText(/^Slept 30/).waitFor()
      assert.deepEqual(await buttons(), ['Start new sleep']) // It can't change the parent's.
      await page.waitForTimeout(600)
      await said.getByRole('button', { name: 'Start new sleep' }).click()
      await page.getByRole('button', { name: /End sleep$/i }).first().waitFor()
      // That one is their own.
      await page.waitForTimeout(400)
      await page.getByRole('button', { name: /End sleep$/i }).first().click()
      await said.getByText(/^Slept/).waitFor()
      assert.ok((await buttons()).length > 1, (await buttons()).join())
    }))
  }

  test('a message is gone once somebody turns to the other child after it', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page, 'twins')
    await log(page, 'Log diaper for Lark', [], 'Save wet diaper for Lark')
    await says(page, 'Wet diaper for Lark saved')
    await message(page).waitFor({ state: 'detached', timeout: 9000 * patience })
    for (const name of ['Wren', 'Lark']) await page.locator('.between').getByRole('button', { name: new RegExp(`^${name}`) }).click()
    await page.waitForTimeout(400)
    assert.equal(await message(page).count(), 0)
  }))

  test('a temperature leads to when to call the doctor, and never says that it is a good one', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
    await open(page)
    await page.evaluate(() => { location.hash = '#/temperature' })
    for (const key of ['9', '8', '6']) await page.getByRole('button', { name: key, exact: true }).click()
    await page.getByRole('button', { name: /^Save/ }).click()
    await message(page).getByText('98.6 °F').waitFor()
    await page.waitForTimeout(500)
    await tap(page, 'When to call the doctor')
    await page.getByRole('heading', { name: 'When to call the doctor' }).waitFor()
    await page.locator('dialog[open]').getByText('Call 911 for any of these:').waitFor()
  }))
})
