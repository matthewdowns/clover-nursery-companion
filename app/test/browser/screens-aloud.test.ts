// What a screen reader says by itself: each save once, what went wrong, a question that comes up and what a tap changed. It
// doesn't say anything as time passes.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, opened, times, visit } from './demo.ts'
import { patience } from './phone.ts'

// Safari leaves out a line that comes in together with its words, and nobody hears what's under an open sheet.
const listen = (page: Page) => page.evaluate(() => {
  const [known, said] = [new Map<Element, string>(), [] as string[]]
  const hear = (aloud = true) => {
    const sheet = [...document.querySelectorAll('dialog:modal')].at(-1)
    for (const el of document.querySelectorAll('[role=status], [role=alert], [aria-live=polite]')) {
      const [before, words] = [known.get(el), el.textContent.replace(/\s+/g, ' ').trim()]
      known.set(el, words)
      if (aloud && words && words !== before && (before !== undefined || el.role === 'alert') && (!sheet || sheet.contains(el))) said.push(words)
    }
  }
  hear(false)
  new MutationObserver(() => hear()).observe(document.body, { subtree: true, childList: true, characterData: true })
  Object.assign(window, { said })
})
const heard = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said.splice(0))

type Step = (page: Page) => Promise<unknown>
const tap = (name: string | RegExp): Step => (page) => page.locator('.app, dialog[open]').last().getByRole('button', { name, exact: true }).first().press('Enter')
const choose = (name: string): Step => (page) => page.locator('dialog[open]').last().getByRole('radio', { name, exact: true }).press('Space')
const tell = (what: (demo: Demo) => unknown): Step => (page) => page.evaluate(`(${what})(window.demo)`)
const wet: Step = async (page) => { await tap('Log diaper')(page); await tap('Save wet diaper')(page); await page.waitForTimeout(1500) }
const minutes: Step = async (page) => { for (let i = 0; i < 6; i++) await page.evaluate(() => (window.demo as unknown as Demo).move(60)) }

const offline = 'The Clover box is offline. Last updated 2:20 pm.'
const stories: { state?: string; address?: string; steps: [Step, ...(string | RegExp)[]][] }[] = [
  { steps: [[wet, 'Wet diaper saved'], [minutes]] },
  { steps: [[tell((demo) => demo.away(true)), offline], [wet, 'Wet diaper, Not synced. It’s only on this phone.'], [tell((demo) => demo.away(false)), 'Wet diaper saved']] },
  { steps: [[tell((demo) => demo.fault('full', 1))], [wet, /storage is full/, 'Wet diaper, Not synced. It’s only on this phone.']] },
  { steps: [[tell((demo) => demo.ash.log({ kind: 'diaper', at: demo.clover.now() - 60, d: { what: 'wet' } }))], [wet, 'Wet diaper saved', /Ash also logged a wet diaper at 2:19 pm/]] },
  { address: 'more', steps: [[tell((demo) => demo.ash.log({ kind: 'turn', d: { text: 'Bottle is in the fridge' } })), 'Ash asked you to take over']] },
  { state: 'feeding', steps: [[tell((demo) => demo.move(9000)), 'Still feeding?'], [minutes]] },
  { state: 'empty', steps: [[async (page) => { await tap('Log feed')(page); await page.getByRole('radio', { name: 'Breast' }).press('Space'); await page.getByRole('radio', { name: 'Left' }).press('Space'); await tap(/^Start feed/)(page) }, 'Feed started on left side'], [tap(/^Switch to/), 'Switched to right side'], [tap('End feed'), /^Feed ended, /], [tap('Undo'), 'Undone']] },
  { address: 'entry/{breast}', steps: [[tap('Delete'), /deleted/]] },
  { address: 'first/{first}', steps: [[tap('Delete'), 'Deleted']] },
  { address: 'first/{first}', steps: [[tell((demo) => demo.away(true))], [tap('Edit')], [(page) => page.getByRole('textbox').first().fill('Rolled over twice')], [tap('Save milestone'), 'Not synced']] },
  { address: 'first/{first}', steps: [[tap('Edit')], [tap('Save milestone')]] }, // Nothing was changed, so nothing is sent.
  { address: 'entry/{diaper}', steps: [[tell((demo) => demo.away(true))], [choose('Dirty')], [tap('Save changes'), /^The Clover box is offline/], [(page) => page.waitForTimeout(1500), /^Diaper entry changed/]] },
  { address: 'growth/new', steps: [[tap('1'), '1 lb']] },
  { address: 'turn', steps: [[tap('Ask Ash to take over'), 'Sending…', /Ash will see it/], [tap('Cancel handoff'), 'Handoff canceled, 2:20 pm']] },
  { address: 'past', steps: [[tap('Diaper')], [tap(/^Save/), 'Wet diaper saved']] },
  { address: 'note', steps: [[(page) => page.getByRole('textbox').fill('Milk')], [tap(/^Save/), 'Note saved']] },
  { address: 'keep/2026-12-20', steps: [[tap('Add to the baby book'), /^Added to the baby book, Drawing of December 20$/]] },
  { state: 'helper', steps: [[tap('Log diaper')], [tap('Save wet diaper'), 'Wet diaper saved'], [tap('Undo'), 'Wet diaper', /^Wet diaper deleted/]] },
  { state: 'helper', address: 'amount', steps: [[tap('4'), '4 oz']] },
  { address: 'settings/own/{item}', steps: [[(page) => page.getByRole('button', { name: /^Remove/ }).press('Enter'), 'Removed. Its entries are kept.']] },
  { address: 'catchup', steps: [[tap('Show earlier hours'), '8:00 am']] },
  { address: 'search', steps: [[(page) => page.getByRole('searchbox').fill('nap'), '1 result'], [(page) => page.getByRole('searchbox').fill('nap xx'), 'No results']] },
  { address: 'days', steps: [[tap('Previous day'), 'Monday, December 21'], [tap('Next day'), 'Tuesday, December 22']] },
  ...['', 'entry/{breast}', 'when/{breast}/long'].map((address) => ({ state: 'feeding', address, steps: [[minutes]] satisfies [Step][] })),
  ...['asleep', 'twins', 'helper'].map((state) => ({ state, steps: [[minutes]] satisfies [Step][] })),
]

describe('a screen reader', { concurrency: 3 }, () => {
  test(`says each thing once, and nothing as time passes`, { timeout: 120_000 * patience }, async () => {
    const wrong: string[] = []
    const left = [...stories.entries()]
    await Promise.all(Array.from({ length: 6 }, () => visit({ width: 390, height: 844 }, async (page) => {
      page.setDefaultTimeout(6000 * patience)
      for (let next = left.shift(); next; next = left.shift()) {
        const [n, { state = 'usual', address = '', steps }] = next
        await page.goto(`${demo}?state=${state}&at=${times.day}`)
        await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
        if (address) await opened(page, address)
        await page.waitForTimeout(1500)
        await listen(page)
        for (const [step, ...words] of steps) {
          await step(page).catch((e: Error) => wrong.push(`${n + 1}, ${address || state}: ${e.message.split('\n').filter((line) => /waiting for|Timeout/.test(line)).join(' ')}`))
          await page.waitForTimeout(1900) // Clover has 1.2 s to answer.
          const said = await heard(page)
          if (said.length !== words.length || !words.every((one, i) => (typeof one === 'string' ? one === said[i] : one.test(said[i]!)))) wrong.push(`${n + 1}, ${address || state}: "${said.join('" "')}" instead of "${words.join('" "')}"`)
        }
      }
    })))
    assert.ok(!wrong.length, wrong.join('\n'))
  })
})
