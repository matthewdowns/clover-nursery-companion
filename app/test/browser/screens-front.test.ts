// Today with a flower, one button for each thing, short forms and messages that go: what a tired parent does at 3 am, on a phone
// that is touched. See Today in docs/v2/app.md.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import type { State } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import { demo, times, visit } from './demo.ts'
import { patience } from './phone.ts'

const phone = { width: 390, height: 844 }
async function open(page: Page, state: State = 'usual', at: string = times.day) {
  page.setDefaultTimeout(6000 * patience)
  await page.goto(`${demo}?state=${state}&at=${at}`)
  await page.waitForSelector('.front')
  await page.evaluate(() => (window.demo as Demo).ready)
}
const sheet = (page: Page) => page.locator('dialog[open]').last()
const tap = async (page: Page, name: string | RegExp) => {
  await page.locator('.app, dialog[open]').last().getByRole('button', { name, exact: true }).first().tap()
  await page.waitForTimeout(500)
}
const choose = (page: Page, name: string) => sheet(page).getByText(name, { exact: true }).tap()
const message = (page: Page) => page.locator('.messages .passes')
const stays = (page: Page) => page.locator('.messages .notice:not(.passes)')
const versions = (page: Page) => page.evaluate(() => (window.demo as Demo).home.versions.length)
const newest = (page: Page) => page.evaluate(() => { const { kind, d, child, at, running } = (window.demo as Demo).home.versions.at(-1)!; return { kind, d: { ...d } as Record<string, unknown>, child, at, running } })
const check = (name: string, work: (page: Page) => Promise<void>, state: State = 'usual', at: string = times.day) =>
  test(name, { timeout: 60_000 * patience }, () => visit(phone, async (page) => { await open(page, state, at); await work(page) }))

// A finger that touches, moves and leaves, as a phone reports it
async function swipe(page: Page, dx: number, dy: number) {
  await message(page).evaluate((el, [dx, dy]) => {
    const box = el.getBoundingClientRect(), from = { x: box.left + 60, y: box.top + box.height / 2 }
    const send = (type: string, part: number) => el.dispatchEvent(new PointerEvent(type, {
      pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: from.x + dx! * part, clientY: from.y + dy! * part,
    }))
    send('pointerdown', 0)
    for (let i = 1; i <= 6; i++) send('pointermove', i / 6)
    send('pointerup', 1)
  }, [dx, dy])
}

describe('logging', { concurrency: 5 }, () => {
  check('a tap on a Log button saves nothing, and Close leaves it at that', async (page) => {
    const before = await versions(page)
    for (const [name, chip] of [['Log feed', 'Bottle'], ['Log diaper', 'Dirty'], ['Start sleep', 'Log past sleep']] as const) {
      await tap(page, name)
      await choose(page, chip)
      await page.waitForTimeout(1500)
      assert.equal(await versions(page), before, name)
      await tap(page, 'Close')
      await sheet(page).waitFor({ state: 'detached' })
    }
    assert.equal(await versions(page), before)
    assert.equal(await message(page).count(), 0)
  })
  check('a bottle takes two taps, with the usual amount', async (page) => {
    await tap(page, 'Log feed')
    const amount = (await sheet(page).locator('.much').innerText()).replace(/\s+/g, ' ')
    assert.equal(amount, '3¾ oz Formula')
    await tap(page, 'Save bottle')
    await message(page).getByText('Bottle saved, 3¾ oz').waitFor()
    const { kind, d } = await newest(page)
    assert.deepEqual([kind, d.contents, Math.round(d.ml as number)], ['bottle', 'formula', 111])
    await page.locator('.hub').getByText('Just now').waitFor()
  }, 'bottle')
  check('the amount can be stepped or typed, and the time chosen', async (page) => {
    await tap(page, 'Log feed')
    await choose(page, 'Bottle')
    await sheet(page).getByRole('button', { name: '½ oz more' }).tap()
    assert.match(await sheet(page).locator('.much').innerText(), /^3½ oz/)
    await sheet(page).locator('.much').tap()
    await sheet(page).getByRole('button', { name: '4', exact: true }).tap()
    await sheet(page).getByRole('button', { name: /^Set to/ }).tap()
    await page.waitForFunction(() => /^4 oz/.test(document.querySelector('.logs .much')!.textContent!))
    await choose(page, '30 min ago')
    await tap(page, 'Save bottle')
    await message(page).getByText('Bottle saved, 4 oz, 1:50 pm').waitFor()
    assert.equal(Math.round((await newest(page)).d.ml as number), 118)
  })
  check('details that aren’t in the form are one tap further', async (page) => {
    await tap(page, 'Log diaper')
    await choose(page, 'Dirty')
    assert.equal(await sheet(page).getByText('Poop color').count(), 0)
    await tap(page, 'Add details')
    await sheet(page).getByText('Poop color').first().waitFor()
    await sheet(page).getByRole('textbox', { name: 'Note' }).fill('Cream twice')
    await tap(page, 'Save dirty diaper')
    await message(page).getByText('Dirty diaper saved').waitFor()
    const note = await page.evaluate(() => (window.demo as Demo).home.versions.at(-1)!.note)
    assert.equal(note, 'Cream twice')
  })
  check('a feed that’s over is logged with its sides, length and end', async (page) => {
    await tap(page, 'Log feed')
    await choose(page, 'Log past feed')
    await choose(page, 'Both')
    await choose(page, '10 min ago')
    await tap(page, 'Save feed')
    await message(page).getByText('Feed saved, 15 min').waitFor()
    const one = await page.evaluate(() => { const { home, clover } = window.demo as Demo, it = home.versions.at(-1)!; return { ago: Math.round((clover.now() - it.end!) / 60), length: (it.end! - it.at) / 60, sides: (it.d as { sides: unknown[] }).sides.length } })
    assert.deepEqual(one, { ago: 10, length: 15, sides: 2 })
  })
  check('the first feed asks how, before it can be saved', async (page) => {
    await tap(page, 'Log feed')
    await sheet(page).getByRole('button', { name: /Choose the type of feed first/ }).waitFor()
    await choose(page, 'Breast')
    await sheet(page).getByRole('button', { name: /Choose a side first/ }).waitFor()
    await choose(page, 'Left')
    await tap(page, 'Start feed on left side')
    await page.locator('.hub').getByText('Breastfeeding now').waitFor()
  }, 'empty')
  test('what the family doesn’t use isn’t there', { timeout: 90_000 * patience }, () => visit(phone, async (page) => {
    for (const [state, has, hasnt] of [['bottle', 'Amount', 'Side'], ['tube', 'Amount', 'Side'], ['metric', 'Bottle', 'Amount']] as const) {
      await open(page, state)
      await tap(page, 'Log feed')
      await sheet(page).getByText(has, { exact: true }).first().waitFor()
      assert.equal(await sheet(page).locator('legend').getByText(hasnt, { exact: true }).count(), 0, `${hasnt} (${state})`)
      if (state !== 'metric') continue
      await choose(page, 'Bottle')
      assert.match(await sheet(page).locator('.much').innerText(), /^\d+ ml/)
    }
    // Sleep is turned off in Settings.
    await open(page)
    await page.evaluate(() => { location.hash = '#/settings/track' })
    await sheet(page).locator('label').filter({ has: page.getByRole('switch', { name: /^Sleep/ }) }).tap()
    await page.waitForTimeout(600)
    await page.evaluate(() => { location.hash = '#/' })
    await page.locator('.front').getByRole('button', { name: 'Log diaper' }).waitFor()
    assert.equal(await page.locator('.front').getByRole('button', { name: /^(Start|End) sleep/ }).count(), 0)
  }))
})

describe('while a breastfeed runs', { concurrency: 3 }, () => {
  check('the side can be switched, and nothing else moves', async (page) => {
    const others = () => page.locator('.front .factcard button, .tabs button').evaluateAll((all) => all.map((one) => { const { x, y } = one.getBoundingClientRect(); return [Math.round(x), Math.round(y)] }))
    assert.equal(await page.getByRole('button', { name: /^Switch to/ }).count(), 0, 'Only while it runs')
    const before = await others()
    const log = (await page.getByRole('button', { name: 'Log feed' }).boundingBox())!
    await tap(page, 'Log feed')
    await tap(page, 'Start feed on right side')
    await message(page).getByText('Feed started on right side').waitFor()
    assert.deepEqual(await others(), before)
    // End lies where Log feed was, so a finger that knows the place finds it.
    const end = (await page.getByRole('button', { name: 'End feed' }).boundingBox())!
    assert.deepEqual([Math.round(end.y), Math.round(end.x + end.width)], [Math.round(log.y), Math.round(log.x + log.width)])
    await page.waitForTimeout(700)
    await tap(page, 'Switch to left side')
    await page.locator('.hub').getByText(/^Left side, since/).waitFor()
    await page.getByRole('button', { name: 'Switch to right side' }).waitFor()
    assert.deepEqual((await newest(page)).d.sides && ((await newest(page)).d.sides as { side: string }[]).map(({ side }) => side), ['right', 'left'])
    assert.deepEqual(await others(), before)
    await tap(page, 'End feed')
    await message(page).getByText(/^Feed ended, /).waitFor()
    assert.equal(await page.getByRole('button', { name: /^Switch to/ }).count(), 0)
    assert.deepEqual(await others(), before)
  })
  check('a bottle that runs has no side to switch', async (page) => {
    await page.evaluate(() => { const { clover } = window.demo as Demo; return clover.log({ kind: 'bottle', at: clover.now() - 120, running: true, d: { ml: 88.7 } }) })
    await page.getByRole('button', { name: 'End feed' }).waitFor()
    assert.equal(await page.getByRole('button', { name: /^Switch to/ }).count(), 0)
  })
})

describe('the message about what was saved', { concurrency: 5 }, () => {
  const wet = async (page: Page) => {
    await tap(page, 'Log diaper')
    await sheet(page).getByRole('button', { name: 'Save wet diaper' }).tap()
    await message(page).getByText('Wet diaper saved').waitFor()
  }
  check('is gone after 6 seconds, also when a finger was on it', async (page) => {
    await tap(page, 'Log diaper')
    await sheet(page).getByRole('button', { name: 'Save wet diaper' }).tap()
    await message(page).waitFor()
    const came = Date.now()
    await page.touchscreen.tap(195, 740) // A phone goes on reporting this finger as a pointer that hovers.
    await message(page).waitFor({ state: 'detached', timeout: 9000 * patience })
    const stood = Date.now() - came
    assert.ok(stood > 5000 && stood < 7500 * patience, `${stood} ms`)
    // It can still be put right.
    await page.locator('.recent li').first().getByRole('button', { name: /^Wet diaper .* Edit$/ }).tap()
    await sheet(page).getByText('Dirty', { exact: true }).tap()
    await sheet(page).getByRole('button', { name: 'Save changes' }).tap()
    await page.waitForFunction(() => ((window.demo as Demo).home.versions.at(-1)!.d as { what?: string }).what === 'dirty')
  })
  for (const [way, dx, dy] of [['up', 0, -80], ['down', 0, 80], ['left', -120, 0], ['right', 120, 0]] as const) check(`goes with a swipe ${way}, and the entry stays`, async (page) => {
    await wet(page)
    await swipe(page, dx, dy)
    await message(page).waitFor({ state: 'detached', timeout: 1500 * patience })
    assert.equal((await newest(page)).kind, 'diaper')
    assert.equal(await page.evaluate(() => !!(window.demo as Demo).home.versions.at(-1)!.removed), false)
  })
  check('comes back after a swipe that was too short', async (page) => {
    await wet(page)
    await swipe(page, 0, 14)
    await page.waitForTimeout(400)
    assert.equal(await message(page).count(), 1)
  })
  test('stays while a mouse is over it', { timeout: 60_000 * patience }, () => visit({ width: 1280, height: 800 }, async (page) => {
    await open(page)
    await wet(page)
    const { x, y } = (await message(page).boundingBox())!
    await page.mouse.move(x + 40, y + 20)
    await page.waitForTimeout(8000)
    assert.equal(await message(page).count(), 1)
    await page.mouse.move(5, 5)
    await message(page).waitFor({ state: 'detached', timeout: 9000 * patience })
  }))
  check('that something wasn’t saved stays until somebody has dealt with it', async (page) => {
    await page.evaluate(() => (window.demo as Demo).fault('refused'))
    await tap(page, 'Log diaper')
    await sheet(page).getByRole('button', { name: 'Save wet diaper' }).tap()
    await stays(page).getByText(/^Wet diaper from 2:20\spm wasn’t saved/).waitFor()
    await message(page).waitFor({ state: 'detached', timeout: 9000 * patience })
    await page.waitForTimeout(2000)
    await stays(page).getByText(/^Wet diaper from 2:20\spm wasn’t saved/).waitFor()
    await page.locator('.recent').getByText('Not saved').waitFor()
    await stays(page).getByRole('button', { name: 'Try again' }).tap()
    await stays(page).waitFor({ state: 'detached' })
    assert.deepEqual((await newest(page)).kind, 'diaper')
    await page.waitForFunction(() => (window.demo as Demo).clover.waiting.value === 0)
  })
  check('that an entry isn’t synced stays until Clover has it', async (page) => {
    await page.evaluate(() => (window.demo as Demo).away(true))
    await tap(page, 'Log diaper')
    await sheet(page).getByRole('button', { name: 'Save wet diaper' }).tap()
    await message(page).getByText(/Not synced/).waitFor()
    await message(page).waitFor({ state: 'detached', timeout: 9000 * patience })
    await stays(page).getByText(/1\sentry is only on this phone/).waitFor()
    await page.locator('.recent').getByText('Not synced').waitFor()
    await page.evaluate(() => (window.demo as Demo).away(false))
    await stays(page).waitFor({ state: 'detached' })
    assert.equal((await newest(page)).kind, 'diaper')
  })
  check('and the question about one that both parents logged stays until it’s answered', async (page) => {
    // A minute before: only the phone with the later of the two asks, and in the same second that can be Ash's.
    await page.evaluate(() => { const { ash, clover } = window.demo as Demo; return ash.log({ kind: 'diaper', at: clover.now() - 60, d: { what: 'dirty' } }) })
    await wet(page)
    await stays(page).getByText(/Ash also logged/).waitFor()
    await message(page).waitFor({ state: 'detached', timeout: 9000 * patience })
    await stays(page).getByRole('button', { name: 'Merge into one' }).tap()
    await stays(page).waitFor({ state: 'detached' })
    const left = await page.evaluate(() => { const { clover } = window.demo as Demo; return [...clover.entries.value.values()].map((one) => one.entry).filter((one) => one.kind === 'diaper' && !one.removed && one.at > clover.now() - 300).map((one) => (one.d as { what?: string }).what) })
    assert.deepEqual(left, ['both'])
  })
})

describe('the flower', { concurrency: 3 }, () => {
  check('has a petal for each feed of 24 hours, and looks whole with none, one and two', async (page) => {
    const petals = () => page.evaluate(() => ({ feeds: document.querySelectorAll('.petal:not(.free)').length, all: document.querySelectorAll('.petal').length, says: document.querySelector('.hub')!.textContent!.trim().replaceAll('\u00a0', ' ') }))
    assert.deepEqual(await petals(), { feeds: 0, all: 8, says: 'No feeds yet' })
    for (const ago of [150, 20]) await page.evaluate((ago) => { const { clover } = window.demo as Demo; return clover.log({ kind: 'bottle', at: clover.now() - ago * 60, end: clover.now() - ago * 60, d: { ml: 88.7 } }) }, ago).then(async () => {
      await page.waitForFunction((n) => document.querySelectorAll('.petal:not(.free)').length === n, ago === 150 ? 1 : 2)
      assert.equal((await petals()).all, 8)
      assert.match((await petals()).says, ago === 150 ? /^Last feed2 h 30 min agoBottle, 3 oz, 11:50 am$/ : /^Last feed20 min agoBottle, 3 oz, 2:00 pm$/)
    })
    assert.equal(await page.locator('.petal.new').count(), 1)
  }, 'empty')
  check('has a new petal once a feed is logged, and one less after Undo', async (page) => {
    const count = () => page.locator('.petal:not(.free)').count()
    const before = await count()
    await tap(page, 'Log feed')
    await choose(page, 'Bottle')
    await tap(page, 'Save bottle')
    await page.waitForFunction((n) => document.querySelectorAll('.petal:not(.free)').length === n, before + 1)
    await message(page).getByRole('button', { name: 'Undo' }).tap()
    await page.waitForFunction((n) => document.querySelectorAll('.petal:not(.free)').length === n, before)
  })
  check('with twins is that of whoever is chosen, and the names of both can be read', async (page) => {
    for (const [name, hat] of [['Wren', 'green hat'], ['Lark', 'yellow hat']] as const) {
      await page.locator('.between').getByRole('button', { name: new RegExp(`^${name} Fed`) }).tap()
      await page.locator('.top').getByRole('heading', { name }).waitFor()
      await page.locator('.top').getByText(hat).waitFor()
      for (const what of ['Log feed', 'Log diaper']) await page.getByRole('button', { name: `${what} for ${name}`, exact: true }).waitFor()
      const feeds = await page.evaluate(() => document.querySelectorAll('.petal:not(.free)').length)
      assert.ok(feeds > 4, `${name}: ${feeds}`)
    }
    await tap(page, 'Log feed for Lark')
    await choose(page, 'Bottle')
    await tap(page, 'Save bottle for Lark')
    await message(page).getByText(/^Bottle for Lark saved/).waitFor()
    assert.deepEqual((await newest(page)).child, [2])
  }, 'twins')
})

// The numbers of WCAG, from the colors as they're painted
describe('being asked to take over', { concurrency: 4 }, () => {
  const ask = (page: Page) => page.evaluate(() => (window.demo as Demo).ash.log({ kind: 'turn', d: { text: 'She had half a bottle' } }))
  const line = (page: Page) => page.locator('.notice.turn').filter({ visible: true })
  const places = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.front :is(.main, .soft)')].map((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect()
    const under = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
    return { name: (el as HTMLElement).innerText.replace(/\s+/g, ' '), top: Math.round(top), pressed: under === el || el.contains(under) }
  }))
  for (const [width, height, state, at, text] of [
    [390, 844, 'usual', times.day], [390, 844, 'twins', times.day], [430, 932, 'twins', times.day], [390, 760, 'usual', times.day], [390, 664, 'usual', times.day], [320, 568, 'usual', times.day],
    [320, 568, 'twins', times.day], [320, 568, 'usual', times.night], [390, 844, 'twins', times.night], [390, 844, 'twins', times.night, 'largest'], [740, 360, 'usual', times.day], [844, 390, 'twins', times.night, 'largest'],
  ] as const) test(`says who asks, and neither moves nor covers a button that logs: ${width} by ${height}, ${state}, ${at.slice(11)}${text ? `, ${text} text` : ''}`, { timeout: 60_000 * patience }, () => visit({ width, height }, async (page) => {
    if (text) await page.addInitScript((text) => localStorage.setItem('clover.choices', JSON.stringify({ text })), text)
    await open(page, state, at)
    await page.waitForTimeout(500)
    const before = await places(page)
    assert.ok(before.some(({ pressed }) => pressed))
    await ask(page)
    await line(page).waitFor()
    assert.deepEqual(await places(page), before, 'as it comes')
    await page.waitForTimeout(1300)
    assert.deepEqual(await places(page), before, 'when it can be pressed')
    assert.equal(await line(page).count(), 1)
    assert.match((await line(page).innerText()).replace(/\s+/g, ' '), /^Ash asked you to take over Take over$/)
    const box = (await line(page).getByRole('button').boundingBox())!
    assert.ok(box.height >= 44 && box.x >= 0 && box.x + box.width <= width, JSON.stringify(box))
  }))

  check('one tap takes over, says so and shows what they wrote, and the line goes', async (page) => {
    await ask(page)
    await line(page).getByRole('button', { name: 'Take over' }).tap()
    await sheet(page).getByText('She had half a bottle').waitFor()
    await sheet(page).getByText(/^You took over from Ash/).waitFor()
    assert.ok(await page.evaluate(() => (window.demo as Demo).home.versions.findLast((one) => one.kind === 'turn')?.d.takenAt))
    assert.equal(await sheet(page).getByRole('button', { name: 'Take over' }).count(), 0)
    await tap(page, /^Back/)
    assert.equal(await line(page).count(), 0)
  })
  check('it isn’t there for the one who asks, nor once somebody else took over', async (page) => {
    await page.evaluate(() => { const { clover } = window.demo as Demo; return clover.log({ kind: 'turn', at: clover.now() - 60, d: {} }) })
    await page.waitForTimeout(600)
    assert.equal(await line(page).count(), 0)
    await ask(page)
    await line(page).waitFor()
    await page.evaluate(() => {
      const { ash, clover } = window.demo as Demo
      const { id, rev } = [...clover.entries.value.values()].map(({ entry }) => entry).filter(({ kind, by }) => kind === 'turn' && by === 2).sort((a, b) => b.at - a.at)[0]!
      return ash.change({ op: 'edit', id, base: rev, set: { d: { takenAt: clover.now(), takenBy: 3 } } })
    })
    await line(page).waitFor({ state: 'detached' })
  })
})

test('a light that’s on is clear of the flower’s arch', { timeout: 60_000 * patience }, async () => {
  for (const width of [375, 390, 430]) await visit({ width, height: 844 }, async (page) => {
    await open(page, 'feeding')
    await page.evaluate(() => (window.demo as Demo).clover.api.setLights({ scene: 'steady', flower: 'left' } as never))
    await page.locator('.room small').waitFor()
    const gap = await page.evaluate(() => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector('.front .room small')!)
      const text = range.getBoundingClientRect(), arch = document.querySelector('.front .arch')!.getBoundingClientRect()
      const r = arch.width / 2
      return Math.hypot(text.left - (arch.left + r), text.bottom - 3 - (arch.top + r)) - r // Below the letters there's room for a g.
    })
    assert.ok(gap >= 2, `${width}: ${gap}`)
  })
})

test('a family that only breastfeeds is offered a bottle, but Breast is chosen, even after a first bottle', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
  await open(page)
  await page.evaluate(async () => {
    const { clover } = window.demo as Demo
    await clover.share('family', { feeds: 'breast' })
    await clover.log({ kind: 'bottle', at: clover.now() - 60, end: clover.now() - 60, d: { ml: 60 } })
  })
  await tap(page, 'Log feed')
  assert.equal(await sheet(page).getByRole('radio', { name: 'Breast', exact: true }).isChecked(), true)
  await choose(page, 'Bottle')
  await sheet(page).getByRole('button', { name: /^Save bottle/ }).waitFor()
}))

test('at night Log feed is dim, and can be read', { timeout: 60_000 * patience }, () => visit(phone, async (page) => {
  for (const night of ['amber', 'red']) {
    await open(page, 'usual', times.night)
    await page.evaluate((night) => { document.documentElement.dataset.amber = night }, night)
    await page.waitForTimeout(600)
    const [ink, ground] = await page.locator('.front .main').evaluate((el) => {
      const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      return [getComputedStyle(el).color, getComputedStyle(el).backgroundColor].map((color) => {
        paint.fillStyle = color
        paint.fillRect(0, 0, 1, 1)
        const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].map((one) => (one / 255 <= .04045 ? one / 255 / 12.92 : ((one / 255 + .055) / 1.055) ** 2.4))
        return .2126 * r! + .7152 * g! + .0722 * b!
      })
    })
    assert.ok((ink! + .05) / (ground! + .05) >= 4.5, `${night}: ${((ink! + .05) / (ground! + .05)).toFixed(2)}`)
    assert.ok(ground! < .08, `${night}: ${ground}`)
  }
}))
