// The folder that `run.ts` built, as GitHub Pages would serve it
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const scratch = fileURLToPath(new URL('../../build/site-test/', import.meta.url))
const kinds: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }

export async function serve() {
  const server = createServer(async (ask, answer) => {
    const path = new URL(ask.url!, 'http://localhost').pathname.replace(/\/$/, '/index.html')
    const data = await readFile(join(scratch, 'site', path)).catch(() => undefined)
    answer.writeHead(data ? 200 : 404, { 'Content-Type': kinds[extname(path)] ?? 'application/octet-stream' }).end(data)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return { address: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, stop: () => server.close() }
}

// Nobody else hears that a page is open.
export const elsewhere = (url: string) => !/^(http:\/\/127\.0\.0\.1:|data:|blob:)/.test(url)
