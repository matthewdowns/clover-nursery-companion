// The pictures in Today change through the day. Every word on them can be read at every hour.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, tested, times, visit } from './demo.ts'
import { faint } from './faults.ts'
import { patience } from './phone.ts'

const hours = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '40' : '10'}`)

describe('Today around the clock', { concurrency: 6 }, () => {
  for (const look of tested) for (const state of ['usual', 'feeding', 'waiting']) {
    test(`${look}, ${state}`, { timeout: 120_000 * patience }, async () => {
      const wrong: string[] = []
      await visit({ look, width: 390, height: 844 }, async (page) => {
        for (const hour of hours) {
          await page.goto(`${demo}?state=${state}&at=2026-12-22T${hour}`)
          await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
          await page.waitForTimeout(150)
          for (const one of await faint(page)) wrong.push(`${hour}: ${one}`)
        }
      })
      assert.ok(!wrong.length, wrong.join('\n'))
    })
  }
  test('before the birth the sky follows the time, too', { skip: 'only Hills has a sky' }, () => visit({ look: 'hills', width: 390, height: 844 }, async (page) => {
    for (const at of [times.day, times.evening]) {
      const skies = []
      for (const state of ['usual', 'waiting']) {
        await page.goto(`${demo}?state=${state}&at=${at}`)
        await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
        skies.push(await page.evaluate(() => document.documentElement.style.getPropertyValue('--sky')))
      }
      assert.equal(skies[1], skies[0], at)
    }
  }))
})
