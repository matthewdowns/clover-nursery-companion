// What the room and its lights promise, tried by hand on the demo page
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Demo } from '../../demo/open.ts'
import { demo, visit } from './demo.ts'

const phone = { look: 'hills', width: 390, height: 844 } as const

describe('The room', { concurrency: 4 }, () => {
  for (const place of ['lights', 'room']) test(`flowers that are set differently change one at a time in the ${place}`, () => visit(phone, async (page) => {
    page.setDefaultTimeout(5000)
    await page.goto(`${demo}?at=2026-12-22T14:20`)
    await page.waitForFunction(() => document.querySelector('.app')?.firstElementChild)
    await page.evaluate(async () => {
      const { clover, ready } = window.demo as Demo
      await ready
      await clover.api.setLights({ flower: 'left', scene: 'steady', level: 40 })
      await clover.api.setLights({ flower: 'right', scene: 'steady', level: 85 })
    })
    await page.evaluate((place) => { location.hash = `#/${place}` }, place)
    const sheet = page.locator('dialog[open]').last()
    await sheet.getByText('Left 40%, right 85%').waitFor()
    await sheet.getByRole('button', { name: 'Right flower' }).tap()
    await sheet.getByText('Left 40%, right off').waitFor()
    if (place === 'lights') assert.ok(await sheet.getByLabel('Right', { exact: true }).isChecked())
  }))
})
