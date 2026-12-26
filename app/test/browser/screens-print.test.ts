// What goes on paper: the pictures of the Book, the whole Book, and the page for the doctor. Nothing else may be on it, none
// of it on the screen, and nothing may run over to a page that it isn't meant for. Chrome prints it here.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { State } from '../../demo/family.ts'
import { demo, visit } from './demo.ts'

// The family's country says which paper it is.
const papers: { state: State; format: string }[] = [{ state: 'usual', format: 'Letter' }, { state: 'metric', format: 'A4' }]

describe('on paper', { concurrency: 2 }, () => {
  const skip = (process.env.ENGINE || 'chromium') !== 'chromium' && 'Only Chromium can print to a file'
  for (const { state, format } of papers) {
    test(format, { timeout: 120_000, skip }, () => visit({ width: 390, height: 844 }, async (page) => {
      const shown = () => page.evaluate(() => [...document.body.children].filter((one) => one.checkVisibility()).map((one) => one.className))
      const print = async (address: string) => {
        await page.goto('about:blank') // So that nothing is left of the sheet before it
        await page.goto(`${demo}?state=${state}&at=2026-12-22T14:20#/${address}`)
        await page.waitForFunction(() => document.querySelector('body > .printed') && !document.querySelector('.foot :disabled')) // All is drawn.
        assert.ok(!(await shown()).some((one) => one.startsWith('printed')), `${address} is on the screen`)
        await page.emulateMedia({ media: 'print' })
        assert.match((await shown()).join(), /^printed [a-z]+$/, `${address} isn't alone on the paper`)
        await page.emulateMedia({ media: null })
        return (await page.pdf({ format })).toString('latin1').match(/\/Type\s*\/Page\b/g)!.length
      }
      for (const address of ['poster/3', 'poster/year', 'poster/2026-12-18', 'doctor']) assert.equal(await print(address), 1, address)
      assert.equal(await print('printed'), await page.locator('.printed section').count(), 'each part of the Book has its own page')
    }))
  }
})
