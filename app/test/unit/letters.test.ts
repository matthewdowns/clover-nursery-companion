// Letters with accents are in a font file of their own, which a phone only asks for if a name has some. So the app's own words
// can't have any, or every phone would load both.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

test('no word of the app takes the font for accents', () => {
  const source = fileURLToPath(new URL('../../src/', import.meta.url))
  const css = readFileSync(`${source}styles/fonts.css`, 'utf8')
  const spans = /-accents\.woff2.*unicode-range: ([^;]+);/.exec(css)![1]!.split(', ').map((one) => one.slice(2).split('-').map((end) => parseInt(end, 16)) as [number, number])
  const accented = (letter: string) => spans.some(([from, to]) => letter.codePointAt(0)! >= from && letter.codePointAt(0)! <= to)
  assert.ok(accented('é') && accented('ọ') && !accented('e') && !accented('½'))
  for (const file of readdirSync(source, { recursive: true, encoding: 'utf8' }).filter((one) => /\.(tsx?|html)$/.test(one))) {
    const words = readFileSync(source + file, 'utf8').replace(/(^|\s)\/\/.*$/gm, '').replace(/\\u([0-9a-f]{4})/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    assert.deepEqual([...words].filter(accented), [], file)
  }
})
