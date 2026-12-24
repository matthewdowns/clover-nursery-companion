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
  await one.page.getByPlaceholder('Add words under the photo').fill(under)
  await tap(one, 'Save')
  await sees(one, /Delete/)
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
  await tap(one, 'Continue to erase without a backup')
  await tap(one, 'I can’t hold the button')
  await one.page.waitForTimeout(900) // Until then it's deaf, so that two quick taps erase nothing.
  await tap(one, 'Erase all data')
  await sees(one, /The Clover box was reset All data/, 30_000)
}

async function letIn(robin: Handset, name: string) {
  await sees(robin, new RegExp(`${name} asks for access`))
  await tap(robin, 'Review')
  await tap(robin, 'Approve')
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
  await sees(robin, /Reset the Clover box/)
  const file = await download(robin, 'Download backup first')
  const photos = await download(robin, /photo/)
  await tap(ash, 'Wet') // After the file was made
  await sees(robin, /Diaper just now/)
  const later = (await book(api)).filter((one) => !before.includes(one))
  assert.equal(later.length, 1)
  await tap(robin, 'Continue to erase')
  await sees(robin, /Erase all data/)
  await hold(robin, 'Hold to erase all data')
  await sees(robin, /The Clover box was reset All data/, 30_000)
  await until(async () => (await book(api)).length > 0, 'it knows who began again')
  assert.deepEqual(await book(api), ['person Robin, marigold, round'])

  // The other phone says what happened, and keeps what it has until somebody there says otherwise.
  await sees(ash, /The Clover box was reset A parent erased all data on it\. This phone still has 6 entries/, 30_000)

  await tap(robin, 'Restore from a backup')
  await choose(robin, file.buffer, file.name)
  await sees(robin, /5 entries to restore/)
  assert.deepEqual(await book(api), ['person Robin, marigold, round']) // Nothing goes before somebody says so.
  await tap(robin, 'Restore entries')
  await sees(robin, /(?<! of )5 entries restored/)
  assert.deepEqual(await book(api), before)

  // Photos were never on Clover, so Robin's come from the other file.
  await sees(robin, /1 photo isn’t on this phone/)
  await choose(robin, photos.buffer, photos.name)
  await sees(robin, /1 photo added to this phone/)
  await tap(robin, 'Done')
  await sees(robin, /Wren.*Fed 2 h 1\d min ago/)

  // Ash asks once, is who they were, and nothing on their phone is lost: neither the photo nor what the file didn't have.
  await tap(ash, 'Join again')
  await sees(ash, /Use Clover on this phone/)
  assert.equal(await ash.page.getByRole('textbox').inputValue(), 'Ash')
  await tap(ash, 'Ask for access')
  await letIn(robin, 'Ash')
  await sees(ash, /1 entry to restore/)
  await tap(ash, 'Restore entries')
  await sees(ash, /(?<! of )1 entry restored/)
  await tap(ash, 'Done')
  await sees(ash, /Wren.*Fed 2 h 1\d min ago.*Diaper \d+ min ago|Diaper just now/)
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
  await tap(robin, 'Set up Clover again')
  await sees(robin, /About your baby/)
  await moment(robin)
  await tap(robin, 'Back')
  await sees(robin, /The Clover box was reset.*other phones still show the entries already on them/)

  await sees(ash, /This phone still has 3 entries\. To restore entries from this phone, join again\./, 30_000)
  await tap(ash, 'Join again')
  await tap(ash, 'Ask for access')
  await tap(robin, 'Approve')
  await tap(robin, /^New parent/)
  await sees(ash, /3 entries to restore/)
  assert.deepEqual((await book(api)).map((one) => one.split(',')[0]), ['person Ash', 'person Robin']) // Nothing goes before somebody says so.
  await tap(ash, 'Restore entries')
  await sees(ash, /(?<! of )3 entries restored/)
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
  const file = await download(robin, 'Download backup')
  await kit.board.kill()

  const next = await Board.start()
  try {
    await tellTime(next)
    // Ash has a new phone too. They're number 1 here, since they're the first.
    const jo = await kit.phone()
    jo.moveTo(next)
    await jo.page.goto(`${home}#join=${await next.code()}`)
    await sees(jo, /What’s your name/)
    const newApi = apiOf(jo.page)
    await moment(jo)
    await tap(jo, 'Restore from a backup')

    // What isn't a whole file says so, in words that help, and adds nothing.
    await choose(jo, Buffer.from('%PDF-1.7 Leaflet'), 'Leaflet.pdf')
    await sees(jo, /This isn’t a Clover backup Backup files start with “clover-” and end with “\.jsonl”/)
    await choose(jo, file.buffer.subarray(0, file.buffer.indexOf('First bath')), file.name)
    await sees(jo, /Choose your name/)
    await tap(jo, 'Ash')
    await sees(jo, /This file is incomplete 3 entries can be restored\. If you have another copy, use that\./)
    assert.deepEqual(await everything(newApi), [])

    await choose(jo, file.buffer, file.name)
    await sees(jo, /Choose your name Names from the backup Robin Ash My name isn’t on the list/)
    await tap(jo, 'Ash')
    await sees(jo, /4 entries to restore/)
    await tap(jo, 'Restore entries')
    await sees(jo, /(?<! of )4 entries restored/)
    await tap(jo, 'Done')
    // It asks for what's still missing: how the day looks on this phone. No name, and no birth date.
    await sees(jo, /2 of 2 .*Choose a look/)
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
    await sees(robin, /This is a different Clover box This phone still has 4 entries/)
    await tap(robin, 'Restore entries')
    await sees(robin, /Use Clover on this phone/)
    await tap(robin, 'Back')
    await sees(robin, /This is a different Clover box/)
    await tap(robin, 'Restore entries')
    await robin.page.getByRole('textbox').fill('Robin')
    await tap(robin, 'Ask for access')
    await letIn(jo, 'Robin')
    await sees(robin, /All entries on this phone are already on the Clover box/)
    await tap(robin, 'Continue')
    await sees(robin, /4 unchanged|All entries/)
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
  await sees(robin, /What’s your name/)
  const { utc } = await apiOf(robin.page).hello()
  const { versions } = familyAt('twins', utc! - 5 * minute, homeOf('twins'), 21)
  const file = fileOf(versions)
  await moment(robin)
  await tap(robin, 'Restore from a backup')
  await choose(robin, file)
  await sees(robin, /Choose your name/)
  await tap(robin, 'My name isn’t on the list') // Too quickly
  await robin.page.context().route(/\/restore$/, (route) => void setTimeout(() => void route.continue().catch(() => {}), 300)) // A real one takes longer than the simulator.
  await sees(robin, /[\d,]+ entries to restore.*Wren, Lark, Robin, Ash and Jo will be added/)
  const [, n] = /([\d,]+) entries to restore/.exec(await words(robin))!
  await tap(robin, 'Restore entries')

  const back = async () => Number((new RegExp(`([\\d,]+) of ${n} entries restored`).exec(await words(robin))?.[1] ?? '0').replace(',', ''))
  await until(async () => (await back()) > 0, 'some are back')
  robin.away(true)
  await sees(robin, /The Clover box is offline\. The restore continues when it reconnects\./, 30_000)
  const then = await back()
  assert.ok(then < Number(n!.replace(',', '')))
  robin.away(false)
  await until(async () => (await back()) > then, 'it goes on', 30_000)

  await robin.reopen()
  await sees(robin, /This is Wren and Lark’s Clover.*Choose your name/)
  await moment(robin)
  await tap(robin, 'Robin')
  await sees(robin, /Choose a look/)
  await moment(robin)
  await tap(robin, /^Use /)
  await sees(robin, /Restoring entries/)
  await tap(robin, 'Details')
  await sees(robin, new RegExp(`(?<! of )${n} entries restored`), 60_000)
  await tap(robin, 'Done')
  await sees(robin, /Wren fed .* ago.*Lark fed|Lark fed .* ago.*Wren/)
  const there = await everything(apiOf(robin.page))
  const latest = [...new Map(versions.map((one) => [one.id, one])).values()].filter((one) => !one.removed)
  assert.deepEqual(there.map(({ id }) => id).sort(), latest.map(({ id }) => id).sort())

  await robin.page.locator('dialog').waitFor({ state: 'detached' })
  await goTo(robin, 'restore')
  await choose(robin, file)
  await sees(robin, /All entries in this file are already on the Clover box/)
  await tap(robin, 'Done')
  robin.wrong.splice(0, Infinity, ...robin.wrong.filter((one) => !/^50\d /.test(one)))
})

check('another Clover, and the other phone alone has what was on the old one', async (kit) => {
  const { robin, ash, api } = await family(kit)
  await api.setSettings({ nightLight: 'on', quietStartMinute: 1200 })
  await goTo(ash, 'settings')
  await sees(ash, /Quiet hours 8 pm/)
  await ash.page.goBack()
  await settled(robin, ash)
  const before = await book(api)
  await kit.board.kill()
  await sees(ash, /The Clover box is offline/)
  await tap(ash, 'Wet')

  const next = await Board.start()
  try {
    await tellTime(next)
    const fresh = await kit.phone() // Robin's new one
    fresh.moveTo(next)
    await fresh.page.goto(`${home}#join=${await next.code()}`)
    await sees(fresh, /What’s your name/)
    await moment(fresh)
    await tap(fresh, 'Restore from a backup')
    await sees(fresh, /No backup file\? Another phone in your family may still have all entries\. Open the Clover app on it/)
    ash.moveTo(next)
    await ash.page.reload()
    await tap(ash, 'Restore entries')
    await tap(ash, 'Ask for access')
    // Robin says first who they are. Then their phone asks about Ash by itself.
    await tap(fresh, 'Approve')
    await fresh.page.locator('dialog').waitFor({ state: 'detached' })
    await moment(fresh)
    await fresh.page.getByRole('textbox').fill('Robin')
    await tap(fresh, 'Continue')
    await tap(fresh, /^New parent/)
    await sees(ash, /2 entries to restore.* 1 entry that wasn’t synced is included/)
    await tap(ash, 'Restore entries')
    // It was about to ask for a flower, a name for the baby and more. All of that is here by now.
    await sees(fresh, /2 of 2 .*Choose a look/)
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
  await sees(robin, /\d+ entries to restore/)
  await tap(robin, 'Restore entries')
  await sees(robin, /Clover box storage is full .*End restore Continue/, 30_000)
  const before = (await everything(api)).length
  await tap(robin, 'Continue')
  await moment(robin)
  await sees(robin, /Clover box storage is full/, 30_000)
  assert.ok((await everything(api)).length >= before)
  await tap(robin, 'End restore')
  await sees(robin, /Choose a file|Wren.*Today Days Baby book/)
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
  await sees(robin, /The Clover box can’t read its storage New entries stay on this phone\. Download this phone’s copy of your data, then restart the box/, 40_000)
  const { buffer } = await download(robin, 'Download this phone’s copy')
  assert.match(String(buffer), /"kind":"bottle"/)
  for (const one of [robin, ash]) one.wrong.splice(0, Infinity, ...one.wrong.filter((it) => !/^503 /.test(it)))
})

check('whoever is on the way in, or lets somebody in, gets back from every page', async (kit) => {
  const { robin, ash, api } = await family(kit)
  const typed = (one: Handset) => one.page.getByRole('textbox')
  const jo = await kit.phone()
  await jo.page.goto(`${home}#join=12345678`) // From a link that was used before
  await sees(jo, /Wrong code/)
  await typed(jo).pressSequentially('5')
  await sees(jo, /Enter the code/)
  await tap(jo, 'Back')
  await sees(jo, /Use Clover on this phone/)
  await moment(jo)
  await tap(jo, 'I have an 8-digit code')
  await sees(jo, /Enter the code/)
  await moment(jo)
  await tap(jo, 'Back')
  await sees(jo, /Use Clover on this phone/)
  await moment(jo)
  await typed(jo).fill('Jo')
  await tap(jo, 'Ask for access')
  await sees(robin, /Jo asks for access/)
  await tap(robin, 'Review')
  await tap(robin, /^New helper/)
  await sees(robin, /can log and change/)
  await tap(robin, 'Back')
  await tap(robin, 'Decline')
  await sees(jo, /Request declined/)
  await tap(jo, 'Back')
  await sees(jo, /Use Clover on this phone/)
  assert.equal(await typed(jo).inputValue(), 'Jo')

  // Ash's phone is lost, and somebody asks under that name.
  await api.removePhone((await api.access()).phones.find((one) => one.person === 2)!.phone)
  await typed(jo).fill('Ash')
  await tap(jo, 'Ask for access')
  await tap(robin, 'Review')
  await tap(robin, 'Approve as someone else')
  await sees(robin, /New parent Can see and change everything/)
  await tap(robin, 'Back')
  await sees(robin, /Approve/)
  await tap(robin, 'Decline')
  await sees(jo, /Request declined/)

  // Whoever holds Clover's button gets a code that nobody's name goes with.
  kit.board.type('!press 10.5')
  const setup = new Api({ origin: 'http://192.168.71.1', fetch: kit.board.hotspot })
  await until(async () => !!(await setup.wifi().catch(() => null))?.hotspot?.held, 'the hotspot is on', 30_000)
  const { code } = (await setup.handover()) as { code: string }
  await jo.page.goto('about:blank')
  await jo.page.goto(`${home}#join=${code}`)
  await sees(jo, /Choose your name Others see it next to what you log Robin Ash My name isn’t on the list/)
  await moment(jo)
  await tap(jo, 'My name isn’t on the list')
  await sees(jo, /Back .*What’s your name\? Others see it next to what you log Continue/)
  await moment(jo)
  await tap(jo, 'Back')
  await sees(jo, /Robin Ash My name isn’t on the list/)
  for (const one of [ash, jo]) one.wrong.length = 0 // Their codes and tokens were wrong on purpose.
})
