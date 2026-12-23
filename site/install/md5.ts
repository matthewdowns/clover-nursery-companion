// MD5, which is how the chip says what it has written. It guards against a bad cable, and nobody's secrets.
const turns = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
const adds = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32))

export function md5(bytes: Uint8Array) {
  const padded = new Uint8Array((bytes.length + 72 >> 6) * 64)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, bytes.length * 8, true)
  view.setUint32(padded.length - 4, bytes.length / 2 ** 29, true)
  const sum = Int32Array.of(0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476)
  const words = new Int32Array(16)
  for (let at = 0; at < padded.length; at += 64) {
    for (let i = 0; i < 16; i++) words[i] = view.getInt32(at + i * 4, true)
    let [a, b, c, d] = sum as unknown as [number, number, number, number]
    for (let i = 0; i < 64; i++) {
      const round = i >> 4
      const mixed = round === 0 ? b & c | ~b & d : round === 1 ? b & d | c & ~d : round === 2 ? b ^ c ^ d : c ^ (b | ~d)
      const word = words[(round === 0 ? i : round === 1 ? 5 * i + 1 : round === 2 ? 3 * i + 5 : 7 * i) & 15]!
      const value = a + mixed + adds[i]! + word | 0
      const by = turns[round * 4 + (i & 3)]!
      ;[a, d, c, b] = [d, c, b, b + (value << by | value >>> 32 - by) | 0]
    }
    sum[0]! += a
    sum[1]! += b
    sum[2]! += c
    sum[3]! += d
  }
  return Array.from(new Uint8Array(sum.buffer), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
