// Edit and Save. What the form doesn't show, or nobody touched, stays in the entry as it was.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import type { Entry, NewEntry } from '../../src/core/types.ts'
import { demo, visit } from './demo.ts'

const phone = { width: 390, height: 844 } as const
const at = (text: string) => Date.parse(text) / 1000
const sheet = (page: Page) => page.locator('dialog[open]').last()

async function begin(page: Page, when = '2026-12-22T14:20', zone = 'America/Chicago') {
  page.setDefaultTimeout(8000)
  await page.goto(`${demo}?at=${when}&zone=${zone}`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
  await page.evaluate(() => (window.demo as Demo).ready)
}
const is = (page: Page, id: string) => page.evaluate((id) => (window.demo as Demo).clover.entries.value.get(id)!.entry, id)
// By the other parent, so it's an entry as Clover has it, and this phone hears of it.
async function logged(page: Page, wish: NewEntry) {
  const id = await page.evaluate(async (wish) => {
    const { ash, clover } = window.demo as Demo
    const id = await ash.log(wish)
    await clover.loadFrom(wish.at!)
    return id
  }, wish)
  await page.waitForFunction((id) => (window.demo as Demo).clover.entries.value.has(id), id)
  return { id, was: await is(page, id) }
}
async function edit(page: Page, id: string) {
  await page.evaluate((id) => { location.hash = `#/entry/${id}` }, id)
  await sheet(page).locator('.foot .chief').waitFor()
  await page.waitForTimeout(500)
}
async function save(page: Page) {
  await sheet(page).locator('.foot .chief').tap()
  await page.waitForFunction(() => !document.querySelector('dialog[open]'))
  await page.waitForTimeout(250)
}
const type = (page: Page, name: string, time: string) => sheet(page).getByLabel(name, { exact: true }).fill(time)

// Seconds, pauses, a side twice, and midnight in between
const start = at('2026-12-21T23:51:23-06:00')
const sides = [
  { side: 'left' as const, at: start, end: start + 431 }, { side: 'right' as const, at: start + 571, end: start + 900 }, { side: 'left' as const, at: start + 908, end: start + 1082 },
]
const feed = { kind: 'breast', at: start, end: start + 1082, note: 'Sleepy', d: { sides, latch: 'Good after a while' } } satisfies NewEntry
const all: NewEntry[] = [
  feed,
  { kind: 'breast', at: start - 9000 },
  { kind: 'breast', at: start - 12000, end: start - 11000, d: {} },
  { kind: 'bottle', at: start + 7, d: { ml: 101, contents: 'mixed' }, note: 'Two bottles,\nboth warm' },
  { kind: 'bottle', at: start + 8, end: start + 900, d: {} },
  { kind: 'diaper', at: start + 9, d: { what: 'both', colour: 'green', size: 'large', rash: true }, note: 'Cream' },
  { kind: 'diaper', at: start + 10, d: { what: 'unknown' } },
  { kind: 'sleep', at: start - 5023, end: start - 1009, d: { place: 'Grandma’s sofa' }, note: 'x'.repeat(300) },
  { kind: 'pump', at: start - 7007, end: start - 6001, d: { leftMl: 61, kept: true } },
  { kind: 'tummy', at: start + 13, end: start + 200 },
  { kind: 'bath', at: start + 14 },
  { kind: 'solids', at: start + 15, d: { foods: 'Pear, oat  porridge', liked: 'liked', reaction: 'Red cheeks' } },
  { kind: 'note', at: start + 16, note: 'Ask about naps', d: { question: true, pinned: true } },
  { kind: 'medicine', at: start + 17, d: { name: 'Acetaminophen', amount: '1.25', unit: 'mL', reason: 'Shots', givenBy: 1 } },
  { kind: 'temperature', at: start + 18, d: { value: 37.4, unit: 'C', how: 'rectal' } },
  { kind: 'temperature', at: start + 19, d: { value: 98.6, unit: 'F' } },
  { kind: 'growth', at: start + 20, d: { grams: 5437, lengthMm: 583, headMm: 391, where: 'visit', percentile: '48th' } },
  { kind: 'visit', at: start + 21, d: { said: 'All fine', with: 'Dr. Lee', next: at('2027-02-05T09:40:00-06:00') } },
]

describe('What nobody touched stays', { concurrency: 4 }, () => {
  test('Save without a change leaves every kind of entry as it was', () => visit(phone, async (page) => {
    await begin(page)
    for (const one of all) {
      const { id, was } = await logged(page, one)
      await edit(page, id)
      await save(page)
      assert.deepEqual(await is(page, id), was, one.kind)
    }
  }))

  test('a feed that’s moved keeps each side to the second, on whichever way its times are typed', () => visit(phone, async (page) => {
    await begin(page)
    const { id, was } = await logged(page, feed)
    for (const [i, [first, second]] of ([[['Started', '2026-12-21T21:11'], ['Ended', '2026-12-21T21:29']], [['Ended', '2026-12-22T02:29'], ['Started', '2026-12-22T02:11']]] as const).entries()) {
      await edit(page, id)
      // A picker goes through other times first. One of them is before the second side.
      if (i === 0) await type(page, 'Ended', '2026-12-21T23:53')
      await type(page, first[0], first[1])
      await type(page, second[0], second[1])
      await save(page)
      const now = await is(page, id) as Entry<'breast'>
      const by = now.at - was.at
      assert.ok(by && Number.isInteger(by / 60))
      assert.deepEqual([now.end, now.d, now.note], [was.end! + by, { ...was.d, sides: sides.map((one) => ({ ...one, at: one.at + by, end: one.end + by })) }, was.note])
    }
    await edit(page, id)
    await type(page, 'Started', '2026-12-22T01:00')
    await type(page, 'Started', '2026-12-22T02:11')
    const { rev } = await is(page, id)
    await save(page)
    assert.equal((await is(page, id)).rev, rev, 'typed back, nothing has changed')
  }))

  test('only a new end changes only the end, and a side tapped by mistake comes back with its minutes', () => visit(phone, async (page) => {
    await begin(page)
    const { id, was } = await logged(page, { ...feed, d: { sides: [{ side: 'left', at: start, end: start + 240 }, { side: 'right', at: start + 240, end: start + 1082 }], latch: 'Good' } })
    await edit(page, id)
    await sheet(page).getByText('Left', { exact: true }).first().tap()
    await sheet(page).getByText('Both', { exact: true }).tap()
    await save(page)
    assert.deepEqual(await is(page, id), was)
    await edit(page, id)
    await type(page, 'Ended', '2026-12-22T00:19')
    await save(page)
    const now = await is(page, id) as Entry<'breast'>
    const end = was.end! + 10 * 60
    assert.deepEqual([now.at, now.end, now.d.latch, now.note, now.d.sides], [was.at, end, 'Good', 'Sleepy', [{ side: 'left', at: start, end: start + 240 }, { side: 'right', at: start + 240, end }]])
  }))

  test('an end that’s cleared has to be typed again', () => visit(phone, async (page) => {
    await begin(page)
    const { id } = await logged(page, feed)
    await edit(page, id)
    await type(page, 'Ended', '')
    assert.ok(await sheet(page).locator('.foot .chief').isDisabled())
  }))

  test('in the hour that comes twice, a time stays in its own half', () => visit(phone, async (page) => {
    await begin(page, '2026-11-01T09:00')
    const [first, second] = [at('2026-11-01T01:40:12-05:00'), at('2026-11-01T01:20:41-06:00')]
    const { id, was } = await logged(page, { kind: 'sleep', at: first, end: second, d: { place: 'Crib' } })
    await edit(page, id)
    await save(page)
    assert.deepEqual(await is(page, id), was)
    await edit(page, id)
    await type(page, 'Ended', '2026-11-01T01:25')
    await save(page)
    assert.deepEqual([(await is(page, id)).at, (await is(page, id)).end], [first, second + 5 * 60])
  }))

  test('a milestone keeps its time when its day is corrected', () => visit(phone, async (page) => {
    await begin(page)
    const { id } = await logged(page, { kind: 'first', at: at('2026-12-20T15:07:33-06:00'), note: 'On the rug', d: { title: 'First laugh' } })
    await page.evaluate((id) => { location.hash = `#/first/${id}` }, id)
    await sheet(page).getByRole('button', { name: /^Edit/ }).first().tap()
    await type(page, 'Date', '2026-12-19')
    await sheet(page).locator('.foot .chief').tap()
    await page.waitForTimeout(600)
    const { at: when, d, note } = await is(page, id)
    assert.deepEqual([when, d, note], [at('2026-12-19T15:07:00-06:00'), { title: 'First laugh' }, 'On the rug'])
  }))
})
