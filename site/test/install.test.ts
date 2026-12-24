// The page in a real browser, from the first cable to the app. The board is a pretend one: see desk.ts.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import type { BrowserContextOptions, Page } from 'playwright-core'
import { misfits, unfair } from '../../app/test/browser/faults.ts'
import { browser, Road } from '../../app/test/browser/phone.ts'
import { Phone } from '../../app/test/sim/board.ts'
import { everything, logged, saved } from '../../app/test/sim/home.ts'
import { freshStart, tableOf } from '../install/flash.ts'
import { Desk, image, Xiao } from './desk.ts'
import { elsewhere, scratch, serve } from './serve.ts'

let site: Awaited<ReturnType<typeof serve>>
before(async () => { site = await serve() })
after(() => site.stop())
const slow = !!process.env.CI // GitHub's machines have few cores, and draw without a graphics chip.

// ---- Someone at a desk ----

class Someone {
  readonly page: Page
  readonly desk: Desk
  readonly wrong: string[] = []

  constructor(page: Page, desk: Desk) {
    this.page = page
    this.desk = desk
    page.setDefaultTimeout(slow ? 90_000 : 20_000)
    page.on('pageerror', (error) => this.wrong.push(error.message))
    page.on('console', (said) => said.type() === 'error' && this.wrong.push(said.text()))
    page.on('request', (ask) => elsewhere(ask.url()) && this.wrong.push(`asked ${ask.url()}`))
  }

  press(name: string | RegExp) {
    return this.page.getByRole('button', { name, exact: true }).click()
  }
  sees(words: string | RegExp) {
    return this.page.getByRole('heading', { level: 1, name: words }).waitFor()
  }
  async connects() {
    await this.press('Continue')
    await this.press('Open list')
  }
  async putsItOn() {
    await this.sees('Board found')
    await this.press('Install')
  }
  // Holds the board's ear shut once that much is written.
  async whenWritten(part: number) {
    await this.page.waitForFunction((part) => Number(document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')) >= part, part, { polling: 5 })
  }
  async joinsWifi() {
    await this.sees('Connect Clover to Wi-Fi')
    await this.press(/Attic/)
    await this.page.getByRole('textbox').fill('attic-password')
    await this.press('Join')
    await this.sees('Clover is ready')
  }
}

const check = (name: string, work: (one: Someone) => Promise<void>, { proxy = false, ...options }: Omit<BrowserContextOptions, 'proxy'> & { proxy?: boolean } = {}) =>
  test(name, { timeout: slow ? 600_000 : 120_000 }, async () => {
    const road = new Road(() => desk.xiao?.board?.port ?? 1) // Home's Wi-Fi. Nobody answers there while Clover is off.
    const context = await (await browser('chromium')).newContext({ viewport: { width: 1280, height: 760 }, locale: 'en-US', timezoneId: 'America/Chicago', ...(proxy && { proxy: { server: await road.start(), bypass: '127.0.0.1' } }), ...options })
    const { page, desk } = await Desk.start(context)
    const one = new Someone(page, desk)
    try {
      await page.goto(`${site.address}install/`)
      await work(one)
      assert.deepEqual(one.wrong, [])
    } finally {
      await context.close()
      if (proxy) road.stop()
      await desk.xiao?.off()
    }
  })

const firmware = async (name: string) => new Uint8Array(await readFile(join(scratch, 'firmware/compiled', `Clover.ino.${name}bin`)))
const table = () => firmware('partitions.')
// A board that has Clover on it already
async function lived(app: Buffer, shape = {}) {
  const xiao = new Xiao(shape)
  for (const { at, data } of freshStart({ bootloader: await firmware('bootloader.'), table: await table(), app }).write) xiao.flash.set(data, at)
  return xiao
}
const version = '2.0.0-dev' // As in Version.h

// It's on the family's Wi-Fi, knows its lights and Wren's phone, and has an entry: something to lose.
async function settled({ board }: Xiao) {
  board!.type('api device {"lights":{"plates":[1,6,1,6]}}')
  board!.type('api wifi {"ssid":"Attic","password":"attic-password"}')
  await board!.said(/joined Wi-Fi/)
  const wren = new Phone(board!)
  const app = await wren.open()
  await app.sync.poke()
  await app.join({ code: await board!.code(), name: 'Wren’s phone' })
  await logged(app, { kind: 'diaper', d: { what: 'wet' } })
  await saved(app)
  const all = await everything(app)
  app.kill()
  assert.ok(all.size)
  return async () => {
    const later = await wren.open()
    assert.deepEqual(await everything(later), all)
    later.kill()
  }
}

describe('the install page', { concurrency: slow ? 1 : 4 }, () => {
  check('a new board, from the cable to the app', async (one) => {
    const { page, desk } = one
    const xiao = new Xiao()
    await desk.plug(xiao)
    await one.connects()
    await one.putsItOn()
    await one.sees(/Installing Clover/)
    await one.sees('Select your lights')
    assert.equal(xiao.version, version)
    assert.equal(xiao.trial, false)
    await page.locator('label', { hasText: 'Half of each LED is yellow' }).click()
    await one.press('Continue')
    await one.sees('Did the left flower light up?')
    await xiao.board!.said(/flowers: .*/)
    await one.press('Yes')
    await one.sees('Did the right flower light up?')
    await one.press('Yes')
    await one.joinsWifi()

    // The card has the password that this board made up, and leaves the page as it was.
    await page.addInitScript(() => { window.print = () => document.body.append('Printed') })
    await one.press('Print setup card')
    const card = page.frameLocator('iframe')
    await card.getByText('Printed').waitFor()
    const [, password] = await xiao.board!.said(/"hotspotPassword":"([^"]+)"/)
    assert.deepEqual(await card.locator('dd').allInnerTexts(), ['Clover setup', password])
    assert.equal(await card.getByRole('img').count(), 2)
    await card.getByText('enter 192.168.71.1').waitFor()
    await card.getByText('http://clover.local').waitFor()

    // This computer opens the app with the code that a phone would scan, and it starts with its first question.
    const [app] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: 'Open on this computer' }).click()])
    await app.getByText('What’s your name?').waitFor()
    assert.equal(app.url(), 'http://clover.local/')
    await app.getByRole('textbox').fill('Robin')
    await app.waitForTimeout(450)
    await app.getByRole('button', { name: 'Continue' }).click()
    await page.getByText('Your phone has joined').waitFor()
    await desk.pull()
    await page.getByText('Clover is unplugged').waitFor()
  }, { proxy: true })

  check('a cable that comes out halfway leads back to the start, and nothing is broken', async (one) => {
    const { page, desk } = one
    const xiao = new Xiao()
    await desk.plug(xiao)
    await one.connects()
    await one.putsItOn()
    await one.whenWritten(40)
    await desk.pull()
    await one.sees('Cable disconnected')
    await page.getByText('This page continues automatically').waitFor()
    assert.equal(xiao.version, '')
    await desk.plug(xiao) // The page goes on by itself, from the look at the board.
    await one.putsItOn()
    await one.sees('Select your lights')
    assert.equal(xiao.version, version)
  })

  check('an update keeps everything, and touches nothing but the other slot', async (one) => {
    const { page, desk } = one
    const xiao = await lived(image('1.9.0'))
    await desk.plug(xiao)
    const same = await settled(xiao)
    await one.connects()
    await one.sees('Clover is already installed')
    await page.getByText('Version 1.9.0 is installed. Version 2.0.0-dev is available. An update keeps your data.').waitFor()
    await one.press('Erase and reinstall')
    await one.sees('Erase this Clover?')
    await one.press('Cancel')
    await one.press('Update')
    await one.sees('Clover is ready')
    assert.equal(xiao.version, version)
    const { app1, otadata } = tableOf(await table())
    assert.ok(xiao.loader.wrote.length)
    for (const { at, size } of xiao.loader.wrote) {
      assert.ok([app1!, otadata!].some((one) => at >= one.at && at + size <= one.at + one.size), `wrote ${size} at ${at.toString(16)}`)
    }
    await same()
    // It's off its trial, so a power cut brings the new one again.
    assert.equal(xiao.trial, false)
    await desk.pull()
    await desk.plug(xiao)
    await one.sees('Clover is ready')
    assert.equal(xiao.version, version)
    await same()
  })

  check('a new version that doesn’t start gives way to the one before', async (one) => {
    const { desk } = one
    const xiao = await lived(image('1.9.0'))
    await desk.plug(xiao)
    const same = await settled(xiao)
    xiao.breaks = true
    await one.connects()
    await one.press('Update')
    await one.sees('The update failed')
    assert.equal(xiao.version, '1.9.0')
    await same()
    xiao.breaks = false
    await one.press('Try again')
    await one.sees('Clover is ready')
    assert.equal(xiao.version, version)
    await same()
  })

  check('what a family’s own build had built in stays with the one for everyone', async (one) => {
    const { desk } = one
    const xiao = await lived(image('1.9.0', { kind: 'family' }))
    await desk.plug(xiao)
    const goesBy = async () => {
      xiao.board!.type('api device')
      const [, device] = await xiao.board!.said(/"api":"device","reply":(.*),"status":200/)
      return JSON.parse(device!)
    }
    const before = await goesBy()
    await one.connects()
    await one.press('Update')
    await one.sees('Connect Clover to Wi-Fi') // Nobody asks about the lights.
    assert.equal(xiao.version, version)
    assert.deepEqual(await goesBy(), before)
  })

  check('what one Clover went by isn’t told to another', async (one) => {
    const { desk } = one
    const xiao = await lived(image('1.9.0'))
    await desk.plug(xiao)
    await settled(xiao)
    await one.connects()
    await one.press('Update')
    await one.whenWritten(40)
    await desk.pull()
    await one.sees('Cable disconnected')
    await desk.plug(await lived(image(version)))
    await one.sees('Select your lights')
  })

  check('a Clover that doesn’t answer is never taken for a new board', async (one) => {
    const { page, desk } = one
    const xiao = await lived(image('1.9.0', { kind: 'broken' }))
    xiao.flash.write('littlefs', tableOf(await table()).littlefs!.at + 8)
    await desk.plug(xiao)
    await one.connects()
    await one.sees('Clover is already installed')
    await page.getByText('It isn’t responding').waitFor()
    await one.press('Update')
    await one.sees('Select your lights')
    assert.equal(xiao.version, version)
    const { nvs, littlefs, settings } = tableOf(await table())
    for (const { at, size } of xiao.loader.wrote) for (const own of [nvs!, littlefs!, settings!]) assert.ok(at + size <= own.at || at >= own.at + own.size)
  })

  check('nothing is written to a newer Clover, or to one that keeps its things elsewhere', async (one) => {
    const { desk } = one
    const newer = await lived(image('9.9.0'))
    await desk.plug(newer)
    await one.connects()
    await one.sees('A newer version is installed')
    await one.press('Continue')
    await one.sees('Select your lights')
    await desk.pull()
    const other = await lived(image('9.9.0', { kind: 'broken' }))
    other.flash.writeUInt32LE(0x620000, other.flash.indexOf('littlefs', 0x8000) - 8) // Where its table says they are
    await desk.plug(other)
    await one.sees('This Clover can’t be updated here')
    await one.press('Cancel')
    await one.sees('Install Clover')
    for (const xiao of [newer, other]) assert.deepEqual(xiao.loader.wrote, [])
  })

  check('another board gets a clear no', async (one) => {
    const { page, desk } = one
    const xiao = new Xiao({ chip: 9 })
    await desk.plug(xiao)
    await one.connects()
    await one.sees('Wrong board')
    await page.getByText('This board has an ESP32-S3').waitFor()
    assert.deepEqual(xiao.loader.wrote, [])
  })

  check('a board with too little flash gets one too', async (one) => {
    const xiao = new Xiao({ megabytes: 4 })
    await one.desk.plug(xiao)
    await one.connects()
    await one.sees('Not enough memory')
    assert.deepEqual(xiao.loader.wrote, [])
  })

  check('a board that leaves the bus at each restart comes back by itself', async (one) => {
    const { page, desk } = one
    const xiao = new Xiao({ leaves: true })
    await desk.plug(xiao)
    await one.connects()
    await one.putsItOn()
    await one.sees('Select your lights')
    await page.locator('label', { hasText: 'Each LED is clear' }).click()
    await one.press('Continue')
    await one.sees('Did the left flower light up?')
    await one.press('It looks different')
    await page.getByText('Clover now uses the other type of lights').waitFor()
    await one.press('No')
    await one.sees('Check the wires')
    await desk.pull()
    await page.waitForTimeout(500)
    await one.sees('Check the wires')
    await desk.plug(xiao)
    await one.sees('Did the left flower light up?')
  })

  check('nothing picked, a port that’s taken, and files that came damaged each have a way on', async (one) => {
    const { page, desk } = one
    const xiao = new Xiao()
    await desk.plug(xiao)
    desk.picks = false
    await one.connects()
    await one.sees('Board not listed')
    desk.picks = desk.busy = true
    await one.press('Open list again')
    await one.sees('The board is in use')
    desk.busy = false
    await one.press('Try again')
    await one.sees('Board found')
    await page.route('**/app-*.bin', (route) => route.fulfill({ body: Buffer.alloc(400_000) }))
    await one.press('Install')
    await one.sees('Download failed')
    assert.deepEqual(xiao.loader.wrote, [])
    await page.unroute('**/app-*.bin')
    await one.press('Try again')
    await one.putsItOn()
    await one.sees('Select your lights')
  })

  for (const dark of [false, true]) {
    check(`every place, with nothing but a keyboard, ${dark ? 'dark and 320 pixels wide' : 'light and wide'}`, async (one) => {
      const { page, desk } = one
      const fair = async (place: string) => assert.deepEqual([...await misfits(page, 'main'), ...await unfair(page)], [], place)
      // Tab, until what's wanted has the focus
      const to = async (name: string | RegExp, role: 'button' | 'radio' | 'link' = 'button') => {
        const wanted = page.getByRole(role, { name, exact: role !== 'radio' }) // A radio button's name goes on with what's under it.
        await wanted.waitFor()
        for (let i = 0; i < 20; i++) {
          await page.keyboard.press('Tab')
          if (await wanted.evaluate((el) => el === document.activeElement)) return
        }
        assert.fail(`Tab doesn’t get to ${name}`)
      }
      const press = async (name: string | RegExp) => {
        await to(name)
        await page.keyboard.press('Enter')
      }
      const arrives = async (words: string | RegExp) => {
        await one.sees(words)
        // Where a screen reader goes on: at the heading of the new place
        if (!/password/.test(String(words))) assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'H1')
        await fair(String(words))
      }
      const xiao = new Xiao()
      await arrives('Install Clover')
      await desk.plug(xiao)
      await press('Continue')
      await arrives('Select the board')
      await press('Board not listed')
      await arrives('Board not listed')
      await press('Open list again')
      await arrives('Board found')
      await press('Install')
      await arrives('Select your lights')
      await to('Color and white (RGBW)', 'radio')
      await page.keyboard.press('ArrowDown')
      assert.ok(await page.getByRole('radio', { name: 'Color only (RGB)' }).isChecked())
      await press('Continue')
      await arrives('Did the left flower light up?')
      await press('No')
      await arrives('Check the wires')
      await press('Continue without lights')
      await arrives('Connect Clover to Wi-Fi')
      await page.getByText('4 networks found').waitFor()
      await fair('the list of networks')
      await press(/Birch Lane 12/)
      await one.sees('Birch Lane 12')
      await page.keyboard.type('birch')
      await page.keyboard.press('Enter')
      await page.getByRole('alert').getByText('8 to 63 characters').waitFor()
      await fair('a password that’s too short')
      await page.keyboard.type('-lane-99')
      await page.keyboard.press('Enter')
      await page.getByText('Wrong password').waitFor()
      await page.keyboard.type('birch-lane-12')
      await page.keyboard.press('Enter')
      await arrives('Clover is ready')
      await page.getByRole('img', { name: 'QR code for http://clover.local' }).waitFor()
      await fair('the code')
      await to('Open on this computer', 'link')
      await desk.pull()
      await page.getByText('Clover is unplugged').waitFor()
      await fair('off the cable')
    }, { bypassCSP: true, reducedMotion: 'reduce', colorScheme: dark ? 'dark' : 'light', viewport: dark ? { width: 320, height: 640 } : { width: 1366, height: 650 } })
  }
})
