// Months of a family's log, and then their Clover is started over, or breaks. Every way from there to "it's all back".
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { familyAt, homeOf } from '../../demo/family.ts'
import { childOf, personOf, type Entry, type NewEntry } from '../../src/core/index.ts'
import { Api } from '../../src/core/api.ts'
import { Crc } from '../../src/core/backup.ts'
import { newId } from '../../src/core/id.ts'
import { until } from '../page.ts'
import { Board } from '../sim/board.ts'
import { apiOf, family, home, log, minute, sees, settled, tap, tellTime, words } from './family.ts'
import { check, type Kit } from './phone.ts'

type Handset = Awaited<ReturnType<Kit['phone']>>

// A picture that every browser opens
const picture = { name: 'IMG_1.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAEElEQVR42mN4UGULRww4OQB74BMVuE1lpAAAAABJRU5ErkJggg==', 'base64') }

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

// A question that just came is deaf, so that two quick taps answer one.
const moment = (one: Handset) => one.page.waitForTimeout(450)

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
  const button = one.page.getByRole('button', { name })
  await button.hover() // Once it stands still
  await one.page.mouse.down()
  await button.waitFor({ state: 'detached' })
  await one.page.mouse.up()
}

async function erase(one: Handset) {
  await goTo(one, 'startover')
  await tap(one, 'Go on without a download')
  await tap(one, 'I can’t hold a button')
  await one.page.waitForTimeout(900) // Until then it's deaf, so that two quick taps erase nothing.
  await tap(one, 'Erase everything')
  await sees(one, /Clover is empty\./, 30_000)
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
  await sees(robin, /(?<! of )5 entries are back\./)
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
  await sees(ash, /(?<! of )1 entry is back\./)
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

check('started over without a file: what the other phone still has brings it back', async (kit) => {
  const { robin, ash, api, ashApi } = await family(kit)
  await log(api, { kind: 'letter', d: { text: 'For the day you can read this.' } } as NewEntry)
  await settled(robin, ash)
  const before = await book(api)
  await erase(robin)
  // Whoever looks around first gets back to where it says what to do.
  await tap(robin, 'Set it up again')
  await sees(robin, /Who is Clover for\?/)
  await moment(robin)
  await tap(robin, 'Back')
  await sees(robin, /Clover is empty\..*so do the copies on other phones/)

  await sees(ash, /This phone still has 3 entries\. If that was a mistake, join again and put back what’s missing\./, 30_000)
  await tap(ash, 'Join again')
  await tap(ash, 'Ask to join')
  await tap(robin, 'Let Ash in')
  await tap(robin, /^Another parent/)
  await sees(ash, /This phone adds 3 entries\./)
  assert.deepEqual((await book(api)).map((one) => one.split(',')[0]), ['person Ash', 'person Robin']) // Nothing goes before somebody says so.
  await tap(ash, 'Add them')
  await sees(ash, /(?<! of )3 entries are back\./)
  await sees(robin, /Wren.*Fed 2 h 1\d min ago/) // By itself
  assert.deepEqual(await book(ashApi), before)
  for (const one of [robin, ash]) one.wrong.splice(0, Infinity, ...one.wrong.filter((it) => !/^(401|50\d) /.test(it)))
})

check('another Clover: the file on its first page, and then the other phone with what it has', async (kit) => {
  const { robin, ash, api } = await family(kit)
  await log(api, { kind: 'letter', d: { text: 'For the day you can read this.' } } as NewEntry, { kind: 'photo', d: { file: '00000000000000aa-4x3', text: 'First bath' } } as NewEntry)
  await api.setSettings({ nightLight: 'on', quietStartMinute: 1200 })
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
    await choose(jo, file.buffer.subarray(0, file.buffer.indexOf('First bath')), file.name)
    await sees(jo, /Which of these is you\?/)
    await tap(jo, 'Ash')
    await sees(jo, /The end of this file is missing\. What can be read adds 3 entries\. If you have a whole one, choose that\./)
    assert.deepEqual(await everything(newApi), [])

    await choose(jo, file.buffer, file.name)
    await sees(jo, /Which of these is you\? The names are from the file\. Robin Ash None of these/)
    await tap(jo, 'Ash')
    await sees(jo, /This file adds 4 entries\./)
    await tap(jo, 'Add them')
    await sees(jo, /(?<! of )4 entries are back\./)
    await tap(jo, 'Done')
    // It asks for what's still missing: how the day looks on this phone. No name, and no birth date.
    await sees(jo, /2 of 2 .*How should your day look/)
    await moment(jo)
    await tap(jo, /^Use /)
    await sees(jo, /Wren/)
    assert.deepEqual(await book(newApi), before)
    const { you } = await newApi.hello()
    assert.equal((await everything(newApi)).flatMap((one) => (one.kind === 'person' ? [personOf(one)] : [])).find(({ number }) => number === you!.person)?.name, 'Ash')
    const { zone, nightLight, quietStartMinute } = await newApi.settings()
    assert.ok(zone.name) // Nobody was asked where this is, and yet its days don't begin in Greenwich.
    assert.deepEqual([nightLight, quietStartMinute], ['on', 1200])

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
  const { versions } = familyAt('twins', utc! - 5 * minute, homeOf('twins'), 21)
  const file = fileOf(versions)
  await tap(robin, 'We had a Clover before')
  await choose(robin, file)
  await sees(robin, /Which of these is you/)
  await tap(robin, 'None of these') // Too quickly
  await robin.page.context().route(/\/restore$/, (route) => void setTimeout(() => void route.continue().catch(() => {}), 300)) // A real one takes longer than the simulator.
  await sees(robin, /This file adds [\d,]+ entries\..*Wren, Lark, Robin, Ash and Jo are new here\./)
  const [, n] = /adds ([\d,]+) entries/.exec(await words(robin))!
  await tap(robin, 'Add them')

  const back = async () => Number((new RegExp(`([\\d,]+) of ${n} entries are back`).exec(await words(robin))?.[1] ?? '0').replace(',', ''))
  await until(async () => (await back()) > 0, 'some are back')
  robin.away(true)
  await sees(robin, /Clover is out of reach\. This goes on when it’s back\./, 30_000)
  const then = await back()
  assert.ok(then < Number(n!.replace(',', '')))
  robin.away(false)
  await until(async () => (await back()) > then, 'it goes on', 30_000)

  await robin.reopen()
  await sees(robin, /This Clover looks after Wren and Lark\. Who’s this phone\?/)
  await moment(robin)
  await tap(robin, 'Robin')
  await sees(robin, /How should your day look/)
  await moment(robin)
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

check('another Clover, and the other phone alone has what was on the old one', async (kit) => {
  const { robin, ash, api } = await family(kit)
  await api.setSettings({ nightLight: 'on', quietStartMinute: 1200 })
  await goTo(ash, 'settings')
  await sees(ash, /Quiet from 8 pm/)
  await ash.page.goBack()
  await settled(robin, ash)
  const before = await book(api)
  await kit.board.kill()
  await sees(ash, /Can’t reach Clover/)
  await tap(ash, 'Wet')

  const next = await Board.start()
  try {
    await tellTime(next)
    const fresh = await kit.phone() // Robin's new one
    fresh.moveTo(next)
    await fresh.page.goto(`${home}#join=${await next.code()}`)
    await sees(fresh, /Who’s this phone/)
    await moment(fresh)
    await tap(fresh, 'We had a Clover before')
    await sees(fresh, /No file\? Another phone in the family may still have everything\. Open Clover there\./)
    ash.moveTo(next)
    await ash.page.reload()
    await tap(ash, 'Put your entries back')
    await tap(ash, 'Ask to join')
    // Robin says first who they are. Then their phone asks about Ash by itself.
    await tap(fresh, 'Let Ash in')
    await fresh.page.locator('dialog').waitFor({ state: 'detached' })
    await moment(fresh)
    await fresh.page.getByRole('textbox').fill('Robin')
    await tap(fresh, 'That’s me')
    await tap(fresh, /^Another parent/)
    await sees(ash, /This phone adds 2 entries\..* 1 that never got to Clover goes along too\./)
    await tap(ash, 'Add them')
    // It was about to ask for a flower, a name for the baby and more. All of that is here by now.
    await sees(fresh, /2 of 2 .*How should your day look/)
    await moment(fresh)
    await tap(fresh, /^Use /)
    await sees(fresh, /Wren/)
    await settled(ash)
    const after = await book(apiOf(fresh.page))
    assert.deepEqual(after.filter((one) => !/^diaper/.test(one)), before)
    assert.match(after.find((one) => /^diaper/.test(one)) ?? '', /by Ash/)
    const { nightLight, quietStartMinute } = await apiOf(fresh.page).settings()
    assert.deepEqual([nightLight, quietStartMinute], ['on', 1200])
    for (const one of [robin, ash]) one.wrong.splice(0, Infinity, ...one.wrong.filter((it) => !/^(401|50\d) /.test(it)))
  } finally {
    await next.kill()
  }
})

check('a full Clover says how much is back, and the rest waits', async (kit) => {
  const { robin, ash, api } = await family(kit)
  const { utc } = await api.hello()
  const file = fileOf(familyAt('usual', utc! - 5 * minute, homeOf('usual'), 14).versions)
  // Noise, which packing makes no smaller
  for (let n = 0, full = false; !full; n += 5) {
    const some = Array.from({ length: 5 }, (_, i) => ({ id: newId(), kind: 'letter', at: utc! - 20 * 86400 + n + i, zone: -360, loggedAt: utc!, by: 1, phone: 0, rev: 1, d: { text: randomBytes(5800).toString('base64') } }) as Entry)
    full = (await api.restore(some)).results.some(({ result }) => result === 'full')
  }
  await goTo(robin, 'restore')
  await choose(robin, file)
  await sees(robin, /This file adds \d+ entries\./)
  await tap(robin, 'Add them')
  await sees(robin, /Clover is full\. .*The rest doesn’t fit\. .*Leave it at that Go on/, 30_000)
  const before = (await everything(api)).length
  await tap(robin, 'Go on')
  await moment(robin)
  await sees(robin, /Clover is full\./, 30_000)
  assert.ok((await everything(api)).length >= before)
  await tap(robin, 'Leave it at that')
  await sees(robin, /Choose a file|Wren.*Today Days Book/)
  for (const one of [robin, ash]) one.wrong.splice(0, Infinity, ...one.wrong.filter((it) => !/^507 /.test(it)))
})

check('when Clover can’t read its storage, a download is this phone’s copy, and the button says so', async (kit) => {
  const { robin, ash } = await family(kit)
  await settled(robin, ash)
  kit.board.type('!garble')
  await kit.board.said(/storage damaged/)
  await kit.board.kill()
  await kit.board.boot()
  await goTo(robin, 'data')
  await sees(robin, /Clover can’t read its storage\. This phone has a copy\. Download it first, and then restart Clover\./, 40_000)
  const { buffer } = await download(robin, 'Download this phone’s copy')
  assert.match(String(buffer), /"kind":"bottle"/)
  for (const one of [robin, ash]) one.wrong.splice(0, Infinity, ...one.wrong.filter((it) => !/^503 /.test(it)))
})

check('whoever is on the way in, or lets somebody in, gets back from every page', async (kit) => {
  const { robin, ash, api } = await family(kit)
  const typed = (one: Handset) => one.page.getByRole('textbox')
  const jo = await kit.phone()
  await jo.page.goto(`${home}#join=12345678`) // From a link that was used before
  await sees(jo, /That didn’t work/)
  await typed(jo).pressSequentially('5')
  await sees(jo, /Type the code/)
  await tap(jo, 'Back')
  await sees(jo, /Who’s there/)
  await moment(jo)
  await tap(jo, 'I have a code')
  await sees(jo, /Type the code/)
  await moment(jo)
  await tap(jo, 'Back')
  await sees(jo, /Who’s there/)
  await moment(jo)
  await typed(jo).fill('Jo')
  await tap(jo, 'Ask to join')
  await sees(robin, /Jo would like to join/)
  await tap(robin, 'Look')
  await tap(robin, /^A helper/)
  await sees(robin, /They can log/)
  await tap(robin, 'Back')
  await tap(robin, 'Don’t let them in')
  await sees(jo, /Not this time/)
  await tap(jo, 'Back')
  await sees(jo, /Who’s there/)
  assert.equal(await typed(jo).inputValue(), 'Jo')

  // Ash's phone is lost, and somebody asks under that name.
  await api.removePhone((await api.access()).phones.find((one) => one.person === 2)!.phone)
  await typed(jo).fill('Ash')
  await tap(jo, 'Ask to join')
  await tap(robin, 'Look')
  await tap(robin, 'It’s not Ash')
  await sees(robin, /Another parent/)
  await tap(robin, 'Back')
  await sees(robin, /Let Ash in/)
  await tap(robin, 'Don’t')
  await sees(jo, /Not this time/)

  // Whoever holds Clover's button gets a code that nobody's name goes with.
  kit.board.type('!press 10.5')
  const setup = new Api({ origin: 'http://192.168.71.1', fetch: kit.board.hotspot })
  await until(async () => !!(await setup.wifi().catch(() => null))?.hotspot?.held, 'the hotspot is on', 30_000)
  const { code } = (await setup.handover()) as { code: string }
  await jo.page.goto('about:blank')
  await jo.page.goto(`${home}#join=${code}`)
  await sees(jo, /Who’s this phone\? Robin Ash Someone else/)
  await moment(jo)
  await tap(jo, 'Someone else')
  await sees(jo, /Back .*Who’s this phone\? That’s me/)
  await moment(jo)
  await tap(jo, 'Back')
  await sees(jo, /Robin Ash Someone else/)
  for (const one of [ash, jo]) one.wrong.length = 0 // Their codes and tokens were wrong on purpose.
})
