// The front page: the real app in its phone, and the page around it, which has the same light as the app.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import type { BrowserContextOptions, Page } from 'playwright-core'
import { faint, misfits, unfair } from '../../app/test/browser/faults.ts'
import { browser, patience } from '../../app/test/browser/phone.ts'
import { until } from '../../app/test/page.ts'
import { elsewhere, serve } from './serve.ts'

let site: Awaited<ReturnType<typeof serve>>
before(async () => { site = await serve() })
after(() => site.stop())

const hours = { day: '2:10 pm', night: '3:10 am' }
type Hour = keyof typeof hours

const laptop: BrowserContextOptions = { viewport: { width: 1280, height: 720 } }
const hand: BrowserContextOptions = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
const still: BrowserContextOptions = { reducedMotion: 'reduce', bypassCSP: true } // The checks add styles and scripts of their own.

const check = (name: string, options: BrowserContextOptions, work: (page: Page) => Promise<void>, engines: readonly ('chromium' | 'webkit')[] = ['chromium']) => {
  for (const engine of engines) {
    test(engines[1] ? `${name}, in ${engine}` : name, { timeout: 90_000 * patience }, async () => {
      const context = await (await browser(engine)).newContext(options)
      const page = await context.newPage()
      const wrong: string[] = []
      page.on('pageerror', (error) => wrong.push(error.message))
      // On Linux, WebKit remarks on a setting that only other browsers know.
      page.on('console', (said) => /error|warning/.test(said.type()) && !/"interactive-widget" not recognized/.test(said.text()) && wrong.push(said.text()))
      page.on('request', (ask) => elsewhere(ask.url()) && wrong.push(`asked ${ask.url()}`))
      try {
        await page.goto(site.address)
        await work(page)
        assert.deepEqual(wrong, [])
      } finally {
        await context.close()
      }
    })
  }
}
const both = ['chromium', 'webkit'] as const

// Until the phone and the page around it both have it on, and the ways to the app lead to the same
const wears = (page: Page, time: string) => page.waitForFunction((time) => {
  const phones = [...document.querySelectorAll('iframe')]
  return phones.length === 1 && [document, phones[0]!.contentDocument!].every((one) => one.documentElement.dataset.time === time)
    && [...document.querySelectorAll<HTMLAnchorElement>('.try, .over')].every((one) => one.search.startsWith(`?at=2026-12-22T${time === 'night' ? '03' : 14}`))
}, time)
// In the instant in which a page changes, a browser hears no taps. Whoever sees that nothing happened taps again.
const choose = async (page: Page, name: string) => {
  const chip = page.locator('label', { hasText: new RegExp(`^${name}$`, 'i') })
  while (!await chip.getByRole('radio').isChecked()) await chip.click()
}
const app = (page: Page) => page.frameLocator('iframe')
const inside = (page: Page) => page.frames().at(-1)!

describe('the front page', { concurrency: patience > 1 ? 1 : 4 }, () => {
  check('the phone shows today, and the page changes with it', laptop, async (page) => {
    await wears(page, 'day')
    const today = app(page).getByRole('region', { name: 'Today' })
    assert.match(await today.innerText(), /Last feed started\s+1\s*h\s*1\d\s*min ago/)
    const grounds = new Set<string>()
    for (const hour of ['day', 'night', 'day'] as const) {
      await choose(page, hours[hour])
      await wears(page, hour)
      assert.match(await today.innerText(), hour === 'day' ? /Last feed started[^]*1\s*h\s*1\d/ : /Last feed started[^]*5\d\s*min/)
      const seen = await page.evaluate(() => {
        const [phone, status] = [document.querySelector('iframe')!, document.querySelector('.status')!]
        return {
          hour: status.textContent!.trim(), bar: getComputedStyle(status).backgroundColor, top: phone.contentDocument!.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content,
          ground: getComputedStyle(document.body).backgroundColor,
        }
      })
      assert.equal(seen.bar, seen.top)
      assert.match(seen.hour, hour === 'day' ? /^2:1\d$/ : /^3:1\d$/)
      if (hour === 'night') assert.equal(seen.ground, 'rgb(0, 0, 0)')
      grounds.add(seen.ground)
    }
    assert.equal(grounds.size, 2) // Its colour by day, and black
    // The app starts again by itself when it has been open for days.
    await inside(page).evaluate(() => {
      document.title = 'before'
      location.reload()
    })
    await page.waitForFunction(() => {
      const { title, body } = document.querySelector('iframe')!.contentDocument!
      return title !== 'before' && body?.innerText.includes('ago')
    })
    await wears(page, 'day')
    assert.match(await today.innerText(), /min\s*ago/)
    // What the words promise
    assert.deepEqual(await page.evaluate(async () => [localStorage.length, sessionStorage.length, document.cookie, (await indexedDB.databases()).length]), [0, 0, '', 0])
  }, both)

  // Here the phone is as large as a real one. Playwright can't find its way in a smaller one.
  check('when night is turned on in the phone, one circle grows over it and the page', { viewport: { width: 1440, height: 920 } }, async (page) => {
    await wears(page, 'day')
    await app(page).getByRole('navigation').getByRole('button', { name: /^More/ }).click()
    const night = app(page).getByRole('switch', { name: /^Night mode/ })
    const circles = page.evaluate(async () => {
      const phone = document.querySelector('iframe')!
      const grown = async (one: Document) => {
        while (!one.getAnimations().some((move) => (move as CSSAnimation).animationName === 'reveal')) await new Promise(requestAnimationFrame)
        return ['--x', '--y', '--whole'].map((name) => parseFloat(one.documentElement.style.getPropertyValue(name))) as [number, number, number]
      }
      // The page's own begins once the phone has changed.
      const there = await grown(phone.contentDocument!)
      const here = await grown(document)
      const { left, top, width } = phone.getBoundingClientRect()
      const scale = width / phone.offsetWidth
      return [here, [left + there[0] * scale, top + there[1] * scale, there[2] * scale]].map((one) => one.map(Math.round))
    })
    await night.click({ trial: true }) // The sheet has come to rest.
    const { x, y, width, height } = (await night.boundingBox())!
    await night.click()
    const [around, within] = await circles
    assert.deepEqual(within, around)
    assert.ok(Math.hypot(around![0]! - x - width / 2, around![1]! - y - height / 2) < 3, `from the finger, not ${around}`)
    await page.waitForFunction(() => document.documentElement.dataset.time === 'night')
  }, both)

  check('what’s chosen in the phone’s own Settings changes the page', { viewport: { width: 1440, height: 920 } }, async (page) => {
    await choose(page, hours.night)
    await wears(page, 'night')
    const phone = app(page)
    await phone.getByRole('button', { name: 'More', exact: true }).click()
    await phone.getByRole('button', { name: 'Settings' }).click()
    await phone.getByRole('button', { name: /^Appearance/ }).click()
    const ink = () => page.evaluate(() => getComputedStyle(document.querySelector('h1')!).color)
    const amber = await ink()
    await phone.getByRole('combobox', { name: 'Night mode color' }).selectOption({ label: 'Deep red' })
    await page.waitForFunction(() => document.documentElement.dataset.amber === 'red')
    assert.notEqual(await ink(), amber)
  }, both)

  check('on a phone, the picture can’t catch a finger, and a button opens the app', hand, async (page) => {
    await wears(page, 'day')
    const button = page.getByRole('link', { name: 'Try it on this phone' })
    assert.ok((await button.boundingBox())!.height < 72) // In one line
    const picture = page.locator('iframe')
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      assert.notEqual(await page.evaluate(() => document.activeElement!.tagName), 'IFRAME')
    }
    await picture.evaluate((one) => one.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const before = await page.evaluate(() => scrollY)
    if (page.context().browser()!.browserType().name() === 'chromium') {
      const devtools = await page.context().newCDPSession(page)
      const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 195, y }] })
      await finger('touchStart', 422)
      for (let y = 432; y <= 582; y += 10) await finger('touchMove', y)
      await finger('touchEnd')
      await until(() => page.evaluate((most) => scrollY < most, before - 100), `the page moves on from ${before}`)
    }
    await choose(page, hours.night)
    for (const tap of [
      () => button.tap(),
      async () => {
        await picture.scrollIntoViewIfNeeded()
        await page.touchscreen.tap(195, 420)
      },
    ]) {
      await wears(page, 'night') // After Back, too
      await tap()
      await page.waitForURL(/\/try\//)
      await page.waitForFunction(() => document.documentElement.dataset.time === 'night')
      assert.match(await page.getByRole('region', { name: 'Today' }).innerText(), /^Wren[^]*Last feed started/)
      await page.goBack()
    }
  }, both)

  check('the keyboard gets everywhere, and shows where it is', { ...laptop, reducedMotion: 'reduce' }, async (page) => {
    await wears(page, 'day')
    const places: string[] = []
    while (places.at(-1) !== 'IFRAME' && places.length < 9) {
      await page.keyboard.press('Tab')
      const { place, line } = await page.evaluate(() => {
        const at = document.activeElement!.closest('label') ?? document.activeElement!
        const { outlineStyle, outlineWidth } = getComputedStyle(at)
        return { place: at.textContent!.trim() || at.tagName, line: outlineStyle === 'none' ? 0 : parseFloat(outlineWidth) }
      })
      places.push(place)
      assert.ok(line >= 3 || place === 'IFRAME', `${place} doesn’t show that it’s there`)
    }
    assert.deepEqual(places, ['2:10 pm', 'Build one', 'Install Clover', 'IFRAME'])
    assert.notEqual(await inside(page).evaluate(() => document.activeElement?.tagName), 'BODY')
    // The arrows choose, and stay where they are, whatever the phone does.
    for (const [from, hour, to] of [['2:10 pm', 'night', '3:10 am'], ['3:10 am', 'day', '2:10 pm']] as const) {
      await page.getByRole('radio', { name: from }).press('ArrowRight')
      await wears(page, hour)
      assert.equal(await page.evaluate(() => document.activeElement!.closest('label')?.textContent), to)
    }
  })

  check('everything is there at once, on any computer', { ...laptop, reducedMotion: 'reduce' }, async (page) => {
    await wears(page, 'day')
    for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]] as const) {
      await page.setViewportSize({ width, height })
      const { over, tall, scale } = await page.evaluate(() => {
        const { scrollWidth, scrollHeight } = document.documentElement
        return { over: [scrollWidth - innerWidth, scrollHeight - innerHeight], tall: document.querySelector('.phone')!.getBoundingClientRect().height, scale: document.querySelector('iframe')!.getBoundingClientRect().width / 390 }
      })
      assert.deepEqual(over, [0, 0], `at ${width} by ${height}`)
      assert.equal(Math.round(tall), Math.min(864, height - 40))
      assert.ok(scale > 0.7 && scale <= 1, `${scale}`)
    }
  })

  // At a phone's width, the window is as tall as the page, so all of it is looked at.
  const sizes = [[1280, 560], [1280, 720], [1440, 900], [2560, 1440], [960, 680], [820, 1180], [390, 2000], [320, 2100]] as const
  for (const [width, height] of sizes) for (const colorScheme of ['light', 'dark'] as const) {
    check(`nothing is faint, cut off or small at ${width} by ${height}, ${colorScheme}`, { ...still, colorScheme, viewport: { width, height } }, async (page) => {
      const wrong: string[] = []
      // Whoever has a dark phone sees the evening instead of the day.
      for (const [time, hour] of colorScheme === 'dark' ? [['evening', hours.day]] as const : Object.entries(hours) as [Hour, string][]) {
        await choose(page, hour)
        await wears(page, time)
        for (const one of [...await misfits(page, 'main > :not(.phone)'), ...await faint(page, 'main'), ...await unfair(page)]) wrong.push(`by ${time}: ${one}`)
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (wide) wrong.push(`by ${time} scrolls sideways by ${wide}`)
      }
      assert.deepEqual(wrong, [])
    })
  }

  check('letters twice as large still fit', { ...still, viewport: { width: 320, height: 568 } }, async (page) => {
    await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
    const wrong: string[] = []
    for (const [width, height] of [[320, 568], [390, 844], [1440, 900]] as const) {
      await page.setViewportSize({ width, height })
      await wears(page, 'day')
      for (const one of await misfits(page, 'main > :not(.phone)')) wrong.push(`at ${width}: ${one}`)
    }
    assert.deepEqual(wrong, [])
  })

  check('the words and the ways on are there without JavaScript', { ...laptop, javaScriptEnabled: false }, async (page) => {
    await page.getByRole('heading', { name: 'A baby tracker and nursery light you build yourself' }).waitFor()
    for (const [name, href] of [['Build one', 'https://example.com/docs/v2/README.md'], ['Install Clover', 'install/']] as const) {
      assert.equal(await page.getByRole('link', { name }).getAttribute('href'), href)
    }
    for (const gone of ['.phone', '.pick', '.try']) assert.equal(await page.locator(gone).isVisible(), false, gone)
    // The rules for the app's words: docs/v2/app.md
    assert.doesNotMatch(await page.innerText('body'), /!|—|\w['"]|['"]\w/)
  })
})
