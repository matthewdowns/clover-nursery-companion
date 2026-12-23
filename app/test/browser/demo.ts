// The demo page, with a pretend Clover inside, on a phone of any size and with any choices
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Page } from 'playwright-core'
import { looks, type Choices } from '../../src/ui/choices.ts'
import { type Engine, browser } from './phone.ts'

export const tested = looks.filter((one) => one === (process.env.LOOK || one))
export const demo = pathToFileURL(fileURLToPath(new URL('../../build/demo.html', import.meta.url))).href

type Visit = Partial<Choices> & { width: number; height: number }

// The pictures rest at once, as when someone has asked for less motion.
export async function visit({ width, height, ...wanted }: Visit, work: (page: Page) => Promise<void>) {
  const engine = (process.env.ENGINE || 'chromium') as Engine
  const context = await (await browser(engine)).newContext({ viewport: { width, height }, hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true }), reducedMotion: 'reduce' })
  try {
    const choices = { look: 'hills', text: 'phone', hand: 'right', night: 'amber', clock: '12', ...wanted } satisfies Choices
    await context.addInitScript((kept) => localStorage.setItem('clover.choices', kept), JSON.stringify(choices))
    // Hills is set in the phone's own letters. `LETTER=Verdana` stands for a phone with wide ones: Android lets people choose.
    if (process.env.LETTER && choices.look === 'hills') {
      await context.addInitScript((name) => addEventListener('DOMContentLoaded', () => {
        document.head.append(Object.assign(document.createElement('style'), { textContent: `:root { --font: ${name}, sans-serif !important; }` }))
      }), process.env.LETTER)
    }
    await work(await context.newPage())
  } finally {
    await context.close()
  }
}
