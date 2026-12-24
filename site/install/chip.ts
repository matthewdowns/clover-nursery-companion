// The chip's own loader, which can put anything on a board, even one that never started. Espressif's esptool-js speaks to it.
import { ESPLoader, Transport } from 'esptool-js'
import type { Plan, Range, Reader } from './flash.ts'
import { md5 } from './md5.ts'
import { sleep } from './port.ts'

export class WrongBoard extends Error {
  readonly chip: string
  readonly megabytes: number | undefined // Known if it's the right chip
  constructor(chip: string, megabytes?: number) {
    super(`${chip}${megabytes === undefined ? '' : `, ${megabytes} MB`}`)
    this.chip = chip
    this.megabytes = megabytes
  }
}
export class NoAnswer extends Error {}

const cut = (size: number, into: number) => Array.from({ length: Math.ceil(size / into) }, (_, i) => ({ at: i * into, size: Math.min(into, size - i * into) }))

class Wire extends Transport {
  override trace() {} // It would write each step to the browser's console.
}

export class Chip implements Reader {
  readonly port: SerialPort
  readonly #loader: ESPLoader
  readonly #wire: Wire

  private constructor(port: SerialPort, loader: ESPLoader, wire: Wire) {
    this.port = port
    this.#loader = loader
    this.#wire = wire
  }

  // Restarts the board into its loader. Whatever ran on it stops, and nothing is written.
  static async meet(port: SerialPort, heard: (line: string) => void) {
    const wire = new Wire(port)
    const loader = new ESPLoader({ transport: wire, baudrate: 115200, terminal: { clean() {}, write: heard, writeLine: heard } })
    const chip = new Chip(port, loader, wire)
    try {
      await loader.detectChip()
    } catch (error) {
      await chip.close()
      throw new NoAnswer((error as Error).message)
    }
    try {
      const name = loader.chip.CHIP_NAME
      if (name !== 'ESP32-C5') throw new WrongBoard(name)
      await chip.#quiet()
      await loader.runStub()
      const megabytes = parseInt(await loader.detectFlashSize() ?? '0')
      if (megabytes < 8) throw new WrongBoard(name, megabytes)
    } catch (error) {
      await chip.restart()
      throw error
    }
    return chip
  }

  // A board that kept failing to start has a watchdog running, and over its own USB a reset leaves that on. It would end
  // the loader halfway. esptool switches it off, and esptool-js doesn't on this chip. The registers are LP_WDT's.
  async #quiet() {
    const [base, key] = [0x600b1c00, 0x50d83aa1]
    const { readReg, writeReg } = { readReg: (at: number) => this.#loader.readReg(base + at), writeReg: (at: number, value: number) => this.#loader.writeReg(base + at, value) }
    await writeReg(0x18, key)
    await writeReg(0x00, 0)
    await writeReg(0x18, 0)
    await writeReg(0x20, key)
    await writeReg(0x1c, (await readReg(0x1c) | 1 << 18) >>> 0) // This one can't be switched off. It feeds itself.
    await writeReg(0x20, 0)
  }

  async read(at: number, size: number) {
    const data = await this.#loader.readFlash(at, size)
    if (await this.#loader.flashMd5sum(at, size) !== md5(data)) throw new Error('The data read back doesn’t match')
    return data
  }

  async blank({ at, size }: Range) {
    return await this.#loader.flashMd5sum(at, size) === md5(new Uint8Array(size).fill(0xff))
  }

  // Each piece counts once the chip has said that what it wrote is what was sent. `step` hears how much is done, from 0 to 1.
  async follow({ erase, write }: Plan, step: (part: number) => void) {
    const clear = erase.flatMap(({ at, size }) => cut(size, 0x10000).map((one) => ({ at: at + one.at, size: one.size })))
    const pieces = write.flatMap(({ at, data }) => cut(data.length, 0x20000).map((one) => ({ at: at + one.at, data: data.subarray(one.at, one.at + one.size) })))
    // Flash is about four times as fast to clear as to write.
    const whole = clear.reduce((sum, { size }) => sum + size / 4, 0) + pieces.reduce((sum, { data }) => sum + data.length, 0)
    let done = 0
    for (const { at, size } of clear) {
      await this.#erase(at, size)
      step((done += size / 4) / whole)
    }
    for (const { at, data } of pieces) {
      await this.#loader.writeFlash({
        fileArray: [{ data, address: at }], flashMode: 'keep', flashFreq: 'keep', flashSize: 'keep', eraseAll: false, compress: true, calculateMD5Hash: md5,
        reportProgress: (_, sent, of) => step((done + data.length * sent / of * 0.98) / whole),
      })
      step((done += data.length) / whole)
    }
  }

  async #erase(at: number, size: number) {
    const range = new Uint8Array(8)
    const view = new DataView(range.buffer)
    view.setUint32(0, at, true)
    view.setUint32(4, size, true)
    await this.#loader.checkCommand('erase region', this.#loader.ESP_ERASE_REGION, range, undefined, undefined, 10_000)
  }

  // Starts what's on the board, and lets go of it.
  async restart() {
    try {
      await this.#wire.setDTR(false)
      await this.#wire.setRTS(true)
      await sleep(200)
      await this.#wire.setRTS(false)
    } catch {
      // It's gone, or it left the moment it restarted.
    }
    await this.close()
  }

  async close() {
    await Promise.race([this.#wire.disconnect().catch(() => {}), sleep(1500)])
  }
}
