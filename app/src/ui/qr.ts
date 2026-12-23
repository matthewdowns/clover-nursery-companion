// A QR code: text as bytes, at the lowest error level, up to version 5 (106 characters). One mask does for every
// code, since scanners read all eight. The setup page has the same one: firmware/setup-page/setup.js.
type Grid = (boolean | null)[][]

export function qr(text: string): Grid {
  const bytes = [...new TextEncoder().encode(text)]
  const room = [19, 34, 55, 80, 108]
  const version = room.findIndex((most) => bytes.length + 2 <= most) + 1
  const [extra, most] = [[7, 10, 15, 20, 26][version - 1]!, room[version - 1]!]
  // The mode, the length, the text, and an end, all four bits out of step with the bytes
  const data = [0x40 | bytes.length >> 4]
  bytes.forEach((byte, i) => data.push(((i ? bytes[i - 1]! : bytes.length) << 4 | byte >> 4) & 255))
  data.push(bytes.at(-1)! << 4 & 255)
  for (let pad = 0xec; data.length < most; pad ^= 0xec ^ 0x11) data.push(pad)

  const times = (a: number, b: number) => {
    let out = 0
    for (; b; b >>= 1, a = a << 1 ^ (a > 127 ? 0x11d : 0)) if (b & 1) out ^= a
    return out
  }
  let divisor = [1]
  for (let i = 0, root = 1; i < extra; i++, root = times(root, 2)) {
    divisor = [...divisor, 0].map((value, at) => value ^ (at ? times(divisor[at - 1]!, root) : 0))
  }
  const rest = [...data, ...Array<number>(extra).fill(0)]
  for (let i = 0; i < most; i++) {
    const lead = rest[i]!
    divisor.forEach((value, at) => { rest[i + at]! ^= times(value, lead) })
  }
  const words = [...data, ...rest.slice(most)]

  const size = 17 + 4 * version
  const grid: Grid = Array.from({ length: size }, () => Array<boolean | null>(size).fill(null))
  const corner = (row: number, column: number) => {
    for (let y = -1; y < 8; y++) {
      for (let x = -1; x < 8; x++) {
        const ring = Math.max(Math.abs(y - 3), Math.abs(x - 3))
        if (grid[row + y]?.[column + x] !== undefined) grid[row + y]![column + x] = ring < 2 || ring === 3
      }
    }
  }
  corner(0, 0)
  corner(0, size - 7)
  corner(size - 7, 0)
  if (version > 1) {
    for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) grid[size - 7 + y]![size - 7 + x] = Math.max(Math.abs(y), Math.abs(x)) !== 1
  }
  for (let i = 8; i < size - 8; i++) grid[6]![i] = grid[i]![6] = i % 2 === 0
  // The format: level L and mask 0, twice
  const format = 0b111011111000100
  for (let i = 0; i < 15; i++) {
    const on = (format >> i & 1) === 1
    grid[i < 6 ? i : i < 8 ? i + 1 : size - 15 + i]![8] = on
    grid[8]![i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i] = on
  }
  grid[size - 8]![8] = true

  let bit = 0
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--
    for (let step = 0; step < size; step++) {
      const y = (right + 1 & 2) === 0 ? size - 1 - step : step
      for (const x of [right, right - 1]) {
        if (grid[y]![x] !== null) continue
        const on = bit < words.length * 8 && (words[bit >> 3]! >> 7 - (bit & 7) & 1) === 1
        bit++
        grid[y]![x] = on !== ((y + x) % 2 === 0)
      }
    }
  }
  return grid
}

// Its dark modules as one path, with the four modules of room around it that phones need to read it
export function drawn(text: string) {
  const grid = qr(text)
  return { size: grid.length + 8, d: grid.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('') }
}
