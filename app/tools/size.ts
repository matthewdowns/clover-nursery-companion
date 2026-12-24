// Checks the built app against the sizes in docs/v2/app.md: the compressed files, which are what tools/v2.py takes.
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { dist } from './bundle.ts'

// In KB. What a phone downloads on its first visit, without the font of its look
const limits = { 'First load': [120, 130], 'All of a parent’s phone': [325, 345], 'All of a helper’s phone': [235, 250], 'Everything Clover keeps': [455, 480] } as const
const parts: Record<string, readonly (keyof typeof limits)[]> = {
  everyone: ['All of a parent’s phone', 'All of a helper’s phone'], rest: ['All of a parent’s phone'], helper: ['All of a helper’s phone'],
}
const fonts = { Hills: 'instrument-serif', Bloom: 'nunito', Blocks: 'bricolage-grotesque' }

const html = await readFile(join(dist, 'index.html'), 'utf8')
const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`
const sizes: Record<string, number> = {}
const sums = new Map<keyof typeof limits, number>()
for (const file of await readdir(dist, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name.endsWith('.gz')) continue
  const path = join(file.parentPath, file.name)
  const { size } = await stat(`${path}.gz`)
  const name = path.slice(dist.length).replaceAll('\\', '/')
  const part = file.name.replace(/-[^-]+$/, '')
  // Icons and the manifest are fetched when somebody puts Clover on their Home Screen.
  const early = name === '/index.html' || (new RegExp(` (src|href)="${name}"`).test(html) && !/icon|manifest/.test(name))
  sizes[part] = size
  const to = early ? (['First load', ...parts.everyone!] as const) : /\.(js|css)$/.test(name) ? parts[part] ?? [] : []
  for (const sum of [...to, 'Everything Clover keeps'] as const) sums.set(sum, (sums.get(sum) ?? 0) + size)
  console.log(`${String(size).padStart(8)}  ${name}${early ? '  (first load)' : ''}`)
}

for (const [name, [goal, most]] of Object.entries(limits)) {
  const bytes = sums.get(name as keyof typeof limits)!
  const over = bytes > most * 1024
  if (over) process.exitCode = 1
  console.log(`${name}: ${kb(bytes)}. Goal ${goal}, limit ${most}. ${over ? 'TOO BIG' : bytes > goal * 1024 ? 'over the goal' : 'ok'}`)
}
// An iPhone has a font for Bloom already, and loads none. A name such as Zoë takes a second file.
const extra = Object.entries(fonts).map(([look, font]) => `${look} ${kb(sizes[font]!)}, and ${kb(sizes[`${font}-accents`]!)} for accents`)
console.log(`A first visit also loads its look's font: ${extra.join('; ')}.`)
