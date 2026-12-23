// A partition table as the chip has it, from the CSV it's made of. Like ESP-IDF's gen_esp32part.py.
import { createHash } from 'node:crypto'

const types: Record<string, number> = { app: 0, data: 1 }
const kinds: Record<string, number> = { factory: 0, ota_0: 0x10, ota_1: 0x11, ota: 0, nvs: 2, coredump: 3, littlefs: 0x83 }

export function partitions(csv: string) {
  const rows = csv.split('\n').filter((line) => line.trim() && !line.startsWith('#')).map((line) => {
    const [name, type, kind, at, size] = line.split(',').map((one) => one.trim()) as [string, string, string, string, string]
    const row = Buffer.alloc(32)
    row.set([0xaa, 0x50, types[type]!, kinds[kind]!])
    row.writeUInt32LE(Number(at), 4)
    row.writeUInt32LE(Number(size), 8)
    row.write(name, 12, 'latin1')
    return row
  })
  const table = Buffer.concat(rows)
  const sum = Buffer.concat([Buffer.from([0xeb, 0xeb]), Buffer.alloc(14, 0xff), createHash('md5').update(table).digest()])
  return new Uint8Array(Buffer.concat([table, sum, Buffer.alloc(3072 - table.length - 32, 0xff)]))
}
