// Every screen in every look, by day, in the evening and at night, on two phones and with large text: nothing sticks out, is cut
// off, faint, or too small to read or touch, and axe finds nothing. The demo page has a pretend Clover inside, so any state
// is an address away.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { looks } from '../../src/ui/choices.ts'
import { demo, visit } from './demo.ts'
import { faint, misfits, unfair } from './faults.ts'

// An address in the app, and the state that the demo is in. The names of the states are in demo/visit.ts.
const screens: [address: string, state?: string][] = [
  [''], ['', 'feeding'], ['', 'asleep'], ['', 'nosleep'], ['', 'busy'], ['', 'empty'], ['', 'waiting'], ['', 'day4'],
  ['', 'away'], ['', 'old'], ['', 'noroom'], ['', 'twins'], ['more'], ['feed'], ['feed', 'feeding'],
]
const times = { day: '2026-12-22T14:20', evening: '2026-12-22T19:10', night: '2026-12-22T02:40' }
const phones = [{ width: 320, height: 568, text: 'phone' }, { width: 390, height: 844, text: 'phone' }, { width: 390, height: 844, text: 'largest' }] as const

describe('every screen', { concurrency: 6 }, () => {
  for (const look of looks) for (const [time, at] of Object.entries(times)) {
    test(`${look} by ${time}`, { timeout: 180_000 }, async () => {
      const wrong: string[] = []
      await Promise.all(phones.map((phone) => visit({ look, ...phone }, async (page) => {
        page.on('pageerror', (error) => wrong.push(error.message))
        for (const [i, [address, state = 'usual']] of screens.entries()) {
          await page.goto(`${demo}?state=${state}&at=${at}&n=${i}#/${address}`) // The number makes each a new visit.
          await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
          await page.waitForTimeout(250)
          for (const one of [...await misfits(page), ...await faint(page), ...await unfair(page)]) {
            wrong.push(`${address || 'today'} (${state}) at ${phone.width}, text ${phone.text}: ${one}`)
          }
        }
      })))
      assert.ok(!wrong.length, [...new Set(wrong)].join('\n'))
    })
  }
})
