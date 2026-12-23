// A phone with a real browser, on pages that the real firmware serves. It reaches Clover through a proxy of its
// own, so the address is http://clover.local/ as at home: a browser trusts `localhost` with more than a phone gets.
import assert from 'node:assert/strict'
import { createServer, request, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { after, describe, test } from 'node:test'
import { chromium, webkit, type Browser, type BrowserContext, type Page } from 'playwright-core'
import { Board } from '../sim/board.ts'

const engines = { chromium, webkit }
type Engine = keyof typeof engines

const started = new Map<Engine, Promise<Browser>>()
export const browser = (engine: Engine) => {
  const one = started.get(engine) ?? engines[engine].launch()
  started.set(engine, one)
  return one
}
after(async () => {
  for (const one of started.values()) await (await one).close()
})

// The way from one phone to Clover: home Wi-Fi, or Clover's own hotspot. `cut` is a walk around the block.
class Road {
  readonly asked: string[] = []
  cut = false
  readonly #server: Server
  readonly #open = new Set<Socket>()

  constructor(to: () => number) {
    this.#server = createServer((ask, answer) => {
      if (this.cut) return void ask.socket.destroy()
      const { pathname, search } = new URL(ask.url!, 'http://clover.local')
      this.asked.push(`${ask.method} ${pathname}`)
      const { 'proxy-connection': _, ...headers } = ask.headers
      const on = request({ host: '127.0.0.1', port: to(), method: ask.method, path: pathname + search, headers, agent: false }, (reply) => {
        answer.writeHead(reply.statusCode!, reply.rawHeaders)
        reply.on('error', () => answer.destroy())
        reply.pipe(answer)
      })
      on.on('error', () => answer.destroy())
      answer.on('close', () => on.destroy())
      ask.pipe(on)
    })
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

interface Shape { wide?: number; high?: number; hotspot?: boolean; dark?: boolean; calm?: boolean }

class Handset {
  readonly page: Page
  readonly #context: BrowserContext
  readonly #road: Road
  // What went wrong in the page: errors, and answers that say so. A test takes out the ones it expects.
  readonly wrong: string[] = []

  private constructor(context: BrowserContext, page: Page, road: Road) {
    this.#context = context
    this.page = page
    this.#road = road
    page.on('pageerror', (error) => this.wrong.push(error.message))
    // WebKit refuses a style of its own whenever a page has a drop-down list. If it were the app's, Chromium would say so too.
    const known = context.browser()?.browserType().name() === 'webkit' ? /Failed to load resource|^Refused to apply a stylesheet/ : /Failed to load resource/
    page.on('console', (said) => said.type() === 'error' && !known.test(said.text()) && this.wrong.push(said.text()))
    page.on('response', (reply) => reply.status() >= 400 && this.wrong.push(`${reply.status()} ${new URL(reply.url()).pathname}`))
  }

  static async start(engine: Engine, board: Board, { wide = 390, high = 844, hotspot = false, dark = false, calm = false }: Shape = {}) {
    const road = new Road(() => (hotspot ? board.hotspotPort : board.port))
    const context = await (await browser(engine)).newContext({
      viewport: { width: wide, height: high }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: 'en-US',
      colorScheme: dark ? 'dark' : 'light', reducedMotion: calm ? 'reduce' : 'no-preference', proxy: { server: await road.start() },
    })
    context.setDefaultTimeout(15_000)
    return new Handset(context, await context.newPage(), road)
  }

  // Everything asked of Clover since the last time, such as 'GET /api/v2/now'
  asked() {
    return this.#road.asked.splice(0)
  }

  away(yes: boolean) {
    this.#road.cut = yes
    if (yes) this.#road.drop()
  }

  async close() {
    await this.#context.close()
    this.#road.stop()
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
    for (const engine of Object.keys(engines) as Engine[]) {
      test(engine, { timeout: 90_000 }, async () => {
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
