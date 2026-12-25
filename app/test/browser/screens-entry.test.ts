// What must not lead to a wrong entry: a number that goes to the other child, a slip on the number keys, a button under
// the thumb that has become another one
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { Kind } from '../../src/core/types.ts'
import { demo, visit } from './demo.ts'

const phone = { width: 390, height: 844 } as const
// A page that has just opened takes no taps for a moment. On a busy computer that's a long one.
async function calm(page: Page) {
  await page.waitForTimeout(200)
  await page.waitForFunction(() => document.getAnimations().every((one) => one.playState !== 'running' || one.effect?.getComputedTiming().iterations === Infinity))
}
async function open(page: Page, address: string, state: State = 'usual') {
  page.setDefaultTimeout(5000)
  await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
  await page.evaluate(() => (window.demo as Demo).ready)
  await page.evaluate((to) => {
    const newest = (kind: string) => [...(window.demo as Demo).clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind).sort((a, b) => b.at - a.at)[0]!.id
    location.hash = `#/${to.replace(/{(\w+)}/, (_, kind: string) => newest(kind))}`
  }, address)
  await calm(page)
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
// What was logged since the page was opened, the first one first. Clover leaves out the first child's number.
const logged = (page: Page, kind: Kind) => page.evaluate((kind) => {
  const { clover } = window.demo as Demo
  const all = [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind && (one.loggedAt ?? one.at) >= clover.now() - 60)
  return all.map(({ child, d }) => ({ child: child?.join() ?? '1', d: d as Record<string, unknown> })).sort((a, b) => (a.child ?? '').localeCompare(b.child ?? ''))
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
    await open(page, 'medicine/new', 'twins')
    const dose = async (name: string, amount: string) => {
      const other = button(page, 'Other medicine')
      if (await other.count()) await other.tap()
      await sheet(page).getByLabel('Medicine name').fill(name)
      await sheet(page).getByLabel('Dose and unit', { exact: true }).fill(amount)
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

describe('Both twins', { concurrency: 4 }, () => {
  const children = (page: Page, kind: Kind) => logged(page, kind).then((all) => all.map(({ child }) => child))

  test('can be chosen for a new note, which says so', () => visit(phone, async (page) => {
    await open(page, 'note', 'twins')
    await sheet(page).getByRole('textbox').fill('Both slept in the car')
    await turn(page, 'Wren and Lark')
    await button(page, 'Save note for Wren and Lark').tap()
    await page.waitForTimeout(500)
    assert.deepEqual(await children(page, 'note'), ['1,2'])
  }))

  test('can be chosen for a bath, and for a timer that ends for each', () => visit(phone, async (page) => {
    await open(page, 'timers', 'twins')
    await turn(page, 'Wren and Lark')
    await button(page, 'Log bath for Wren and Lark').tap()
    await page.waitForTimeout(500)
    assert.deepEqual(await children(page, 'bath'), ['1,2'])
    await page.evaluate(() => { location.hash = '' })
    await calm(page)
    await page.evaluate(() => { location.hash = '#/timers' })
    await calm(page)
    assert.equal(await sheet(page).getByRole('radio', { name: 'Wren and Lark' }).isChecked(), false) // The choice was for that one.
    await turn(page, 'Wren and Lark')
    await button(page, 'Start timer: Tummy time for Wren and Lark').tap()
    await page.waitForTimeout(500)
    assert.deepEqual(await children(page, 'tummy'), ['1,2'])
    // Whoever is chosen, it ends for whom it began.
    await page.evaluate(() => { location.hash = '#/timers' })
    await calm(page)
    await turn(page, 'Lark')
    await button(page, 'End: Tummy time for Wren and Lark').waitFor()
  }))

  test('are kept for a past diaper, and a feed at the breast is for one', () => visit(phone, async (page) => {
    await open(page, 'past', 'twins')
    await button(page, 'Diaper').tap()
    await calm(page)
    await turn(page, 'Wren and Lark')
    await button(page, /^Save wet diaper for Wren and Lark/).tap()
    await page.waitForTimeout(500)
    assert.deepEqual(await children(page, 'diaper'), ['1,2'])
    await page.evaluate(() => { location.hash = '#/past' })
    await calm(page)
    await button(page, 'Feed').tap()
    await calm(page)
    await sheet(page).getByText('Breast', { exact: true }).tap()
    await turn(page, 'Lark')
    await button(page, /for Lark/).waitFor()
    assert.equal(await sheet(page).getByRole('radio', { name: 'Wren and Lark' }).count(), 0)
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
    for (const key of ['Delete last digit', 'Delete last digit', 'Decimal point', '5']) await tapOn(page, button(page, key))
    await button(page, 'Save 2½ oz').tap()
    await page.waitForTimeout(500)
    assert.deepEqual((await logged(page, 'bottle')).map(({ d }) => d.ml), [73.9])
  }))

  test('in milliliters it goes up to 360', () => visit(phone, async (page) => {
    await open(page, 'amount', 'metric')
    await type(page, '361')
    await sheet(page).getByText('Up to 360 ml').waitFor()
    await button(page, 'Delete last digit').tap()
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
    await calm(page)
    assert.match(await title(page).innerText(), /^Change the .* bottle for (Wren|Lark)$/)
    const shown = async () => (await sheet(page).locator('.typed').innerText()).replace('¼', '.25').replace('½', '.5').replace('¾', '.75').replace(/\s+/g, ' ').trim()
    assert.equal(await shown(), `${its} oz`)
    await type(page, '4')
    assert.equal(await shown(), '4 oz')
  }))
})

// By whoever holds the phone, at 2:20 pm. Then half an hour goes by.
async function start(page: Page, kind: 'breast' | 'sleep' | 'tummy') {
  const id = await page.evaluate(async (kind) => {
    const { clover } = window.demo as Demo
    const at = clover.now()
    const done = await clover.log({ kind, at, running: true, d: kind === 'breast' ? { sides: [{ side: 'left', at }] } : {} } as Parameters<typeof clover.log>[0])
    if (!done.ok) throw new Error(done.why)
    return done.id
  }, kind)
  await page.waitForTimeout(200)
  await page.evaluate((id) => {
    ;(window.demo as Demo).move(1800)
    location.hash = `#/entry/${id}`
  }, id)
  await calm(page)
  return id
}
const entry = (page: Page, id: string) => page.evaluate((id) => (window.demo as Demo).clover.entries.value.get(id)?.entry, id)
// Nothing lies over it, and it isn't scrolled away.
const inSight = (one: Locator) => one.evaluate((el) => {
  const { x, y, width, height } = el.getBoundingClientRect()
  const there = document.elementFromPoint(x + width / 2, y + height / 2)
  return !!there && (el === there || el.contains(there) || there.contains(el))
})

// Types a time into one of the two fields, as "2026-12-22T14:15"
const put = (page: Page, name: string, time: string) => sheet(page).getByLabel(name, { exact: true }).fill(time)
const save = async (page: Page) => {
  await button(page, 'Save changes').tap()
  await page.waitForTimeout(500)
}
const back = async (page: Page, id: string) => {
  await page.evaluate((id) => { location.hash = `#/entry/${id}` }, id)
  await calm(page)
}

describe('The form behind Edit', { concurrency: 4 }, () => {
  test('changes nothing until Save, and what ends a timer is further up', () => visit(phone, async (page) => {
    for (const [kind, ends] of [['sleep', 'End sleep'], ['breast', 'End feed'], ['tummy', 'End tummy time']] as const) {
      await open(page, '')
      const id = await start(page, kind)
      await put(page, 'Started', '2026-12-22T14:15')
      await page.waitForTimeout(300)
      assert.equal(await page.evaluate((id) => (window.demo as Demo).clover.entries.value.get(id)!.entry.rev, id), 1, `${kind}: nothing is saved yet`)
      const { x, y, width, height } = (await button(page, 'Save changes').boundingBox())!
      for (const wait of [500, 500]) {
        await page.touchscreen.tap(x + width / 2, y + height / 2)
        await page.waitForTimeout(wait)
      }
      const is = (await entry(page, id))!
      assert.equal(is.running, true, `${kind} goes on`)
      assert.equal(new Date(is.at * 1000).getUTCMinutes(), 15)
      await back(page, id)
      const [end, done] = [(await button(page, ends).boundingBox())!, (await button(page, 'Save changes').boundingBox())!]
      assert.ok(end.y + end.height < done.y - 60 && end.height >= 48)
      await button(page, ends).tap()
      await page.waitForTimeout(700)
      assert.ok(!(await entry(page, id))!.running)
      assert.equal(await page.locator('dialog[open]').count(), 0)
    }
  }))

  test('closed without Save, everything is as it was', () => visit(phone, async (page) => {
    await open(page, 'entry/{diaper}')
    const id = await page.evaluate(() => location.hash.split('/')[2]!)
    const before = await entry(page, id)
    await sheet(page).getByText('Dirty', { exact: true }).tap()
    await put(page, 'Time', '2026-12-22T12:00')
    await button(page, 'Close').tap()
    await page.waitForTimeout(500)
    assert.deepEqual(await entry(page, id), before)
  }))

  test('one Save keeps all that was changed, and one Undo takes it back', () => visit(phone, async (page) => {
    await open(page, 'entry/{diaper}')
    const id = await page.evaluate(() => location.hash.split('/')[2]!)
    const before = (await entry(page, id))!
    await sheet(page).getByText('Dirty', { exact: true }).tap()
    await put(page, 'Time', '2026-12-22T12:00')
    await button(page, 'Add details').tap()
    await sheet(page).getByLabel('Note').fill('New cream')
    await save(page)
    const is = (await entry(page, id))!
    assert.deepEqual([(is.d as { what: string }).what, is.note, is.rev], ['dirty', 'New cream', before.rev + 1])
    await page.getByRole('button', { name: /^Undo/ }).first().tap()
    await page.waitForTimeout(500)
    const again = (await entry(page, id))!
    assert.deepEqual([again.d, again.at, again.note], [before.d, before.at, before.note])
  }))

  test('an exact amount is typed over the form, which keeps what else was changed', () => visit(phone, async (page) => {
    await open(page, 'entry/{bottle}')
    const id = await page.evaluate(() => location.hash.split('/')[2]!)
    await put(page, 'Started', '2026-12-21T23:10')
    await sheet(page).locator('button.much').tap()
    await calm(page)
    await type(page, '4')
    await sheet(page).locator('.foot .chief').tap()
    await page.waitForTimeout(600)
    assert.match(await sheet(page).locator('button.much').innerText(), /^4\soz/)
    await save(page)
    const is = (await entry(page, id))!
    assert.deepEqual([Math.round((is.d as { ml: number }).ml), new Date(is.at * 1000).getUTCMinutes()], [118, 10])
  }))

  for (const [width, height, text] of [[390, 844, 'phone'], [320, 568, 'phone'], [390, 844, 'largest']] as const) {
    test(`Delete says so with a way back, and the page of a deleted entry offers Restore, at ${width}×${height}, ${text}`, () => visit({ width, height, text }, async (page) => {
      await open(page, 'entry/{bottle}')
      const id = await page.evaluate(() => location.hash.split('/')[2]!)
      await button(page, 'Delete').tap()
      await page.waitForTimeout(500)
      assert.equal(await page.locator('dialog[open]').count(), 0)
      await page.getByRole('button', { name: /^(Undo|Restore)/ }).first().waitFor()
      await back(page, id)
      const [said, restore] = [sheet(page).locator('.deleted').getByText('Deleted', { exact: true }), button(page, 'Restore')]
      await said.waitFor()
      assert.deepEqual([await inSight(said), await inSight(restore)], [true, true])
      await restore.tap()
      await button(page, 'Delete').waitFor()
    }))
  }

  test('ending a timer isn’t an edit, and a later start is one that says what it changed', () => visit(phone, async (page) => {
    await open(page, '')
    const id = await start(page, 'sleep')
    await button(page, 'End sleep').tap()
    await page.waitForTimeout(500)
    await back(page, id)
    await sheet(page).getByText('Logged by Robin, 2:20 pm').waitFor()
    assert.equal(await sheet(page).getByText(/Edited|Ended by/).count(), 0)
    await page.evaluate(() => (window.demo as Demo).move(300))
    await put(page, 'Started', '2026-12-22T14:15')
    await sheet(page).getByText('35 min', { exact: true }).waitFor()
    await save(page)
    await back(page, id)
    await sheet(page).getByText('Edited by Robin, 2:55 pm').tap()
    await sheet(page).getByText('Start 2:15 pm (was 2:20 pm)').waitFor()
  }))

  test('what takes back the end says so in the history', () => visit(phone, async (page) => {
    await open(page, '')
    const id = await start(page, 'sleep')
    await button(page, 'End sleep').tap()
    await page.waitForTimeout(700)
    await page.getByRole('button', { name: /^Undo/ }).first().tap()
    await page.waitForTimeout(500)
    assert.equal((await entry(page, id))!.running, true)
    await back(page, id)
    await button(page, 'End sleep').waitFor()
    await sheet(page).getByText('Logged by Robin, 2:20 pm').tap()
    await sheet(page).getByText('Resumed').waitFor()
    assert.deepEqual((await sheet(page).locator('.versions li').allInnerTexts()).map((one) => one.split('\n')[0]), ['Resumed', 'Ended', 'Logged'])
  }))

  test('a sleep that goes on has no end until one is given, and none before its start', () => visit(phone, async (page) => {
    await open(page, '')
    const id = await start(page, 'sleep')
    await page.evaluate((id) => { location.hash = `#/when/${id}/end` }, id) // An address from before
    await calm(page)
    assert.equal(await sheet(page).getByLabel('Ended').inputValue(), '')
    await sheet(page).getByText(/^Still asleep/).waitFor()
    await put(page, 'Ended', '2026-12-22T14:00')
    assert.ok(await button(page, 'Save changes The end is before the start').isDisabled())
    await put(page, 'Ended', '2026-12-22T14:45')
    await save(page)
    const { running, at, end } = (await entry(page, id))!
    assert.deepEqual([running, end! - at], [undefined, 1500])
  }))

  test('a feed can be given its other side, and its minutes', () => visit(phone, async (page) => {
    await open(page, '')
    const id = await start(page, 'breast')
    await button(page, 'End feed').tap()
    await page.waitForTimeout(700)
    await back(page, id)
    await sheet(page).getByText('Both', { exact: true }).tap()
    await button(page, 'Add details').tap()
    const right = sheet(page).getByRole('group', { name: 'Right side' })
    const had = parseInt(await right.locator('output').innerText())
    await right.getByRole('button', { name: /1 minute less/ }).tap()
    await save(page)
    const { at, end, d } = (await entry(page, id))!
    const minutes = (from: number, to: number) => Math.round((to - from) / 60)
    const sides = (d as { sides: { side: string; at: number; end: number }[] }).sides
    assert.deepEqual(sides.map((one) => one.side), ['left', 'right'])
    assert.deepEqual([minutes(sides[1]!.at, sides[1]!.end), sides[0]!.at, sides[1]!.end], [had - 1, at, end])
  }))

  test('the history of a feed counts the minutes of its sides as the form does', () => visit(phone, async (page) => {
    await open(page, 'entry/{breast}')
    const id = await page.evaluate(() => location.hash.split('/')[2]!)
    await button(page, 'Add details').tap()
    const each = sheet(page).locator('.counter')
    const [left, right] = (await each.evaluateAll((all) => all.map((one) => `${one.querySelector('legend')!.textContent!.split(' ')[0]!.toLowerCase()} ${one.querySelector('output')!.textContent}`))).map((one) => one.replace(/\s/g, '\\s'))
    await sheet(page).getByRole('group', { name: 'First side' }).getByText('Right', { exact: true }).tap()
    await save(page)
    await back(page, id)
    await sheet(page).getByText(/^Logged by /).tap()
    await sheet(page).getByText(new RegExp(`\\(was ${left}, ${right}\\)`)).waitFor()
  }))

  test('a past sleep over one that’s logged says so', () => visit(phone, async (page) => {
    await open(page, 'log/sleep')
    await sheet(page).locator('label', { hasText: 'Log past sleep' }).tap()
    for (let i = 0; i < 6; i++) await button(page, 'Longer').tap()
    await sheet(page).getByText(/^A sleep from .* is already logged$/).waitFor()
    assert.ok(await sheet(page).locator('.foot .chief').isEnabled())
  }))

  test('what the other parent changes meanwhile stays', () => visit(phone, async (page) => {
    await open(page, 'entry/{diaper}')
    const id = await page.evaluate(() => location.hash.split('/')[2]!)
    await sheet(page).getByText('Dirty', { exact: true }).tap()
    await page.evaluate((id) => {
      const { ash, clover } = window.demo as Demo
      return ash!.change({ op: 'edit', id, base: clover.entries.value.get(id)!.entry.rev, set: { note: 'New cream' } })
    }, id)
    await page.waitForFunction((id) => (window.demo as Demo).clover.entries.value.get(id)!.entry.note, id)
    await save(page)
    const is = (await entry(page, id))!
    assert.deepEqual([(is.d as { what: string }).what, is.note], ['dirty', 'New cream'])
  }))

  test('whoever else ended it is named', () => visit(phone, async (page) => {
    await open(page, '')
    const id = await start(page, 'sleep')
    await page.evaluate((id) => {
      const { ash, clover } = window.demo as Demo
      return ash!.change({ op: 'stop', id, base: clover.entries.value.get(id)!.entry.rev, end: clover.now() })
    }, id)
    await sheet(page).getByText('Ended by Ash, 2:50 pm').waitFor()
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
  for (const [width, height] of [[390, 844], [320, 568]] as const) {
    test(`while a temperature is typed, at ${width}×${height}`, () => visit({ width, height }, async (page) => {
      await open(page, 'temperature')
      const before = await places(page)
      await type(page, '1009')
      await stay(page, before)
    }))
  }
  // Save says more and more, on a phone where the page isn't as tall as it could be.
  test(`while both twins get their numbers`, () => visit({ width: 430, height: 932 }, async (page) => {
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
