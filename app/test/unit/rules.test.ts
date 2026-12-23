// The rules for words, in docs/v2/app.md under "Words". What the app says is in src/words, and nowhere else.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { test } from 'node:test'

const src = join(import.meta.dirname, '../../src')
const files = (folder: string, end: RegExp) =>
  readdirSync(join(src, folder), { recursive: true, withFileTypes: true }).filter((one) => one.isFile() && end.test(one.name)).map((one) => join(one.parentPath, one.name))
const code = (file: string) => readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`])\/\/ .*$/gm, '$1').replace(/^import .*$/gm, '')
const name = (file: string) => relative(src, file)

// What stands between quotes, except for what only the code reads
const said = (file: string) =>
  [...code(file).matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|"((?:[^"\\\n]|\\.)*)"/g)]
    .map(([, a, b, c]) => a ?? b ?? c ?? '').filter((text) => /[A-Z]|\s/.test(text.replace(/\$\{[^}]*\}/g, '')))

const never = /\b(should|still hasn.t|missed|overdue|too much|too little|at risk|great job|don.t forget|mommy|daddy|caregiver|oops|submit|are you sure|no data|whilst|nappy|nappies|colou?rful)\b/i
const british = /\b(colours?|favourites?|centimetres?|litres?|metres?|organis\w+|recognis\w+|grey|diarrhoea|paediatric\w*)\b/i

// Health texts keep to what their sources say, in the words of their country.
const sourced = 'words/health.ts'

test('no exclamation marks, and none of the words that judge', () => {
  for (const file of files('words', /\.ts$/)) {
    for (const text of said(file)) {
      const plain = text.replace(/\$\{[^}]*\}/g, '')
      assert.doesNotMatch(plain, /!/, `${name(file)}: ${text}`)
      if (name(file) === sourced) continue
      assert.doesNotMatch(plain, never, `${name(file)}: ${text}`)
      assert.doesNotMatch(plain, british, `${name(file)}: ${text}`)
    }
  }
})

test('apostrophes and quotation marks are the curved ones, and there are no long dashes', () => {
  for (const file of files('words', /\.ts$/)) {
    for (const text of said(file)) {
      const plain = text.replace(/\$\{[^}]*\}/g, '')
      assert.doesNotMatch(plain, /\w'\w|\w\\'\w|(^|\s)"\w/, `${name(file)}: ${text}`)
      assert.doesNotMatch(plain, /—/, `${name(file)}: ${text}`)
    }
  }
})

test('screens take their words from src/words', () => {
  for (const file of [...files('screens', /\.tsx$/), ...files('ui', /\.tsx$/)]) {
    if (/soon\.tsx/.test(file + readFileSync(file, 'utf8'))) continue // It only holds the place of a screen.
    const inside = [...code(file).matchAll(/>\s*([A-Z][a-z’]+[^<>{}=;()]*)<\/|\b(?:aria-label|title|label|placeholder|alt)="([A-Z][^"]*)"/g)].map(([, a, b]) => (a ?? b)!.trim())
    assert.deepEqual(inside.filter((one) => one !== 'Clover'), [], name(file))
  }
})
