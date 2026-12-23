// What lies where in Clover's flash, and what to write for a new board or an update. Pure logic. The places come from
// the partition table that's installed with it, firmware/Clover/partitions.csv, and the rest from ESP-IDF's own updates.

export interface Range { at: number; size: number }
export interface Piece { at: number; data: Uint8Array }
export interface Parts { bootloader: Uint8Array; table: Uint8Array; app: Uint8Array }
export interface Plan { erase: Range[]; write: Piece[] }

export const bootloaderAt = 0x2000
export const tableAt = 0x8000
const sector = 0x1000

export function tableOf(bytes: Uint8Array): Record<string, Range> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const all: Record<string, Range> = {}
  for (let i = 0; i + 32 <= bytes.length && view.getUint16(i, true) === 0x50aa; i += 32) {
    const name = String.fromCharCode(...bytes.subarray(i + 12, i + 28)).replace(/\0.*/s, '')
    all[name] = { at: view.getUint32(i + 4, true), size: view.getUint32(i + 8, true) }
  }
  return all
}

export interface Reader {
  read(at: number, size: number): Promise<Uint8Array>
  blank(range: Range): Promise<boolean> // Whether nothing was ever written there
}

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((byte, i) => byte === b[i])

// What a board holds that doesn't answer as Clover. Anything that might be a family's counts as Clover's:
// - `new`: nothing of Clover's, so nobody loses a word
// - `clover`: something is written where Clover keeps its things
// - `moved`: it keeps them in other places than this version
export async function whatIsOn(chip: Reader, table: Uint8Array): Promise<'new' | 'clover' | 'moved'> {
  const own = tableOf(table)
  const there = await chip.read(tableAt, table.length)
  if (same(there, table)) {
    for (const name of ['nvs', 'littlefs', 'settings']) if (!(await chip.blank(own[name]!))) return 'clover'
    return 'new'
  }
  const other = tableOf(there)
  if (other.littlefs && other.settings) return 'moved'
  // Another program's table, or none. The records may still be there: littlefs signs both of its first two blocks.
  for (const block of [0, sector]) {
    const start = await chip.read(own.littlefs!.at + block, 16)
    if (String.fromCharCode(...start.subarray(8)) === 'littlefs') return 'clover'
  }
  return 'new'
}

// ---- Which app the bootloader starts ----
// Two sectors each hold a number, and the higher one names the slot. ESP-IDF's esp_ota_select_entry_t.

export const states = { fresh: 0, onTrial: 1, bad: 3, gaveUp: 4, unset: 0xffffffff }
const { fresh, onTrial, bad, gaveUp, unset } = states

// CRC-32 as the chip's ROM has it, which starts from 0 here
function crc(bytes: Uint8Array) {
  let value = 0
  for (const byte of bytes) {
    value ^= byte
    for (let bit = 0; bit < 8; bit++) value = value >>> 1 ^ (value & 1 ? 0xedb88320 : 0)
  }
  return ~value >>> 0
}

export function entry(count: number, state: number) {
  const bytes = new Uint8Array(32).fill(0xff)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, count, true)
  view.setUint32(24, state, true)
  view.setUint32(28, crc(bytes.subarray(0, 4)), true)
  return bytes
}

// The slot that the running app isn't in, with the sector and the number that make the bootloader start it next
export function nextSlot(otadata: Uint8Array) {
  const entries = [0, 1].flatMap((place) => {
    const view = new DataView(otadata.buffer, otadata.byteOffset + place * sector, 32)
    const [count, state] = [view.getUint32(0, true), view.getUint32(24, true)]
    const sound = count !== unset && view.getUint32(28, true) === crc(otadata.subarray(place * sector, place * sector + 4))
    return sound && state !== bad && state !== gaveUp ? [{ place, count, state }] : []
  })
  // An app on trial has just lost its trial: this reset ended it. The bootloader goes back to the other one.
  const proven = entries.filter((one) => one.state !== onTrial)
  const running = (proven.length ? proven : entries).sort((a, b) => b.count - a.count)[0] ?? { place: 1, count: 1 }
  return { slot: running.count % 2 as 0 | 1, place: 1 - running.place, count: running.count + 1 }
}

// ---- What to write ----

// Everything, on an empty board. What a family wrote goes first, so a cable that comes out halfway leaves none of it.
export function freshStart({ bootloader, table, app }: Parts): Plan {
  const { nvs, otadata, app0, app1, littlefs, settings, coredump } = tableOf(table) as Record<string, Range>
  return {
    erase: [nvs!, otadata!, littlefs!, settings!, coredump!, { at: app1!.at, size: sector }],
    write: [{ at: bootloaderAt, data: bootloader }, { at: tableAt, data: table }, { at: app0!.at, data: app }, { at: otadata!.at, data: entry(1, unset) }],
  }
}

// The new version beside the old one, and then the word that it's the one to start. Until that word is written, the board
// starts the old one. `mend` is for a Clover that doesn't answer: it gets a new start too.
export function update({ bootloader, table, app }: Parts, otadata: Uint8Array, mend: boolean): Plan {
  const own = tableOf(table)
  const { slot, place, count } = nextSlot(otadata)
  return {
    erase: [],
    write: [
      ...(mend ? [{ at: bootloaderAt, data: bootloader }, { at: tableAt, data: table }] : []),
      { at: own[`app${slot}`]!.at, data: app },
      { at: own.otadata!.at + place * sector, data: entry(count, fresh) },
    ],
  }
}

// ---- Versions ----

// Below 0 if `a` came before `b`, as in semver: 2.1.0-dev comes before 2.1.0.
export function compareVersions(a: string, b: string) {
  const [one, other] = [a, b].map((version) => {
    const [numbers, early] = version.split(/-(.*)/s)
    return { numbers: numbers!.split('.').map(Number), early }
  }) as [{ numbers: number[]; early?: string }, { numbers: number[]; early?: string }]
  for (let i = 0; i < 3; i++) {
    const apart = (one.numbers[i] ?? 0) - (other.numbers[i] ?? 0)
    if (apart) return apart
  }
  if (one.early === other.early) return 0
  if (one.early === undefined) return 1
  if (other.early === undefined) return -1
  return one.early.localeCompare(other.early, 'en', { numeric: true })
}
