// Every screen in every look, by day, in the evening and at night, on phones upright and on their side, and with large text:
// nothing sticks out, is cut off, faint, too small to read or touch, or in the margins that a phone keeps, and axe finds nothing.
// The demo page has a pretend Clover inside, so any state is an address away.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { State } from '../../demo/family.ts'
import { demo, open, screens, tested, times, visit } from './demo.ts'
import { faint, misfits, unfair } from './faults.ts'
import { patience } from './phone.ts'

// What stands beside each other once there's room for it. On a tablet the sheets look the same as on a phone.
const wide = { usual: ['', 'days', 'days/2026-12-19', 'book', 'more', 'room', 'entry/{breast}'], feeding: [''], empty: [''], waiting: [''], new: [''], join: [''], helper: [''], noroom: ['', 'more'] }
// On its side, a phone has a sheet's buttons beside what they're about, or its digits.
const sideways: Partial<Record<State, string[]>> = {
  ...wide,
  usual: [
    ...wide.usual, 'settings/look', 'settings/track', 'settings/key', 'settings/key/siri', 'when/{sleep}/long', 'catchup', 'lights', 'medicine', 'medicine/{medicine}', 'temperature', 'growth/new', 'expect/3',
    'wifi/networks', 'us', 'us/letters', 'us/helplines', 'letter', 'letter/{letter}', 'photo/{photo}', 'first', 'month/3', 'poster/2',
  ],
  feeding: ['', 'entry/{breast}'], helper: ['', 'amount', 'temperature'], twins: ['', 'days', 'more'], twinshelper: [''], siblings: [''],
}
// Beside the digits, there's least room on the smallest phones.
const pads = { usual: ['when/{breast}/at', 'when/{sleep}/long', 'pump/{pump}/left', 'custom/{item}', 'temperature', 'growth/new'], twins: ['temperature', 'growth/new'], helper: ['amount'] }
const sizes = [
  { width: 320, height: 568, text: 'phone', of: screens }, { width: 390, height: 844, text: 'phone', margins: { top: 54, bottom: 34 }, of: screens }, { width: 390, height: 844, text: 'largest', of: screens }, { width: 320, height: 568, text: 'largest', of: screens },
  { width: 844, height: 390, text: 'phone', margins: { left: 59, right: 59, bottom: 21 }, of: sideways }, { width: 667, height: 375, text: 'phone', of: pads }, { width: 568, height: 320, text: 'phone', of: pads },
  { width: 820, height: 1180, text: 'phone', of: wide }, { width: 1100, height: 820, text: 'phone', of: wide },
] as const

describe('every screen', { concurrency: 6 }, () => {
  for (const look of tested) for (const [time, at] of Object.entries(times)) {
    test(`${look} by ${time}`, { timeout: 300_000 * patience }, async () => {
      const wrong: string[] = []
      await Promise.all(sizes.map(({ of, ...phone }) => visit({ look, ...phone }, async (page) => {
        // Safari says it when a new size changes another one. That one comes with the next frame.
        page.on('pageerror', ({ message }) => message.startsWith('ResizeObserver loop') || wrong.push(message))
        for (const [state, addresses] of Object.entries(of)) {
          await page.goto(`${demo}?state=${state}&at=${at}`)
          await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
          for (const address of addresses) {
            if (!await page.evaluate(open, address)) {
              wrong.push(`${address} (${state}): the demo has none`)
              continue
            }
            await page.waitForTimeout(address === 'settings/look' ? 4700 : 200) // In the small pictures of the looks, a day goes by first.
            for (const one of [...await misfits(page), ...await faint(page), ...await unfair(page)]) {
              wrong.push(`${address || 'today'} (${state}) at ${phone.width} by ${phone.height}, text ${phone.text}: ${one}`)
            }
          }
        }
      })))
      assert.ok(!wrong.length, [...new Set(wrong)].join('\n'))
    })
  }
})
