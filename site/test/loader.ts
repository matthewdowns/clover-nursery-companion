// A stand-in for the loader that's in every Espressif chip, and for the helper that esptool-js puts into its memory.
// It knows as much of their protocol as the page needs: https://docs.espressif.com/projects/esptool/en/latest/esp32c5/advanced-topics/serial-protocol.html
// Its flash is like a real one: writing only takes ones away, and only whole sectors can be cleared.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, inflateSync } from 'node:zlib'

const [end, escape] = [0xc0, 0xdb]
const sector = 0x1000
const spi = 0x60003000 // The C5's registers for its flash chip
const watchdog = 0x600b1c00

const wrapped = (bytes: Uint8Array) => Buffer.from([end, ...[...bytes].flatMap((one) => (one === end ? [escape, 0xdc] : one === escape ? [escape, 0xdd] : [one])), end])
const numbers = (...all: number[]) => Buffer.concat(all.map((one) => { const four = Buffer.alloc(4); four.writeUInt32LE(one >>> 0); return four }))

export class Loader {
  readonly flash: Buffer
  readonly wrote: { at: number; size: number }[] = [] // Everything that was cleared or written, in order
  watched = true // A board that kept failing to start has its watchdog on.
  readonly #chip: { id: number; megabytes: number }
  readonly #say: (bytes: Buffer) => void
  readonly #registers = new Map<number, number>()
  #helper = false
  #packet: number[] | undefined
  #escaped = false
  #incoming: { at: number; size: number; parts: Buffer[]; done: number } | undefined
  #reading: { data: Buffer; sent: number } | undefined

  constructor(flash: Buffer, chip: { id: number; megabytes: number }, say: (bytes: Buffer) => void) {
    this.flash = flash
    this.#chip = chip
    this.#say = say
  }

  hear(bytes: Uint8Array) {
    for (const byte of bytes) {
      if (byte === end) {
        const packet = this.#packet
        this.#packet = packet?.length ? undefined : []
        if (packet?.length) this.#take(Buffer.from(packet))
      } else if (this.#packet) {
        if (this.#escaped) this.#packet.push(byte === 0xdc ? end : escape)
        else if (byte !== escape) this.#packet.push(byte)
        this.#escaped = !this.#escaped && byte === escape
      }
    }
  }

  #take(packet: Buffer) {
    if (this.#reading) return this.#send(packet.readUInt32LE())
    const [op, size] = [packet[1]!, packet.readUInt16LE(2)]
    const data = packet.subarray(8, 8 + size)
    const word = (i: number) => data.readUInt32LE(i * 4)
    const answer = (more = Buffer.alloc(0), value = 0, status = 0) =>
      this.#say(wrapped(Buffer.concat([Buffer.from([1, op, more.length + 2, 0]), numbers(value), more, Buffer.from([status, 0])])))
    switch (op) {
      case 0x08: // sync
        for (let i = 0; i < 8; i++) answer(undefined, this.#helper ? 0 : 0x20120707)
        return
      case 0x14: return answer(Buffer.concat([numbers(0, 0, 0, this.#chip.id, 1)])) // which chip
      case 0x0a: return answer(undefined, this.#register(word(0)))
      case 0x09:
        this.#registers.set(word(0), word(1))
        if (word(0) === watchdog && this.#registers.get(watchdog + 0x18) === 0x50d83aa1) this.watched = word(1) !== 0
        return answer()
      case 0x05: case 0x07: return answer() // the helper on its way into memory
      case 0x06:
        answer()
        this.#helper = true
        return this.#say(wrapped(Buffer.from('OHAI')))
      case 0x10: { // compressed data for the flash
        const [length, , , at] = [word(0), word(1), word(2), word(3)]
        assert.equal(at % sector, 0, 'a piece starts where a sector does')
        this.#clear(at, Math.ceil(length / sector) * sector)
        this.#incoming = { at, size: length, parts: [], done: 0 }
        return answer()
      }
      case 0x11: {
        const part = data.subarray(16, 16 + word(0))
        assert.equal(packet.readUInt32LE(4), part.reduce((sum, byte) => sum ^ byte, 0xef), 'the sum of a block')
        const into = this.#incoming!
        into.parts.push(Buffer.from(part))
        const plain = inflateSync(Buffer.concat(into.parts), { finishFlush: constants.Z_SYNC_FLUSH })
        this.#write(into.at + into.done, plain.subarray(into.done))
        into.done = plain.length
        return answer()
      }
      case 0x12:
        assert.equal(this.#incoming!.done, this.#incoming!.size)
        return answer()
      case 0x13: return answer(createHash('md5').update(this.flash.subarray(word(0), word(0) + word(1))).digest())
      case 0xd1:
        this.#clear(word(0), word(1))
        return answer()
      case 0xd2:
        answer()
        this.#reading = { data: Buffer.from(this.flash.subarray(word(0), word(0) + word(1))), sent: 0 }
        return this.#send(0)
      default: return answer(undefined, 0, 5)
    }
  }

  #register(at: number) {
    if (at === spi) return 0 // It's done with the last question.
    if (at === spi + 0x58 && (this.#registers.get(spi + 0x20)! & 0xff) === 0x9f) return (Math.log2(this.#chip.megabytes) + 20) << 16 | 0x40c8
    return this.#registers.get(at) ?? 0
  }

  // A page at a time, and the next one once this one has come through. The sum of it all comes last.
  #send(got: number) {
    const reading = this.#reading!
    if (got < reading.sent) return
    if (reading.sent === reading.data.length) {
      this.#reading = undefined
      return this.#say(wrapped(createHash('md5').update(reading.data).digest()))
    }
    const next = reading.data.subarray(reading.sent, reading.sent + sector)
    reading.sent += next.length
    this.#say(wrapped(next))
  }

  #clear(at: number, size: number) {
    assert.ok(this.#helper && !this.watched, 'the helper runs, and no watchdog ends it')
    assert.ok(at % sector === 0 && size % sector === 0 && at + size <= this.flash.length, 'whole sectors')
    this.flash.fill(0xff, at, at + size)
    this.wrote.push({ at, size })
  }

  #write(at: number, data: Buffer) {
    for (let i = 0; i < data.length; i++) this.flash[at + i]! &= data[i]!
  }
}
