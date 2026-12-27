// What Settings promises, tried by hand on the demo page: a change is kept or says why not, what's removed can come back,
// and two phones leave each other's changes alone.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { codes } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { SingleKind } from '../../src/core/index.ts'
import { odd, sensor } from '../../src/words/settings.ts'
import { demo, times, visit } from './demo.ts'

const phone = { width: 390, height: 844 }
async function open(page: Page, address: string, state = 'usual') {
  page.setDefaultTimeout(5000)
  await page.goto(`${demo}?at=2026-12-22T14:20&state=${state}`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
  await page.evaluate(() => (window.demo as Demo).ready)
  await go(page, address)
}
async function go(page: Page, address: string) {
  await page.evaluate((to) => { location.hash = `#/${to}` }, address)
  await page.waitForTimeout(300)
}
const sheet = (page: Page) => page.locator('dialog[open]').last()
const tap = (page: Page, name: string | RegExp) => sheet(page).getByRole('button', { name, exact: typeof name === 'string' }).first().tap()
const says = (page: Page, words: string | RegExp) => sheet(page).getByText(words).first().waitFor()
// What Clover itself has by now
const kept = (page: Page, kind: SingleKind | 'child') => page.evaluate((kind) => {
  const newest = (window.demo as Demo).home.versions.filter((one) => one.kind === kind).at(-1)!
  return JSON.parse((newest.d as { json: string }).json) as Record<string, any>
}, kind)
// Another parent's phone changes a list there.
const fromAsh = (page: Page, kind: SingleKind, name: string, how: 'first' | 'another') => page.evaluate(async ([kind, name, how]) => {
  const { home, ash } = window.demo as Demo
  const newest = home.versions.filter((one) => one.kind === kind).at(-1)!
  const members = JSON.parse((newest.d as { json: string }).json)
  members[name!] = how === 'first' ? members[name!].slice(1) : [...members[name!], { title: 'Walks', text: 'By the river.' }]
  await ash.change({ op: 'edit', id: newest.id, base: newest.rev, set: { d: { json: JSON.stringify(members) } } })
}, [kind, name, how])

describe('Settings', { concurrency: 4 }, () => {
  const setUpTo = async (page: Page) => {
    await page.goto(`${demo}?state=new#join=${codes.setup}`)
    await page.getByRole('textbox').first().fill('Robin')
    await page.waitForTimeout(450) // A quick second tap doesn't answer the next question.
    await page.getByRole('button', { name: 'Continue' }).tap()
  }
  for (const [place, there] of Object.entries({ Settings: (page: Page) => open(page, 'settings/look'), setup: setUpTo })) {
    test(`${place} opens on a phone that chose a look when there were three, and offers none`, () => visit(phone, async (page) => {
      await page.addInitScript(() => localStorage.setItem('clover.choices', '{"look":"blocks","text":"larger"}'))
      const wrong: string[] = []
      page.on('pageerror', (error) => wrong.push(error.message))
      await there(page)
      await page.waitForTimeout(600)
      assert.equal(await page.getByText(/Hills|Bloom|Blocks/).count(), 0)
      assert.equal(await page.evaluate(() => document.documentElement.dataset.text), 'larger')
      assert.deepEqual(wrong, [])
    }))
  }

  test('setup has three pages, and what was answered is still there when somebody comes back to it', () => visit(phone, async (page) => {
    page.setDefaultTimeout(5000)
    await setUpTo(page)
    const answer = async (name: string | RegExp) => {
      await page.waitForTimeout(450)
      await page.getByRole('button', { name }).first().tap()
    }
    const says = (words: string) => page.locator('.asking').getByText(words).first().waitFor()
    await says('2 of 3')
    await answer('Continue')
    await says('Choose “Already born” or “Not born yet” first')
    await page.getByLabel('Already born').check({ force: true })
    await answer('Continue')
    await says('Choose the birth date first')
    await page.getByLabel('Not born yet').check({ force: true })
    await answer('Continue') // The due date can wait.
    await says('3 of 3')
    await answer('Back')
    assert.ok(await page.getByLabel('Not born yet').isChecked())
    await answer('Add twin')
    await page.getByLabel('First baby’s name').fill('Wren')
    await page.getByLabel('Second baby’s name').fill('Lark')
    await page.getByLabel('Already born').check({ force: true })
    await page.getByLabel('Birth date', { exact: true }).fill('2026-12-18')
    await page.getByLabel('Lark’s birth date').fill('2026-12-19')
    await answer('Continue')
    await answer(/^United States/)
    await page.getByLabel('Country').selectOption('DE')
    assert.ok(await page.getByLabel('milliliters').isChecked())
    await page.getByLabel('°F').check({ force: true })
    await answer('Save')
    await says('Milliliters, kilograms, centimeters and °F')
    await answer('Back')
    assert.equal(await page.getByLabel('Lark’s birth date').inputValue(), '2026-12-19')
    await answer('Continue')
    await answer('Get started')
    await page.locator('.front').getByRole('button', { name: 'Log feed' }).waitFor()
    const [born, family, units] = await page.evaluate(() => {
      const all = (window.demo as Demo).home.versions.filter((one) => 'json' in one.d).map((one) => [one.kind, JSON.parse((one.d as { json: string }).json)] as const)
      return [all.filter(([kind]) => kind === 'child').slice(-2).map(([, d]) => [d.name, d.born]), all.findLast(([kind]) => kind === 'family')![1], all.findLast(([kind]) => kind === 'units')![1]]
    })
    assert.deepEqual(born, [['Wren', '2026-12-18'], ['Lark', '2026-12-19']])
    assert.deepEqual([family.country, family.feeds, units.temperature, units.volume], ['DE', 'both', 'F', 'ml'])
  }))

  test(`Today has the two buttons that were chosen, in that order`, () => visit(phone, async (page) => {
    await open(page, 'settings/track')
    await sheet(page).getByRole('combobox', { name: 'Left card on Today' }).selectOption('medicine')
    await sheet(page).getByRole('combobox', { name: 'Right card on Today' }).selectOption('pump')
    await page.waitForTimeout(300)
    await page.evaluate(() => { location.hash = '#/' })
    const today = page.locator('.front')
    await today.getByRole('button', { name: 'Start pumping' }).tap()
    await today.getByRole('button', { name: 'End pumping' }).waitFor()
    const names = await today.locator('.factcard h2').allInnerTexts()
    assert.deepEqual(names.map((one) => one.split(/\s/)[0]), ['Medicine', 'Pumping'])
    assert.ok((await page.evaluate(() => (window.demo as Demo).home.versions.filter((one) => one.kind === 'pump').at(-1)))?.running)
    await page.waitForTimeout(1600) // A second tap within a moment is the same one.
    await today.getByRole('button', { name: 'End pumping' }).tap()
    await page.locator('dialog[open]').getByRole('heading', { name: 'Amount pumped' }).waitFor()
    await page.evaluate(() => { location.hash = '' })
    await today.getByRole('button', { name: 'Start pumping' }).waitFor()
    await today.getByRole('button', { name: 'Add medicine' }).tap()
    await page.locator('dialog[open]').getByText('Medicine').first().waitFor()
  }))

  test('a name is kept at once, and one that Clover refused goes back and can be tried again', () => visit(phone, async (page) => {
    await open(page, 'settings/family')
    const name = sheet(page).getByRole('textbox', { name: 'Baby’s name' })
    await name.fill('Wren Rose')
    await name.press('Enter')
    await sheet(page).locator('.went.done').waitFor()
    assert.equal((await kept(page, 'child')).name, 'Wren Rose')
    await page.evaluate(() => (window.demo as Demo).fault('refused'))
    await name.fill('Rose')
    await name.press('Enter')
    await says(page, /^Not saved\./)
    assert.equal(await name.inputValue(), 'Wren Rose')
    await tap(page, 'Try again')
    await sheet(page).locator('.went.done').waitFor()
    assert.deepEqual([await name.inputValue(), (await kept(page, 'child')).name], ['Rose', 'Rose'])
  }))

  test('while ages are hidden no page of a parent says how old, and logging still works', () => visit(phone, async (page) => {
    await open(page, 'settings/family')
    const old = /\d+ (day|week|month|year)s?\b/
    const said = async (address: string) => {
      await go(page, address)
      return page.locator('dialog[open], .app').last().innerText()
    }
    assert.match(await said(''), old)
    await go(page, 'settings/family')
    const hide = 'Hide age, milestones and baby book', hidden = async () => !!(await kept(page, 'family')).paused
    await tap(page, hide)
    await says(page, `${hide}?`)
    await tap(page, 'Cancel')
    assert.equal(await hidden(), false)
    await tap(page, hide)
    await says(page, `${hide}?`)
    await tap(page, 'Hide on all phones')
    await says(page, 'Age, milestones and baby book are hidden')
    assert.ok(await hidden())
    for (const address of ['', 'more', 'us', 'days', 'book', 'settings']) assert.doesNotMatch((await said(address)).replace('Average per day, last 7 days', ''), old, address)
    await go(page, '')
    await page.locator('.front').getByRole('button', { name: 'Log diaper' }).tap()
    await page.getByRole('button', { name: 'Save wet diaper' }).tap()
    await page.waitForFunction(() => (window.demo as Demo).home.versions.at(-1)!.kind === 'diaper')
    await go(page, 'settings/family')
    await tap(page, 'Show age, milestones and baby book')
    await page.waitForTimeout(300)
    assert.match(await said(''), old)
  }))

  test('a hidden book says who hid it, and a parent shows it again from there', () => visit(phone, async (page) => {
    await open(page, 'book')
    const book = page.locator('.tabpage.book')
    await page.evaluate(() => void (window.demo as Demo).clover.share('family', { paused: true }))
    await book.getByText('You hid it').waitFor()
    assert.equal(await book.getByRole('button', { name: 'Add to baby book' }).count(), 0)
    await book.getByRole('button', { name: 'Show again on all phones' }).tap()
    await book.getByRole('button', { name: 'Add to baby book' }).waitFor()
    await page.evaluate(async () => {
      const { home, ash } = window.demo as Demo
      const { id, rev, d } = home.versions.findLast((one) => one.kind === 'family')!
      await ash.change({ op: 'edit', id, base: rev, set: { d: { json: JSON.stringify({ ...JSON.parse((d as { json: string }).json), paused: true }) } } })
    })
    await book.getByText('Ash hid it').waitFor()
  }))

  test('what was removed comes back where it was, with all its words', () => visit(phone, async (page) => {
    await open(page, 'settings/how')
    const before = await kept(page, 'howTo')
    await tap(page, 'Remove Bottles')
    await says(page, 'Removed Bottles')
    await page.waitForTimeout(300)
    assert.equal((await kept(page, 'howTo')).cards.length, before.cards.length - 1)
    await tap(page, 'Undo')
    await page.waitForTimeout(300)
    assert.deepEqual(await kept(page, 'howTo'), before)
  }))

  test('taking out Jo’s number says that Jo still has access, and nothing lies over that', () => visit(phone, async (page) => {
    await open(page, 'settings/contacts')
    await tap(page, 'Remove Jo’s number')
    await says(page, 'Removed Jo’s number. Jo still has access to Clover.')
    await page.waitForTimeout(300)
    assert.equal(await sheet(page).locator('.went.done').count(), 0)
  }))

  test('weight and length can be turned off like everything else, and what’s off says so', () => visit(phone, async (page) => {
    await open(page, 'settings/track')
    const weight = sheet(page).getByRole('switch', { name: 'Weight and length' })
    await weight.tap()
    assert.equal(await weight.isChecked(), false)
    await go(page, 'more')
    await page.locator('.mores').getByRole('button', { name: /body temperature/ }).waitFor()
    assert.equal(await page.locator('.mores').getByRole('button', { name: /^Growth/ }).count(), 0)
  }))

  test('something of the family’s own is there once it’s saved, and Save says what’s missing', () => visit(phone, async (page) => {
    await open(page, 'settings/track')
    const own = () => page.evaluate(() => (window.demo as Demo).home.versions.filter((one) => one.kind === 'item').map((one) => (one.kind === 'item' ? [one.d.name, one.d.unit ?? '', !!one.d.timed] : [])))
    const before = await own()
    await tap(page, 'Add your own')
    await says(page, 'Type a name first')
    await page.waitForTimeout(600) // The page has come up.
    const name = sheet(page).getByRole('textbox', { name: 'Name' })
    await name.fill('Vitamin C')
    await sheet(page).getByRole('radio', { name: 'How many' }).check({ force: true })
    await says(page, 'Type a unit first')
    assert.deepEqual(await own(), before)
    await sheet(page).getByRole('textbox', { name: 'Unit' }).fill('drops')
    await tap(page, 'Save')
    await page.waitForTimeout(600)
    await sheet(page).getByRole('button', { name: 'Vitamin C Logs how many drops' }).waitFor()
    assert.deepEqual(await own(), [...before, ['Vitamin C', 'drops', false]])
    // Whatever was typed before Close isn't added.
    await tap(page, 'Add your own')
    await sheet(page).getByRole('textbox', { name: 'Name' }).fill('Songs')
    await tap(page, /^Back/)
    await page.waitForTimeout(600)
    await says(page, 'Tracked')
    assert.equal((await own()).length, before.length + 1)
  }))

  test('a sheet that’s opened again while it still slides away begins anew', () => visit(phone, async (page) => {
    await open(page, 'settings/track')
    await tap(page, 'Add your own')
    const name = sheet(page).getByRole('textbox', { name: 'Name' })
    await name.fill('Songs')
    await page.waitForTimeout(400)
    await page.evaluate(() => new Promise<void>((done) => {
      addEventListener('popstate', () => setTimeout(() => {
        [...document.querySelectorAll('button')].find((one) => one.innerText.includes('Add your own'))!.click()
        done()
      }, 60), { once: true })
      history.back()
    }))
    await page.waitForTimeout(500)
    assert.equal(await name.inputValue(), '')
  }))

  test('another thermometer puts Clover’s right, and its own can come back', () => visit(phone, async (page) => {
    await open(page, 'settings/sensor')
    const offset = () => page.evaluate(() => (window.demo as Demo).home.settings.temperatureOffsetC)
    const other = sheet(page).getByLabel('Temperature on another thermometer')
    const write = async (words: string) => { await other.fill(words); await other.press('Enter') }
    await says(page, /^The Clover box measures 71\.2.°F\. If another thermometer/)
    await write('69.5')
    await says(page, /^The Clover box measures 69\.4.°F, with a correction of −1\.8.°F$/)
    assert.equal(await offset(), -1)
    assert.equal(await other.inputValue(), '') // It isn't what Clover says, so it doesn't stay.
    await write('20') // Somebody with a thermometer in °C
    await says(page, 'Not saved. Check the number and enter it again.')
    assert.equal(await offset(), -1)
    await tap(page, 'Remove correction')
    await says(page, /^The Clover box measures 71\.2.°F\. If another thermometer/)
    assert.equal(await offset(), 0)
  }))

  test('what’s wrong with a number stays there when Clover has saved the one before it', () => visit(phone, async (page) => {
    await open(page, 'settings/sensor')
    await page.evaluate(() => { // As on slow Wi-Fi
      const { api } = (window.demo as Demo).clover, send = api.setSettings.bind(api)
      api.setSettings = async (some) => { await new Promise((later) => setTimeout(later, 500)); return send(some) }
    })
    const other = sheet(page).getByLabel(sensor.other)
    for (const typed of ['69.5', '20']) { await other.fill(typed); await other.press('Enter') }
    await says(page, odd)
    await page.waitForTimeout(1000)
    assert.equal(await page.evaluate(() => (window.demo as Demo).home.settings.temperatureOffsetC), -1)
    assert.ok(await sheet(page).getByText(odd).isVisible())
  }))

  // Many people tap everything twice, and by then something else may lie under the finger.
  const taps = async (page: Page, name: string | RegExp, times: number, apart = 150, role: 'button' | 'radio' = 'button') => {
    const found = page.getByRole(role, { name, exact: role === 'radio' })
    const button = role === 'radio' ? sheet(page).locator('label').filter({ has: found }).first() : sheet(page).getByRole(role, { name }).first()
    await button.scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    const { x, y, width, height } = (await button.boundingBox())!
    let [last, longest] = [0, 0]
    for (; times; --times) {
      const at = Date.now()
      if (last) longest = Math.max(longest, at - last)
      last = at
      await page.touchscreen.tap(x + width / 2, y + height / 2)
      await page.waitForTimeout(apart)
    }
    await page.waitForTimeout(400)
    return longest
  }
  test('quiet hours that are turned off and on again have their own times', () => visit(phone, async (page) => {
    await open(page, 'settings/lights')
    const hours = () => sheet(page).locator('.fillin').allInnerTexts()
    const before = await hours()
    assert.equal(before.length, 2)
    const turn = sheet(page).getByRole('switch', { name: /^Quiet hours/ })
    await turn.tap()
    await sheet(page).locator('.fillin').first().waitFor({ state: 'detached' })
    await turn.tap()
    await sheet(page).locator('.fillin').first().waitFor()
    assert.deepEqual(await hours(), before)
  }))
  test('Change flower shows the flowers where it stands, and the old address of them does too, and says why a pale one can’t be chosen', () => visit({ width: 390, height: 700 }, async (page) => {
    await open(page, 'settings/person/1')
    assert.equal(await sheet(page).locator('.bed').count(), 0)
    await tap(page, 'Change flower')
    const said = sheet(page).getByText('Faded flowers belong to somebody else')
    await said.waitFor()
    await page.waitForFunction(() => { const { top, bottom } = document.querySelector('dialog[open]:last-of-type .bed')!.getBoundingClientRect(); return top > 0 && bottom < innerHeight })
    await go(page, 'settings/look/flower')
    await sheet(page).locator('.bed').waitFor()
    assert.match(await page.evaluate(() => location.hash), /settings\/person\/1\/flower/)
  }))
  test('at night two people’s flowers of one shape still look different', () => visit(phone, async (page) => {
    await page.goto(`${demo}?state=usual&at=${times.night}`)
    await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
    const looks = await page.evaluate(() => ['marigold', 'peony', 'iris', 'cornflower', 'buttercup', 'sage'].map((name) => {
      const box = document.createElement('span')
      box.dataset.flower = name
      box.innerHTML = '<svg class="flower" fill="currentColor"><path d="M0 0H9V9Z"/></svg>'
      document.querySelector('.app')!.append(box)
      const { fill, stroke, opacity, color } = getComputedStyle(box.firstElementChild!)
      box.remove()
      return [fill, stroke, opacity, color].join()
    }))
    assert.equal(new Set(looks).size, 6, looks.join('\n'))
  }))
  const quick = 330 // On a busy machine the second of two taps may come later than that.
  for (const text of ['phone', 'largest'] as const) {
    test(`two quick taps do what one does, with the text size ${text}`, () => visit({ ...phone, text }, async (page) => {
      await open(page, 'settings')
      for (const [address, name, then] of [
        ['settings', /^Room and lights/, /^During these hours/],
        ['settings/person/2', 'Remove phone', /Entries by Ash are kept/],
        ['settings/how', 'Remove Bottles', 'Removed Bottles'],
        ['settings/family', 'Hide age, milestones and baby book', 'Hide age, milestones and baby book?'],
        ['drawings', /^Drawing of month 3/, 'Month 3'],
      ] as const) {
        for (let tries = 0; tries < 6; tries++) {
          await go(page, address)
          if (await taps(page, name, 2) < quick) break
          await open(page, 'settings') // Too late to be a quick one, so begin again.
        }
        await says(page, then)
      }
    }))
  }
  // A diaper's colors and a sleep's length come up right where the finger was.
  test(`two quick taps on what it was choose nothing below it`, () => visit(phone, async (page) => {
    await open(page, 'settings')
    const wet = await page.evaluate(() => [...(window.demo as Demo).clover.entries.value.values()].map((one) => one.entry)
      .filter((one) => one.kind === 'diaper' && one.d.what === 'wet').sort((a, b) => b.at - a.at)[0]!.id)
    const chosen = async (address: string, name: string, times: number, apart: number) => {
      const role = address === 'past' ? 'button' : 'radio'
      for (let tries = 0; tries < 6; tries++) {
        await go(page, 'settings')
        await go(page, address)
        if (await taps(page, name, times, apart, role) < quick) break
      }
      return role === 'button' ? [await page.evaluate(() => location.hash)] : sheet(page).locator('label:has(:checked)').allInnerTexts()
    }
    for (const apart of [60, 120, 200]) {
      assert.deepEqual(await chosen('past', 'Sleep', 2, apart), await chosen('past', 'Sleep', 1, apart))
      assert.deepEqual(await chosen(`entry/${wet}`, 'Wet and dirty', 2, apart), ['Wet and dirty'])
      assert.deepEqual(await chosen(`entry/${wet}`, 'Wet', 1, apart), ['Wet'])
    }
  }))
  // A step too many leads out of the app.
  test('two quick taps on the way back or on Today go back one step', () => visit(phone, async (page) => {
    await open(page, '')
    for (const [there, name] of [['More', 'Today'], ['Journal', 'Today'], ['More', 'Today']] as const) {
      await page.getByRole('button', { name: new RegExp(`^${there}`) }).click()
      await page.waitForTimeout(600)
      await page.getByRole('button', { name, exact: true }).last().click({ clickCount: 2 })
      await page.waitForTimeout(600)
      assert.deepEqual(await page.evaluate(() => [location.hash, !!document.querySelector('.app')?.textContent, document.querySelectorAll('dialog[open]').length]), ['#/', true, 0], `${name} after ${there}`)
    }
  }))
  test('quick taps on an arrow go as many days', () => visit(phone, async (page) => {
    await open(page, 'keep/2026-12-19')
    await taps(page, 'Previous day', 3)
    await says(page, 'December 16')
  }))

  test('two phones that write in the same list while apart keep what both wrote', () => visit(phone, async (page) => {
    await open(page, 'settings/how')
    await page.evaluate(() => (window.demo as Demo).away(true))
    const second = sheet(page).getByRole('textbox', { name: 'Bottles: Note' })
    await second.fill('Warm them in the sink.')
    await second.press('Tab')
    await says(page, 'Not synced yet')
    await fromAsh(page, 'howTo', 'cards', 'another')
    await fromAsh(page, 'howTo', 'cards', 'first')
    await page.evaluate(() => (window.demo as Demo).away(false))
    await page.waitForTimeout(1500)
    const { cards } = await kept(page, 'howTo')
    assert.deepEqual([cards[0].text, cards.at(-1).title, cards.length], ['Warm them in the sink.', 'Walks', 4])
    assert.equal(await page.evaluate(() => (window.demo as Demo).clover.held.value.length), 0) // Nobody is asked which one to keep.
  }))

  test('Clover’s Wi-Fi page says that whoever is on it could read along', () => visit(phone, async (page) => {
    await open(page, 'wifi')
    await says(page, /without encryption, so anyone who has the password could read them\./)
  }))

  // Whoever asked for more time has two places on Clover's list, and the old one stays first.
  test('a person’s page is about the phone that has access, and a change is for all of theirs', () => visit(phone, async (page) => {
    await open(page, 'settings')
    await page.evaluate(() => {
      const { home } = window.demo as Demo
      const old = home.phones.places.find((one) => one.phone === 3)!
      Object.assign(old, { ends: home.utc - 3600, seen: home.utc - 600, may: ['diaper'] })
      for (const add of [5, 6]) home.phones.add({ phone: add, person: 3, role: 'helper', in: true, name: 'Jo', may: ['breast', 'bottle', 'tube', 'diaper', 'sleep'], ends: home.utc + 57000, seen: null })
      home.tell('access')
    })
    const may = () => page.evaluate(() => (window.demo as Demo).home.phones.places.filter((one) => one.person === 3).map((one) => (one.may ?? []).toSorted().join(' ')))
    await go(page, 'settings/people')
    await sheet(page).getByRole('button', { name: /^Jo .*Access until/ }).waitFor()
    await go(page, 'settings/person/3')
    assert.equal(await sheet(page).getByText('Access ended').count(), 1) // Only the old phone's own line
    await tap(page, /^Change what Jo can log/)
    await sheet(page).locator('.toggle', { hasText: 'Feeds and bottles' }).tap()
    await sheet(page).locator('.went.done').waitFor()
    assert.deepEqual(await may(), ['diaper', 'diaper sleep', 'diaper sleep'])
  }))

  test('a child goes only after a question, comes back with Undo, and is called a child among what was deleted', () => visit(phone, async (page) => {
    await open(page, 'family')
    await page.evaluate(() => (window.demo as Demo).clover.log({ kind: 'child', d: { json: JSON.stringify({ name: 'Max' }) } }))
    await page.waitForTimeout(600)
    await go(page, 'settings/family')
    const isThere = () => page.evaluate(() => [...(window.demo as Demo).clover.entries.value.values()].some(({ entry }) => entry.kind === 'child' && !!entry.d.json?.includes('Max') && !entry.removed))
    await tap(page, 'Remove Max')
    await says(page, 'Remove Max from Clover? Nothing has been logged for Max yet, so no entries are deleted.')
    await page.waitForTimeout(900) // Two quick taps don't remove anything.
    await tap(page, 'Keep Max')
    assert.equal(await isThere(), true)
    await tap(page, 'Remove Max')
    await page.waitForTimeout(900)
    await tap(page, 'Remove Max')
    await says(page, 'Removed Max')
    assert.equal(await isThere(), false)
    await page.waitForTimeout(600)
    await go(page, 'removed')
    await says(page, 'Max (child)')
    await says(page, /^Removed by Robin/)
    await go(page, 'settings/family')
    assert.equal(await isThere(), false)
    await go(page, 'removed')
    await sheet(page).locator('li', { hasText: 'Max (child)' }).getByRole('button', { name: 'Restore' }).tap()
    await says(page, 'Restored')
    await go(page, 'settings/family')
    await tap(page, 'Remove Max')
    await page.waitForTimeout(900)
    await tap(page, 'Remove Max')
    await tap(page, 'Undo')
    await sheet(page).getByRole('button', { name: 'Remove Max' }).waitFor()
    assert.equal(await isThere(), true)
  }))

  test('nobody is born by looking at the page that asks for it', () => visit(phone, async (page) => {
    await open(page, 'family')
    await page.evaluate(() => (window.demo as Demo).clover.log({ kind: 'child', d: { json: JSON.stringify({ name: 'Max' }) } }))
    await page.waitForTimeout(600)
    await go(page, 'born/2')
    await says(page, 'Has Max been born?')
    await says(page, 'Choose the birth date first')
    assert.equal((await kept(page, 'child')).born, undefined)
    await sheet(page).locator('input[type=date]').fill('2026-12-22')
    await sheet(page).locator('input[type=time]').fill('23:10')
    await tap(page, 'Save')
    await says(page, 'This time is in the future')
    await sheet(page).locator('input[type=time]').fill('04:10')
    await tap(page, 'Save')
    await page.locator('dialog[open]').waitFor({ state: 'detached' })
    assert.deepEqual(await kept(page, 'child'), { name: 'Max', born: '2026-12-22', bornAt: 250 })
  }))

  test('what a helper could log before notes and own types were two things stays as it was', () => visit(phone, async (page) => {
    await open(page, 'settings')
    const may = () => page.evaluate(() => (window.demo as Demo).home.phones.places.find((one) => one.phone === 3)!.may!.toSorted())
    const label = (name: string) => sheet(page).locator('.toggle', { hasText: new RegExp(`^${name}$`) })
    const change = async (name: string) => {
      const was = String(await may())
      await label(name).tap()
      for (let i = 0; i < 40 && String(await may()) === was; i++) await page.waitForTimeout(50)
    }
    await page.evaluate(() => {
      const { home } = window.demo as Demo
      home.phones.places.find((one) => one.phone === 3)!.may = ['diaper', 'note', 'custom']
      home.tell('access')
    })
    await go(page, 'settings/person/3')
    await tap(page, /^Change what Jo can log/)
    for (const one of ['Notes', 'Your own types', 'Diapers']) await label(one).locator(':checked').waitFor({ state: 'attached' })
    await change('Notes')
    assert.deepEqual(await may(), ['custom', 'diaper'])
    await change('Notes')
    assert.deepEqual(await may(), ['custom', 'diaper', 'note'])
    // A family that has none isn't asked about them, and another change leaves the right alone.
    await page.evaluate(async () => {
      const { clover } = window.demo as Demo
      for (const { entry } of clover.entries.value.values()) if (entry.kind === 'item') await clover.remove(entry.id)
    })
    await label('Your own types').waitFor({ state: 'detached' })
    await change('Sleep')
    assert.deepEqual(await may(), ['custom', 'diaper', 'note', 'sleep'])
  }))

  test('an invited helper can log notes, unless a parent takes them out', () => visit(phone, async (page) => {
    await open(page, 'join/helper')
    await tap(page, /^Change what the helper can log/)
    assert.deepEqual(await sheet(page).locator('.toggle:has(:checked)').allInnerTexts(), ['Feeds and bottles', 'Diapers', 'Sleep', 'Notes'])
    await says(page, /never sees: letters, photos and notes that somebody else wrote/)
  }))

  test('two quick changes to what somebody can log both stay', () => visit(phone, async (page) => {
    await open(page, 'settings/person/3')
    await page.evaluate(() => {
      const { api } = (window.demo as Demo).clover
      const was = api.changePhone.bind(api)
      let n = 0
      // The first answer takes longer than the second one.
      api.changePhone = async (...all) => {
        await new Promise((done) => setTimeout(done, n++ ? 50 : 500))
        return was(...all)
      }
    })
    await tap(page, /^Change what Jo can log/)
    const ticked = () => sheet(page).locator('.toggle:has(:checked)').allInnerTexts()
    const tick = (name: string) => sheet(page).locator('.toggle', { hasText: new RegExp(`^${name}$`) }).tap()
    const before = await ticked()
    const both = before.filter((one) => one !== 'Feeds and bottles' && one !== 'Sleep')
    assert.equal(both.length, before.length - 2)
    await tick('Feeds and bottles')
    await tick('Sleep')
    assert.deepEqual(await ticked(), both)
    await page.waitForTimeout(1200)
    assert.deepEqual(await ticked(), both)
    const may = await page.evaluate(() => (window.demo as Demo).home.phones.places.find((one) => one.phone === 3)!.may!)
    assert.deepEqual(may.filter((one) => ['breast', 'bottle', 'tube', 'sleep'].includes(one)), [])
  }))

  test('a helper’s code that has run out doesn’t read like one that nobody has used yet', () => visit(phone, async (page) => {
    await open(page, 'settings')
    await page.evaluate(() => {
      const { home } = window.demo as Demo
      const old = home.phones.places.find((one) => one.phone === 3)!
      Object.assign(old, { in: false, ends: null, seen: null, code: { digits: '11112222', until: home.utc - 60 } })
      home.tell('access')
    })
    await go(page, 'settings/people')
    await sheet(page).getByRole('button', { name: 'Jo Code expired' }).waitFor()
    await go(page, 'settings/person/3')
    await says(page, 'The code has expired. Create a new one below.')
    await says(page, 'Expired')
  }))

  test('nobody gets in whose two words weren’t on the screen', () => visit(phone, async (page) => {
    const asks = (name: string) => page.evaluate((name) => void (window.demo as Demo).home.ask(name), name)
    const move = (seconds: number) => page.evaluate((seconds) => (window.demo as Demo).move(seconds), seconds)
    const approve = sheet(page).getByRole('button', { name: /^Approve/ })
    // While a parent invites a helper, somebody else asks. The page stays what it is.
    await open(page, 'join/helper')
    await sheet(page).getByRole('textbox').fill('Maria')
    await asks('Sam')
    const sam = sheet(page).getByRole('button', { name: 'Show Sam’s request for access' })
    await sam.waitFor()
    await sheet(page).getByRole('button', { name: 'Create code' }).waitFor()
    assert.equal(await approve.count(), 0)
    await sam.tap()
    await says(page, 'Approve only if the other phone shows the same two words')
    assert.equal(await sheet(page).locator('.same').count(), 1)
    await tap(page, 'Decline')
    await says(page, 'Sam’s request was declined')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('dialog[open]'))
    // Kim's request runs out while the parent chooses what Jo can do. Lark, who asked later, isn't Jo.
    await asks('Kim')
    await move(400)
    await asks('Lark')
    await go(page, 'join')
    await says(page, 'Kim asks for access')
    await tap(page, /^Approve as Jo/)
    await says(page, 'Approve Jo as a helper')
    await move(230)
    await page.evaluate(() => (window.demo as Demo).home.tell('access'))
    await sheet(page).getByRole('button', { name: 'Show Lark’s request for access' }).waitFor()
    assert.equal(await approve.count(), 0)
  }))

  test('a phone goes in two steps, and the last parent’s never does', () => visit(phone, async (page) => {
    await open(page, 'settings/person/2')
    const phones = () => page.evaluate(() => (window.demo as Demo).home.phones.places.map((one) => one.phone))
    const before = await phones()
    await tap(page, 'Remove phone')
    await says(page, /Entries by Ash are kept/)
    assert.deepEqual(await phones(), before)
    await tap(page, 'Remove phone')
    await page.waitForTimeout(400)
    assert.deepEqual(await phones(), before.filter((one) => one !== 2))
    // The page then says that there's none left, and adds one for this person.
    await says(page, 'Ash has no phone in Clover now. Ash’s entries are kept.')
    await tap(page, 'Add a phone for Ash')
    await says(page, 'There, type “Ash” and tap “Ask for access”.')
    await says(page, 'Ash’s entries stay. What’s logged on the new phone is added to them.')
    assert.equal(await sheet(page).getByRole('heading').first().innerText(), 'Add a phone for Ash')
    await go(page, 'settings/person/1')
    await says(page, 'The last parent’s phone can’t be removed')
    assert.equal(await sheet(page).getByRole('button', { name: 'Remove phone' }).count(), 0)
  }))

  test('a helper’s code can be seen again until it’s used, and one from another phone can be made anew', () => visit(phone, async (page) => {
    const code = () => sheet(page).locator('.code').innerText()
    await open(page, 'settings/person/3')
    assert.equal(await sheet(page).getByRole('button', { name: /code$/ }).count(), 0)
    await go(page, 'join/helper')
    await sheet(page).getByRole('textbox').fill('Jo')
    await tap(page, 'Create code')
    await says(page, 'To see it again on this phone, open Jo under Settings, People and phones')
    const first = await code()
    await tap(page, 'Done')
    await go(page, 'settings/person/3')
    await tap(page, 'Show code')
    assert.equal(await code(), first)
    await tap(page, 'Done')
    await page.waitForTimeout(500) // What's under a sheet that closes doesn't take a tap at once.
    await tap(page, 'Stop code')
    await says(page, 'Jo can’t join with this code anymore')
    await tap(page, 'Keep code')
    // One that the other parent made, on their own phone
    await tap(page, 'Stop code')
    await tap(page, 'Stop code')
    const waiting = () => page.evaluate(() => (window.demo as Demo).home.phones.places.flatMap((one) => one.code?.digits ?? []))
    await page.evaluate(() => {
      const { home } = window.demo as Demo
      home.phones.add({ phone: 40, person: 3, role: 'helper', in: false, name: 'Jo', may: ['diaper'], ends: null, seen: null, code: { digits: '11112222', until: home.utc + 86400 } })
      home.tell('access')
    })
    await tap(page, 'Create a new code')
    await sheet(page).locator('.code').waitFor()
    assert.deepEqual(await waiting(), [(await code()).replace(' ', '')])
  }))

  for (const from of ['Today', 'People and phones']) {
    test(`with all places taken, room can be made one tap from the question, asked in ${from}`, () => visit(phone, async (page) => {
      const inList = from !== 'Today'
      await open(page, inList ? 'settings/people' : '')
      await page.evaluate(async () => {
        const { phones } = (window.demo as Demo).home
        for (let phone = 100; phones.places.length < 16; ++phone) phones.add({ phone, person: 2, role: 'parent', in: true, name: 'Old', seen: null })
        await (window.demo as Demo).home.ask('Lark')
      })
      if (inList) await tap(page, 'Add phone')
      else await page.locator('.front').getByRole('button', { name: 'Review' }).tap()
      await tap(page, /Can see and change everything/)
      await says(page, 'Phone limit reached')
      await tap(page, 'People and phones')
      await tap(page, /^Ash/)
      await tap(page, 'Remove phone')
      await tap(page, 'Remove phone')
      await page.waitForTimeout(400)
      await tap(page, /^Back/)
      await page.waitForTimeout(600)
      await says(page, 'People and phones')
      await tap(page, inList ? 'Add phone' : /^Back/)
      await tap(page, 'Approve as Lark') // By now they're in the family.
      await says(page, 'Lark has access now')
    }))
  }

  test('up to the last tap, erasing everything says that it does, and claims no backup', () => visit(phone, async (page) => {
    await open(page, 'startover')
    const apart = sheet(page).getByText(/The \d photos on this phone aren’t in the backup\./)
    await apart.waitFor()
    for (const [name, what] of [['Download backup first', 'backup'], [/^Download the \d photos/, 'photo file']] as const) {
      await tap(page, name)
      await says(page, new RegExp(`Check that the ${what} clover.*is in this phone’s downloads`)) // Whether it is, only somebody who looks can know.
      assert.equal(await sheet(page).getByRole('button', { name: /^Continue to erase without the photos$/ }).count(), what === 'backup' ? 1 : 0)
    }
    assert.equal(await apart.count(), 0)
    assert.deepEqual(await sheet(page).locator('.scales').getByText(/backup/i).allInnerTexts(), ['Downloaded backups'])
    await sheet(page).getByRole('button', { name: 'Continue to erase', exact: true }).waitFor()
    assert.ok(await sheet(page).getByText('This erases all data on it for everyone. It can’t be undone.').isVisible())
  }))

  // The box is full, so what was logged last is only on this phone. The app itself says to download a backup and reset it then.
  test('a backup before a reset has what only this phone has', () => visit(phone, async (page) => {
    await open(page, 'data', 'full')
    const mine = await page.evaluate(() => [...(window.demo as Demo).clover.entries.value.values()].filter((one) => one.save !== 'saved').map((one) => one.entry.id))
    assert.equal(mine.length, 1)
    for (const [address, button] of [['data', 'Download backup'], ['startover', 'Download backup first']] as const) {
      await go(page, address)
      const [file] = await Promise.all([page.waitForEvent('download'), tap(page, button)])
      const lines = (await readFile(await file.path(), 'utf8')).trim().split('\n').map((line) => JSON.parse(line) as { id?: string })
      assert.ok(lines.some((one) => one.id === mine[0]), `${button} leaves it out`)
      assert.doesNotMatch(await sheet(page).innerText(), /synced aren’t in it|which a backup doesn’t have/)
    }
  }))

  // Such a file would go nowhere there, and nobody would know.
  test('an app on an iPhone’s Home Screen says that a download needs Safari, and what would be lost', () => visit(phone, async (page) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    for (const address of ['data', 'startover']) {
      await open(page, address, 'full')
      await says(page, /This app can’t save files\. To download a backup, open .* in Safari\./)
      assert.equal(await sheet(page).getByRole('button', { name: /download/i }).count(), 0)
    }
    await says(page, '1 entry that isn’t synced, which a backup doesn’t have')
    await sheet(page).getByRole('button', { name: 'Continue to erase', exact: true }).waitFor()
  }))

  test('a restart says before that entries stay, and afterwards when it was', () => visit(phone, async (page) => {
    await open(page, 'clover')
    await says(page, 'A restart takes about 10 seconds. Your entries stay.')
    await tap(page, 'Restart the box')
    await says(page, 'Restarting…')
    await page.setDefaultTimeout(20_000)
    await says(page, /^Restarted at \d+:\d\d\spm\. No problems found\.$/)
  }))

  // docs/v2/connect.md counts on these.
  test('what Siri needs is ticked, and what stickers need', () => visit(phone, async (page) => {
    const ticked = async () => {
      await sheet(page).getByRole('checkbox').first().waitFor() // The page of keys is loaded once it's asked for.
      return sheet(page).getByRole('checkbox').evaluateAll((all) =>
        (all as HTMLInputElement[]).filter((one) => one.checked).map((one) => one.closest('label')!.innerText.trim()))
    }
    await open(page, 'settings/key/siri')
    assert.deepEqual(await ticked(), ['Breastfeed', 'Bottle', 'Diaper', 'Sleep', 'Note', 'Latest entries'])
    await go(page, 'settings/key/stickers')
    assert.deepEqual(await ticked(), ['Breastfeed', 'Bottle', 'Diaper', 'Sleep', 'Latest entries'])
  }))

  test('a key for Siri comes with the steps, and its page has them later without the key', () => visit(phone, async (page) => {
    await open(page, 'settings/key')
    await tap(page, /^Log by voice: Siri/)
    // Before it starts, it says what it takes, and that nobody needs it.
    await says(page, /in 7 steps with terms such as URL and JSON\. It’s for someone who is at ease with such apps\. Nothing in Clover needs it\./)
    await tap(page, 'Set up Siri')
    await says(page, /^You can go to the other app and come back/)
    const steps = () => sheet(page).locator('.way li').count()
    const pasted = () => sheet(page).locator('.paste code').allInnerTexts()
    assert.equal(await steps(), 7)
    const [address, key] = await pasted()
    assert.equal(address, 'http://clover.local/api/v2/log')
    assert.match(key!, /^\w{32}$/)
    await sheet(page).locator('.paste').last().tap()
    await says(page, 'Copied')
    const phones = () => page.evaluate(() => (window.demo as Demo).home.phones.places.filter((one) => one.role === 'key').map((one) => one.phone))
    // Who only read the steps isn't told that Siri is connected.
    await go(page, 'settings/key')
    await sheet(page).getByRole('button', { name: 'Siri Not set up yet' }).waitFor()
    assert.equal(await sheet(page).getByRole('heading', { name: 'With access' }).count(), 0)
    await go(page, `settings/key/${(await phones())[0]}`)
    await tap(page, 'Setup instructions')
    assert.deepEqual([await steps(), await pasted()], [7, [address, key]]) // This phone still knows it.
    await page.reload()
    await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage })), new RegExp(key!)) // Nothing keeps it.
  }))

  test('a key for Siri or a sticker is only for what Clover has a word for, and its steps try that', () => visit(phone, async (page) => {
    const offered = () => sheet(page).getByRole('checkbox').evaluateAll((all) => (all as HTMLInputElement[]).map((one) => one.closest('label')!.innerText.trim()))
    await open(page, 'settings/key/stickers')
    assert.deepEqual(await offered(), ['Breastfeed', 'Bottle', 'Diaper', 'Sleep', 'Pump', 'Bath', 'Tummy time', 'Latest entries'])
    await go(page, 'settings/key/siri')
    for (const name of ['Breastfeed', 'Bottle', 'Diaper', 'Note']) await sheet(page).getByRole('checkbox', { name, exact: true }).locator('xpath=..').tap()
    await tap(page, 'Set up Siri')
    await says(page, /This starts or ends sleep\.$/)
    // Two quick taps make one key. This one only reads, so the steps ask.
    await go(page, 'settings/key')
    await go(page, 'settings/key/siri')
    for (const name of ['Breastfeed', 'Bottle', 'Diaper', 'Note', 'Sleep']) await sheet(page).getByRole('checkbox', { name, exact: true }).locator('xpath=..').tap()
    const keys = () => page.evaluate(() => (window.demo as Demo).home.phones.places.filter((one) => one.role === 'key').map((one) => one.phone))
    const had = (await keys()).length
    await page.evaluate(() => {
      const { api } = (window.demo as Demo).clover
      const was = api.makeKey.bind(api)
      api.makeKey = async (...all) => { await new Promise((done) => setTimeout(done, 400)); return was(...all) }
    })
    const make = sheet(page).getByRole('button', { name: 'Set up Siri' })
    await make.tap()
    await make.tap()
    await says(page, /This says when the last feed was\.$/)
    assert.equal((await sheet(page).locator('.paste code').allInnerTexts())[0], 'http://clover.local/api/v2/say?about=feed')
    await page.waitForTimeout(500)
    assert.equal((await keys()).length, had + 1)
  }))

  test('steps whose key can’t be shown again say so, and can make a new one', () => visit(phone, async (page) => {
    await open(page, 'settings')
    await page.evaluate(() => {
      const { home } = window.demo as Demo
      home.phones.add({ phone: 41, person: 1, role: 'key', in: true, name: 'NFC stickers', may: ['diaper', 'care'], seen: home.utc - 90000 })
      home.tell('access')
    })
    await go(page, 'settings/key/41')
    await tap(page, 'Setup instructions')
    await sheet(page).getByText('Android phone', { exact: true }).tap()
    await says(page, /^This key can’t be shown again\. .*What already uses the old key keeps working\.$/)
    const pasted = () => sheet(page).locator('.paste code').allInnerTexts()
    assert.deepEqual(await pasted(), ['http-shortcuts://clover?what=wet']) // Not "YOUR KEY"
    await tap(page, 'Create a new key')
    await sheet(page).getByRole('button', { name: 'Create a new key' }).waitFor({ state: 'detached' })
    assert.match((await pasted())[0]!, /-H "Authorization: \w{32}"/)
  }))

  test('the steps for a sticker fit the phone in the hand', () => visit(phone, async (page) => {
    await open(page, 'settings/key/stickers')
    await tap(page, 'Set up NFC stickers')
    await says(page, /^You can go to the other app and come back/)
    await sheet(page).getByText('iPhone', { exact: true }).tap()
    assert.equal(await sheet(page).locator('.way li').count(), 9)
    await sheet(page).getByText('Android phone', { exact: true }).tap()
    const [command] = await sheet(page).locator('.paste code').allInnerTexts()
    assert.match(command!, /^curl http:\/\/clover\.local\/api\/v2\/log -H "Authorization: \w{32}" -d /)
  }))

  test('a key does what was ticked, is shown once, and can be taken back', () => visit(phone, async (page) => {
    await open(page, 'settings')
    await tap(page, 'Siri, stickers, smart home')
    await tap(page, /^Your own program: Another app or script/)
    await page.waitForTimeout(300)
    for (const name of ['Diaper', 'Sleep']) await sheet(page).getByRole('checkbox', { name }).locator('xpath=..').tap()
    await sheet(page).getByRole('textbox').fill('Changing table')
    await tap(page, 'Create key')
    await says(page, /Copy the key now/)
    assert.match(await sheet(page).locator('.secret').innerText(), /^([0-9a-z]{4} ?){8}$/i)
    const key = () => page.evaluate(() => (window.demo as Demo).home.phones.places.find((one) => one.role === 'key'))
    assert.deepEqual([(await key())?.name, (await key())?.may?.toSorted()], ['Changing table', ['care', 'diaper', 'sleep']])
    await go(page, `settings/key/${(await key())!.phone}`)
    assert.equal(await sheet(page).locator('.secret').count(), 0)
    await tap(page, 'Remove access')
    await tap(page, 'Remove access')
    await page.waitForTimeout(400)
    assert.equal(await key(), undefined)
  }))

  test('when a sensor has stopped, the drawing has one red flower, as Clover has when its button is pressed', () => visit(phone, async (page) => {
    await open(page, '')
    await page.evaluate(() => { (window.demo as Demo).home.sensors = 'old' })
    await go(page, 'clover')
    await says(page, /aren’t responding/)
    const [left, right, sensor] = await Promise.all(['.glow-left rect', '.glow-right rect', '.drawn .bad'].map((one) => sheet(page).locator(one).first().evaluate((it) => getComputedStyle(it).fill)))
    assert.equal(left, sensor)
    assert.notEqual(right, sensor)
  }))
})
