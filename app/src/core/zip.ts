// A zip file, for handing photos over. Any computer or phone opens one. Nothing in it is packed smaller, since photos can't be.
export interface Packed {
  name: string
  at: number // In UTC seconds. The zip has it as UTC too.
  bytes: Uint8Array<ArrayBuffer>
}

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
export function crc32(bytes: Uint8Array): number {
  let c = ~0
  for (const one of bytes) c = table[(c ^ one) & 255]! ^ (c >>> 8)
  return ~c >>> 0
}

const [local, central, end] = [0x04034b50, 0x02014b50, 0x06054b50]
const utf8 = 0x0800 // The names are in UTF-8.

function dosTime(at: number): [time: number, date: number] {
  const on = new Date(at * 1000)
  const year = Math.max(1980, Math.min(2107, on.getUTCFullYear()))
  return [
    (on.getUTCHours() << 11) | (on.getUTCMinutes() << 5) | (on.getUTCSeconds() >> 1),
    ((year - 1980) << 9) | ((on.getUTCMonth() + 1) << 5) | on.getUTCDate(),
  ]
}

function record(shorts: readonly (readonly [value: number, size: 2 | 4])[]): Uint8Array<ArrayBuffer> {
  const out = new DataView(new ArrayBuffer(shorts.reduce((sum, [, size]) => sum + size, 0)))
  let i = 0
  for (const [value, size] of shorts) {
    if (size === 2) out.setUint16(i, value, true)
    else out.setUint32(i, value, true)
    i += size
  }
  return new Uint8Array(out.buffer)
}

export function zip(files: readonly Packed[]): Blob {
  const parts: Uint8Array<ArrayBuffer>[] = []
  const list: Uint8Array<ArrayBuffer>[] = []
  let at = 0
  for (const file of files) {
    const name = new TextEncoder().encode(file.name) as Uint8Array<ArrayBuffer>
    const [time, date] = dosTime(file.at)
    const same = [[utf8, 2], [0, 2], [time, 2], [date, 2], [crc32(file.bytes), 4], [file.bytes.length, 4], [file.bytes.length, 4], [name.length, 2], [0, 2]] as const
    const head = record([[local, 4], [20, 2], ...same])
    parts.push(head, name, file.bytes)
    list.push(record([[central, 4], [20, 2], [20, 2], ...same, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), name)
    at += head.length + name.length + file.bytes.length
  }
  const size = list.reduce((sum, one) => sum + one.length, 0)
  return new Blob([...parts, ...list, record([[end, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]])], { type: 'application/zip' })
}

// What's in a zip, or nothing if it isn't one. Files that something else packed smaller are left out.
export function unzip(all: ArrayBuffer): Packed[] {
  const view = new DataView(all)
  let i = all.byteLength - 22
  while (i >= 0 && i > all.byteLength - 65600 && view.getUint32(i, true) !== end) i--
  if (i < 0 || view.getUint32(i, true) !== end) return []
  const files: Packed[] = []
  let at = view.getUint32(i + 16, true)
  for (let n = view.getUint16(i + 10, true); n > 0; n--) {
    if (at + 46 > all.byteLength || view.getUint32(at, true) !== central) break
    const [packing, time, date] = [view.getUint16(at + 10, true), view.getUint16(at + 12, true), view.getUint16(at + 14, true)]
    const [crc, size, whole] = [view.getUint32(at + 16, true), view.getUint32(at + 20, true), view.getUint32(at + 24, true)]
    const [long, extra, comment, from] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)]
    if (at + 46 + long > all.byteLength) break
    const name = new TextDecoder().decode(new Uint8Array(all, at + 46, long))
    at += 46 + long + extra + comment
    if (packing !== 0 || size !== whole || from + 30 > all.byteLength || view.getUint32(from, true) !== local) continue
    const start = from + 30 + view.getUint16(from + 26, true) + view.getUint16(from + 28, true)
    if (start + size > all.byteLength) continue
    const bytes = new Uint8Array(all.slice(start, start + size))
    if (crc32(bytes) !== crc) continue
    files.push({
      name, bytes,
      at: Date.UTC((date >> 9) + 1980, ((date >> 5) & 15) - 1, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2) / 1000,
    })
  }
  return files
}
