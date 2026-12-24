// Clover's console over the cable, for programs: a line asks, and one line of JSON answers. docs/v2/firmware.md has the routes.
import { Busy, sleep } from './port.ts'

export interface Answer { status: number; reply: any }

export class Cable {
  readonly port: SerialPort
  readonly #heard: (line: string) => void
  #reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  #waits: { route: string; done: (answer: Answer) => void } | undefined
  #line = ''
  #last = Promise.resolve<unknown>(undefined)

  private constructor(port: SerialPort, heard: (line: string) => void) {
    this.port = port
    this.#heard = heard
  }

  static async open(port: SerialPort, heard: (line: string) => void) {
    try {
      await port.open({ baudRate: 115200, bufferSize: 8192 })
    } catch {
      throw new Busy('Another program is using the port')
    }
    const cable = new Cable(port, heard)
    void cable.#listen()
    return cable
  }

  // Clover's answer, or undefined if there's none in time. Questions wait for each other.
  ask(route: string, body?: object, within = 3000): Promise<Answer | undefined> {
    const next = this.#last.then(() => this.#ask(route, body, within))
    this.#last = next.catch(() => {})
    return next
  }

  async #ask(route: string, body: object | undefined, within: number) {
    const answer = new Promise<Answer>((done) => { this.#waits = { route, done } })
    // It starts with an end, in case half a line is still waiting on the board.
    await this.#send(`\napi ${route}${body ? ` ${JSON.stringify(body)}` : ''}\n`)
    const reply = await Promise.race([answer, sleep(within)])
    this.#waits = undefined
    return reply ?? undefined
  }

  async #send(words: string) {
    const writer = this.port.writable?.getWriter()
    if (!writer) return
    try {
      await writer.write(new TextEncoder().encode(words))
    } finally {
      writer.releaseLock()
    }
  }

  async #listen() {
    const decoder = new TextDecoder()
    while (this.port.readable) {
      const reader = this.#reader = this.port.readable.getReader()
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) return
          this.#hear(decoder.decode(value, { stream: true }))
        }
      } catch {
        // Noise on the line: the port has a new stream. A board that left has none.
      } finally {
        reader.releaseLock()
      }
    }
  }

  #hear(words: string) {
    const lines = (this.#line + words).split(/\r?\n/)
    this.#line = lines.pop()!
    for (const line of lines) {
      if (!line.startsWith('{"api":')) {
        if (line) this.#heard(line)
        continue
      }
      try {
        const { api, reply, status } = JSON.parse(line)
        if (api === this.#waits?.route) this.#waits!.done({ status, reply })
      } catch {
        this.#heard(line) // Cut short, by a restart perhaps
      }
    }
  }

  async close() {
    await this.#reader?.cancel().catch(() => {})
    await this.port.close().catch(() => {})
  }
}
