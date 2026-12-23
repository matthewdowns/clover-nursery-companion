// What gets written where, and what counts as a family's. The partition table is the real one's source.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { bootloaderAt, compareVersions, entry, freshStart, nextSlot, states, tableAt, tableOf, update, whatIsOn, type Plan } from '../install/flash.ts'
import { md5 } from '../install/md5.ts'
import { partitions } from './partitions.ts'

const table = partitions(readFileSync(new URL('../../firmware/Clover/partitions.csv', import.meta.url), 'utf8'))
const own = tableOf(table)
const parts = { bootloader: new Uint8Array(20976).fill(1), table, app: new Uint8Array(1_700_000).fill(2) }
const size = 0x800000

// 8 MB of flash that takes a plan as the chip does: what's written is erased first, in sectors of 4 KB.
class Flash {
  bytes = new Uint8Array(size).fill(0xff)
  put(at: number, data: Uint8Array) { this.bytes.set(data, at) }
  // `until` pulls the cable after so many pieces.
  follow({ erase, write }: Plan, until = Infinity) {
    let done = 0
    for (const { at, size } of erase) {
      if (done++ >= until) return
      assert.ok(at % 4096 === 0 && size % 4096 === 0)
      this.bytes.fill(0xff, at, at + size)
    }
    for (const { at, data } of write) {
      if (done++ >= until) return
      assert.equal(at % 4096, 0)
      this.bytes.fill(0xff, at, at + Math.ceil(data.length / 4096) * 4096)
      this.put(at, data)
    }
  }
  read = async (at: number, size: number) => this.bytes.slice(at, at + size)
  blank = async ({ at, size }: { at: number; size: number }) => this.bytes.subarray(at, at + size).every((byte) => byte === 0xff)
  otadata = () => this.bytes.slice(own.otadata!.at, own.otadata!.at + own.otadata!.size)
}
// Which slot the bootloader starts, by ESP-IDF's own rule: the highest number that's sound
const startsWith = (flash: Flash) => 1 - nextSlot(flash.otadata()).slot

test('the table says where everything lies', () => {
  assert.deepEqual(own.app0, { at: 0x10000, size: 0x300000 })
  assert.deepEqual(own.littlefs, { at: 0x610000, size: 0x1d0000 })
  assert.deepEqual(Object.keys(own), ['nvs', 'otadata', 'app0', 'app1', 'littlefs', 'settings', 'coredump'])
  assert.deepEqual(tableOf(new Uint8Array(3072).fill(0xff)), {})
})

test('the word on which app to start is the one ESP-IDF writes', () => {
  // The first sector of boot_app0.bin, which every upload over USB writes, and the checksum of a second start
  assert.equal(Buffer.from(entry(1, states.unset)).toString('hex'), '01000000' + 'ff'.repeat(24) + '9a984347')
  assert.equal(Buffer.from(entry(2, states.fresh)).toString('hex'), '02000000' + 'ff'.repeat(20) + '00000000' + '7437f655')
})

test('an update goes to the slot that isn’t running', () => {
  const flash = new Flash()
  const say = (place: number, count: number, state: number) => flash.put(own.otadata!.at + place * 4096, entry(count, state))
  assert.deepEqual(nextSlot(flash.otadata()), { slot: 1, place: 0, count: 2 }) // Nothing said: the first app runs.
  say(0, 1, states.unset)
  assert.deepEqual(nextSlot(flash.otadata()), { slot: 1, place: 1, count: 2 })
  say(1, 2, 2)
  assert.deepEqual(nextSlot(flash.otadata()), { slot: 0, place: 0, count: 3 })
  // One that gave up or was found bad never counts, and one on trial has lost it with the reset that brought us here.
  for (const state of [states.gaveUp, states.bad, states.onTrial]) {
    say(1, 2, state)
    assert.deepEqual(nextSlot(flash.otadata()), { slot: 1, place: 1, count: 2 })
  }
  // A damaged number doesn't count either.
  flash.put(own.otadata!.at + 4096, new Uint8Array([9]))
  assert.deepEqual(nextSlot(flash.otadata()), { slot: 1, place: 1, count: 2 })
})

test('a fresh start leaves nothing of the family', async () => {
  const flash = new Flash()
  flash.bytes = new Uint8Array(randomBytes(size))
  flash.follow(freshStart(parts))
  for (const name of ['nvs', 'littlefs', 'settings', 'coredump']) assert.ok(await flash.blank(own[name]!), name)
  assert.deepEqual(await flash.read(bootloaderAt, 20976), parts.bootloader)
  assert.deepEqual(await flash.read(tableAt, 3072), table)
  assert.deepEqual(await flash.read(own.app0!.at, parts.app.length), parts.app)
  assert.equal(startsWith(flash), 0)
  assert.equal(await whatIsOn(flash, table), 'new') // It hasn't started yet, so there's nothing to lose.
})

test('an update touches nothing but the other slot, whenever the cable comes out', async () => {
  for (const mend of [false, true]) {
    for (let until = 0; until <= 5; until++) {
      const flash = new Flash()
      flash.follow(freshStart(parts))
      for (const name of ['nvs', 'littlefs', 'settings', 'coredump']) flash.put(own[name]!.at, new Uint8Array(randomBytes(own[name]!.size)))
      const before = flash.bytes.slice()
      const next = { ...parts, app: new Uint8Array(1_800_000).fill(3) }
      flash.follow(update(next, flash.otadata(), mend), until)
      for (const name of ['nvs', 'app0', 'littlefs', 'settings', 'coredump']) {
        const { at, size } = own[name]!
        assert.ok(Buffer.compare(flash.bytes.subarray(at, at + size), before.subarray(at, at + size)) === 0, name)
      }
      // The new one starts once all of it is there, and never before.
      const whole = until >= (mend ? 4 : 2)
      assert.equal(startsWith(flash), whole ? 1 : 0)
      if (whole) assert.equal(flash.bytes[own.app1!.at + 1_799_999], 3)
    }
  }
})

test('anything that might be a family’s counts as Clover', async () => {
  const flash = new Flash()
  assert.equal(await whatIsOn(flash, table), 'new')
  flash.follow(freshStart(parts))
  // One byte in any of its places is enough.
  for (const name of ['nvs', 'littlefs', 'settings']) {
    const last = own[name]!.at + own[name]!.size - 1
    flash.bytes[last] = 0
    assert.equal(await whatIsOn(flash, table), 'clover', name)
    flash.bytes[last] = 0xff
  }
  assert.equal(await whatIsOn(flash, table), 'new')

  // Records under a broken table, or another program's
  flash.put(own.littlefs!.at + 4096 + 8, new TextEncoder().encode('littlefs'))
  flash.bytes.fill(0xff, tableAt, tableAt + 3072)
  assert.equal(await whatIsOn(flash, table), 'clover')
  flash.put(tableAt, partitions('nvs, data, nvs, 0x9000, 0x5000\nfactory, app, factory, 0x10000, 0x200000'))
  assert.equal(await whatIsOn(flash, table), 'clover')
  flash.bytes.fill(0xff, own.littlefs!.at)
  assert.equal(await whatIsOn(flash, table), 'new')

  // A Clover that's laid out in another way
  flash.put(tableAt, partitions('nvs, data, nvs, 0x9000, 0x5000\nlittlefs, data, littlefs, 0x500000, 0x200000\nsettings, data, nvs, 0x700000, 0x10000'))
  assert.equal(await whatIsOn(flash, table), 'moved')
})

test('versions come in order', () => {
  const order = ['1.9.9', '2.0.0-dev', '2.0.0-dev.2', '2.0.0-dev.10', '2.0.0', '2.0.1', '2.10.0', '10.0.0']
  order.forEach((a, i) => order.forEach((b, j) => assert.equal(Math.sign(compareVersions(a, b)), Math.sign(i - j), `${a} ${b}`)))
})

test('MD5 is the one everyone has', () => {
  for (const long of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 131072]) {
    const bytes = randomBytes(long)
    assert.equal(md5(bytes), createHash('md5').update(bytes).digest('hex'), String(long))
  }
})
