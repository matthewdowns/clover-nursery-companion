// A feed that went from side to side seven times: each side is easy to touch, and is read aloud once.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'
import { misfits, unfair } from './faults.ts'
import { patience } from './phone.ts'

// Opens such a feed, as a link does.
async function long() {
  const { clover, ready } = window.demo as unknown as Demo
  await ready
  const at = clover.now() - 4500
  const sides = Array.from({ length: 7 }, (_, i) => ({ side: i % 2 ? 'right' as const : 'left' as const, at: at + i * 480, end: at + (i + 1) * 480 }))
  const done = await clover.log({ kind: 'breast', at, end: at + 3360, d: { sides } })
  if (done.ok) location.hash = `#/entry/${done.id}`
  dispatchEvent(new PopStateEvent('popstate'))
}

describe('the sides of a long feed', { concurrency: 6 }, () => {
  for (const [width, height] of [[320, 568], [390, 844]] as const) for (const text of ['phone', 'largest'] as const) {
    test(`${width} by ${height}, text ${text}`, { timeout: 60_000 * patience }, () => visit({ width, height, text }, async (page) => {
      await page.goto(`${demo}?at=2026-12-22T14:20`)
      await page.evaluate(long)
      await page.getByRole('button', { name: 'Add details' }).click()
      const sides = page.getByRole('group', { name: /^(Left|Right) side$/ })
      await sides.nth(6).waitFor()
      assert.deepEqual((await sides.locator('output').allInnerTexts()).map((one) => parseInt(one)), Array(7).fill(8))
      assert.deepEqual([...await misfits(page), ...await unfair(page)], [])
      // What one side gets, the next one gives.
      await sides.nth(3).getByRole('button', { name: /1 minute more/ }).click()
      assert.deepEqual((await sides.locator('output').allInnerTexts()).map((one) => parseInt(one)), [8, 8, 8, 9, 7, 8, 8])
    }))
  }
})
