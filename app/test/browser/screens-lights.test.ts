// On a helper's hills in Hills, a light stands where each thing last happened. However wide the words are and however many
// lines they take, none of them lies on a light.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demo, tested, times, visit } from './demo.ts'
import { patience } from './phone.ts'

// Each line of the words that has something as bright as a light behind it
function lit() {
  const canvas = document.querySelector<HTMLCanvasElement>('.helper .hero canvas')!
  const at = canvas.getBoundingClientRect(), k = canvas.width / at.width
  const lines = [...document.querySelectorAll('.helper .glance :is(.lead, .big)')].flatMap((one) => {
    const range = document.createRange()
    range.selectNodeContents(one)
    return [...range.getClientRects()].map((box) => ({ box, words: one.textContent }))
  })
  return lines.filter(({ box }) => {
    const [x, y, wide, high] = [box.left - at.left, box.top - at.top + box.height * .15, box.width, box.height * .7].map((one) => Math.round(one * k)) as [number, number, number, number]
    if (wide < 1 || high < 1) return false
    const { data } = canvas.getContext('2d')!.getImageData(x, y, wide, high)
    let bright = 0
    for (let i = 0; i < data.length; i += 4) if (data[i]! > 150) bright++
    return bright > 8 * k * k
  }).map(({ words }) => words)
}

test('no word of a helper’s page lies on a light', { skip: !tested.includes('hills') && 'only Hills has these lights', timeout: 120_000 * patience }, async () => {
  const wrong: string[] = []
  for (const phone of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) for (const text of ['phone', 'larger', 'largest'] as const) {
    await visit({ look: 'hills', text, ...phone }, async (page) => {
      for (const time of ['evening', 'night'] as const) {
        await page.goto(`${demo}?state=helper&at=${times[time]}`)
        await page.waitForSelector('.helper .glance')
        for (const apart of ['0', '.04em', '.1em']) { // Letters as wide as in some fonts that a phone can have
          await page.addStyleTag({ content: `.helper .glance * { letter-spacing: ${apart} !important }` })
          await page.evaluate(() => document.fonts.dispatchEvent(new Event('loadingdone'))) // As when other letters arrive: the picture is drawn again.
          await page.waitForTimeout(400)
          wrong.push(...(await page.evaluate(lit)).map((one) => `${time} at ${phone.width} by ${phone.height}, text ${text}, letters ${apart} apart: ${one}`))
        }
      }
    })
  }
  assert.ok(!wrong.length, wrong.join('\n'))
})
