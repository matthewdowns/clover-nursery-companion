// Builds, watches, and serves app/dist beside a real API: `npm run dev [port] [address of a Clover]`.
// Start one with `python3 tools/v2.py sim --web 8080`. This server is only for a computer at home.
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { dist, watch } from './bundle.ts'

const port = Number(process.argv[2] ?? 8090)
const clover = new URL(process.argv[3] ?? 'http://127.0.0.1:8080')
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

await watch()
createServer((from, to) => {
  const path = new URL(from.url ?? '/', 'http://x').pathname
  if (path.startsWith('/api/')) {
    const headers = { ...from.headers, host: clover.host }
    if (headers.origin) headers.origin = clover.origin
    const passed = request(new URL(from.url!, clover), { method: from.method, headers }, (reply) => {
      to.writeHead(reply.statusCode ?? 502, reply.headers)
      reply.pipe(to)
    })
    passed.on('error', () => to.destroy())
    to.on('close', () => passed.destroy())
    from.pipe(passed)
    return
  }
  const file = join(dist, normalize(path === '/' ? '/index.html' : path))
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
    to.writeHead(404).end()
    return
  }
  // The same policy as the firmware's, so nothing works here that wouldn't there.
  const within = extname(file) === '.html' ? [...readFileSync(file, 'utf8').matchAll(/<script(?: type="importmap")?>(.*?)<\/script>/gs)] : []
  const named = within.length ? `; script-src 'self' ${within.map(([, script]) => `'sha256-${createHash('sha256').update(script!).digest('base64')}'`).join(' ')}` : ''
  to.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" + named,
  })
  createReadStream(file).pipe(to)
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}, with the Clover at ${clover.origin}`))
