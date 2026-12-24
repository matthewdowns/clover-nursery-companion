// Smaller scripts and tighter compression than esbuild and zlib give. Both tools are plain JavaScript and WebAssembly, so they come
// with `npm ci` on every system, and the same source gives the same bytes on each.
import { minify } from 'terser'

// Terser finds what esbuild leaves, and does best on what esbuild has made small already.
export async function smaller(code: string, module = true): Promise<string> {
  const { code: less } = await minify(code, { module, ecma: 2020, compress: { passes: 3 }, format: { comments: false } })
  return less!
}

// Zopfli takes its time to find the shortest way to say the same in gzip, which every browser reads. Brotli would be smaller,
// but browsers only take it over HTTPS.
export async function zip(what: string | Uint8Array): Promise<Uint8Array> {
  const { gzip } = await import('@gfx/zopfli') // Only now: once it's here, any error comes with all of its code printed.
  return new Promise((done, fail) => {
    gzip(Buffer.from(what), { numiterations: 15 }, (error, packed) => (error ? fail(error) : done(packed)))
  })
}
