// The app and docs/v2/connect.md tell the same steps, so that whoever starts with one can go on with the other.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { addressOf } from '../../src/core/link.ts'
import { askAt, logAt, readCommand, scriptCommand, stickerCommand } from '../../src/screens/settings/sums.ts'
import { ways } from '../../src/words/settings.ts'
import { alsoText, askWords, forAndroid, forScripts, forShortcuts, forStickers, logWords, nextOne, nextSticker, olderPhones, readsAll, type Step, type Word } from '../../src/words/steps.ts'

const page = readFileSync(new URL('../../../docs/v2/connect.md', import.meta.url), 'utf8')
const key = 'e50d804270f4e7f158b00dd2842b6b55'
const [url, name] = [logAt('clover.local'), 'nursery.local']
const every = ['breast', 'bottle', 'diaper', 'sleep', 'pump', 'bath', 'tummy', 'note', 'care']
const [wet] = logWords(every, 'both') as [Word]
const all = (key: string, one = wet): Step[] => [...forShortcuts(url, key, false, one), ...forShortcuts(url, key, true, one), ...forStickers, ...forAndroid(stickerCommand('clover.local', key), one)]
const asking = (may: string, key = '') => { const [one] = askWords([may], 'Wren') as [Word]; return forShortcuts(askAt('clover.local', one[0]), key, false, one, true) }

test('what stands on a button or gets typed is called the same in the document', () => {
  const said = [...logWords(every, 'both').filter(([, , name]) => name).flatMap((one) => all(key, one)), ...asking('care'), ...asking('room')].map(({ say }) => say)
    .concat(olderPhones, nextOne(true, 'wet'), nextSticker('wet'), alsoText('note'))
  for (const words of said) {
    const parts = words.split('*')
    assert.equal(parts.length % 2, 1, `A star is missing: ${words}`)
    for (const name of parts.filter((_, i) => i % 2)) assert.ok(new RegExp(`[*\`]${name.replace(/[+]/g, '\\+')}[*\`]`).test(page), `connect.md doesn’t have ${name}`)
  }
})

test('the pages say how many steps there are before anyone starts', () => {
  const [iphone, sticker, android] = [forShortcuts(url, key, false, wet).length, forShortcuts(url, key, true, wet).length + forStickers.length, forAndroid('', wet).length]
  for (const says of [ways.siri.does, ways.siri.takes]) assert.match(says, new RegExp(`in ${iphone} steps`))
  assert.match(ways.stickers.does, new RegExp(`in ${sticker} steps`))
  assert.match(ways.stickers.takes, new RegExp(`in ${sticker} steps on an iPhone or ${android} on an Android phone`))
})

test('what gets pasted is in the document, with the key left out', () => {
  for (const { paste } of all('')) if (paste) assert.ok(page.includes(paste), paste)
  assert.ok(all(key).some(({ paste }) => paste === key) && !all('').some(({ paste }) => paste === '' || paste?.includes(key)))
})

test('a command holds the key and what Clover takes', () => {
  for (const [{ paste }] of [forScripts(scriptCommand(name, key, 'wet'), ''), forScripts(scriptCommand(name, key, 'note'), ''), forAndroid(stickerCommand(name, key), wet)] as [Step][]) {
    const [, url, sent, body] = /^curl (\S+) -H "Authorization: (\S+)" -d '(.*)'$/.exec(paste!)!
    assert.deepEqual([url, sent], ['http://nursery.local/api/v2/log', key])
    assert.ok('what' in JSON.parse(body!))
  }
})

test('every word that a key may send is in the document’s table, and no other', () => {
  const words = (may: string[], feeds: Parameters<typeof logWords>[1] = 'both') => logWords(may, feeds).map(([word]) => word)
  assert.deepEqual(words(['diaper']), ['wet', 'dirty', 'both'])
  assert.deepEqual(words(['medicine', 'temperature', 'solids', 'custom', 'care']), []) // Clover has no word for these.
  for (const [word] of [...logWords(every, 'both'), ...askWords(['care', 'room'], 'Wren')]) assert.ok(page.includes(`\`${word}\``), word)
  // A bottle at each touch isn't "starts or ends a feed".
  assert.deepEqual([words(['bottle', 'care'], 'bottle'), words(['tube', 'bottle'], 'tube'), words(['breast'])], [['bottle'], ['bottle', 'feed'], ['feed', 'left', 'right', 'stop']])
  assert.match(logWords(['tube'], 'tube')[0]![1], /^logs a tube feed/)
})

test('the steps try what the key may do, and a key that only reads asks', () => {
  for (const [may, tries] of [['bath', /logs a bath\.$/], ['sleep', /starts or ends sleep\.$/]] as const) {
    const [one] = logWords([may], 'both') as [Word]
    const steps = all(key, one)
    assert.ok(steps.some(({ say }) => tries.test(say)) && !steps.some(({ say, paste = '' }) => /wet/i.test(say + paste)))
  }
  assert.equal(asking('care', key)[1]!.paste, 'http://clover.local/api/v2/say?about=feed')
  assert.ok(!asking('care').some(({ say }) => /POST|JSON/.test(say)))
  assert.ok(page.includes(readCommand('clover.local', '')))
  assert.match(forScripts('', readsAll)[0]!.say, /This gets what the key can read:$/)
})

test('another phone finds Clover by the name that worked here', () => {
  const at = (host: string) => addressOf({ host, hostname: host.split(':')[0]! })
  assert.deepEqual(['clover.local', 'nursery.local', 'clover.local:8080', '192.168.1.50', 'localhost:8080', ''].map(at),
    ['clover.local', 'nursery.local', 'clover.local:8080', 'clover.local', 'clover.local', 'clover.local'])
})
