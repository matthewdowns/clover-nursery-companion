// Every screen by day, in the evening and at night, on phones upright and on their side, and with large text:
// nothing sticks out, is cut off, faint, too small to read or touch, or in the margins that a phone keeps, and axe finds nothing.
// The demo page has a pretend Clover inside, so any state is an address away.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import { demo, opened, screens, times, visit } from './demo.ts'
import { faint, misfits, silent, unfair } from './faults.ts'
import { patience } from './phone.ts'

// What stands beside each other once there's room for it. On a tablet the sheets look the same as on a phone.
const wide = { usual: ['', 'days', 'days/2026-12-19', 'book', 'more', 'room', 'entry/{breast}'], feeding: [''], empty: [''], waiting: [''], new: [''], join: [''], helper: [''], noroom: ['', 'more'] }
// On its side, a phone has a sheet's buttons beside what they're about, or its digits.
const sideways: Partial<Record<State, string[]>> = {
  ...wide,
  usual: [
    ...wide.usual, 'settings/look', 'settings/track', 'settings/key', 'settings/key/siri', 'entry/{sleep}', 'catchup', 'lights', 'medicine', 'medicine/new', 'medicine/{medicine}', 'temperature', 'growth/new', 'expect/3',
    'wifi/networks', 'us', 'us/letters', 'us/helplines', 'letter', 'letter/{letter}', 'photo/{photo}', 'first', 'month/3', 'poster/2',
  ],
  feeding: ['', 'entry/{breast}'], helper: ['', 'amount', 'temperature'], twins: ['', 'days', 'more'], twinshelper: [''], siblings: [''],
}
// Beside the digits, there's least room on the smallest phones.
const pads = { usual: ['pump/{pump}/left', 'custom/{item}', 'temperature', 'growth/new'], twins: ['temperature', 'growth/new'], helper: ['amount'] }
const sizes = [
  { width: 320, height: 568, text: 'phone', of: screens }, { width: 390, height: 844, text: 'phone', margins: { top: 54, bottom: 34 }, of: screens }, { width: 390, height: 844, text: 'largest', of: screens }, { width: 320, height: 568, text: 'largest', of: screens },
  { width: 844, height: 390, text: 'phone', margins: { left: 59, right: 59, bottom: 21 }, of: sideways }, { width: 667, height: 375, text: 'phone', of: pads }, { width: 568, height: 320, text: 'phone', of: pads },
  { width: 820, height: 1180, text: 'phone', of: wide }, { width: 1100, height: 820, text: 'phone', of: wide },
] as const

describe('every screen', { concurrency: 6 }, () => {
  for (const [time, at] of Object.entries(times)) {
    test(`by ${time}`, { timeout: 300_000 * patience }, async () => {
      const wrong: string[] = []
      await Promise.all(sizes.map(({ of, ...phone }) => visit(phone, async (page) => {
        // Safari says it when a new size changes another one. That one comes with the next frame.
        page.on('pageerror', ({ message }) => message.startsWith('ResizeObserver loop') || wrong.push(message))
        for (const [state, addresses] of Object.entries(of)) {
          await page.goto(`${demo}?state=${state}&at=${at}`)
          await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
          await page.waitForTimeout(100 * patience) // On a busy machine the first picture takes a moment.
          for (const address of addresses) {
            if (!await opened(page, address, 230)) {
              wrong.push(`${address} (${state}): the demo has none`)
              continue
            }
            for (const one of [...await misfits(page), ...await faint(page), ...await unfair(page), ...await silent(page)]) {
              wrong.push(`${address || 'today'} (${state}) at ${phone.width} by ${phone.height}, text ${phone.text}: ${one}`)
            }
          }
        }
      })))
      assert.ok(!wrong.length, [...new Set(wrong)].join('\n'))
    })
  }
})

test('a main button that can’t act yet says why, also while the Clover box is offline', { timeout: 120_000 * patience }, async () => {
  const wrong: string[] = []
  const seen = new Set<string>()
  const more = ['settings/key/siri', 'settings/key/other', 'first', 'visit', 'doctor/after', 'join/helper', 'startover', 'settings/own']
  const parts = Object.entries(screens).flatMap(([state, some]) => (state === 'usual' ? [false, true] : [false]).flatMap((offline) => {
    const all = state === 'usual' ? [...some, ...more] : some
    return Array.from({ length: Math.ceil(all.length / 12) }, (_, i) => ({ state, offline, some: all.slice(i * 12, i * 12 + 12) }))
  }))
  await Promise.all(Array.from({ length: 4 }, () => visit({ width: 390, height: 844 }, async (page) => {
    for (let part = parts.shift(); part; part = parts.shift()) {
      const { state, offline, some } = part
      await page.goto(`${demo}?state=${state}&at=${times.day}`)
      await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
      await page.evaluate(async (on) => { const demo = window.demo as Demo; await demo.ready; if (on) await demo.away(true) }, offline)
      for (const address of some) {
        await opened(page, address, 180)
        for (const one of await silent(page)) wrong.push(`${address} (${state}${offline ? ', offline' : ''}): ${one}`)
        for (const one of await page.locator('.lacks').allTextContents()) seen.add(one)
      }
    }
  })))
  assert.ok(!wrong.length, [...new Set(wrong)].join('\n'))
  for (const why of ['Write something first', 'Write the letter first', 'Type an amount first', 'Type a number first', 'Add a food first', 'Type the temperature first', 'The Clover box is offline', 'Type a name first', 'Choose the birth date first', 'Type the helper’s name first']) assert.ok(seen.has(why), `${why}: ${[...seen].join(', ')}`)
})
