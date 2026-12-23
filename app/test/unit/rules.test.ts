// The rules for words, in docs/v2/app.md under "Words". What the app says is in src/words, and nowhere else.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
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

const never = /\b(should(?!.*\?$)|still hasn.t|missed|overdue|too much|too little|at risk|great job|don.t forget|mommy|daddy|caregiver|oops|submit|are you sure|no data|whilst|nappy|nappies|colou?rful)\b/i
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

// Each area has a folder in screens and a file in styles. Two areas may pick the same word for a class, so a style
// has to name at least one class that only its own area uses. Otherwise it changes pages that it knows nothing of.
test('the styles of one area leave the others alone', () => {
  const users = new Map<string, Set<string>>()
  for (const file of files('.', /\.tsx$/)) {
    const text = readFileSync(file, 'utf8')
    for (const [, where, plain, made = ''] of text.matchAll(/(class|kind)=(?:"([^"]*)"|\{((?:[^{}]|\{[^{}]*\})*)\})/g)) {
      const words = plain ?? [...made.matchAll(/'([^']*)'|`([^`]*)`/g)].map(([, a, b]) => a ?? b!.replace(/\$\{([^}]*)\}/g, (_, inner: string) => [...inner.matchAll(/'([^']*)'/g)].map((one) => one[1]).join(' '))).join(' ')
      for (const name of words.split(/\s+/).map((word) => (where === 'kind' ? `sheet.${word}` : word))) users.set(name, (users.get(name) ?? new Set()).add(file))
    }
  }
  const wrong: string[] = []
  const styles = new Map(readdirSync(join(src, 'screens'), { withFileTypes: true }).flatMap(({ name }) => {
    const file = join(src, 'styles', `${name}.css`)
    return name === 'today' || !existsSync(file) ? [] : [[name, readFileSync(file, 'utf8').replace(/\/\*[^]*?\*\//g, '')] as const]
  }))
  const names = new Map([...styles].map(([area, css]) => [area, new Set([...css.matchAll(/\.([a-z][\w-]*)/g)].map(([, name]) => name!))]))
  for (const [area, css] of styles) {
    // A name that no page gives as it stands is put together somewhere, so it mustn't be in another area's styles either.
    const own = (name: string) => users.has(name)
      ? [...users.get(name)!].every((file) => file.includes(join('screens', area)))
      : [...names].every(([other, theirs]) => other === area || !theirs.has(name.replace('sheet.', '')))
    for (const [, selectors] of css.matchAll(/([^{}]+)\{/g)) {
      if (/^\s*(@|from|to|[\d.]+%)/.test(selectors!)) continue
      for (const one of selectors!.split(/,(?![^()]*\))/)) {
        const classes = [...one.matchAll(/\.(sheet\.)?([a-z][\w-]*)/g)].map(([, sheet = '', name]) => sheet + name)
        if (!classes.some(own)) wrong.push(`${area}.css: ${one.trim()}`)
      }
    }
  }
  assert.deepEqual(wrong, [])
})
