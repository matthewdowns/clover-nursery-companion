// Today in a browser: looking back on the picture, the buttons that log, and the flower beside the room
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { Demo } from '../../demo/open.ts'
import { demo, tested, visit } from './demo.ts'
import { patience } from './phone.ts'

// This is the Today of Hills and Blocks, and of Bloom before it had one button for each thing. It goes with their code.
const gone = 'Today has no picture to look back on any more. Its new tests are in screens-front.test.ts.'

const slider = (page: Page) => page.getByRole('slider', { name: 'Timeline' })
// What an eye finds on the picture. A note from the other parent stands below it.
const seen = async (page: Page) => (await page.locator('.picture, .fed').first().innerText()).replace(/\s+/g, ' ')

// Places to touch: along the land, around the dial, or on every mark of the strip
const places = (look: string) => {
  const box = (one: Element) => one.getBoundingClientRect()
  if (look === 'blocks') return [...document.querySelectorAll('.fed .strip .fed')].map((one) => [box(one).left + 2, box(one).top + 9])
  const [words, all] = [document.querySelector<HTMLElement>('.words')!, box(document.querySelector('.lookback')!)]
  if (look === 'hills') return Array.from({ length: 40 }, (_, i) => [(i / 40) * all.width, all.bottom - 60])
  const dial = 130 * Number(words.style.getPropertyValue('--dial'))
  return Array.from({ length: 48 }, (_, i) => [all.width / 2 + dial * Math.cos(i * 0.131), all.top + parseFloat(words.style.top) + dial * Math.sin(i * 0.131)])
}

describe('looking back', { skip: gone, concurrency: 6 }, () => {
  for (const look of tested) for (const [width, height] of [[320, 568], [390, 844]] as const) {
    test(`${look}, ${width} by ${height}`, { timeout: 90_000 * patience }, () => visit({ look, width, height }, async (page) => {
      await page.goto(`${demo}?at=2026-12-22T14:10`)
      await slider(page).waitFor()

      // A touch goes to the feed that is drawn there.
      const found = new Set<string>()
      for (const [x, y] of await page.evaluate(places, look)) {
        await page.mouse.click(x!, y!)
        await page.waitForTimeout(60)
        found.add(await slider(page).getAttribute('aria-valuetext') ?? '')
        await slider(page).press('Escape')
      }
      assert.ok(found.has('Fed earlier today at 9:58 am. Left then right, 20 min'), [...found].join('\n'))
      if (look === 'blocks') assert.ok([...found].every((one) => !/asleep|awake/i.test(one)), [...found].join('\n'))
      if (look === 'bloom') assert.ok([...found].some((one) => /diaper/i.test(one)), [...found].join('\n')) // Bloom has a dot for each.

      // Whatever the time in view, what went on then can be read.
      for (let i = 0; i < 24; i++) {
        await slider(page).press('PageDown')
        const [time, what] = (await slider(page).getAttribute('aria-valuetext'))!.split('. ')
        const words = await seen(page)
        assert.ok(words.includes(what!), `${time}: "${what}" isn't in "${words}"`)
      }

      // A button logs now all the same.
      await page.getByRole('button', { name: 'Wet', exact: true }).click()
      await page.locator('.receipt', { hasText: '2:10 pm' }).waitFor()
      assert.equal(await slider(page).getAttribute('aria-valuenow'), '0')
    }))
  }
})

// The buttons that log, row by row, each with the height that reacts to a finger. What a time reacts to may not lie over them.
const rows = () => {
  const found = new Map<number, { x: number; name: string; high: number }[]>()
  for (const button of document.querySelectorAll<HTMLElement>(':is(.dock, .shelf, .buttons) button')) {
    const name = button.innerText.replace(/\s+/g, ' ').trim()
    if (!name) continue // It lies over a fact.
    const { left, top, width, height } = button.getBoundingClientRect()
    const [x, y] = [left + width / 2, top + height / 2]
    const reacts = (at: number) => button.contains(document.elementFromPoint(x, at))
    let [above, below] = [0, 0]
    while (reacts(y - above - 1)) above++
    while (reacts(y + below + 1)) below++
    const row = Math.round(y / 8)
    found.set(row, [...(found.get(row) ?? []), { x, name, high: above + below + 1 }])
  }
  return [...found].sort(([a], [b]) => a - b).map(([, row]) => row.sort((a, b) => a.x - b.x))
}

describe('the buttons that log', { skip: gone, concurrency: 6 }, () => {
  const phones = [[320, 568, '14:10', 56], [390, 844, '14:10', 56], [390, 844, '03:10', 70]] as const
  for (const look of tested) for (const state of ['usual', 'twins']) for (const [width, height, time, least] of phones) {
    test(`${look}, ${state}, ${width} by ${height} at ${time}`, { timeout: 60_000 * patience }, async () => {
      const names: string[][][] = []
      for (const hand of ['right', 'left'] as const) await visit({ look, width, height, hand }, async (page) => {
        await page.goto(`${demo}?state=${state}&at=2026-12-22T${time}`)
        await slider(page).first().waitFor()
        await page.waitForTimeout(700) // What opens an entry comes after half a second.
        const seen = await page.evaluate(rows)
        assert.ok(seen.flat().length > 5)
        for (const { name, high } of seen.flat()) assert.ok(high >= least, `${name} reacts to ${high} px`)
        names.push(seen.map((row) => row.map(({ name }) => name)))
      })
      // For the left hand each row begins at the other end.
      assert.deepEqual(names[1], names[0]!.map((row) => row.toReversed()))
    })
  }
})

// Whoever turned the lights on, Today says so.
const light = (scene: 'steady' | 'off') => (window.demo as unknown as Demo).clover.api.setLights({ scene })

describe('the flowers on the wall', { concurrency: 6 }, () => {
  for (const look of tested) for (const at of ['2026-12-22T14:10', '2026-12-22T19:40']) {
    test(`${look} at ${at.slice(11)}`, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
      await page.goto(`${demo}?at=${at}`)
      const room = page.locator('.front header')
      await room.getByRole('button', { name: /71\s°F/ }).waitFor()
      assert.equal(await room.getByText('Lights on').count(), 0)
      await page.evaluate(light, 'steady' as const)
      await room.getByText('Lights on').waitFor()
      await page.evaluate(light, 'off' as const)
      await room.getByText('Lights on').waitFor({ state: 'detached' })
      // Out of reach, nobody knows.
      await page.evaluate(light, 'steady' as const)
      await room.getByText('Lights on').waitFor()
      await page.evaluate(() => (window.demo as unknown as Demo).away(true))
      await room.getByText('Lights on').waitFor({ state: 'detached' })
    }))
  }
})

// The phone is put away, and looked at again so many minutes later.
const putAway = (minutes: number) => {
  const look = (visibilityState: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: visibilityState })
    document.dispatchEvent(new Event('visibilitychange'))
  }
  look('hidden')
  const later = performance.now() + minutes * 60_000
  performance.now = () => later
  ;(window.demo as unknown as Demo).move(minutes * 60)
  look('visible')
}

// A note stands at the top of More.
const more = (page: Page) => page.getByRole('dialog').last().locator('.news')
const openMore = (page: Page) => page.locator('.tabs').getByRole('button', { name: /^More/ }).click()

test('where not to fall asleep is said in one feed a night', { timeout: 60_000 * patience }, () => visit({ look: 'bloom', width: 390, height: 844 }, async (page) => {
  const close = () => page.keyboard.press('Escape').then(() => page.locator('dialog').waitFor({ state: 'detached' }))
  await page.goto(`${demo}?at=2026-12-22T03:10&state=feeding`)
  const line = more(page).getByText(/^Avoid feeding on a couch/)
  await openMore(page)
  await line.waitFor()
  await close()
  await page.evaluate(putAway, 4)
  await openMore(page)
  await line.waitFor() // For as long as this feed lasts
  await close()
  await page.getByRole('button', { name: 'End feed' }).click()
  await page.evaluate(putAway, 80)
  await page.getByRole('button', { name: 'Log feed' }).click()
  await page.getByRole('button', { name: /^Start feed/ }).click()
  await page.getByRole('button', { name: 'End feed' }).waitFor()
  await page.evaluate(putAway, 11)
  await openMore(page)
  await page.getByRole('dialog').getByText('Add past entry').waitFor()
  await page.waitForTimeout(500)
  assert.equal(await line.count(), 0)
}))

// Somebody sleeps beside this phone.
test('a save buzzes by day, and never at night', { timeout: 60_000 * patience }, () => visit({ look: 'bloom', width: 390, height: 844 }, async (page) => {
  for (const [at, buzzes] of [['2026-12-22T14:10', [10]], ['2026-12-22T03:10', []]] as const) {
    await page.goto(`${demo}?at=${at}`)
    await page.evaluate(() => {
      const felt: number[] = []
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => felt.push(ms) })
      Object.assign(window, { felt })
    })
    await page.getByRole('button', { name: 'Log diaper' }).click()
    await page.getByRole('button', { name: 'Save wet diaper' }).click()
    await page.getByRole('button', { name: 'Undo' }).waitFor()
    assert.deepEqual(await page.evaluate(() => (window as unknown as { felt: number[] }).felt), buzzes, at)
  }
}))

test('a pinned note stays at the top of More until it is unpinned', { timeout: 90_000 * patience }, () => visit({ look: 'bloom', width: 390, height: 844 }, async (page) => {
  page.setDefaultTimeout(9000 * patience)
  await page.goto(`${demo}?at=2026-12-22T14:20&state=usual`)
  const top = page.getByRole('dialog').last()
  const close = () => page.keyboard.press('Escape').then(() => page.locator('dialog').waitFor({ state: 'detached' }))
  await page.locator('.tabs .new').waitFor()
  // Whoever pins one sees it there, whatever else there was to say.
  await page.evaluate(() => { location.hash = '#/note' })
  await top.getByRole('textbox').fill('Use the bottle in the door')
  await top.getByRole('button', { name: 'Pin to the top of More' }).click()
  await top.getByRole('button', { name: 'Save note' }).click()
  await page.locator('.passes').getByText('Note pinned').waitFor()
  await openMore(page)
  await more(page).getByText('Your note: “Use the bottle in the door”').waitFor()
  await close()
  // The heart has its turn, once, and it isn't over before anybody saw it. Then the pinned ones are back, also after they were opened.
  await page.evaluate(() => (window.demo as unknown as Demo).move(660))
  await page.evaluate(putAway, 1)
  await openMore(page)
  await more(page).getByText('Ash sent you a heart').waitFor()
  await close()
  await page.evaluate(putAway, 4)
  await openMore(page)
  await more(page).filter({ hasText: '2 pinned notes: “Use the bottle in the door”, “Spare clothes are in the second drawer now.”' }).click()
  await top.getByRole('button', { name: /Spare clothes/ }).click()
  await top.getByRole('button', { name: 'Unpin from the top of More' }).click()
  await top.getByRole('button', { name: 'Close' }).click()
  await top.getByRole('button', { name: /Use the bottle/ }).waitFor()
  assert.equal(await top.getByRole('button', { name: /Spare clothes/ }).count(), 0)
}))

// "Diaper 4 h 44 min ago" was a line too long, and everything above it went up.
describe('the tiles stay as high, however long it was', { skip: gone, concurrency: 6 }, () => {
  for (const look of tested.filter((one) => one !== 'blocks')) for (const width of [320, 360, 390]) {
    test(`${look}, ${width} wide`, { timeout: 90_000 * patience }, () => visit({ look, width, height: 844 }, async (page) => {
      await page.goto(`${demo}?at=2026-12-22T14:10`)
      await page.locator('.tile').first().waitFor()
      const read = () => page.locator('.tiles').evaluate((all) => ({
        high: [...all.querySelectorAll<HTMLElement>('.shows')].map((one) => one.offsetHeight),
        cut: [...all.querySelectorAll('h2')].filter((one) => {
          const [words, box] = [one.firstElementChild!.getBoundingClientRect(), one.getBoundingClientRect()] // Without "ago"
          return words.bottom > box.bottom + 3 || words.right > box.right + 1
        }).map((one) => one.textContent),
        words: [...all.querySelectorAll('h2')].map((one) => one.textContent!.replaceAll('\u00a0', ' ')),
      }))
      const before = await read()
      const heard = new Set<string>()
      for (let i = 0; i < 26; i++) { // Up to 11 hours, and then days
        await page.evaluate((minutes) => (window.demo as unknown as Demo).move(minutes * 60), i < 23 ? 25 : 2000)
        await page.waitForTimeout(80)
        const { high, cut, words } = await read()
        words.forEach((one) => heard.add(one))
        assert.deepEqual([high, cut], [before.high, []], words.join(', '))
      }
      assert.ok([...heard].some((one) => /Diaper 1\d h \d+ min/.test(one)), [...heard].join('\n'))
      const day = [...heard].find((one) => /^Diaper [a-z]+ \d+:\d\d/i.test(one))
      assert.match(day ?? '', /^Diaper [A-Z]/) // "Tue", and never "tue"
    }))
  }
})

// It went on to the edge of the screen, as if somebody knew what comes next.
test('today’s hill ends now', { skip: !tested.includes('hills'), timeout: 60_000 * patience }, () => visit({ look: 'hills', width: 390, height: 844 }, async (page) => {
  await page.goto(`${demo}?at=2026-12-22T02:40`)
  await page.locator('.tile').first().waitFor()
  await page.waitForTimeout(600)
  // At night it's a bright line on black, and the days before are faint ones.
  const bright = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.today canvas')!
    const scale = canvas.width / canvas.offsetWidth
    const now = (canvas.offsetWidth * 318) / 390
    return [-14, 30, 50].map((dx) => {
      const { data } = canvas.getContext('2d')!.getImageData(Math.round((now + dx) * scale), 0, 1, canvas.height)
      return Math.max(...data.filter((_, i) => i % 4 === 0)) > 100
    })
  })
  assert.deepEqual(bright, [true, false, false])
}))

describe('with twins, each name has what tells them apart, and "Show" for who isn’t in the picture', { skip: gone }, () => {
  for (const look of tested) test(look, { timeout: 60_000 * patience }, () => visit({ look, width: 390, height: 844 }, async (page) => {
    await page.goto(`${demo}?state=twins&at=2026-12-22T14:10`)
    await page.locator('.byname').first().waitFor()
    // Only what can be read counts: without room for all of it, the hat wraps out of sight.
    const heads = () => page.locator('.byname').evaluateAll((all) => all.map((one) => [...one.querySelectorAll<HTMLElement>('h1, h2, .hat span, .show')].filter((part) => {
      const box = part.getBoundingClientRect(), within = (part.closest('.hat') ?? part).getBoundingClientRect()
      return box.width > 0 && box.top < within.bottom - 5
    }).map((part) => part.textContent).join(', ')))
    if (look === 'blocks') return assert.deepEqual(await heads(), ['Wren, Green hat', 'Lark, Yellow hat'])
    assert.deepEqual(await heads(), ['Wren, Green hat, Show', 'Lark, Yellow hat'])
    await page.getByText('Show', { exact: true }).click({ force: true })
    await page.waitForTimeout(400)
    assert.deepEqual(await heads(), ['Wren, Green hat', 'Lark, Yellow hat, Show'])
    assert.match(await page.locator('.words').innerText(), /^Wren/)
  }))
})
