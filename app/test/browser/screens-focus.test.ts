// By keyboard and with a screen reader: every button, field and switch is reached, shows that it has the focus and has a name of
// its own, and nobody loses their place. What's chosen looks it, also to those who need more contrast.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { demo, opened, screens, tested, times, visit } from './demo.ts'
import { edgeless, tab, unmarked, unnamed, unseen } from './faults.ts'
import { patience } from './phone.ts'

const start = async (page: Page, state: string, at = times.day) => {
  await page.goto(`${demo}?state=${state}&at=${at}`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
}

// Every page and sheet of every family. Kinds of things in `known` were looked at before.
const everywhere = async (phone: Parameters<typeof visit>[0], time: keyof typeof times, look: (page: Page, known: Set<string>) => Promise<string[]>, known = new Set<string>(), media: Parameters<Page['emulateMedia']>[0] = {}) => {
  const wrong = new Set<string>()
  const parts = Object.entries(screens).flatMap(([state, all]) => Array.from({ length: Math.ceil(all.length / 12) }, (_, i) => ({ state, some: all.slice(i * 12, i * 12 + 12) })))
  await Promise.all(Array.from({ length: 5 }, () => visit(phone, async (page) => {
    await page.emulateMedia(media)
    for (let part = parts.shift(); part; part = parts.shift()) {
      await start(page, part.state, times[time])
      for (const address of part.some) {
        await opened(page, address)
        await page.waitForTimeout(300)
        for (const one of await look(page, known)) wrong.add(`${address || 'today'} (${part.state}): ${one}`)
      }
    }
  })))
  assert.ok(!wrong.size, [...wrong].join('\n'))
}

// The arrow keys go through a group's choices and move a slider, and it keeps the focus and its ring.
const arrows = async (page: Page, known: Set<string>) => {
  const at = (focus = '') => page.evaluate((focus) => {
    const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app')!
    const nameOf = (one: HTMLInputElement) => one.closest('fieldset')?.querySelector('legend')?.textContent || one.closest('[role=radiogroup]')?.ariaLabel || one.ariaLabel || one.name
    const all = [...top.querySelectorAll<HTMLInputElement>('[type=radio]:checked:enabled, [type=range], [role=slider]')].filter((one) => one.checkVisibility() && !one.closest('[inert]'))
      .sort((a, b) => Number(a.type === 'radio') - Number(b.type === 'radio')) // What's chosen may be in a slider's name.
    all.find((one) => nameOf(one) === focus)?.focus()
    const one = document.activeElement as HTMLInputElement
    const ring = one.type !== 'radio' || getComputedStyle(one.closest('label')!).outlineStyle !== 'none'
    return { all: all.map(nameOf), name: nameOf(one), ring, value: one.type === 'radio' ? `${one.checked} ${one.labels![0]!.textContent}` : one.ariaValueText ?? one.value }
  }, focus)
  const wrong: string[] = []
  for (const name of (await at()).all) {
    if (known.has(name)) continue
    known.add(name)
    const values = [(await at(name)).value]
    await page.evaluate(() => Object.assign(window, { chosen: document.activeElement }))
    for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight']) {
      await page.keyboard.press(key)
      await page.waitForTimeout(200)
      const now = await at()
      if (now.name !== name) wrong.push(`${name}: ${key} leads to ${now.name || 'nothing'}`)
      if (!now.ring) wrong.push(`${name}: no ring after ${key}`)
      values.push(now.value)
    }
    if (new Set(values).size < 2 || values.some((one) => one.startsWith('false'))) wrong.push(`${name}: the arrow keys do nothing, ${values.join(', ')}`)
    // What was chosen before is again, so that the groups below it are still there.
    await page.evaluate(() => { const { chosen } = window as unknown as { chosen: HTMLElement }; if (chosen.isConnected && chosen.matches('[type=radio]')) chosen.click() })
    await page.waitForTimeout(60)
  }
  return wrong
}

describe('the focus', { concurrency: 3 }, () => {
  test('stays with what the arrow keys change', { timeout: 300_000 * patience }, () => everywhere({ width: 390, height: 844 }, 'day', arrows))

  for (const look of tested) {
    for (const time of ['day', 'night'] as const) {
      test(`shows and tells where it is in ${look} by ${time}`, { timeout: 300_000 * patience }, () => everywhere({ look, width: 390, height: 844 }, time, async (page, known) => [...await unseen(page, known), ...await unnamed(page)]))
    }
    test(`is never covered in ${look}, in the largest text and on a phone on its side`, { timeout: 300_000 * patience }, async () => {
      await everywhere({ look, width: 320, height: 568, text: 'largest' }, 'day', (page) => unseen(page))
      await everywhere({ look, width: 844, height: 390 }, 'day', (page) => unseen(page))
    })
  }

  // What's pressed one after the other, and what has the focus then. Each of these takes away what had it.
  const ways: { state?: string; address?: string; keys: (string | RegExp)[]; then: string | RegExp }[] = [
    { keys: ['Log feed', /^Start feed/], then: 'Switch to left side' }, // The first of the two that came in its place
    { keys: ['Log feed', 'Escape'], then: 'Log feed' },
    { state: 'feeding', keys: ['Switch to right side'], then: 'Switch to left side' },
    { state: 'feeding', keys: ['End feed'], then: 'Log feed' },
    { state: 'asleep', keys: ['End sleep'], then: 'Start sleep' },
    { keys: ['Start sleep', 'Start sleep'], then: 'End sleep' },
    { keys: ['Log diaper', 'Save wet diaper'], then: 'Log diaper' },
    { keys: ['Log diaper', 'Save wet diaper', 'Undo'], then: 'Restore' },
    { keys: [/^More/, 'Add medicine', 'Escape'], then: /^More/ },
    { keys: [/^More/, /^Settings/, /^Family/, 'Escape'], then: /^Family/ },
    { keys: [/^More/, /^Settings/, /^Family/, 'Escape', 'Escape'], then: /^More/ },
    { keys: [/^More/, 'Add past entry', 'Bottle'], then: /^New bottle/ },
    { keys: [/^More/, 'Add past entry', 'Wet diaper', /^Save/], then: /^More/ },
    { keys: [/^More/, /^Family/, /^Ask Ash/, /^Ask Ash/], then: 'Done' },
    { keys: [/^More/, /^Family/, /^Ask Ash/, /^Ask Ash/, 'Cancel handoff'], then: /^Ask Ash/ },
    { address: 'book', keys: ['Edit cover or print book', 'Escape'], then: 'Edit cover or print book' },
    { address: 'book', keys: ['Edit cover or print book', /^Print/, 'Escape'], then: /^Print/ },
    { address: 'book', keys: ['Edit or add to month 2', 'Escape'], then: 'Edit or add to month 2' },
    { state: 'helper', keys: ['Start sleep', 'End sleep'], then: 'Start sleep' },
    { state: 'helper', keys: ['Other amount', 'Escape'], then: 'Other amount' },
    { address: 'days', keys: [/Wet diaper/, 'Delete'], then: 'Restore' },
    { address: 'days', keys: [/Wet diaper/, 'Log another wet diaper', 'Escape'], then: /Wet diaper/ },
    { address: 'days', keys: ['Search', /40-minute naps/], then: /40-minute naps/ },
    { address: 'month/3', keys: ['Show this month in Journal'], then: /^Today, December 22, 3 breastfeeds/ },
    { address: 'keep/2026-12-18', keys: ['Show this day in Journal'], then: /^Friday, December 18, 9 breastfeeds/ },
    { address: 'cover', keys: ['Show the first full day in Journal'], then: /^Thursday, December 10, 9 breastfeeds/ },
    { address: 'poster/year', keys: ['Show this year in Journal'], then: /^Today, December 22, 3 breastfeeds/ },
  ]
  for (const look of tested) test(`goes on from what goes away in ${look}`, { timeout: 120_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
    const at = () => page.evaluate(() => { const one = document.activeElement as HTMLElement; return one === document.body ? '' : (one.ariaLabel || one.textContent)!.replace(/\s+/g, ' ').trim() })
    const wrong: string[] = []
    page.setDefaultTimeout(6000 * patience)
    for (const { state = 'usual', address = '', keys, then } of ways) {
      await start(page, state)
      if (address) await opened(page, address)
      for (const key of keys) {
        if (key === 'Escape') await page.keyboard.press(key)
        else await page.getByRole('button', { name: key, exact: true }).last().press('Enter')
        await page.waitForTimeout(key === 'Start sleep' ? 1600 : 700) // Two quick presses there count as one.
      }
      const now = await at()
      if (typeof then === 'string' ? now !== then : !then.test(now)) wrong.push(`${address || 'today'} (${state}), ${keys.join(', ')}: the focus is at "${now}"`)
    }
    assert.ok(!wrong.length, wrong.join('\n'))
  }))

  // As the last question of the setup does. Nothing hidden can have the focus.
  for (const look of tested) test(`goes to something that shows at night, once a whole page is gone, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
    await page.goto(`${demo}?state=usual&at=${times.night}`)
    await page.waitForSelector('.front')
    await page.waitForTimeout(1000)
    await page.evaluate(() => {
      const one = document.createElement('button')
      one.textContent = 'Get started'
      document.querySelector('.app')!.prepend(one)
      one.focus()
      one.remove()
    })
    await page.waitForTimeout(100)
    assert.ok(await page.evaluate(() => document.activeElement!.matches('.front :is(button, h1)') && document.activeElement!.checkVisibility({ visibilityProperty: true })))
  }))

  for (const look of tested) test(`is at the page's heading after a sheet that was opened by its address, in ${look}`, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
    for (const address of ['note', 'settings', 'letter']) {
      await page.goto('about:blank')
      await page.goto(`${demo}?state=usual&at=${times.day}#/${address}`)
      await page.locator('dialog[open]').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('dialog[open]').waitFor({ state: 'detached' })
      await page.waitForFunction(() => /^H[12]$/.test(document.activeElement!.tagName), undefined, { timeout: 3000 * patience })
    }
  }))

  for (const [what, state, address, role, name, key] of [
    ['what it opens', 'usual', 'clover', 'button', 'Technical details', 'Enter'], ['larger text', 'helper', '', 'radio', 'Same as phone', 'ArrowLeft'],
  ] as const) test(`stays on the screen, whatever room ${what} takes`, { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
    await start(page, state)
    if (address) await opened(page, address)
    await page.getByRole(role, { name, exact: true }).press(key)
    await page.waitForTimeout(700)
    const { top, bottom } = await page.evaluate(() => document.activeElement!.getBoundingClientRect())
    assert.ok(top >= 0 && bottom <= 844, `it's at ${Math.round(top)} to ${Math.round(bottom)} px`)
  }))

  test('stays away from a field that someone is done with, whatever changes at that moment', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
    await start(page, 'usual')
    await opened(page, 'settings/family')
    assert.equal(await page.getByRole('textbox', { name: 'Baby’s name' }).evaluate(async (field) => {
      field.focus()
      field.blur()
      document.body.append('')
      await new Promise((done) => setTimeout(done, 100))
      return document.activeElement!.tagName
    }), 'BODY')
  }))

  test('passes numbers on the way to the digits without choosing them', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
    await start(page, 'usual')
    await opened(page, 'growth/new')
    await page.getByRole('button', { name: 'Weight, 0 lb' }).press('Enter')
    while (await page.evaluate(() => document.activeElement!.textContent !== '1')) await page.keyboard.press(tab)
    await page.keyboard.press('Enter')
    assert.deepEqual(await page.locator('.sizes button').evaluateAll((all) => all.map((one) => one.ariaLabel)), ['Weight, 1 lb', 'Weight, 0 oz', 'Length, 0 in', 'Head size, 0 in'])
  }))

  test('keeps what was just saved in its place', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
    await start(page, 'busy')
    await page.getByRole('button', { name: 'Log diaper' }).press('Enter')
    await page.getByRole('button', { name: 'Save wet diaper' }).press('Enter')
    const undo = page.getByRole('button', { name: 'Undo' })
    await undo.focus()
    await page.waitForTimeout(8000)
    assert.equal(await undo.count(), 1)
    await page.getByRole('button', { name: /^More/ }).focus()
    await undo.waitFor({ state: 'detached' })
  }))
})

describe('the chosen one of several', { concurrency: 3 }, () => {
  // Words say which one it is: those above it, or its own.
  const said = ['button. in div.trio', 'button.turn in div.byname', 'button.turn in h1.', 'button.day  in div.leaf', ...['fed', 'slept', 'changed', 'written'].map((kind) => `label.${kind} in div.kinds`)]
  for (const look of tested) test(`looks it in ${look}, by day, at night, with more contrast and in a phone's own colours`, { timeout: 300_000 * patience }, async () => {
    const phone = { look, width: 390, height: 844 }
    for (const time of ['day', 'night'] as const) await everywhere(phone, time, unmarked, new Set(said))
    await everywhere(phone, 'day', async (page, known) => [...await unmarked(page, known), ...await edgeless(page)], new Set(), { contrast: 'more' })
    if (process.env.ENGINE !== 'webkit') await everywhere(phone, 'day', unmarked, new Set(), { forcedColors: 'active' }) // Safari has no such colours.
  })
})
