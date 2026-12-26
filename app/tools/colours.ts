// Writes src/styles/family.css: every colour that follows the family's, as terracotta has it, in each of the others.
//   node tools/colours.ts
// Run it after a change to one of these colours or to look/family.ts. A unit test compares.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FamilyColour } from '../src/core/index.ts'
import { toned, tones } from '../src/look/family.ts'

export const styles = fileURLToPath(new URL('../src/styles/', import.meta.url))
export const file = join(styles, 'family.css')

// By day only what's coloured on purpose: the clay, the petals, buttons and links, and their tints. Cream and white stay.
export const follows = {
  day: [
    'clay', 'clay-top', 'on-clay', 'rim-low', 'petal-in', 'petal-out', 'fresh-in', 'fresh-out', 'free', 'fed', 'pad-fed', 'soft-key', 'soft-key-ink', 'soft-tint',
    'link', 'chief', 'tab-ground', 'side',
  ],
  // A dim room takes the colour as a whole.
  evening: [
    'clay', 'clay-top', 'rim', 'rim-low', 'petal-in', 'petal-out', 'fresh-in', 'fresh-out', 'free', 'fed', 'pad-fed', 'soft-key', 'soft-key-ink', 'soft-tint',
    'link', 'chief', 'chief-ink', 'tab-ground', 'side', 'notice-link',
    'page', 'plaster', 'plaster-low', 'dome', 'dome-mid', 'dome-low', 'hub', 'hub-low', 'paper', 'cream', 'sheet', 'line', 'receipt',
  ],
} as const

// What the styles say for a time of day, by the names without their dashes
export async function terracotta(time: keyof typeof follows | 'night'): Promise<Map<string, string>> {
  const all = new Map<string, string>()
  for (const name of (await readdir(styles)).filter((one) => one.endsWith('.css') && one !== 'family.css')) {
    const text = (await readFile(join(styles, name), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '')
    for (const [, inside] of text.matchAll(time === 'day' ? /(?:^|})\s*:root\s*{([^{}]*)}/g : new RegExp(`(?:^|})\\s*\\[data-time=${time}\\]\\s*{([^{}]*)}`, 'g')))
      for (const [, one, value] of inside!.matchAll(/--([a-z-]+):\s*([^;]+)/g)) all.set(one!, value!.trim())
  }
  return all
}

const short = (hex: string) => hex.replace(/^#(.)\1(.)\2(.)\3$/, '#$1$2$3')
export async function made(): Promise<string> {
  const blocks: string[] = []
  for (const time of ['day', 'evening'] as const) {
    const now = await terracotta(time)
    for (const colour of Object.keys(tones) as FamilyColour[]) {
      const lines = follows[time].map((name) => {
        const value = now.get(name)
        if (!/^#[0-9a-f]{6}$/.test(value ?? '')) throw new Error(`--${name} has no plain colour for the ${time}`)
        return `--${name}: ${short(toned(value!, colour))};`
      })
      blocks.push(`[data-color=${colour}][data-time=${time}] { ${lines.join(' ')} }\n`)
    }
  }
  return `/* Made by tools/colours.ts from look/family.ts and the terracotta in the other files. Don't edit it here. */\n${blocks.join('')}`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await writeFile(file, await made())
