// What Today says about a tap, and what its buttons do, with a clock that goes on
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const phone = { width: 390, height: 844 }
async function open(page: Page, state: State = 'usual') {
  page.setDefaultTimeout(6000 * patience)
  await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20`)
  await page.waitForSelector('.page.today .slot', { state: 'attached' })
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
const slot = (page: Page) => page.locator('.page.today .slot')
const receipt = (page: Page) => slot(page).locator('.receipt')
const says = (page: Page, words: string) => receipt(page).getByText(words, { exact: true }).waitFor()
// What Clover has of the last hour
const has = (page: Page) => page.evaluate(() => {
  const { clover } = window.demo as unknown as Demo
  return [...clover.entries.value.values()].map((one) => one.entry).filter((one) => !one.removed && one.at > clover.now() - 1800)
    .sort((a, b) => a.at - b.at).map((one) => (one.kind === 'diaper' ? `${one.kind} ${one.d.what}` : one.kind === 'bottle' ? `${one.kind} ${Math.round(one.d.ml ?? 0)}` : one.kind))
})

describe('what was just logged', { concurrency: 6 }, () => {
  for (const how of ['Done', 'Close']) test(`after several past entries Today says how many, with ${how}`, { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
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
    assert.match(await receipt(page).innerText(), /Last: 3 oz breast milk/)
    assert.deepEqual((await has(page)).sort(), ['bottle 89', 'diaper wet'])
    await page.waitForTimeout(400)
    await receipt(page).getByRole('button', { name: 'Undo last entry' }).click()
    await says(page, '3 oz bottle deleted')
    assert.deepEqual(await has(page), ['diaper wet'])
  }))
  for (const look of tested) {
    test(`Undo takes back one tap at a time, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, ...phone }, async (page) => {
      await open(page)
      await tap(page, 'Wet')
      await says(page, 'Wet diaper')
      await tap(page, 'Also dirty')
      await says(page, 'Wet and dirty diaper')
      assert.deepEqual(await has(page), ['diaper both'])
      await tap(page, 'Undo change')
      await says(page, 'Wet diaper')
      assert.deepEqual(await has(page), ['diaper wet'])
      await tap(page, 'Undo')
      await says(page, 'Wet diaper deleted')
      assert.deepEqual(await has(page), [])
      await tap(page, 'Restore')
      await says(page, 'Wet diaper')
      assert.deepEqual(await has(page), ['diaper wet'])
    }))
  }

  for (const text of ['phone', 'larger', 'largest'] as const) test(`the buttons that change an amount show its unit on a small phone too, text ${text}`, { timeout: 60_000 * patience }, () => visit({ look: 'hills', width: 320, height: 568, text }, async (page) => {
    await open(page)
    await page.locator('.dock').getByRole('button', { name: /bottle/i }).first().click()
    const more = receipt(page).getByRole('button', { name: '½ oz more' })
    await more.waitFor()
    assert.match(await more.innerText(), /^\+½\s+oz$/)
  }))

  test('a second bottle within minutes says that it is another one', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    const bottle = page.locator('.dock').getByRole('button', { name: /bottle/i }).first()
    await bottle.click()
    await says(page, '3 oz breast milk')
    await pass(page, 4)
    await bottle.click()
    await says(page, 'Another bottle, 3 oz')
    await page.getByRole('button', { name: '½ oz more' }).click()
    await says(page, 'Another bottle, 3½ oz')
    await receipt(page).getByText('2:24 pm, last\u00a0one 2:20 pm').waitFor()
    assert.deepEqual(await has(page), ['bottle 89', 'bottle 104'])
    await tap(page, 'Undo change')
    await says(page, 'Another bottle, 3 oz')
    await tap(page, 'Undo')
    await says(page, '3 oz bottle deleted')
    assert.deepEqual(await has(page), ['bottle 89'])
  }))

  // Undo would take the other parent's correction along, so the button is called what it does.
  test('where somebody else changed it since, Undo becomes Delete', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    await tap(page, 'Wet')
    await says(page, 'Wet diaper')
    await page.evaluate(async () => {
      const { clover, ash } = window.demo as unknown as Demo
      const [one] = [...clover.entries.value.values()].map((it) => it.entry).filter((it) => it.kind === 'diaper' && !it.removed).sort((a, b) => b.at - a.at)
      await ash.change({ op: 'edit', id: one!.id, base: one!.rev, set: { d: { what: 'both' } } })
    })
    await says(page, 'Wet and dirty diaper')
    await receipt(page).getByRole('button', { name: 'Delete entry', exact: true }).waitFor()
    assert.equal(await receipt(page).getByRole('button', { name: 'Undo' }).count(), 0)
  }))

  test('it says when a feed began, how long it took and from when to when', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    await page.locator('.feed .main').click()
    await says(page, 'Breastfeed started')
    await tap(page, 'Start 5 min earlier')
    await receipt(page).getByText('2:15 pm').waitFor()
    await receipt(page).getByRole('button', { name: 'Undo change' }).waitFor()
    await pass(page, 8)
    await page.getByRole('button', { name: /^End feed/ }).click()
    await says(page, 'Breastfed for 13 min')
    await receipt(page).getByText('2:15 to 2:28 pm').waitFor()
    await page.locator('.today .words').getByText('Last feed started').waitFor()
  }))

  // What was forgotten is put right from the line that says what was just logged, and one tap takes that back alone.
  test('a bottle for a baby who is still down as asleep ends the sleep with one tap', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page, 'asleep')
    const asleep = () => page.evaluate(() => (window.demo as unknown as Demo).clover.running.value.map((one) => one.entry.kind).filter((kind) => kind === 'sleep').length)
    await page.locator('.dock').getByRole('button', { name: /bottle/i }).first().click()
    await tap(page, 'End sleep')
    await receipt(page).getByText(/sleep\u00a0ended/).waitFor()
    assert.equal(await asleep(), 0)
    assert.equal(await receipt(page).getByRole('button', { name: 'End sleep' }).count(), 0)
    await tap(page, 'Undo change')
    await receipt(page).getByRole('button', { name: 'End sleep' }).waitFor()
    assert.equal(await asleep(), 1)
    assert.equal((await has(page)).filter((one) => one.startsWith('bottle')).length, 1, 'The bottle stays.')
  }))

  test('what was ended too early goes on', { timeout: 60_000 * patience }, () => visit({ look: 'blocks', ...phone }, async (page) => {
    await open(page, 'asleep')
    const began = () => page.evaluate(() => (window.demo as unknown as Demo).clover.running.value.map((one) => one.entry.at))
    const before = await began()
    await tap(page, 'End sleep')
    assert.deepEqual(await began(), [])
    await receipt(page).getByRole('button', { name: 'Resume\u00a0sleep' }).or(receipt(page).getByRole('button', { name: 'Resume sleep' })).first().click()
    await says(page, 'Sleep resumed')
    await receipt(page).getByText(/^Since /).waitFor()
    assert.deepEqual(await began(), before)
  }))

  test('a timer that just began has its End beside it, and what was changed on its page is taken back first', { timeout: 60_000 * patience }, () => visit({ look: 'bloom', ...phone }, async (page) => {
    await open(page)
    await page.evaluate(() => { location.hash = '#/more' })
    await page.getByRole('button', { name: /^Start tummy time/ }).click()
    await says(page, 'Tummy time started')
    await receipt(page).locator('b').click() // Its page
    await page.getByRole('dialog').getByRole('button', { name: /15 min/ }).first().click()
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
    await receipt(page).getByText('2:05 pm').waitFor()
    await tap(page, 'Undo change')
    await receipt(page).getByText('2:20 pm').waitFor()
    await pass(page, 0.2)
    await receipt(page).getByRole('button', { name: 'End', exact: true }).click()
    assert.deepEqual(await page.evaluate(() => (window.demo as unknown as Demo).clover.running.value.length), 0)
  }))

  test('it makes room for a note after a minute, and without one it goes after ten', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    const note = slot(page).getByText(/^Ash sent you a heart/)
    await note.waitFor()
    await tap(page, 'Wet')
    await pass(page, 0.5)
    await says(page, 'Wet diaper')
    await pass(page, 1)
    await note.waitFor()
    assert.equal(await receipt(page).count(), 0)
    // The family of day 4 has only one, and it's gone once it has been opened.
    await open(page, 'day4')
    await slot(page).getByText('Day 4: what to expect').click()
    await page.getByRole('button', { name: 'Close' }).click()
    await tap(page, 'Wet')
    await pass(page, 5)
    await says(page, 'Wet diaper')
    await pass(page, 6)
    await receipt(page).waitFor({ state: 'detached' })
  }))

  for (const look of tested) {
    test(`with twins, every way to feed stands in the row of each, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 664 }, async (page) => {
      await open(page, 'twins')
      const press = async (name: string) => {
        await page.getByRole('button', { name }).first().click()
        await page.waitForTimeout(400)
      }
      const offers = async () => (await receipt(page).getByRole('button').allInnerTexts()).map((one) => one.replaceAll('\u00a0', ' '))
      await press(look === 'blocks' ? 'Lark: Log bottle, 3½ oz' : 'Lark: Log 3½ oz bottle') // In the order in which the words stand there
      await says(page, 'Lark: 3½ oz breast milk')
      assert.deepEqual((await offers()).slice(-4), ['−½ oz', '+½ oz', 'Same for Wren', 'Undo'])
      await press('Wren: Breastfeed, start left side')
      await says(page, 'Wren: Breastfeed started')
      assert.deepEqual((await offers()).slice(-2), ['Start 5 min earlier', 'Undo'], 'Lark was fed just now, so there is no “Same for Lark”.')
      await press('Wren: Switch side')
      await press('Wren: End feed')
      assert.deepEqual((await has(page)).sort(), ['bottle 104', 'breast'])
    }))
    test(`what twins do together takes one more tap, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
      await open(page, 'twins')
      for (const [name, title, one, other] of [['Log bath', 'Bath', 'Lark', 'Wren'], ['Start tummy time', 'Tummy time started', 'Wren', 'Lark']] as const) {
        await tap(page, 'More')
        await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
        await says(page, `${one}: ${title}`)
        await page.waitForTimeout(400)
        const row = await receipt(page).evaluate((all) => new Set([...all.querySelectorAll('button:not(.about)')].map((one) => Math.round(one.getBoundingClientRect().top))).size)
        assert.equal(row, 1, `${title}: its buttons stand in one row`)
        await receipt(page).getByRole('button', { name: `Same for ${other}` }).click()
        await says(page, `${other}: ${title}`)
        await page.waitForTimeout(400)
        assert.equal(await receipt(page).getByRole('button', { name: /^Same for/ }).count(), 0)
      }
      assert.deepEqual((await has(page)).sort(), ['bath', 'bath', 'tummy', 'tummy'])
    }))
    test(`on a low phone the receipt has the other ways to feed a twin, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, width: 320, height: 568 }, async (page) => {
      await open(page, 'twins')
      assert.equal(await page.getByRole('button', { name: /^Wren: Log .*bottle/ }).count(), 0)
      await page.getByRole('button', { name: /^Wren: Breastfeed, start/i }).click()
      await says(page, 'Wren: Breastfeed started')
      await page.waitForTimeout(400)
      await receipt(page).getByRole('button', { name: 'Bottle' }).click()
      await says(page, 'Wren: 3¼ oz breast milk')
      assert.deepEqual(await has(page), ['bottle 96'])
    }))
  }

  for (const look of tested) {
    test(`a helper with two babies sees beside each name what was logged, and can change the amount, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, ...phone }, async (page) => {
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
      await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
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
  }

  for (const state of ['helper', 'twinshelper']) {
    test(`a helper who ends a parent\u2019s sleep is offered only what Clover would save, ${state}`, { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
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

  for (const look of tested) {
    test(`everything that runs says for how long, and has its own End, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, ...phone }, async (page) => {
      await page.goto(`${demo}?state=usual&at=2026-12-22T14:20`)
      await page.locator('.page.today').waitFor()
      await page.evaluate(async () => {
        const { clover } = window.demo as unknown as Demo
        await clover.log({ kind: 'bath', at: clover.now() - 660, running: true, d: {} })
        await clover.log({ kind: 'tummy', at: clover.now() - 300, running: true, d: {} })
      })
      const rows = page.locator('.timers .receipt')
      await rows.nth(1).waitFor()
      // As it's painted: a line that's cut at its beginning would lose its number.
      const read = () => rows.evaluateAll((all) => all.map((row) => [...row.querySelectorAll('b, small')].map((line) => {
        const cut = parseFloat(/inset\(.* ([\d.]+)px\)/.exec(getComputedStyle(line).clipPath)?.[1] ?? '0')
        const words = document.createRange()
        words.selectNodeContents(line)
        return words.getBoundingClientRect().left < line.getBoundingClientRect().left + cut - 1 ? '(cut off)' : line.textContent!.trim()
      })))
      assert.deepEqual((await read()).sort(), [['Bath', '11 min'], ['Tummy time', '5 min']])
      await page.getByRole('button', { name: 'End bath' }).click()
      assert.deepEqual(await page.evaluate(() => (window.demo as unknown as Demo).clover.running.value.map((one) => one.entry.kind)), ['tummy'])
    }))
  }

  test('an older receipt is gone once somebody turns to the other child', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page, 'twins')
    const turn = (name: string) => page.locator('.shelf').filter({ hasText: name }).locator('.turn').click()
    await page.getByRole('button', { name: 'Wren, wet diaper' }).click()
    await says(page, 'Wren: Wet diaper')
    await pass(page, 2)
    await turn('Lark')
    await page.waitForTimeout(400)
    await turn('Wren')
    await page.waitForTimeout(400)
    assert.equal(await receipt(page).count(), 0)
  }))

  test('a temperature leads to when to call the doctor, and never says that it is a good one', { timeout: 60_000 * patience }, () => visit({ look: 'hills', ...phone }, async (page) => {
    await open(page)
    await page.evaluate(() => { location.hash = '#/temperature' })
    for (const key of ['9', '8', '6']) await page.getByRole('button', { name: key, exact: true }).click()
    await page.getByRole('button', { name: /^Save/ }).click()
    await says(page, '98.6 °F')
    await page.waitForTimeout(500)
    await tap(page, 'When to call the doctor')
    await page.getByRole('heading', { name: 'When to call the doctor' }).waitFor()
    await page.locator('dialog[open]').getByText('Call 911 for any of these:').waitFor()
  }))
})

describe('the picture', { concurrency: 3 }, () => {
  const firstWords = { hills: /^Front row: the last 24 hours/, bloom: /^The flower shows the last 12 hours/, blocks: /^The strip shows the last 24 hours/ }
  for (const look of tested) test(`a new phone reads what ${look} shows, once, and a finger brings the key`, { timeout: 60_000 * patience }, () => visit({ look, ...phone, fresh: true }, async (page) => {
    await open(page)
    const words = slot(page).getByText(firstWords[look])
    await words.waitFor()
    const key = page.locator('.key')
    assert.equal(await key.evaluate((el) => getComputedStyle(el).opacity), '0')
    const { x, y, width, height } = (await page.locator('.lookback').first().boundingBox())!
    await page.locator('.lookback').first().dispatchEvent('pointerdown', { pointerId: 1, bubbles: true, clientX: x + width / 2, clientY: y + height / 2, button: 0, isPrimary: true, pointerType: 'touch' })
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.key')!).opacity) > .9)
    await key.getByText(look === 'bloom' ? 'Diaper' : 'Feed', { exact: true }).waitFor()
    await page.locator('.lookback').first().dispatchEvent('pointerup', { pointerId: 1, bubbles: true, clientX: x + width / 2, clientY: y + height / 2, pointerType: 'touch' })
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.key')!).opacity) < .1)
    // Once the phone has been put away, it was read.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await words.waitFor({ state: 'detached' })
  }))
})
