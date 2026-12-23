// A computer with a pretend USB jack, and a pretend board that can be plugged into it. The board has the flash and the loader
// of loader.ts, a bootloader that picks an app as ESP-IDF's does, and the simulated Clover for whatever it starts.
import { crc32 } from 'node:zlib'
import type { BrowserContext, Page } from 'playwright-core'
import { Board } from '../../app/test/sim/board.ts'
import { tableOf } from '../install/flash.ts'
import { Loader } from './loader.ts'

// ---- An app, for a board that can't run one ----

// Its version is where ESP-IDF keeps it, and it's as hard to pack as a real one. One that's `broken` crashes at its start,
// and `family` is one that a family built for itself, with its own lights and hotspot password inside.
export function image(version: string, { size = 400_000, kind = 'public' as 'public' | 'family' | 'broken' } = {}) {
  const bytes = Buffer.alloc(size)
  for (let i = 0, a = size; i < size; i++) bytes[i] = (a = Math.imul(a ^ a >>> 15, 0x2c1b3c6d) + i | 0) >>> 24
  bytes[0] = 0xe9
  bytes.writeUInt16LE(23, 12)
  bytes.fill(0, 48, 96)
  bytes.write(version, 48)
  bytes.write(kind, 80)
  return bytes
}
const text = (bytes: Buffer, from: number, to: number) => bytes.toString('latin1', from, to).replace(/\0.*/s, '')
const nameOf = (app: Buffer) => ({ version: text(app, 48, 80), kind: app[0] === 0xe9 ? text(app, 80, 96) : '' })

// ---- The board ----

const networks = ['Attic attic-password -52 5', '"Birch Lane 12" birch-lane-12 -71 2.4', '"Cafe Upstairs" - -84 2.4']

interface Shape { chip?: number; megabytes?: number; leaves?: boolean }

export class Xiao {
  readonly flash: Buffer
  readonly loader: Loader
  board: Board | undefined // The simulated Clover, while one runs
  version = '' // What it says it is
  get trial() { return this.#active?.state === 1 }
  toComputer: (bytes: Buffer) => void = () => {}
  breaks = false // Versions on trial crash on this one.
  left: (() => void) | undefined // It's off the bus
  back: (() => void) | undefined // and on it again
  readonly leaves: boolean
  #boot = false
  #reset = false
  #running: 'loader' | 'app' | undefined
  #line = ''
  #noise: NodeJS.Timeout | undefined
  #active: { at: number; state: number } | undefined // The word that the bootloader went by

  constructor({ chip = 23, megabytes = 8, leaves = false }: Shape = {}) {
    this.flash = Buffer.alloc(megabytes * 0x100000, 0xff)
    this.loader = new Loader(this.flash, { id: chip, megabytes }, (bytes) => this.toComputer(bytes))
    this.leaves = leaves // Whether the computer sees it go at each restart
  }

  // The two lines that a computer can pull: one restarts the chip, and the other makes that a start into its loader.
  async signals(ready: boolean, request: boolean) {
    if (ready && !request) this.#boot = true
    if (!ready && request) {
      this.#reset = true
      await this.off()
    } else if (this.#reset && !request) {
      this.#reset = false
      const boot = this.#boot
      this.#boot = false
      if (boot) this.#say('ESP-ROM:esp32c5-eco2-20250121\r\nrst:0x15 (USB_UART_HPSYS),boot:0x38 (DOWNLOAD(USB/UART0))\r\nwaiting for download\r\n')
      this.#running = boot ? 'loader' : undefined
      if (!boot) await this.on()
    }
  }

  hear(bytes: Buffer) {
    if (this.#running === 'loader') return this.loader.hear(bytes)
    if (this.#running !== 'app') return
    const lines = (this.#line + bytes).split('\n')
    this.#line = lines.pop()!
    for (const line of lines) this.board?.type(line)
  }

  #say(words: string) {
    this.toComputer(Buffer.from(words))
  }

  // Power, or the end of a reset: the bootloader looks for an app.
  async on() {
    clearInterval(this.#noise)
    const app = this.#pick()
    if (!app) {
      this.#noise = setInterval(() => this.#say('invalid header: 0xffffffff\r\n'), 300)
      return
    }
    this.#running = 'app'
    this.version = app.version
    this.#say('ESP-ROM:esp32c5-eco2-20250121\r\nrst:0x1 (POWERON),boot:0x18 (SPI_FAST_FLASH_BOOT)\r\n')
    await this.#start(app)
  }

  async off() {
    clearInterval(this.#noise)
    this.#running = undefined
    this.#line = ''
    await this.board?.kill()
  }

  #mark(one: { at: number; state: number }, state: number) {
    this.flash.writeUInt32LE(one.state = state, one.at + 24)
  }

  // As ESP-IDF's bootloader does it, with rollback on
  #pick(): { version: string; kind: string; trial: boolean } | undefined {
    const places = tableOf(this.flash.subarray(0x8000, 0x8c00))
    if (this.flash[0x2000] !== 0xe9 || !places.app0 || !places.otadata) return undefined
    const entries = [0, 1].map((i) => {
      const at = places.otadata!.at + i * 0x1000
      return { at, count: this.flash.readUInt32LE(at), state: this.flash.readUInt32LE(at + 24), sum: this.flash.readUInt32LE(at + 28), own: crc32(this.flash.subarray(at, at + 4), 0xffffffff) }
    })
    for (const one of entries) if (one.state === 1) this.#mark(one, 4) // It was on trial when it stopped.
    const sound = entries.filter((one) => one.count !== 0xffffffff && one.sum === one.own && one.state !== 3 && one.state !== 4).sort((a, b) => b.count - a.count)
    const active = this.#active = sound[0]
    const slot = active ? (active.count - 1) % 2 : 0
    if (active?.state === 0) this.#mark(active, 1)
    const app = nameOf(this.flash.subarray(places[`app${slot}`]!.at, places[`app${slot}`]!.at + 96))
    if (['public', 'family'].includes(app.kind) && !(this.breaks && active?.state === 1)) return { ...app, trial: active?.state === 1 }
    return active?.state === 1 ? this.#pick() : undefined // It crashed on trial, so the next start goes back.
  }

  // Clover's records are the simulator's own, in a file. The flash here only knows whether there are any.
  async #start({ kind, trial }: { kind: string; trial: boolean }) {
    const program = kind === 'family' ? process.env.CLOVER_FAMILY_SIM : undefined
    const { nvs, littlefs } = tableOf(this.flash.subarray(0x8000, 0x8c00))
    if (!this.board || this.flash[nvs!.at] === 0xff) {
      this.board = await Board.start(program)
      this.board.type('wifi forget') // The simulated world starts with one that's joined.
      this.flash[nvs!.at] = 0xfe
      this.flash.write('littlefs', littlefs!.at + 8)
    } else {
      this.board.program = program
      await this.board.boot(trial ? ['--hardware', 'ota=1:1:good:2:good:1'] : [])
    }
    const board = this.board
    for (const one of networks) board.type(`!network ${one}`)
    board.heard = (words) => {
      this.#say(String(words).replace(/("version":")[^"]+/g, `$1${this.version}`).replaceAll('\n', '\r\n'))
      if (String(words).includes('{"kept":true}') && this.#active) this.#mark(this.#active, 2)
      if (String(words).includes('@restart ')) void this.#again(board)
    }
  }

  // Clover itself asked for a restart.
  async #again(board: Board) {
    if (this.leaves) this.left?.()
    await board.restarted()
    if (this.leaves) this.back?.()
  }
}

// ---- The computer ----

// What the page finds in place of the browser's own. It behaves as Chrome's does where that matters to a page.
function pretend() {
  const cable = (window as any).cable as (what: string, more?: unknown) => Promise<any>
  const gone = () => new DOMException('The device has been lost.', 'NetworkError')
  class Port {
    connected = true
    readable: ReadableStream<Uint8Array> | null = null
    writable: WritableStream<Uint8Array> | null = null
    #in: ReadableStreamDefaultController<Uint8Array> | undefined
    getInfo() { return { usbVendorId: 0x303a, usbProductId: 0x1001 } }
    async open() {
      if (this.readable || this.writable) throw new DOMException('The port is already open.', 'InvalidStateError')
      if (!await cable('open')) throw new DOMException('Failed to open serial port.', 'NetworkError')
      this.readable = new ReadableStream({ start: (to) => { this.#in = to }, cancel: () => { this.readable = null } })
      this.writable = new WritableStream({ write: async (bytes) => { if (!this.connected || !await cable('write', btoa(String.fromCharCode(...bytes)))) throw gone() } })
    }
    async setSignals({ dataTerminalReady, requestToSend }: { dataTerminalReady?: boolean; requestToSend?: boolean }) {
      if (!this.writable && !this.readable) throw new DOMException('The port is closed.', 'InvalidStateError')
      if (!this.connected || !await cable('signals', { dataTerminalReady, requestToSend })) throw gone()
    }
    async close() {
      if (this.readable?.locked || this.writable?.locked) throw new TypeError('Cannot cancel a locked stream')
      await this.readable?.cancel()
      this.readable = this.writable = null
      await cable('close')
    }
    take(bytes: string) {
      if (this.readable) this.#in!.enqueue(Uint8Array.from(atob(bytes), (one) => one.charCodeAt(0)))
    }
    lose() {
      this.connected = false
      if (this.readable) this.#in!.error(gone())
      this.readable = null
    }
  }
  const tell = (type: string, port: Port) => serial.dispatchEvent(Object.defineProperty(new Event(type), 'target', { value: port }))
  let port: Port | undefined
  let known = false // Whether someone picked it from the list
  const serial = Object.assign(new EventTarget(), {
    getPorts: async () => (known && port ? [port] : []),
    async requestPort() {
      if (!navigator.userActivation.isActive) throw new DOMException('Must be handling a user gesture to show a permission request.', 'SecurityError')
      if (!port || !await cable('pick')) throw new DOMException('No port selected by the user.', 'NotFoundError')
      known = true
      return port
    },
  })
  Object.defineProperty(navigator, 'serial', { value: serial })
  Object.assign(window, {
    jack: {
      take: (bytes: string) => port?.take(bytes),
      plug() {
        port = new Port()
        if (known) tell('connect', port)
      },
      pull() {
        const was = port
        port = undefined
        was?.lose()
        if (was && known) tell('disconnect', was)
      },
    },
  })
}

export class Desk {
  xiao: Xiao | undefined
  picks = true // Whether someone picks the board in the browser's list, or closes it
  busy = false // Whether another program has the port
  open = false
  readonly #page: Page
  #signals = { dataTerminalReady: true, requestToSend: true }

  private constructor(page: Page) {
    this.#page = page
  }

  static async start(context: BrowserContext) {
    const page = await context.newPage()
    const desk = new Desk(page)
    await page.exposeFunction('cable', (what: string, more: any) => desk.#cable(what, more))
    await page.addInitScript(pretend)
    return { page, desk }
  }

  async #cable(what: string, more: any) {
    if (what === 'pick') return this.picks
    if (what === 'close') return (this.open = false)
    if (!this.xiao || this.busy) return false
    if (what === 'open') {
      this.#signals = { dataTerminalReady: true, requestToSend: true }
      return (this.open = true)
    }
    if (what === 'write') this.xiao.hear(Buffer.from(more, 'base64'))
    if (what === 'signals') {
      for (const name of ['dataTerminalReady', 'requestToSend'] as const) this.#signals[name] = more[name] ?? this.#signals[name]
      await this.xiao.signals(this.#signals.dataTerminalReady, this.#signals.requestToSend)
    }
    return true
  }

  #jack(what: 'take' | 'plug' | 'pull', bytes?: string) {
    return this.#page.evaluate(([what, bytes]) => (window as any).jack[what!](bytes), [what, bytes]).catch(() => {}) // The page is gone.
  }

  async plug(xiao: Xiao) {
    this.xiao = xiao
    xiao.toComputer = (bytes) => { if (this.open) void this.#jack('take', bytes.toString('base64')) }
    xiao.left = () => void this.#jack('pull')
    xiao.back = () => void this.#jack('plug')
    await this.#jack('plug')
    await xiao.on()
  }

  // The cable is the board's power too.
  async pull() {
    const xiao = this.xiao!
    this.xiao = undefined
    this.open = false
    xiao.toComputer = () => {}
    await this.#jack('pull')
    await xiao.off()
  }
}
