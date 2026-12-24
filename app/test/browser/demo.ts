// The demo page, with a pretend Clover inside, on a phone of any size and with any choices
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Page } from 'playwright-core'
import { looks, type Choices } from '../../src/ui/choices.ts'
import { type Engine, browser, patience, readAlready } from './phone.ts'

export const tested = looks.filter((one) => one === (process.env.LOOK || one))
export const demo = pathToFileURL(fileURLToPath(new URL('../../build/demo.html', import.meta.url))).href

// What a real phone keeps for its camera and its round corners is 0 here, unless a visit has margins.
type Visit = Partial<Choices> & { width: number; height: number; fresh?: boolean; margins?: Partial<Record<'left' | 'right' | 'top' | 'bottom', number>> }

// The pictures rest at once, as when someone has asked for less motion.
export async function visit({ width, height, fresh = false, margins = {}, ...wanted }: Visit, work: (page: Page) => Promise<void>) {
  const engine = (process.env.ENGINE || 'chromium') as Engine
  const context = await (await browser(engine)).newContext({ viewport: { width, height }, hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true }), reducedMotion: 'reduce' })
  context.setDefaultTimeout(30_000 * patience)
  try {
    const choices = { look: 'hills', text: 'phone', hand: 'right', night: 'amber', clock: '12', ...wanted } satisfies Choices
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
