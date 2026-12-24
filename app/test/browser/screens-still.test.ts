// A thumb may be on its way already as a receipt comes or goes. So nothing on Today moves then that can be tapped, and the receipt
// never lies over a button that logs: in every look, by day and at night, at every size of text, with one child and with two.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

const times = { day: '2026-12-22T14:20', night: '2026-12-22T02:40' }
const phones = [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 568, height: 320 }, { width: 820, height: 1180 }]
const texts = [{ text: 'phone' }, { text: 'larger' }, { text: 'largest' }, { text: 'phone', twice: true }] as const // The last is the phone's own setting.

type Kept = { button: HTMLElement; box: DOMRect; places: (readonly [number, number])[] }[]
type Page = Window & { kept: Kept; flower: () => number[]; stood: number[] }

// Where each button is, and nine places where a finger can come down on one that logs. What opens a fact lies over its words, and
// they change.
function keep() {
  const seen = [...document.querySelectorAll<HTMLElement>(':is(.page.today, .tabs) button:not(.slot *, .opens)')].filter((one) => one.checkVisibility())
  const kept: Kept = seen.map((button) => {
    const box = button.getBoundingClientRect()
    const places = [.15, .5, .85].flatMap((x) => [.15, .5, .85].map((y) => [box.left + box.width * x, box.top + box.height * y] as const))
    return { button, box, places: places.filter(([x, y]) => button.matches('.dock *, .buttons *, .tabs *') && document.elementFromPoint(x, y)?.closest('button') === button) }
  })
  // Bloom's flower is drawn, so what the page knows about its size and its middle has to do. Without one, the size is 0.
  const flower = () => {
    const { style } = document.querySelector<HTMLElement>('.page.today .words') ?? {}
    const size = Number(style?.getPropertyValue('--dial'))
    return size ? [size * 100, parseFloat(style!.top)] : [0, 0]
  }
  Object.assign(window, { kept, flower, stood: flower() })
}
function moved() {
  const { kept, flower, stood } = window as unknown as Page
  const buttons = kept.flatMap(({ button, box, places }) => {
    const now = button.isConnected ? button.getBoundingClientRect() : box
    const by = Math.max(Math.abs(now.top - box.top), Math.abs(now.left - box.left))
    const name = button.ariaLabel || button.textContent
    const under = places.some(([x, y]) => document.elementFromPoint(x, y)?.closest('.slot'))
    return [by > 2 && `moves ${name} by ${Math.round(by)} px`, under && `lies over ${name}`]
  })
  const drawn = flower().some((one, i) => Math.abs(one - stood[i]!) > 2) && `changes the flower from ${stood.map(Math.round).join(', ')} to ${flower().map(Math.round).join(', ')}`
  return [drawn, ...buttons].filter((one) => one !== false)
}

// Before the first feed, Blocks has words where the time will be. They're as large as their room allows, so they need some.
function buried() {
  const [words, buttons] = ['.words p', '.buttons'].map((one) => document.querySelector(`.today > .fed ${one}`)?.getBoundingClientRect())
  return !!words && !!buttons && words.bottom > buttons.top
}

// A receipt goes once nobody has looked for ten minutes.
function lookAgainLater() {
  const look = (visibilityState: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: visibilityState })
    document.dispatchEvent(new Event('visibilitychange'))
  }
  look('hidden')
  const now = performance.now.bind(performance)
  performance.now = () => now() + 700_000
  look('visible')
}

describe('what a thumb is on its way to', { concurrency: 6 }, () => {
  for (const look of tested) for (const [time, at] of Object.entries(times)) {
    test(`${look} by ${time}`, { timeout: 300_000 * patience }, async () => {
      const wrong: string[] = []
      await Promise.all(phones.flatMap((phone) => texts.map(({ text, ...more }) => visit({ look, text, ...phone }, async (page) => {
        for (const state of ['usual', 'twins', 'siblings', 'empty']) {
          await page.goto(`${demo}?state=${state}&at=${at}`)
          await page.waitForSelector('.page.today .slot', { state: 'attached' })
          if ('twice' in more) await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
          // A feed for the first child, and a diaper for the last. For the very first feed, the main button asks which side it is.
          const feeds = page.locator('.page.today :is(.dock, .buttons) button:not(.byname *, .older)')
          const [feed, wet] = [feeds.nth(state === 'empty' ? 1 : 0), page.getByText('Wet', { exact: true }).last()]
          await page.waitForTimeout(400)
          const where = `${state} at ${phone.width} by ${phone.height}, text ${'twice' in more ? 'twice as large' : text}`
          if (await page.evaluate(buried)) wrong.push(`${where}: the words lie over the buttons`)
          for (const button of [feed, wet]) {
            await button.evaluate((one) => one.scrollIntoView({ block: 'center' }))
            await page.evaluate(keep)
            await button.click()
            await page.waitForSelector('.slot [data-icon=check]', { state: 'attached' })
            await page.waitForTimeout(100)
            const came = await page.evaluate(moved)
            await page.evaluate(lookAgainLater)
            await page.waitForSelector('.slot [data-icon=check]', { state: 'detached' })
            await page.waitForTimeout(100)
            wrong.push(...came.map((one) => `${where}: as it comes, it ${one}`), ...(await page.evaluate(moved)).map((one) => `${where}: as it goes, it ${one}`))
          }
        }
      }))))
      assert.ok(!wrong.length, [...new Set(wrong)].join('\n'))
    })
  }
})
