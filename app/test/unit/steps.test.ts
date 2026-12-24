// The app and docs/v2/connect.md tell the same steps, so that whoever starts with one can go on with the other.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { addressOf } from '../../src/core/link.ts'
import { logAt, scriptCommand, stickerCommand } from '../../src/screens/settings/sums.ts'
import { ways } from '../../src/words/settings.ts'
import { forAndroid, forScripts, forShortcuts, forStickers, nextOne, nextSticker, olderPhones, others, type Step } from '../../src/words/steps.ts'

const page = readFileSync(new URL('../../../docs/v2/connect.md', import.meta.url), 'utf8')
const key = 'e50d804270f4e7f158b00dd2842b6b55'
const [url, name] = [logAt('clover.local'), 'nursery.local']
const all = (key: string): Step[] => [...forShortcuts(url, key, false), ...forShortcuts(url, key, true), ...forStickers, ...forAndroid(stickerCommand('clover.local', key))]
const every = ['breast', 'bottle', 'diaper', 'sleep', 'pump', 'bath', 'tummy', 'care']

test('what stands on a button or gets typed is called the same in the document', () => {
  const said = [...all(key).map(({ say }) => say), olderPhones, nextOne(true), nextSticker]
  for (const words of said) {
    const parts = words.split('*')
    assert.equal(parts.length % 2, 1, `A star is missing: ${words}`)
    for (const name of parts.filter((_, i) => i % 2)) assert.ok(new RegExp(`[*\`]${name.replace(/[+]/g, '\\+')}[*\`]`).test(page), `connect.md doesn’t have ${name}`)
  }
})

test('the pages say how many steps there are before anyone starts', () => {
  const [iphone, sticker, android] = [forShortcuts(url, key, false).length, forShortcuts(url, key, true).length + forStickers.length, forAndroid('').length]
  for (const says of [ways.siri.does, ways.siri.takes]) assert.match(says, new RegExp(`in ${iphone} steps`))
  assert.match(ways.stickers.does, new RegExp(`in ${sticker} steps`))
  assert.match(ways.stickers.takes, new RegExp(`in ${sticker} steps on an iPhone or ${android} on an Android phone`))
})

test('what gets pasted is in the document, with the key left out', () => {
  for (const { paste } of all('')) if (paste) assert.ok(page.includes(paste), paste)
  assert.ok(all(key).some(({ paste }) => paste === key) && !all('').some(({ paste }) => paste === '' || paste?.includes(key)))
})

test('a command holds the key and what Clover takes', () => {
  for (const [{ paste }] of [forScripts(scriptCommand(name, key)), forAndroid(stickerCommand(name, key))] as [Step][]) {
    const [, url, sent, body] = /^curl (\S+) -H "Authorization: (\S+)" -d '(.*)'$/.exec(paste!)!
    assert.deepEqual([url, sent], ['http://nursery.local/api/v2/log', key])
    assert.ok('what' in JSON.parse(body!))
  }
})

test('every word that a key may send is in the document’s table, and no other', () => {
  assert.deepEqual(others(['diaper']).map(([word]) => word), ['dirty', 'both'])
  assert.deepEqual(others(['bottle', 'care']).map(([word]) => word), ['feed', 'bottle'])
  for (const [word] of others(every)) assert.ok(page.includes(`\`${word}\``), word)
})

test('another phone finds Clover by the name that worked here', () => {
  const at = (host: string) => addressOf({ host, hostname: host.split(':')[0]! })
  assert.deepEqual(['clover.local', 'nursery.local', 'clover.local:8080', '192.168.1.50', 'localhost:8080', ''].map(at),
    ['clover.local', 'nursery.local', 'clover.local:8080', 'clover.local', 'clover.local', 'clover.local'])
})
