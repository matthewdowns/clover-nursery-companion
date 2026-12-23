// Months of a family's log, and then their Clover is started over, or breaks. Every way from there to "it's all back".
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { familyAt, homeOf } from '../../demo/family.ts'
import { childOf, personOf, type Entry, type NewEntry } from '../../src/core/index.ts'
import type { Api } from '../../src/core/api.ts'
import { Crc } from '../../src/core/backup.ts'
import { until } from '../page.ts'
import { Board } from '../sim/board.ts'
import { apiOf, family, home, log, minute, sees, settled, tap, tellTime, words } from './family.ts'
import { check, type Kit } from './phone.ts'

type Handset = Awaited<ReturnType<Kit['phone']>>

// A picture that every browser opens
const picture = { name: 'IMG_1.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAEklEQVR4nGP4z8AARwzEcQCukw/x0F8jngAAAABJRU5ErkJggg==', 'base64') }

async function everything(api: Api): Promise<Entry[]> {
  const all: Entry[] = []
  for (let next = 0, more = true; more; ) {
    const page = await api.changes(next)
    all.push(...page.entries)
    ;({ next, more } = page)
  }
  return all.filter((one) => !one.removed)
}

// What a family would miss: everybody with their name and flower, the child, and every entry with whose it is. The numbers
// that Clover gives people don't matter, and neither does which phone it was.
async function book(api: Api): Promise<string[]> {
  const all = await everything(api)
  const people = new Map(all.flatMap((one) => (one.kind === 'person' ? [[one.d.number, personOf(one)] as const] : [])))
  return all.map((one) => {
    if (one.kind === 'person') return `person ${personOf(one).name}, ${personOf(one).colour}, ${personOf(one).shape}`
    if (one.kind === 'child') return `child ${childOf(one).name}, ${childOf(one).born}`
    if (one.kind === 'family' || one.kind === 'units') return `${one.kind} ${JSON.stringify(one.d)}`
    return `${one.kind} ${one.at} by ${people.get(one.by)?.name}: ${JSON.stringify(one.d)}`
  }).sort()
}

// The backup that Clover would make of these
function fileOf(versions: readonly Entry[]) {
  const crc = new Crc()
  const text = [{ format: 'clover-backup', version: 1, storeId: 'b000000000000001', date: versions.at(-1)!.at }, ...versions].map((one) => `${JSON.stringify(one)}\n`).join('')
  crc.add(new TextEncoder().encode(text))
  return Buffer.from(`${text}${JSON.stringify({ count: versions.length, crc32: crc.hex })}\n`)
}

const choose = (one: Handset, buffer: Buffer, name = 'clover-2026-12-22.jsonl') => one.page.locator('input[type=file]').first().setInputFiles({ name, mimeType: '', buffer })
const goTo = (one: Handset, sheet: string) => one.page.evaluate((to) => { location.hash = `#/${to}` }, sheet)

async function download(one: Handset, button: string | RegExp) {
  const [file] = await Promise.all([one.page.waitForEvent('download'), tap(one, button)])
  return { name: file.suggestedFilename(), buffer: await readFile(await file.path()) }
}

async function takePhoto(one: Handset, under: string) {
  await goTo(one, 'photo')
  await one.page.locator('input[type=file]').first().setInputFiles(picture)
  await one.page.getByPlaceholder('A few words, if you like').fill(under)
  await tap(one, 'Keep it')
  await sees(one, /Remove/)
  await goTo(one, '')
}
const itsPhoto = (one: Handset, under: string) => one.page.locator('.photo img').and(one.page.getByAltText(under))

async function hold(one: Handset, name: string) {
  await one.page.getByRole('button', { name }).hover() // Once it stands still
  await one.page.mouse.down()
  await one.page.waitForTimeout(2300)
  await one.page.mouse.up()
}

async function letIn(robin: Handset, name: string) {
  await sees(robin, new RegExp(`${name} would like to join`))
  await tap(robin, 'Look')
  await tap(robin, `Let ${name} in`)
}

check('started over by mistake: the file brings everything back, and the other phone goes on', async (kit) => {
  const { robin, ash, api, ashApi } = await family(kit, 'hills', { disk: true })
  await log(api, { kind: 'letter', d: { text: 'For the day you can read this.' } } as NewEntry)
  await takePhoto(robin, 'First bath')
  await takePhoto(ash, 'Asleep on Ash')
  await settled(robin, ash)
  const before = await book(api)
  for (const what of ['person Robin, marigold, round', 'person Ash, peony, pointed', 'child Wren, 2026-10-05']) assert.ok(before.includes(what), what)

  await goTo(robin, 'startover')
  await sees(robin, /This erases everything on Clover/)
  const file = await download(robin, 'Download everything first')
  const photos = await download(robin, /photo/)
  await tap(ash, 'Wet') // After the file was made
  await sees(robin, /Diaper Just now/)
  const later = (await book(api)).filter((one) => !before.includes(one))
  assert.equal(later.length, 1)
  await tap(robin, 'Go on')
  await sees(robin, /Nothing is erased yet/)
  await hold(robin, 'Hold to erase everything')
  await sees(robin, /Clover is empty\./, 30_000)
  await until(async () => (await book(api)).length > 0, 'it knows who began again')
  assert.deepEqual(await book(api), ['person Robin, marigold, round'])

  // The other phone says what happened, and keeps what it has until somebody there says otherwise.
  await sees(ash, /Clover was started over\. A parent erased everything on it\. This phone still has 6 entries\./, 30_000)

  await tap(robin, 'Put entries back from a file')
  await choose(robin, file.buffer, file.name)
  await sees(robin, /This file adds 5 entries\./)
  assert.deepEqual(await book(api), ['person Robin, marigold, round']) // Nothing goes before somebody says so.
  await tap(robin, 'Add them')
  await sees(robin, /5 entries are back\./)
  assert.deepEqual(await book(api), before)

  // Photos were never on Clover, so Robin's come from the other file.
  await sees(robin, /1 photo of yours isn’t on this phone/)
  await choose(robin, photos.buffer, photos.name)
  await sees(robin, /1 photo added to this phone/)
  await tap(robin, 'Done')
  await sees(robin, /Wren.*Fed 2 h 1\d min ago/)

  // Ash asks once, is who they were, and nothing on their phone is lost: neither the photo nor what the file didn't have.
  await tap(ash, 'Join again')
  await sees(ash, /Who’s there/)
  assert.equal(await ash.page.getByRole('textbox').inputValue(), 'Ash')
  await tap(ash, 'Ask to join')
  await letIn(robin, 'Ash')
  await sees(ash, /This phone adds 1 entry\./)
  await tap(ash, 'Add them')
  await sees(ash, /1 entry is back\./)
  await tap(ash, 'Done')
  await sees(ash, /Wren.*Fed 2 h 1\d min ago.*Diaper \d+ min ago|Diaper Just now/)
  assert.deepEqual(await book(ashApi), [...before, ...later].sort())
  const [first, second] = (await everything(ashApi)).filter((one) => one.kind === 'photo').sort((a, b) => a.by! - b.by!)
  for (const [one, photo, under] of [[robin, first, 'First bath'], [ash, second, 'Asleep on Ash']] as const) {
    await goTo(one, `photo/${photo!.id}`)
    await itsPhoto(one, under).waitFor()
  }
  robin.wrong.splice(0, Infinity, ...robin.wrong.filter((one) => !/^50\d /.test(one))) // While it was erasing
  ash.wrong.splice(0, Infinity, ...ash.wrong.filter((one) => !/^(401|50\d) /.test(one)))
})

check('another Clover: the file on its first page, and then the other phone with what it has', async (kit) => {
  const { robin, ash, api } = await family(kit)
  await log(api, { kind: 'letter', d: { text: 'For the day you can read this.' } } as NewEntry, { kind: 'photo', d: { file: '00000000000000aa-4x3', text: 'First bath' } } as NewEntry)
  await settled(robin, ash)
  const before = await book(api)
  await goTo(robin, 'data')
  const file = await download(robin, 'Download everything')
  await kit.board.kill()

  const next = await Board.start()
  try {
    await tellTime(next)
    // Ash has a new phone too. They're number 1 here, since they're the first.
    const jo = await kit.phone()
    jo.moveTo(next)
    await jo.page.goto(`${home}#join=${await next.code()}`)
    await sees(jo, /Who’s this phone/)
    const newApi = apiOf(jo.page)
    await tap(jo, 'We had a Clover before')

    // What isn't a whole file says so, in words that help, and adds nothing.
    await choose(jo, Buffer.from('%PDF-1.7 Leaflet'), 'Leaflet.pdf')
    await sees(jo, /That file can’t be put back\. The name of the right one begins with “clover-” and ends with “\.jsonl”\./)
    await choose(jo, file.buffer.subarray(0, Math.floor(file.buffer.length * 0.7)), file.name)
    await sees(jo, /Which of these is you\?/)
    await tap(jo, 'Ash')
    await sees(jo, /The end of this file is missing\. What can be read adds \d entr(y|ies)\. If you have a whole one, choose that\./)
    assert.deepEqual(await everything(newApi), [])

    await choose(jo, file.buffer, file.name)
    await sees(jo, /Which of these is you\? The names are from the file\. Robin Ash None of these/)
    await tap(jo, 'Ash')
    await sees(jo, /This file adds 4 entries\./)
    await tap(jo, 'Add them')
    await sees(jo, /4 entries are back\./)
    await tap(jo, 'Done')
    // It asks for what's still missing: how the day looks on this phone. No name, and no birth date.
    await sees(jo, /2 of 2 .*How should your day look/)
    await jo.page.waitForTimeout(450)
    await tap(jo, /^Use /)
    await sees(jo, /Wren/)
    assert.deepEqual(await book(newApi), before)
    const { you } = await newApi.hello()
    assert.equal((await everything(newApi)).flatMap((one) => (one.kind === 'person' ? [personOf(one)] : [])).find(({ number }) => number === you!.person)?.name, 'Ash')
    assert.ok((await newApi.settings()).zone.name) // Nobody was asked where this is, and yet its days don't begin in Greenwich.

    // Robin's phone still has the old Clover's log.
    robin.moveTo(next)
    await robin.page.reload()
    await sees(robin, /This is a different Clover\. This phone still has 4 entries\./)
    await tap(robin, 'Put your entries back')
    await sees(robin, /Who’s there/)
    await tap(robin, 'Back')
    await sees(robin, /This is a different Clover/)
    await tap(robin, 'Put your entries back')
    await robin.page.getByRole('textbox').fill('Robin')
    await tap(robin, 'Ask to join')
    await letIn(jo, 'Robin')
    await sees(robin, /Every entry on this phone is on Clover already\./)
    await tap(robin, 'Go on')
    await sees(robin, /4 stayed as they were|Every/)
    await tap(robin, 'Done')
    await sees(robin, /Wren/)
    assert.deepEqual(await book(newApi), before)
    for (const one of [robin, ash]) one.wrong.splice(0, Infinity, ...one.wrong.filter((it) => !/^(401|50\d) /.test(it)))
  } finally {
    await next.kill()
  }
})

check('twins: the app is closed on the way, Clover goes away for a while, and the file is chosen twice', async (kit) => {
  await tellTime(kit.board)
  const robin = await kit.phone({ disk: true })
  await robin.page.goto(`${home}#join=${await kit.board.code()}`)
  await sees(robin, /Who’s this phone/)
  const { utc } = await apiOf(robin.page).hello()
  const { versions } = familyAt('twins', utc! - 5 * minute, homeOf('twins'), 14)
  const file = fileOf(versions)
  await tap(robin, 'We had a Clover before')
  await choose(robin, file)
  await sees(robin, /Which of these is you/)
  await tap(robin, 'Robin')
  await sees(robin, /This file adds \d+ entries\..*Wren, Lark, Ash and Jo are new here\./)
  const [, n] = /adds (\d+) entries/.exec(await words(robin))!
  await tap(robin, 'Add them')

  const back = async () => Number(new RegExp(`(\\d+) of ${n} entries are back`).exec(await words(robin))?.[1] ?? 0)
  await until(async () => (await back()) > 0, 'some are back')
  robin.away(true)
  await sees(robin, /Clover is out of reach\. This goes on when it’s back\./, 30_000)
  const then = await back()
  assert.ok(then < Number(n))
  robin.away(false)
  await until(async () => (await back()) > then, 'it goes on', 30_000)

  await robin.reopen()
  await sees(robin, /How should your day look/)
  await robin.page.waitForTimeout(450)
  await tap(robin, /^Use /)
  await sees(robin, /Entries are still coming back\./)
  await tap(robin, 'Look')
  await sees(robin, new RegExp(`(?<! of )${n} entries are back\\.`), 60_000)
  await tap(robin, 'Done')
  await sees(robin, /Wren fed .* ago.*Lark fed|Lark fed .* ago.*Wren/)
  const there = await everything(apiOf(robin.page))
  const latest = [...new Map(versions.map((one) => [one.id, one])).values()].filter((one) => !one.removed)
  assert.deepEqual(there.map(({ id }) => id).sort(), latest.map(({ id }) => id).sort())

  await robin.page.locator('dialog').waitFor({ state: 'detached' })
  await goTo(robin, 'restore')
  await choose(robin, file)
  await sees(robin, /Every entry in this file is on Clover already\./)
  await tap(robin, 'Done')
  robin.wrong.splice(0, Infinity, ...robin.wrong.filter((one) => !/^50\d /.test(one)))
})
