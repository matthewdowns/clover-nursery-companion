// The sky behind the words on Today changes all day, and the room in Bloom does too. At each half hour, every word can be read.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
import { faint } from './faults.ts'
import { patience } from './phone.ts'

describe('all day', { concurrency: 3 }, () => {
  for (const look of tested) test(look, { timeout: 200_000 * patience }, () => visit({ look, width: 390, height: 844, text: 'phone' }, async (page) => {
    await page.goto(`${demo}?at=2026-12-22T00:00&still`)
    await page.waitForSelector('.page.today')
    const wrong: string[] = []
    for (let half = 0; half < 48; half++) {
      await page.waitForTimeout(200)
      wrong.push(...(await faint(page)).map((one) => `${half / 2} o’clock: ${one}`))
      await page.evaluate(() => (window as unknown as { demo: Demo }).demo.move(1800))
    }
    assert.ok(!wrong.length, wrong.join('\n'))
  }))
})
