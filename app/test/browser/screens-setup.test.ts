// Setting up Clover, question by question: each page keeps the rules of every other screen, and the keyboard and a screen
// reader find everything on it.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { codes } from '../../demo/family.ts'
import { demo, tested, times, visit } from './demo.ts'
import { faint, misfits, unfair, unnamed, unseen } from './faults.ts'
import { patience } from './phone.ts'

// The first phone sets it all up, and the next one joins. What each page is answered with: what's typed first, and then the button
const answers: Record<string, [button: string | RegExp | undefined, typed?: string]> = {
  code: [undefined, codes.setup], // The last digit sends it.
  who: ['Ask for access', 'Robin'], asked: [undefined], // The demo's Ash approves it.
  name: ['Continue', 'Robin'], flower: ['Continue'], look: [/^Use /], child: ['Already born', 'Wren'], born: ['Yesterday'], others: [/^Add/, 'Ash'], feeds: ['Breast and bottle'],
  place: ['Continue'], doctors: ['Not now'], glow: ['Use the light'], truths: ['Get started'],
}
const again: typeof answers = { born: ['Continue'], others: ['Continue'] } // These stay for what follows from the answer.

describe('setting up', { concurrency: 3 }, () => {
  for (const [state, all] of [['new', ['code', 'name', 'flower', 'look', 'child', 'born', 'others', 'feeds', 'place', 'doctors', 'glow', 'truths']], ['join', ['who', 'asked']]] as const) for (const look of tested) for (const [time, phone] of [['day', { width: 390, height: 844 }], ['night', { width: 390, height: 844 }], ['day', { width: 320, height: 568, text: 'largest' }], ['day', { width: 844, height: 390 }]] as const) {
    test(`${state}, ${look} by ${time}, ${phone.width} by ${phone.height}`, { timeout: 120_000 * patience }, () => visit({ look, ...phone }, async (page) => {
      const wrong: string[] = []
      const seen: string[] = []
      page.setDefaultTimeout(8000 * patience)
      await page.goto(`${demo}?state=${state}&at=${times[time]}`)
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(700) // A quick second tap doesn't answer the next question.
        const step = await page.evaluate(() => document.querySelector<HTMLElement>('.asking')?.dataset.step)
        if (!step) break
        if (step === 'going') continue
        const more = seen.includes(step) ? again[step] : undefined
        for (const one of [...await misfits(page), ...await faint(page), ...await unfair(page), ...await unnamed(page), ...await unseen(page)]) wrong.push(`${step}${more ? ', answered' : ''}: ${one}`)
        const [button, typed] = more ?? answers[step] ?? assert.fail(`nothing answers ${step}`)
        seen.push(step)
        if (typed) await page.getByRole('textbox').first().fill(typed)
        if (button) await page.getByRole('button', { name: button }).first().press('Enter')
        await page.waitForTimeout(500)
        const lost = await page.waitForFunction(() => document.activeElement?.tagName !== 'BODY', undefined, { timeout: 1000 * patience }).then(() => false, () => true)
        if (button && lost) wrong.push(`${step}: the focus is nowhere after ${button}`)
      }
      assert.ok(!wrong.length, wrong.join('\n'))
      assert.deepEqual([...new Set(seen)], [...all])
    }))
  }
})
