// The real firmware in the simulator, and phones that reach it over real sockets.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { request, type IncomingMessage } from 'node:http'
import { createServer } from 'node:net'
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

let nextPort = Number(process.env.CLOVER_PORT ?? 8180)
async function freePort() {
  for (;;) {
    const port = nextPort++
    const free = await new Promise<boolean>((done) => {
      const probe = createServer()
      probe.once('error', () => done(false))
      probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)))
    })
    if (free) return port
  }
}

export class Board {
  readonly port: number
  #flash: string
  #process: ChildProcess | null = null
  #said = ''

  private constructor(port: number) {
    this.port = port
    this.#flash = join(scratch, `${port}.flash`)
  }

  static async start() {
    const board = new Board(await freePort())
    boards.add(board)
    await board.boot()
    return board
  }

  get origin() {
    return `http://127.0.0.1:${this.port}`
  }

  // Starts it again after `kill`, with the flash as the power cut left it.
  async boot() {
    this.#said = ''
    // The simulator removes its settings file just before the new one takes its name. A kill between
    // the two would lose every setting, which the board's own flash doesn't do.
    const settings = `${this.#flash}.nvs`
    if (!existsSync(settings) && existsSync(`${settings}.new`)) renameSync(`${settings}.new`, settings)
    const running = spawn(simulator(), ['--flash', this.#flash, '--web', String(this.port)], { stdio: ['pipe', 'pipe', 'pipe'] })
    this.#process = running
    const hear = (words: Buffer) => {
      if (this.#process === running) this.#said += words
    }
    running.stdout.on('data', hear)
    running.stderr.on('data', hear)
    running.stdin.on('error', () => {}) // It was killed with a line on its way.
    await this.said(/serving on port \d+/)
    this.type('!wait 1')
  }

  // Like pulling the plug: whatever it was writing stops there.
  kill() {
    const running = this.#process
    this.#process = null
    if (!running) return Promise.resolve()
    const gone = new Promise((done) => running.once('exit', done))
    running.kill('SIGKILL')
    return gone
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
    const reply = await fetch(url, { ...init, headers })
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
