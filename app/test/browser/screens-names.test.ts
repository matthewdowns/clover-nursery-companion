// Some children have long names. On Today they lie over nothing, and stay where they are when a feed begins.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
import { misfits } from './faults.ts'
import { patience } from './phone.ts'

const names = ['Christopher', 'Theodore Benjamin', 'Bartholomew Maximilian J']
const phones = [{ width: 390, height: 844 }, { width: 375, height: 667 }, { width: 320, height: 568 }]

async function call(name: string) {
  const { clover } = (window as unknown as { demo: Demo }).demo
  for (const { entry } of [...clover.entries.value.values()]) {
    if (entry.kind === 'child') await clover.edit(entry.id, { d: { json: JSON.stringify({ ...JSON.parse(entry.d.json!), name }) } })
  }
}

// What the name lies over, and where it begins. In Blocks the number is as large as its room, unless there's none left.
function around() {
  const button = document.querySelector('.baby'), name = button?.querySelector('b')
  if (!button || !name) return { over: ['the name is gone'], left: 0 }
  const box = name.getBoundingClientRect()
  const over = [...document.querySelectorAll('.page.today :is(.room, .lead, .big, h1:not(.unseen), .fed .detail)')].filter((one) => {
    const range = document.createRange()
    range.selectNodeContents(one)
    return [...range.getClientRects()].some((it) => Math.min(it.right, box.right) - Math.max(it.left, box.left) > 1 && Math.min(it.bottom, box.bottom) - Math.max(it.top, box.top) > 5)
  })
  const squeezed = [...document.querySelectorAll<HTMLElement>('.page.today .digits:has(> p)')].filter((one) => one.querySelector('p')!.offsetHeight > one.clientHeight + 2)
  return { over: [...over, ...squeezed].map((one) => one.textContent), left: box.left }
}

describe('a long name', { concurrency: 6 }, () => {
  for (const look of tested) for (const text of ['phone', 'larger'] as const) {
    test(`${look}${text === 'larger' ? ', in larger text' : ''}`, { timeout: 60_000 * patience }, async () => {
      const wrong: string[] = []
      await Promise.all(phones.map((phone) => visit({ look, text, ...phone }, async (page) => {
        for (const state of ['usual', 'twins']) for (const name of names) {
          await page.goto(`${demo}?state=${state}&at=2026-12-22T14:10`)
          await page.waitForSelector('.page.today .slot', { state: 'attached' })
          await page.evaluate(call, name)
          await page.waitForTimeout(400)
          const where = `${name}, ${state} at ${phone.width} by ${phone.height}`
          // One that's still too long ends in "…". In Blocks an age that has no room beside the name isn't shown.
          const meant = [`cut off: ${name}`, ...(look === 'blocks' ? ['cut by its box: 11 weeks'] : [])]
          wrong.push(...(await misfits(page)).filter((one) => !meant.includes(one)).map((one) => `${where}: ${one}`))
          if (state !== 'usual') continue
          const before = await page.evaluate(around)
          await page.locator('.page.today :is(.dock, .buttons) button').first().click()
          await page.waitForSelector('.slot [data-icon=check]', { state: 'attached' })
          await page.waitForTimeout(100)
          const after = await page.evaluate(around)
          wrong.push(...[...before.over, ...after.over].map((one) => `${where}: lies over ${one}`))
          if (Math.abs(after.left - before.left) > 2) wrong.push(`${where}: moves by ${Math.round(after.left - before.left)} px`)
        }
      })))
      assert.ok(!wrong.length, [...new Set(wrong)].join('\n'))
    })
  }
})
