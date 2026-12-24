// Every screen in every look, by day, in the evening and at night, on phones upright and on their side, and with large text:
// nothing sticks out, is cut off, faint, too small to read or touch, or in the margins that a phone keeps, and axe finds nothing.
// The demo page has a pretend Clover inside, so any state is an address away.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { Kind } from '../../src/core/types.ts'
import { demo, tested, visit } from './demo.ts'
import { faint, misfits, unfair } from './faults.ts'
import { patience } from './phone.ts'

// The demo's families (see demo/family.ts) and the addresses to visit in each. {bottle} is the newest bottle.
const kinds = ['breast', 'bottle', 'pump', 'diaper', 'sleep', 'medicine', 'temperature', 'note', 'bath', 'tummy', 'custom']
const screens: Partial<Record<State, string[]>> = {
  usual: [
    '', 'more', 'feed',
    'settings', ...['family', 'contacts', 'how', 'people', 'person/1', 'person/3', 'track', 'own', 'own/{item}', 'look', 'lights', 'sensor', 'key'].map((page) => `settings/${page}`),
    ...kinds.map((kind) => `entry/{${kind}}`), 'when/{breast}/at', 'when/{sleep}/long', 'pump/{pump}/left',
    'past', 'note', 'custom/{item}', 'solids', 'catchup', 'catchup/2026-12-19', 'removed',
    'room', 'lights', 'air', 'medicine', 'medicine/{medicine}', 'temperature', 'temperature/{temperature}', 'growth', 'growth/new', 'doctor', 'doctor/after', 'hard', 'expect/3',
    'days', 'days/2026-12-19', 'search', 'join',
    'clover', 'clover/update', 'wifi', 'wifi/networks', 'wifi/join', 'wifi/button', 'data', 'restore', 'startover',
    'us', 'us/letters', 'us/helplines', 'turn', 'away/1797904800', 'heart', 'letter', 'letter/{letter}', 'first', 'first/{first}', 'photo', 'photo/{photo}', 'photo/send',
    'book', 'cover', 'month/3', 'month/2/line', 'month/0', 'poster/2', 'keep/2026-12-18', 'keep/2026-12-20', 'printed',
  ],
  feeding: ['', 'feed', 'entry/{breast}', 'sleepy'],
  asleep: ['', 'entry/{sleep}'],
  helper: ['', 'lights', 'amount', 'entry/{bottle}', 'medicine', 'temperature', 'solids', 'note'],
  nosleep: [''], busy: [''], empty: ['', 'book'], waiting: ['', 'born', 'book', 'cover', 'printed'], day4: ['', 'book', 'month/1'], new: [''], join: [''],
  away: ['', 'book'], old: ['', 'book'], noroom: ['', 'more'],
  // More than one child
  twins: [
    '', 'more', 'feed', 'entry/{breast}', 'entry/{bottle}', 'entry/{sleep}', 'medicine', 'medicine/{medicine}', 'temperature', 'past', 'catchup', 'solids', 'note', 'growth', 'doctor', 'hard',
    'days', 'days/2026-12-19', 'search', 'marks', 'sibling', 'born/2', 'book', 'settings/family', 'data', 'clover',
    'us', 'turn', 'away/1797904800', 'letter', 'first', 'first/{first}', 'photo',
  ],
  twinshelper: ['', 'entry/{bottle}', 'medicine'],
  siblings: ['', 'more', 'medicine', 'days', 'doctor', 'expect/11', 'settings/family', 'us'],
}
const times = { day: '2026-12-22T14:20', evening: '2026-12-22T20:40', night: '2026-12-22T02:40' }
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

// Goes there as a link does. False if the demo family has no such entry.
async function open(address: string) {
  const { clover, ready } = window.demo as unknown as Demo
  await ready
  const newest = (kind: Kind) => [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind && !one.removed).sort((a, b) => b.at - a.at)[0]
  let there = true
  location.hash = `#/${address.replace(/{(\w+)}/, (_, kind: Kind) => newest(kind)?.id ?? (there = false, ''))}`
  dispatchEvent(new PopStateEvent('popstate'))
  return there
}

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
