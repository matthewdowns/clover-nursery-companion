// A feed that went from side to side seven times: each side is easy to touch, and is read aloud once.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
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
  for (const look of tested) for (const [width, height] of [[320, 568], [390, 844]] as const) for (const text of ['phone', 'largest'] as const) {
    test(`${look}, ${width} by ${height}, text ${text}`, { timeout: 60_000 * patience }, () => visit({ look, width, height, text }, async (page) => {
      await page.goto(`${demo}?at=2026-12-22T14:20`)
      await page.evaluate(long)
      const sides = page.getByRole('button', { name: /^(Left|Right) 8 min$/ })
      await sides.nth(6).waitFor()
      assert.equal(await sides.count(), 7)
      assert.deepEqual([...await misfits(page), ...await unfair(page)], [])
      await sides.nth(3).click()
      await page.getByRole('button', { name: /^Correct side to left/ }).click()
      // The three that touch are one now.
      await page.getByRole('button', { name: 'Left 24 min' }).waitFor()
    }))
  }
})
