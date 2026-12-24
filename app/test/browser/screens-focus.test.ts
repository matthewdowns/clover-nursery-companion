// By keyboard: every button, field and switch is reached and shows that it has the focus.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { demo, open, screens, tested, times, visit } from './demo.ts'
import { unseen } from './faults.ts'
import { patience } from './phone.ts'

const start = async (page: Page, state: string, at = times.day) => {
  await page.goto(`${demo}?state=${state}&at=${at}`)
  await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
}

describe('the focus', { concurrency: 3 }, () => {
  for (const look of tested) for (const time of ['day', 'night'] as const) test(`shows in ${look} by ${time}`, { timeout: 300_000 * patience }, async () => {
    const [wrong, known] = [new Set<string>(), new Set<string>()]
    const parts = Object.entries(screens).flatMap(([state, all]) => Array.from({ length: Math.ceil(all.length / 12) }, (_, i) => ({ state, some: all.slice(i * 12, i * 12 + 12) })))
    await Promise.all(Array.from({ length: 5 }, () => visit({ look, width: 390, height: 844 }, async (page) => {
      for (let part = parts.shift(); part; part = parts.shift()) {
        await start(page, part.state, times[time])
        for (const address of part.some) {
          await page.evaluate(open, address)
          await page.waitForTimeout(300)
          for (const one of await unseen(page, known)) wrong.add(`${address || 'today'} (${part.state}): ${one}`)
        }
      }
    })))
    assert.ok(!wrong.size, [...wrong].join('\n'))
  })
})
