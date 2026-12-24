// The real firmware in the simulator, and phones that reach it over real sockets.
import assert from 'node:assert/strict'
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { request, type IncomingMessage } from 'node:http'
import { createServer, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { OpenStream } from '../../src/core/live.ts'
import type { LiveEvent } from '../../src/core/types.ts'
import { Browser, openPage, until, type PageOptions } from '../page.ts'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const scratch = mkdtempSync(join(tmpdir(), 'clover-app-'))
const boards = new Set<Board>()
process.on('exit', () => {
  for (const one of boards) one.kill()
  rmSync(scratch, { recursive: true, force: true })
})

// CLOVER_SIM names one that's compiled already.
let program = process.env.CLOVER_SIM
function simulator() {
  if (program) return program
  const python = process.platform === 'win32' ? 'python' : 'python3'
  const said = execFileSync(python, ['tools/v2.py', 'sim', '--build', scratch], { cwd: root, encoding: 'utf8' })
  return (program = said.trim().split('\n').at(-1)!.trim())
}

// Several test files run at once, each in a process of its own, and other runs may be going on beside them. So each file has
// a stretch of ports to itself: it holds the first one for as long as it runs. The longest file takes 44 of them.
// CLOVER_PORT is where to begin looking for a stretch.
const stretch = 60
let nextPort = 0
let lastPort = 0
const hold = (port: number) => new Promise<Server | undefined>((done) => {
  const server = createServer()
  server.once('error', () => done(undefined))
  server.listen({ port, host: '127.0.0.1', exclusive: true }, () => done(server.unref()))
})
async function ownStretch() {
  for (let first = Number(process.env.CLOVER_PORT ?? 8180); ; first += stretch) {
    if (!await hold(first)) continue
    nextPort = first + 1
    lastPort = first + stretch
    return
  }
}
async function freePort() {
  for (;;) {
    if (nextPort === lastPort) await ownStretch()
    const port = nextPort++
    const probe = await hold(port)
    if (!probe) continue
    await new Promise((done) => probe.close(done))
    return port
  }
}

export class Board {
  readonly port: number
  readonly hotspotPort: number
  heard: ((words: Buffer) => void) | undefined // Whoever holds the other end of its cable
  program: string | undefined // If it isn't the usual simulator. The next start takes it.
  #flash: string
  #process: ChildProcess | null = null
  #said = ''

  private constructor(port: number, hotspotPort: number) {
    this.port = port
    this.hotspotPort = hotspotPort
    this.#flash = join(scratch, `${port}.flash`)
  }

  static async start(program?: string) {
    const board = new Board(await freePort(), await freePort())
    board.program = program
    boards.add(board)
    await board.boot()
    return board
  }

  get origin() {
    return `http://127.0.0.1:${this.port}`
  }

  // Starts it again after `kill`, with the flash as the power cut left it.
  async boot(more: string[] = []) {
    this.#said = ''
    const parts = ['--flash', this.#flash, '--web', String(this.port), '--hotspot', String(this.hotspotPort), ...more]
    const running = spawn(this.program ?? simulator(), parts, { stdio: ['pipe', 'pipe', 'pipe'] })
    this.#process = running
    const hear = (words: Buffer) => {
      if (this.#process !== running) return
      this.#said += words
      this.heard?.(words)
    }
    running.stdout.on('data', hear)
    running.stderr.on('data', hear)
    running.stdin.on('error', () => {}) // It was killed with a line on its way.
    await this.said(/setup hotspot is on port \d+/)
    this.type('!wait 1')
  }

  // Like pulling the plug: whatever it was writing stops there.
  kill() {
    const running = this.#process
    this.#process = null
    if (!running || running.exitCode !== null) return Promise.resolve()
    const gone = new Promise((done) => running.once('exit', done))
    running.kill('SIGKILL')
    return gone
  }

  // After a `!reset`, or once a phone asked for a restart: the simulator ends, and says what its parts were like.
  async restarted() {
    const running = this.#process!
    await until(() => running.exitCode !== null, 'it stops', 20_000)
    assert.equal(running.exitCode, 75)
    const [, why, hardware] = await this.said(/@restart (\S+) \d+ (\S+)/)
    await this.boot(['--reset-reason', why!, '--hardware', hardware!])
  }

  // As a phone on the setup hotspot reaches it
  hotspot: typeof fetch = (input, init) => {
    const { pathname, search } = new URL(String(input))
    const headers = new Headers(init?.headers)
    headers.set('Host', '192.168.71.1')
    headers.set('Origin', 'http://192.168.71.1')
    return ask(new URL(pathname + search, `http://127.0.0.1:${this.hotspotPort}`), { ...init, headers })
  }

  type(line: string) {
    this.#process?.stdin?.write(`${line}\n`)
  }

  async said(what: RegExp) {
    try {
      await until(() => what.test(this.#said), `the simulator says ${what}`, 20_000)
    } catch (error) {
      throw new Error(`${(error as Error).message}\n${this.#said.slice(-2000)}`)
    }
    return what.exec(this.#said)!
  }

  async code() {
    this.type('join')
    return (await this.said(/Setup code: *(\d{4} ?\d{4})/))[1]!.replace(' ', '')
  }
}

// Node's own `fetch` can't give another name for the host, and keeps connections that a killed Clover has left.
const ask = (url: URL, { method, headers, body, signal }: RequestInit) =>
  new Promise<Response>((done, fail) => {
    const lost = () => fail(new TypeError('no way there'))
    const more = { method: method ?? 'GET', headers: Object.fromEntries(new Headers(headers)), agent: false, ...(signal ? { signal } : {}) }
    const asked = request(url, more, (reply: IncomingMessage) => {
      const parts: Buffer[] = []
      reply.on('data', (part: Buffer) => parts.push(part))
      reply.on('error', lost)
      reply.on('end', () => {
        const back = new Headers()
        for (let i = 0; i < reply.rawHeaders.length; i += 2) back.append(reply.rawHeaders[i]!, reply.rawHeaders[i + 1]!)
        done(new Response(Buffer.concat(parts), { status: reply.statusCode!, headers: back }))
      })
    })
    asked.on('error', lost)
    asked.end(body)
  })

export type Loss = 'none' | 'before' | 'after'

// One phone: its cookie, its storage, and its Wi-Fi
export class Phone {
  readonly board: Board
  readonly browser = new Browser()
  cookie = ''
  loss: (path: string, post: boolean) => Loss = () => 'none'
  sent: string[] = []

  constructor(board: Board) {
    this.board = board
  }

  fetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input))
    const post = init?.method === 'POST'
    this.sent.push(`${post ? 'POST' : 'GET'} ${url.pathname.replace('/api/v2/', '')}`)
    const loss = this.loss(url.pathname, post)
    if (loss === 'before') throw new TypeError('no way there')
    const headers = new Headers(init?.headers)
    if (this.cookie) headers.set('Cookie', this.cookie)
    if (post) headers.set('Origin', this.board.origin)
    const reply = await ask(url, { ...init, headers })
    if (loss === 'after') {
      await reply.arrayBuffer()
      throw new TypeError('no way back')
    }
    for (const one of reply.headers.getSetCookie()) this.cookie = one.split(';')[0]!
    return reply
  }

  // Node has no EventSource, so this reads the stream as one would.
  stream: OpenStream = (url, heard, lost) => {
    let over = false
    const end = () => {
      if (!over) lost()
      over = true
    }
    const asked = request(url, { headers: { Cookie: this.cookie, Accept: 'text/event-stream' }, agent: false }, (reply: IncomingMessage) => {
      if (reply.statusCode !== 200) {
        reply.resume()
        return end()
      }
      let text = ''
      reply.setEncoding('utf8')
      reply.on('data', (part: string) => {
        text += part
        const blocks = text.split('\n\n')
        text = blocks.pop()!
        for (const block of blocks) {
          const event = /^event: *(.*)$/m.exec(block)?.[1]
          if (event && !over) heard(event as LiveEvent)
        }
      })
      reply.on('close', end)
    })
    asked.on('error', end)
    asked.end()
    return {
      close: () => {
        over = true
        asked.destroy()
      },
    }
  }

  // Tabs are quiet unless they ask for live events, so a test decides when each one talks to Clover.
  open(more: Partial<PageOptions> = {}) {
    return openPage({
      browser: this.browser, fetch: this.fetch, openStream: () => ({ close() {} }), origin: this.board.origin, tab: 'tab', ...more,
    })
  }
}
