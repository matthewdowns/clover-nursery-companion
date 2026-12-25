// The demo page, with a pretend Clover inside, on a phone of any size and with any choices
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import type { Kind } from '../../src/core/types.ts'
import type { Choices } from '../../src/ui/choices.ts'
import { type Engine, browser, patience, readAlready } from './phone.ts'

// The app always shows Bloom. The code of the two other looks goes in a later step, and until then nothing here looks at them.
export const tested: Choices['look'][] = ['bloom']
export const demo = pathToFileURL(fileURLToPath(new URL('../../build/demo.html', import.meta.url))).href

// What a real phone keeps for its camera and its round corners is 0 here, unless a visit has margins.
type Visit = Partial<Choices> & { width: number; height: number; fresh?: boolean; margins?: Partial<Record<'left' | 'right' | 'top' | 'bottom', number>> }

// The pictures rest at once, as when someone has asked for less motion.
export async function visit({ width, height, fresh = false, margins = {}, ...wanted }: Visit, work: (page: Page) => Promise<void>) {
  const engine = (process.env.ENGINE || 'chromium') as Engine
  const context = await (await browser(engine)).newContext({ viewport: { width, height }, hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true }), reducedMotion: 'reduce' })
  context.setDefaultTimeout(30_000 * patience)
  try {
    const choices = { look: 'bloom', text: 'phone', hand: 'right', night: 'amber', clock: '12', ...wanted } satisfies Choices
    // This phone has read already what the picture shows. A `fresh` one hasn't.
    await context.addInitScript(({ choices, kept }) => {
      localStorage.setItem('clover.choices', choices)
      Object.assign(window, { demo: { kept } })
    }, { choices: JSON.stringify(choices), kept: fresh ? {} : { 'clover.told': readAlready } })
    const own = Object.entries(margins).map(([side, px]) => `--${side}: ${px}px !important;`)
    // Hills is set in the phone's own letters. `LETTER=Verdana` stands for a phone with wide ones: Android lets people choose.
    if (process.env.LETTER && choices.look === 'hills') own.push(`--font: ${process.env.LETTER}, sans-serif !important;`)
    await context.addInitScript((own) => addEventListener('DOMContentLoaded', () => {
      document.head.append(Object.assign(document.createElement('style'), { textContent: `:root { ${own} }` }))
    }), own.join(' '))
    await work(await context.newPage())
  } finally {
    await context.close()
  }
}

// The demo's families (see demo/family.ts) and the addresses to visit in each. {bottle} is the newest bottle.
const kinds = ['breast', 'bottle', 'pump', 'diaper', 'sleep', 'medicine', 'temperature', 'note', 'bath', 'tummy', 'custom']
export const screens: Partial<Record<State, string[]>> = {
  usual: [
    '', 'more', 'feed', 'log/feed', 'log/feed > Bottle', 'log/feed > Bottle > Add details', 'log/feed > Breast > Log past feed > Other time', 'log/feed > Breast > Log past feed > Add details', 'log/diaper', 'log/diaper > Dirty > Add details', 'log/sleep', 'log/sleep > Log past sleep > Add details', 'log/bath',
    'settings', ...['family', 'contacts', 'how', 'people', 'person/1', 'person/3', 'track', 'own', 'own/{item}', 'look', 'lights', 'sensor', 'key'].map((page) => `settings/${page}`),
    ...kinds.map((kind) => `entry/{${kind}}`), 'when/{breast}/at', 'when/{sleep}/long', 'pump/{pump}/left',
    'past', 'past > Feed, both sides', 'past > Bottle', 'past > Wet diaper', 'past > Sleep', 'note', 'custom/{item}', 'solids', 'catchup', 'catchup/2026-12-19', 'removed',
    'room', 'lights', 'air', 'medicine', 'medicine/{medicine}', 'temperature', 'temperature/{temperature}', 'growth', 'growth/new', 'doctor', 'doctor/after', 'hard', 'signs', 'expect/3',
    'days', 'days/2026-12-19', 'search', 'join',
    'clover', 'clover > Technical details', 'clover/update', 'wifi', 'wifi/networks', 'wifi/join', 'wifi/button', 'data', 'restore', 'startover',
    'us', 'us/letters', 'us/helplines', 'pinned', 'turn', 'away/1797904800', 'heart', 'letter', 'letter/{letter}', 'first', 'first/{first}', 'photo', 'photo/{photo}', 'photo/send',
    'book', 'cover', 'month/3', 'month/2/line', 'month/0', 'poster/2', 'keep/2026-12-18', 'keep/2026-12-20', 'printed',
  ],
  feeding: ['', 'feed', 'entry/{breast}', 'sleepy'],
  asleep: ['', 'entry/{sleep}'],
  helper: ['', 'lights', 'amount', 'entry/{bottle}', 'medicine', 'temperature', 'solids', 'note', 'signs'],
  bottle: ['', 'log/feed'], tube: ['', 'log/feed'], see: ['', 'log/feed'], metric: ['', 'log/feed > Bottle'],
  nosleep: [''], busy: [''], empty: ['', 'book'], waiting: ['', 'born', 'book', 'cover', 'printed'], day4: ['', 'book', 'month/1'], new: [''], join: [''],
  away: ['', 'book'], old: ['', 'book'], noroom: ['', 'more'],
  // More than one child
  twins: [
    '', 'more', 'feed', 'log/feed', 'log/diaper', 'log/sleep > Log past sleep', 'entry/{breast}', 'entry/{bottle}', 'entry/{sleep}', 'medicine', 'medicine/{medicine}', 'temperature', 'past', 'past > Bottle', 'past > Wet diaper', 'catchup', 'solids', 'note', 'growth', 'doctor', 'hard',
    'days', 'days/2026-12-19', 'search', 'marks', 'sibling', 'born/2', 'book', 'settings/family', 'data', 'clover',
    'us', 'turn', 'away/1797904800', 'letter', 'first', 'first/{first}', 'photo',
  ],
  twinshelper: ['', 'entry/{bottle}', 'medicine'],
  siblings: ['', 'more', 'log/feed', 'medicine', 'days', 'doctor', 'expect/11', 'settings/family', 'us'],
}
export const times = { day: '2026-12-22T14:20', evening: '2026-12-22T20:40', night: '2026-12-22T02:40' }

// Goes there as a link does, and on from there with a tap on each button that's named after it. False if the demo family has
// no such entry or button.
export async function open(wanted: string) {
  const [address, ...taps] = wanted.split(' > ') as [string, ...string[]]
  const { clover, ready } = window.demo as unknown as Demo
  await ready
  const until = async (done: () => boolean) => { for (const end = performance.now() + 5000; !done() && performance.now() < end;) await new Promise((then) => setTimeout(then, 50)) }
  const newest = (kind: Kind) => [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === kind && !one.removed).sort((a, b) => b.at - a.at)[0]
  let there = true
  if (taps.length && location.hash) { // The same page may be open, further on.
    location.hash = '#/'
    dispatchEvent(new PopStateEvent('popstate'))
    await new Promise((then) => setTimeout(then, 500))
    await until(() => !document.querySelector('dialog[open]'))
  }
  location.hash = `#/${address.replace(/{(\w+)}/, (_, kind: Kind) => newest(kind)?.id ?? (there = false, ''))}`
  dispatchEvent(new PopStateEvent('popstate'))
  for (const name of taps) {
    await new Promise((then) => setTimeout(then, 150))
    const button = () => {
      const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('.app')!
      return [...top.querySelectorAll<HTMLElement>('button, .logs label')].find((one) => one.textContent.replaceAll('\u00a0', ' ').trim().startsWith(name))
    }
    await until(() => !!button()) // On a busy machine a sheet takes longer to open.
    const found = button()
    if (found) found.click()
    else there = false
  }
  return there
}

// Goes there, and waits until it's open: on a slow machine the first sheet of a page takes most of a second to come. What was open
// before has gone by then. False as above.
export async function opened(page: Page, address: string) {
  const there = await page.evaluate(open, address)
  if (there) await page.waitForFunction(async () => {
    for (let i = 0; i < 2; i++) await new Promise((then) => requestAnimationFrame(then))
    const isSheet = !['', 'today', 'days', 'book'].includes(location.hash.replace(/^#?\/?/, '').split('/')[0]!)
    return !!document.querySelector('dialog[open]') === isSheet && !document.querySelector('dialog.leaving')
  }, undefined, { timeout: 10_000 * patience })
  return there
}
