// By keyboard and with a screen reader: every button, field and switch is reached, shows that it has the focus and has a name of
// its own, and nobody loses their place.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, open, screens, tested, times, visit } from './demo.ts'
import { unnamed, unseen } from './faults.ts'
import { patience } from './phone.ts'

const start = async (page: Page, state: string, at = times.day) => {
  await page.goto(`${demo}?state=${state}&at=${at}`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
}

describe('the focus', { concurrency: 3 }, () => {
  const everywhere = async (phone: Parameters<typeof visit>[0], time: keyof typeof times, known?: Set<string>) => {
    const wrong = new Set<string>()
    const parts = Object.entries(screens).flatMap(([state, all]) => Array.from({ length: Math.ceil(all.length / 12) }, (_, i) => ({ state, some: all.slice(i * 12, i * 12 + 12) })))
    await Promise.all(Array.from({ length: 5 }, () => visit(phone, async (page) => {
      for (let part = parts.shift(); part; part = parts.shift()) {
        await start(page, part.state, times[time])
        for (const address of part.some) {
          await page.evaluate(open, address)
          await page.waitForTimeout(300)
          for (const one of [...await unseen(page, known), ...(known ? await unnamed(page) : [])]) wrong.add(`${address || 'today'} (${part.state}): ${one}`)
        }
      }
    })))
    assert.ok(!wrong.size, [...wrong].join('\n'))
  }
  for (const look of tested) {
    for (const time of ['day', 'night'] as const) test(`shows and tells where it is in ${look} by ${time}`, { timeout: 300_000 * patience }, () => everywhere({ look, width: 390, height: 844 }, time, new Set()))
    test(`is never covered in ${look}, in the largest text and on a phone on its side`, { timeout: 300_000 * patience }, async () => {
      await everywhere({ look, width: 320, height: 568, text: 'largest' }, 'day')
      await everywhere({ look, width: 844, height: 390 }, 'day')
    })
  }

  // What's pressed one after the other, and what has the focus then. Each of these takes away what had it.
  const ways: { state?: string; address?: string; keys: (string | RegExp)[]; then: string | RegExp }[] = [
    { keys: ['Left'], then: /^Switch/ },
    { keys: ['Start sleep', 'End sleep'], then: 'Start sleep' },
    { keys: ['Wet', 'Undo'], then: 'Restore' },
    { state: 'feeding', keys: [/^Stop/], then: /Feed right/ },
    { keys: ['More', 'Medicine', 'Escape'], then: 'More' },
    { keys: ['More', /^Settings/, /^Family/, 'Escape'], then: /^Family/ },
    { keys: ['More', /^Settings/, /^Family/, 'Escape', 'Escape'], then: 'More' },
    { keys: ['More', 'Add past entry', 'Bottle'], then: /bottle$/ },
    { address: 'days', keys: [/Wet diaper/, 'Delete'], then: 'Restore' },
    { address: 'days', keys: [/Wet diaper/, 'Duplicate', 'Escape'], then: /Wet diaper/ },
    { address: 'days', keys: ['Search', /40-minute naps/], then: /40-minute naps/ },
  ]
  for (const look of tested) test(`goes on from what goes away in ${look}`, { timeout: 120_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
    const at = () => page.evaluate(() => { const one = document.activeElement as HTMLElement; return one === document.body ? '' : (one.ariaLabel || one.textContent)!.replace(/\s+/g, ' ').trim() })
    const wrong: string[] = []
    for (const { state = 'usual', address = '', keys, then } of ways) {
      await start(page, state)
      if (address) await page.evaluate(open, address)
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

  test('keeps what was just saved in its place', { timeout: 60_000 * patience }, () => visit({ width: 390, height: 844 }, async (page) => {
    await start(page, 'busy')
    await page.getByRole('button', { name: /^Wet/ }).first().press('Enter')
    const undo = page.getByRole('button', { name: 'Undo' })
    const later = () => page.evaluate(() => {
      const now = performance.now.bind(performance)
      performance.now = () => now() + 25_000
      return (window.demo as unknown as Demo).move(25)
    })
    await undo.focus()
    await later()
    assert.equal(await undo.count(), 1)
    await page.getByRole('button', { name: 'More' }).focus()
    await later()
    await undo.waitFor({ state: 'detached' })
  }))
})
