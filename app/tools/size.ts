// Checks the built app against the sizes in docs/v2/app.md. Compressed as tools/v2.py does it.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { dist } from './bundle.ts'

const goal = { first: 160, all: 300 }
const most = { first: 250, all: 400 }

const html = await readFile(join(dist, 'index.html'), 'utf8')
let first = 0
let all = 0
for (const file of await readdir(dist, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name.endsWith('.map')) continue
  const path = join(file.parentPath, file.name)
  const size = gzipSync(await readFile(path), { level: 9 }).length
  const name = path.slice(dist.length).replaceAll('\\', '/')
  const early = name === '/index.html' || html.includes(`"${name}"`)
  all += size
  if (early) first += size
  console.log(`${String(size).padStart(8)}  ${name}${early ? '  (first load)' : ''}`)
}

let bad = false
for (const [name, bytes, part] of [['First load', first, 'first'], ['Everything', all, 'all']] as const) {
  const over = bytes > most[part] * 1024
  bad ||= over
  const word = over ? 'TOO BIG' : bytes > goal[part] * 1024 ? 'over the goal' : 'ok'
  console.log(`${name}: ${(bytes / 1024).toFixed(1)} KB. Goal ${goal[part]}, limit ${most[part]}. ${word}`)
}
if (bad) process.exitCode = 1
