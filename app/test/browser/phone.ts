// A phone with a real browser, on pages that the real firmware serves. It reaches Clover through a proxy of its
// own, so the address is http://clover.local/ as at home: a browser trusts `localhost` with more than a phone gets.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer, request, type RequestListener, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, test } from 'node:test'
import { chromium, firefox, webkit, type Browser, type BrowserContext, type Page } from 'playwright-core'
import { gunzipSync } from 'node:zlib'
import { Board } from '../sim/board.ts'
import { looks } from '../../src/ui/choices.ts'

const engines = { chromium, webkit, firefox }
export type Engine = keyof typeof engines
const wanted = (Object.keys(engines) as Engine[]).filter((one) => (process.env.ENGINE ? one === process.env.ENGINE : one !== 'firefox'))
// What each look shows, which a phone says once
export const readAlready = { gone: looks.map((look) => `picture:${look}`), day: '', shown: [] }
export const patience = process.env.CI ? 6 : 1 // GitHub's machines have few cores, and draw without a graphics chip.

// Where these families live, whatever the machine's own time zone: at ten past two in the afternoon there it's evening in Greenwich,
// and Clover's lights are dimmer.
export const zone = { name: 'America/Chicago', rule: 'CST6CDT,M3.2.0,M11.1.0' }

const started = new Map<Engine, Promise<Browser>>()
// On Linux, Chromium makes every letter a whole number of pixels wide. No phone does: on one, letters are as wide as they're drawn.
const args = ['--font-render-hinting=none']
export const browser = (engine: Engine) => {
  const one = started.get(engine) ?? engines[engine].launch(engine === 'chromium' ? { args } : {})
  started.set(engine, one)
  return one
}
after(async () => {
  for (const one of started.values()) await (await one).close()
})

// The way from one phone to Clover: home Wi-Fi, or Clover's own hotspot. `cut` is a walk around the block.
export class Road {
  to: () => number // The port that answers at Clover's address
  readonly asked: string[] = []
  readonly carried: { path: string; bytes: number }[] = [] // Every answer, as many bytes as it had on the way
  cut = false
  // A file that doesn't arrive so many times, as when Clover has no connection left
  lost: { file: RegExp; times: number } | undefined
  // These wait on the way until it's decided what becomes of them.
  held: { file: RegExp; then: ((lost: boolean) => void)[] } | undefined
  // Clover's page names one of its scripts so, as after an update, and doesn't have what it was called before. If it's gone,
  // that's a page from before one, and comes only once.
  script: { name: string; gone: boolean; was?: string } | undefined
  readonly #server: Server
  readonly #open = new Set<Socket>()

  constructor(to: () => number) {
    this.to = to
    const pass: RequestListener = (ask, answer) => {
      if (this.cut) return void ask.socket.destroy()
      const { pathname, search } = new URL(ask.url!, 'http://clover.local')
      this.asked.push(`${ask.method} ${pathname}`)
      if (this.lost?.file.test(pathname) && this.lost.times-- > 0) return void ask.socket.destroy()
      if (this.held?.file.test(pathname)) return void this.held.then.push((lost) => (lost ? ask.socket.destroy() : pass(ask, answer)))
      const { 'proxy-connection': _, ...headers } = ask.headers
      const { script } = this
      const renamed = script && pathname === '/'
      if (renamed) delete headers['if-none-match']
      if (script?.gone) this.script = undefined
      const kin = script && new RegExp(`${script.name.split('-')[0]}-\\w+\\.js`, 'g')
      const isOld = script && pathname !== script.name && !pathname.startsWith('/a/app-') && kin!.test(pathname)
      const path = isOld ? '/a/none' : (pathname === script?.name && script.was) || pathname
      const on = request({ host: '127.0.0.1', port: this.to(), method: ask.method, path: path + search, headers, agent: false }, (reply) => {
        if (renamed) {
          const parts: Buffer[] = []
          return void reply.on('data', (part) => parts.push(part)).on('end', () => {
            const page = gunzipSync(Buffer.concat(parts)).toString().replaceAll(kin!, (was) => {
              script.was = was
              return script.name
            })
            const { 'content-type': type, 'cache-control': cache } = reply.headers
            answer.writeHead(200, { 'content-type': type, 'cache-control': cache, etag: `"${script.name}"` }).end(page)
          })
        }
        answer.writeHead(reply.statusCode!, reply.rawHeaders)
        const answered = { path: pathname, bytes: 0 }
        this.carried.push(answered)
        reply.on('data', (part: Buffer) => { answered.bytes += part.length })
        reply.on('error', () => answer.destroy())
        reply.pipe(answer)
      })
      on.on('error', () => answer.destroy())
      answer.on('close', () => on.destroy())
      ask.pipe(on)
    }
    this.#server = createServer(pass)
    this.#server.on('connection', (socket) => {
      this.#open.add(socket)
      socket.on('close', () => this.#open.delete(socket)).on('error', () => {})
    })
  }

  async start() {
    await new Promise<void>((done) => this.#server.listen(0, '127.0.0.1', done))
    return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`
  }

  drop() {
    for (const socket of this.#open) socket.destroy()
  }

  stop() {
    this.drop()
    this.#server.close()
  }
}

interface Shape { wide?: number; high?: number; hotspot?: boolean; dark?: boolean; calm?: boolean; disk?: boolean } // `disk`: Safari's engine keeps files only then.

class Handset {
  page: Page
  readonly #context: BrowserContext
  readonly #engine: Engine
  readonly #road: Road
  readonly #folder: string | undefined
  // What went wrong in the page: errors, and answers that say so. A test takes out the ones it expects.
  readonly wrong: string[] = []

  private constructor(context: BrowserContext, engine: Engine, page: Page, road: Road, folder?: string) {
    this.#context = context
    this.#engine = engine
    this.page = page
    this.#road = road
    this.#folder = folder
    this.#watch(page)
  }

  #watch(page: Page) {
    page.on('pageerror', ({ message }) => this.#engine === 'webkit' && / due to access control checks\.$/.test(message) || this.wrong.push(message))
    // WebKit refuses a style of its own whenever a page has a drop-down list. If it were the app's, Chromium would say so too.
    // On Linux it also remarks on a setting that only other browsers know. A page that's left while it asks for something
    // is said to have failed "due to access control checks", which can't be: every address the app asks is its own.
    // Firefox names the font that a page was still loading as it was left, the live stream if Clover isn't there, and a script that
    // Clover answers with an error, which `response` below tells of as well.
    const known = {
      webkit: /Failed to load resource|^Refused to apply a stylesheet|"interactive-widget" not recognized/,
      chromium: /Failed to load resource/,
      firefox: /downloadable font: download failed .* status=2152398850|(can’t establish a connection|The connection) to .*\/api\/v2\/live|Loading module from .* was blocked because of a disallowed MIME type \(“application\/json”\)/,
    }[this.#engine]
    page.on('console', (said) => said.type() === 'error' && !known.test(said.text()) && this.wrong.push(said.text()))
    page.on('response', (reply) => reply.status() >= 400 && this.wrong.push(`${reply.status()} ${new URL(reply.url()).pathname}`))
  }

  static async start(engine: Engine, board: Board, { wide = 390, high = 844, hotspot = false, dark = false, calm = patience > 1 && engine === 'webkit', disk = false }: Shape = {}) {
    const road = new Road(() => (hotspot ? board.hotspotPort : board.port))
    const folder = disk ? await mkdtemp(join(tmpdir(), 'clover-phone-')) : undefined
    const options = {
      viewport: { width: wide, height: high }, hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true }), deviceScaleFactor: 2, locale: 'en-US', timezoneId: zone.name,
      colorScheme: dark ? 'dark' : 'light', reducedMotion: calm ? 'reduce' : 'no-preference', proxy: { server: await road.start() },
    } as const
    const context = folder ? await engines[engine].launchPersistentContext(folder, engine === 'chromium' ? { ...options, args } : options) : await (await browser(engine)).newContext(options)
    context.setDefaultTimeout(15_000 * patience)
    return new Handset(context, engine, await context.newPage(), road, folder)
  }

  // The app is closed, and opened again from the Home Screen.
  async reopen() {
    const { page } = this
    const address = new URL('/', page.url()).href
    this.page = await this.#context.newPage()
    this.#watch(this.page)
    await page.close()
    await this.page.goto(address)
  }

  // Its own clock says what Clover's does, as it nearly always does at home.
  async setClock(utc: number) {
    await this.#context.clock.install({ time: utc * 1000 })
  }

  update(name: string, gone = false) {
    this.#road.script = { name, gone }
  }

  // Everything asked of Clover since the last time, such as 'GET /api/v2/now'
  asked() {
    return this.#road.asked.splice(0)
  }

  // What this phone has downloaded since the last time, without what the API said. A file that it had already comes with 0 bytes.
  loaded() {
    return this.#road.carried.splice(0).filter(({ path }) => !path.startsWith('/api/'))
  }

  lose(file: RegExp, times: number) {
    this.#road.lost = { file, times }
  }

  get lost() {
    return this.#road.lost?.times
  }

  // Until this is called, the file is on its way. If it's lost then, the phone is at the edge of the Wi-Fi: what's open stays open,
  // and nothing new gets through.
  hold(file: RegExp) {
    const held = (this.#road.held = { file, then: [] as ((lost: boolean) => void)[] })
    return (lost = false) => {
      this.#road.held = undefined
      this.#road.cut = lost
      for (const one of held.then) one(lost)
    }
  }

  away(yes: boolean) {
    this.#road.cut = yes
    if (yes) this.#road.drop()
  }

  // Another Clover answers at the same address from now on.
  moveTo(board: Board) {
    this.#road.to = () => board.port
    this.#road.drop()
  }

  async close() {
    await this.#context.close()
    this.#road.stop()
    if (this.#folder) await rm(this.#folder, { recursive: true, force: true })
  }
}

export interface Kit {
  engine: Engine
  board: Board
  phone(shape?: Shape): Promise<Handset>
}

// One test in each engine, side by side. What it started is stopped at its end, and no phone may have had an error.
export const check = (name: string, work: (kit: Kit) => Promise<void>) =>
  describe(name, { concurrency: true }, () => {
    for (const engine of wanted) {
      test(engine, { timeout: 90_000 * patience }, async () => {
        const board = await Board.start()
        const phones: Handset[] = []
        try {
          await work({
            engine, board,
            phone: async (shape) => {
              const one = await Handset.start(engine, board, shape)
              phones.push(one)
              return one
            },
          })
          assert.deepEqual(phones.flatMap((one) => one.wrong), [])
        } finally {
          await Promise.all(phones.map((one) => one.close()))
          await board.kill()
        }
      })
    }
  })
