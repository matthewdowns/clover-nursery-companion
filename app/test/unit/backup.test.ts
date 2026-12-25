// Backup files, what a restore would do, and doing it with a Clover that fails in every way it can.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { firstSettings } from '../../demo/settings.ts'
import { Crc, mostFileBytes, readBackup, type BackupFile } from '../../src/core/backup.ts'
import { makePlan, winning, type Here } from '../../src/core/plan.ts'
import type { Ready, Unready } from '../../src/core/restore.ts'
import type { Entry } from '../../src/core/types.ts'
import type { FakeClover } from '../fake.ts'
import { check, diaper, logged, shown, start, type Page } from '../home.ts'
import { Browser, random, until } from '../page.ts'

const old = 'b000000000000001'
const idOf = (n: number) => n.toString(16).padStart(16, '0')
const entry = (n: number, more: Record<string, unknown> = {}) =>
  ({ id: idOf(0xa0000 + n), kind: 'diaper', at: start - 5000 + n, zone: 0, loggedAt: start - 5000 + n, by: 1, phone: 1, rev: 1, d: { what: 'wet' }, ...more }) as unknown as Entry
const person = (n: number, number: number, name: string, more = {}) => entry(n, { kind: 'person', d: { number, json: JSON.stringify({ name }) }, ...more })
const child = (n: number, number: number, name: string) => entry(n, { kind: 'child', d: { number, json: JSON.stringify({ name }) } })

function fileOf(versions: Entry[], more = {}): BackupFile {
  return { storeId: old, date: start, copy: null, versions, trouble: null, unreadable: 0, ...more }
}
const here = (entries: Entry[] = [], more: Partial<Here> = {}): Here => ({
  storeId: 'a000000000000001', previousStoreId: null, entries: new Map(entries.map((one) => [one.id, one])), you: 1, used: [1], untouched: {}, ...more,
})
const plan = (versions: Entry[], at: Here, choices = {}) => makePlan({ storeId: old, versions }, at, choices)
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer())

// ---- The file ----

test('CRC-32 is the one zip uses', () => {
  const crc = new Crc()
  crc.add(new TextEncoder().encode('1234'))
  crc.add(new TextEncoder().encode('56789'))
  assert.equal(crc.hex, 'cbf43926')
})

check('a backup is the documented file, with every version in order', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const { id } = await logged(page, { ...diaper, note: 'Tiny é, and\na new line' })
  await page.edit(id, { note: 'second' })
  await page.sync.poke()
  for (let i = 0; i < 1200; i++) clover.versions.push(entry(i))
  clover.versions.push({ ...entry(5000), kind: null, raw: 'AAEC' } as unknown as Entry)
  const parts: number[] = []
  const backup = await page.backup({ onProgress: (part) => parts.push(part) })
  const lines = (await backup.file.text()).split('\n')
  assert.equal(lines.pop(), '')
  assert.deepEqual(JSON.parse(lines[0]!), {
    format: 'clover-backup', version: 1, storeId: clover.storeId, date: page.now(), settings: { zone: clover.zone, ...firstSettings },
  })
  assert.equal(JSON.parse(lines.at(-1)!).count, clover.versions.length)
  assert.deepEqual(lines.slice(1, -1).map((one) => JSON.parse(one).seq), clover.versions.map((_, i) => i + 1))
  assert.equal(backup.versions, clover.versions.length)
  assert.equal(backup.missing, 0)
  assert.ok(parts.length > 2 && parts.at(-1) === 1 && parts.every((one, i) => one >= (parts[i - 1] ?? 0)), String(parts))
  const read = await readBackup(backup.file)
  assert.ok(read.ok)
  assert.deepEqual([read.file.trouble, read.file.unreadable, read.file.versions.length, read.file.copy], [null, 0, clover.versions.length, null])
})

check('a backup whose records name a look, from when there were three, is read like any other', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  clover.versions.push(entry(0), entry(1, { kind: 'display', d: { json: '{"look":"blocks","tiles":["medicine","sleep"]}' } }))
  const read = await readBackup((await page.backup()).file)
  assert.ok(read.ok)
  assert.deepEqual([read.file.trouble, read.file.unreadable, read.file.versions.length], [null, 0, 2])
})

check('a backup never mixes two sets of records', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  for (let i = 0; i < 700; i++) clover.versions.push(entry(i))
  let asks = 0
  clover.fault = (path) => {
    if (path === 'changes' && ++asks === 2) clover.storeId = 'a000000000000002'
    return 'none'
  }
  await assert.rejects(page.backup(), { code: 'not_found' })
})

check('a file that was cut or changed anywhere is never taken for a good one', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  for (let i = 0; i < 4; i++) clover.versions.push(entry(i, { note: 'é' }))
  const whole = await bytesOf((await page.backup()).file)
  for (let end = 0; end < whole.length - 1; end++) {
    const read = await readBackup(new Blob([whole.slice(0, end)]))
    if (read.ok) assert.equal(read.file.trouble, 'cutShort', `cut at ${end}`)
    else assert.equal(read.why, 'notBackup')
  }
  // Without only its last line end, nothing is lost.
  const nearly = await readBackup(new Blob([whole.slice(0, -1)]))
  assert.ok(nearly.ok && nearly.file.trouble === null)
  for (let at = 0; at < whole.length - 1; at++) {
    const bytes = whole.slice()
    bytes[at]! ^= 1
    const read = await readBackup(new Blob([bytes]))
    assert.ok(!read.ok || read.file.trouble !== null, `changed at ${at}`)
  }
  const more = await readBackup(new Blob([whole, '{"id":"1"}\n']))
  assert.ok(more.ok && more.file.trouble === 'damaged')
})

test('files that are something else are turned down', async () => {
  const why = async (...parts: BlobPart[]) => {
    const read = await readBackup(new Blob(parts))
    return read.ok ? 'ok' : read.why
  }
  assert.equal(await why(), 'notBackup')
  assert.equal(await why('hello'), 'notBackup')
  assert.equal(await why('[1,2]\n'), 'notBackup')
  assert.equal(await why('{"format":"other","version":1}\n'), 'notBackup')
  assert.equal(await why('{"format":"clover-backup","version":1}\n'), 'notBackup')
  assert.equal(await why(`{"format":"clover-backup","version":2,"storeId":"${old}"}\n`), 'newer')
  assert.equal(await why(new Uint8Array(400_000)), 'notBackup')
  const large = { size: mostFileBytes + 1 } as Blob
  assert.deepEqual(await readBackup(large), { ok: false, why: 'tooLarge' })
})

test('a line that no Clover can have written is left out, such as one from the year 40000', async () => {
  const odd = [{}, { at: 1e12 }, { at: 1e300 }, { end: 1e300 }, { zone: 0.5 }, { child: 'all' }, { note: {} }, { kind: 'constructor' }].map((one) => JSON.stringify({ ...entry(1), ...one }))
  const read = await readBackup(new Blob([[`{"format":"clover-backup","version":1,"storeId":"${old}"}`, ...odd, ''].join('\n')]))
  assert.ok(read.ok)
  assert.deepEqual([read.file.versions.length, read.file.unreadable, read.file.trouble], [1, 7, 'damaged'])
})

// ---- The plan ----

test('on a new Clover everyone keeps their number, and this phone keeps its person', () => {
  const file = [person(1, 1, 'Wren'), person(2, 2, 'Ash'), child(3, 1, 'Robin'), entry(4, { by: 2 })]
  const got = plan(file, here([person(100, 1, 'Wren')]))
  assert.deepEqual(got.people.map((one) => [one.from, one.to, one.why]), [[1, 1, 'name'], [2, 2, 'free']])
  assert.equal(got.askYou, false)
  assert.deepEqual([got.summary.adds, got.already, got.items.length], [3, 1, 3])
  assert.equal(got.items.find((one) => one.kind === 'diaper')!.versions[0]!.by, 2)
})

test('nobody here is ever mixed up with somebody in the file', () => {
  const file = [
    person(1, 1, 'Ash'), person(2, 2, 'Wren'), person(3, 3, 'Jo'), child(4, 1, 'Robin'), child(5, 2, 'Tiny'),
    entry(6, { by: 3, editedBy: 1, child: [1, 2] }), entry(7, { kind: 'medicine', by: 2, d: { name: 'Drops', givenBy: 3 } }),
  ]
  const at = here([person(100, 1, 'Wren'), person(101, 3, 'Sam'), child(102, 1, 'Pip')], { used: [1, 2, 3] })
  const got = plan(file, at)
  // Wren is Wren. Ash can't be 1, or 2, which a phone here has. Jo can't be 3.
  assert.deepEqual(got.people.map((one) => [one.name, one.to, one.why]), [['Ash', 4, 'moved'], ['Wren', 1, 'name'], ['Jo', 5, 'moved']])
  assert.deepEqual(got.children.map((one) => [one.name, one.to]), [['Robin', 3], ['Tiny', 2]])
  const feed = got.items.find((one) => one.id === idOf(0xa0006))!.versions[0]!
  assert.deepEqual([feed.by, feed.editedBy, feed.child, feed.phone], [5, 4, [2, 3], 0])
  const chosen = plan(file, at, { people: { 1: 3 }, children: { 1: 1 } })
  assert.deepEqual([chosen.people[0]!.to, chosen.people[0]!.why, chosen.children[0]!.to], [3, 'chosen', 1])
})

test('on a new Clover, somebody who was just typed in gets what the file knows about them', () => {
  const [robin, wren] = [{ name: 'Robin', colour: 'iris', shape: 'pointed' }, { name: 'Wren', born: '2026-10-05', bornAt: 372 }]
  const written = (n: number, kind: 'person' | 'child', d: object) => entry(n, { kind, d: { number: 1, json: JSON.stringify(d) } })
  const file = [written(1, 'person', robin), written(2, 'child', wren), entry(3)]
  const typed = [written(100, 'person', { name: 'Robin' }), written(101, 'child', { name: 'Wren', born: null })]
  const got = plan(file, here(typed))
  const changes = got.items.flatMap(({ change }) => (change?.op === 'edit' ? [[change.id, change.base, JSON.parse((change.set.d as { json: string }).json)]] : []))
  assert.deepEqual(changes, [[idOf(0xa0064), 1, robin], [idOf(0xa0065), 1, wren]])
  assert.deepEqual([got.already, got.summary.adds, got.summary.updates, got.summary.here], [0, 1, 2, 0])
  // What was typed in stays, and so does everybody once there's a log.
  assert.equal(plan([written(2, 'child', wren)], here([written(101, 'child', { name: 'Wren', born: '2026-10-06', bornAt: 5 })])).already, 1)
  assert.equal(plan(file, here([...typed, entry(200)])).already, 2)
})

test('two people in the file never become one by accident', () => {
  const got = makePlan(
    { storeId: old, versions: [person(1, 1, 'Wren'), person(2, 2, 'Robin')], you: 2 }, here([person(100, 1, 'Wren')]),
  )
  const to = got.people.map((one) => one.to)
  assert.equal(new Set(to).size, 2, String(to))
  assert.equal(to[1], 1)
})

test('when every number is taken, it says so and leaves out only what it must', () => {
  const theirs = Array.from({ length: 8 }, (_, i) => child(100 + i, i + 1, `Child ${i + 1}`))
  const got = plan([child(1, 1, 'Robin'), entry(2, { child: [1] }), entry(3)], here(theirs), { children: {} })
  assert.deepEqual(got.children.map((one) => [one.to, one.why]), [[null, 'full']])
  assert.equal(got.summary.leftOut, 3)
})

test('the settings in the file win only over ones nobody chose', () => {
  const single = (json: object, rev = 1) => entry(1, { kind: 'family', id: idOf(0x21), rev, d: { json: JSON.stringify(json) } })
  const untouched = { dayStart: 360 }
  assert.equal(winning(single({ dayStart: 300, name: 'Us' }), single({ dayStart: 360 }), untouched), '{"dayStart":300,"name":"Us"}')
  assert.equal(winning(single({ dayStart: 300 }), single({ dayStart: 420 }), untouched), null)
  assert.equal(winning(single({ dayStart: 300, name: 'Us' }), single({ dayStart: 420 }), untouched), '{"dayStart":420,"name":"Us"}')
  assert.equal(winning(single({ dayStart: 360 }), single({ dayStart: 360 }), untouched), null)
})

// ---- Restoring ----

function ready(got: { ok: true; ready: Ready } | Unready): Ready {
  assert.ok(got.ok, JSON.stringify(got))
  return got.ready
}
async function restored(page: Page, file: BackupFile) {
  const plan = ready(await page.restorer.plan(file))
  assert.deepEqual(await page.restorer.start(plan), { ok: true })
  await ended(page)
  return page.restorer.state.value!
}
const ended = (page: Page) => until(() => !['going', undefined].includes(page.restorer.state.value?.state), 'the restore ends or stops', 20_000)
const plain = (one: Entry) => JSON.stringify(Object.entries({ ...one, seq: undefined, phone: undefined }).sort())
const same = (clover: FakeClover, versions: Entry[]) =>
  assert.deepEqual(clover.versions.map(plain).sort(), versions.map(plain).sort())

check('every version comes back, and a second time adds nothing', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const file = [person(1, 1, 'Wren')]
  for (let i = 2; i < 300; i++) for (let rev = 1; rev <= 1 + (i % 4); rev++) file.push(entry(i, { rev, note: `${rev} ${'x'.repeat((i * 37) % 2000)}` }))
  const got = await restored(page, fileOf(file))
  assert.deepEqual([got.state, got.tally.added, got.thinned, got.part], ['over', 299, 0, 1])
  same(clover, file)
  assert.ok(clover.asked.filter((one) => one === 'POST restore').length < 40)
  const again = await restored(page, fileOf(file))
  assert.deepEqual([again.tally.added, again.tally.here], [0, 299])
  same(clover, file)
  await until(() => page.entries.value.size > 200, 'the page shows them')
})

check('one entry with more versions than fit in a request', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const file = Array.from({ length: 180 }, (_, i) => entry(1, { rev: i + 1, note: `${i} ${'é'.repeat(700)}` }))
  assert.equal((await restored(page, fileOf(file))).tally.added, 1)
  same(clover, file)
})

for (const seed of [1, 2, 3, 4, 5, 6]) {
  check(`the same whatever fails on the way, seed ${seed}`, async ({ clover, phone, open }) => {
    const dice = random(seed)
    const browser = new Browser()
    let page = await open(phone(1), { browser })
    const file: Entry[] = []
    for (let i = 1; i < 150; i++) {
      const most = i % 50 === 0 ? 120 : 1 + dice.below(4)
      for (let rev = 1; rev <= most; rev++) file.push(entry(i, { rev, note: 'x'.repeat(dice.below(1500)) }))
    }
    const plan = ready(await page.restorer.plan(fileOf(file)))
    clover.fault = (path) =>
      dice.chance(0.4) && !['access', 'changes'].includes(path) ? dice.pick(['before', 'after', 'starting', 'not_saved'] as const) : 'none'
    assert.ok((await page.restorer.start(plan)).ok)
    for (let i = 0; i < 400 && page.restorer.state.value?.state !== 'over'; i++) {
      await new Promise((go) => setTimeout(go, dice.below(12)))
      if (dice.chance(0.3)) {
        page.kill()
        page = await open(phone(1), { browser })
        await page.restorer.look()
      } else if (dice.chance(0.2)) {
        await page.restorer.stop()
        await page.restorer.goOn()
      } else if (page.restorer.state.value?.state === 'paused') {
        await page.restorer.goOn()
      }
    }
    assert.deepEqual([page.restorer.state.value?.state, page.restorer.state.value?.count], ['over', 149])
    same(clover, file)
    // Clover may have had it already, if its answer was lost. The person is told it was added all the same.
    assert.equal(page.restorer.state.value?.tally.added, 149)
  })
}

check('two tabs: only one sends, and both see it', async ({ clover, phone, open }) => {
  const browser = new Browser()
  const [mine, other] = [await open(phone(1), { browser, tab: 'a' }), await open(phone(1), { browser, tab: 'b' })]
  const file = Array.from({ length: 400 }, (_, i) => entry(i + 1))
  await restored(mine, fileOf(file))
  await until(() => other.restorer.state.value?.state === 'over', 'the other tab sees the end')
  assert.equal(clover.asked.filter((one) => one === 'POST restore').length, 8)
  assert.ok(await other.restorer.dismiss())
  await until(() => mine.restorer.state.value === null, 'and that it was put away')
})

check('no room: it stops, and goes on when there is', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  clover.room = 70
  const file = Array.from({ length: 60 }, (_, i) => [entry(i + 1), entry(i + 1, { rev: 2 })]).flat()
  const got = await restored(page, fileOf(file))
  assert.deepEqual([got.state, got.why, got.tally.added], ['paused', 'full', 35])
  clover.room = Infinity
  await page.restorer.goOn()
  await ended(page)
  assert.equal(page.restorer.state.value?.tally.added, 60)
  same(clover, file)
})

check('somebody who was typed in on a new Clover is completed by the file, once', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  await logged(page, { kind: 'person', d: { json: '{"name":"Robin"}' } })
  await page.sync.poke()
  const robin = '{"name":"Robin","colour":"iris","shape":"pointed"}'
  const file = fileOf([entry(1, { kind: 'person', d: { number: 1, json: robin } }), entry(2), entry(3)])
  for (const [added, updated] of [[2, 1], [0, 0]]) {
    const got = await restored(page, file)
    assert.deepEqual([got.state, got.tally.added, got.tally.updated], ['over', added, updated])
    assert.deepEqual(clover.versions.filter((one) => one.kind === 'person').map((one) => [one.rev, one.d]).at(-1), [2, { json: robin, number: 1 }])
  }
})

check('what Clover keeps or refuses is counted and can be listed', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  clover.versions.push(entry(1, { note: 'here' }), entry(2, { phone: 0 }))
  const file = [
    entry(1, { note: 'there' }), entry(1, { rev: 2, note: 'later' }), entry(2), entry(2, { rev: 2, note: 'more' }),
    entry(3, { note: 'refuse me' }), entry(4, { note: 'cannot be read' }), entry(5), entry(6),
  ]
  const got = await restored(page, fileOf(file))
  assert.equal(got.state, 'over')
  assert.deepEqual(got.tally, { added: 2, updated: 1, here: 0, kept: 1, refused: 2, leftOut: 0 })
  assert.deepEqual((await page.restorer.rows('refused')).map((one) => one.field), ['note', 'bad_request'])
  const [kept] = await page.restorer.rows('kept')
  assert.deepEqual([kept?.other?.note, kept?.versions[0]?.note], ['here', 'later'])
  assert.equal(clover.latest(entry(1).id)?.note, 'here')
})

check('a feed that never ended in the file, while another runs here', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const feed = (n: number, more = {}) => entry(n, { kind: 'bottle', running: true, d: {}, ...more })
  const now = await logged(page, { kind: 'bottle', running: true })
  await page.sync.poke()
  const ends = { rev: 2, end: start - 4000, running: undefined }
  const file = [feed(1), feed(1, ends), feed(2), feed(3), feed(4)]
  const got = await restored(page, fileOf(JSON.parse(JSON.stringify(file))))
  assert.deepEqual([got.state, got.tally.added, got.asks.length], ['asking', 1, 3])
  assert.equal(got.asks[0]?.other?.id, now.id)
  assert.equal(await page.restorer.answer(got.asks[0]!.i, { end: start - 9000 }), false)
  assert.equal(await page.restorer.answer(got.asks[0]!.i, { end: start - 3000 }), true)
  await ended(page)
  assert.equal(await page.restorer.answer(got.asks[1]!.i, 'leaveOut'), true)
  await ended(page)
  assert.equal(await page.restorer.answer(got.asks[2]!.i, 'again'), true)
  await ended(page)
  assert.equal(page.restorer.state.value?.asks.length, 1)
  await page.stop(now.id)
  await page.sync.poke()
  await page.restorer.answer(got.asks[2]!.i, 'again')
  await ended(page)
  const over = page.restorer.state.value!
  assert.deepEqual([over.state, over.tally.added, over.tally.leftOut], ['over', 3, 1])
  assert.equal(clover.latest(entry(2).id)?.end, start - 3000)
})

check('it never goes on with another Clover, or for a phone that was taken out', async ({ clover, phone, open }) => {
  const who = phone(1)
  const page = await open(who)
  const file = Array.from({ length: 200 }, (_, i) => entry(i + 1))
  const plan = ready(await page.restorer.plan(fileOf(file)))
  let sent = 0
  clover.fault = (path) => {
    if (path !== 'restore' || ++sent !== 2) return 'none'
    clover.storeId = 'a000000000000002'
    clover.versions = []
    return 'before'
  }
  await page.restorer.start(plan)
  await ended(page)
  assert.deepEqual([page.restorer.state.value?.why, clover.versions.length], ['otherClover', 0])
  clover.storeId = 'a000000000000001'
  who.in = false
  await page.restorer.goOn()
  await ended(page)
  assert.equal(page.restorer.state.value?.why, 'notAllowed')
})

check('it says no before it starts, when it should', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const plan = ready(await page.restorer.plan(fileOf([entry(1)], { trouble: 'cutShort' })))
  assert.deepEqual(await page.restorer.start(plan), { ok: false, why: 'trouble' })
  clover.versions.push(person(50, 2, 'Jo'))
  assert.deepEqual(await page.restorer.start(plan, { anyway: true }), { ok: false, why: 'changed' })
  const helper = await open(phone(2, { role: 'helper' }))
  assert.deepEqual(await helper.restorer.plan(fileOf([entry(1)])), { ok: false, why: 'notAllowed' })
  assert.equal(await helper.copyBackup(), null)
  assert.deepEqual(await page.restorer.planBack(), { ok: false, why: 'nothing' })
})

check('somebody who comes between the plan and its start changes nothing, unless they are in the file', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const file = fileOf([person(1, 1, 'Wren'), person(2, 2, 'Jo'), entry(3)])
  const plan = ready(await page.restorer.plan(file))
  clover.versions.push(person(50, 4, 'Jo'))
  assert.deepEqual(await page.restorer.start(plan), { ok: false, why: 'changed' })
  const next = ready(await page.restorer.plan(file))
  clover.versions.push(person(51, 5, 'Lark'), entry(52))
  assert.deepEqual(await page.restorer.start(next), { ok: true })
  await ended(page)
  assert.deepEqual(clover.versions.filter((one) => one.kind === 'person').map((one) => one.d.number), [4, 5, 1])
})

check('what the other parent puts back meanwhile is no reason to ask again', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const all = Array.from({ length: 300 }, (_, i) => entry(i))
  for (const [theirs, mine] of [[250, 50], [300, 0]] as const) {
    clover.versions = []
    const plan = ready(await page.restorer.plan(fileOf(all)))
    clover.versions.push(...all.slice(0, theirs))
    assert.deepEqual(await page.restorer.start(plan), { ok: true })
    await ended(page)
    const { state, tally } = page.restorer.state.value!
    assert.deepEqual([state, tally.added, clover.versions.length], ['over', mine, 300])
  }
})

check('a phone that keeps nothing can still restore', async ({ clover, phone, open }) => {
  const browser = new Browser()
  browser.factory = undefined
  const page = await open(phone(1), { browser })
  const got = await restored(page, fileOf([entry(1), entry(2)]))
  assert.deepEqual([got.state, got.lasting, clover.versions.length], ['over', false, 2])
})

// ---- The phone's own copy ----

check("a file from the phone's copy says what it lacks, and goes back", async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const { id } = await logged(page, { ...diaper, note: 'one' })
  await page.sync.poke()
  await page.edit(id, { note: 'two' })
  await page.sync.poke()
  clover.fault = () => 'before'
  await page.edit(id, { note: 'never sent' })
  const waits = await logged(page, { ...diaper, note: 'nor this' })
  const backup = (await page.copyBackup())!
  assert.deepEqual([backup.whole, backup.entries, backup.versions, backup.unsent, backup.leftOut], [true, 2, 2, 2, 0])
  const read = await readBackup(backup.file)
  assert.ok(read.ok)
  assert.deepEqual([read.file.trouble, read.file.copy], [null, { whole: true, unsent: 2 }])
  clover.fault = () => 'none'
  clover.versions = []
  clover.storeId = 'a000000000000002'
  const other = await open(phone(1))
  await restored(other, read.file)
  assert.deepEqual([clover.latest(id)?.note, clover.latest(id)?.rev, clover.latest(waits.id)?.note], ['never sent', 3, 'nor this'])
})

check("Clover's own settings come along to another Clover, where nobody has touched its own", async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  await logged(page, diaper)
  await page.sync.poke()
  const night = { quietStartMinute: 1200, quietEndMinute: 360, nightLight: 'on', feedingGlow: 'on' } as const
  Object.assign(clover.settings, night, { wifiBand: '5', temperatureOffsetC: -1 })
  const read = await readBackup((await page.backup()).file)
  assert.ok(read.ok)

  // Started over: Clover still has its own, and may have been given others since.
  clover.erased('a000000000000002')
  clover.versions = []
  clover.settings.nightLight = 'off'
  await restored(await open(phone(1)), read.file)
  assert.equal(clover.settings.nightLight, 'off')

  clover.versions = []
  clover.storeId = 'a000000000000003'
  clover.previousStoreId = null
  clover.settings = { ...firstSettings, quietEndMinute: 390 }
  const other = await open(phone(1))
  await restored(other, read.file)
  assert.deepEqual(clover.settings, { ...firstSettings, ...night, quietEndMinute: 390 })

  // A second file, or the same one again, changes nothing here any more.
  Object.assign(clover.settings, { feedingGlow: 'off' })
  await restored(other, read.file)
  assert.equal(clover.settings.feedingGlow, 'off')
})

check('put your entries back: the copy goes, then what was waiting', async ({ clover, phone, open }) => {
  const browser = new Browser()
  let page = await open(phone(2), { browser })
  const wren = await logged(page, { kind: 'person', d: { json: '{"name":"Wren"}' } })
  const { id } = await logged(page, { ...diaper, note: 'saved' })
  for (let i = 0; i < 80; i++) await logged(page, { ...diaper, note: `${i}` })
  await page.sync.poke()
  clover.fault = () => 'before'
  await page.edit(id, { note: 'edited' })
  const waits = await logged(page, { ...diaper, note: 'waits' })
  page.kill()

  clover.fault = () => 'none'
  clover.versions = [person(900, 1, 'Ash')]
  clover.storeId = 'a000000000000002'
  clover.people = [1, 2]
  page = await open(phone(2), { browser })
  assert.deepEqual([page.state.value.records, page.state.value.other], ['other', 'different'])
  const plan = ready(await page.restorer.planBack())
  assert.equal(plan.summary.adds, 82)
  let sent = 0
  clover.fault = (path) => (path === 'restore' && ++sent === 2 ? 'after' : 'none')
  await page.restorer.start(plan)
  await ended(page)
  assert.equal(page.restorer.state.value?.state, 'over')
  await page.sync.poke()
  assert.deepEqual([page.state.value.records, page.waiting.value, page.held.value.length], ['fine', 0, 0])
  assert.deepEqual([clover.latest(id)?.note, clover.latest(waits.id)?.note], ['edited', 'waits'])
  assert.ok(clover.latest(wren.id))
  assert.equal(shown(page, id)?.save, 'saved')
})

// ---- Start over ----

async function family(at: Parameters<Parameters<typeof check>[1]>[0]) {
  const { phone, open } = at
  const [mine, theirs] = [await open(phone(1)), await open(phone(2))]
  await logged(mine, { kind: 'person', d: { json: '{"name":"Wren","color":"#aa3355"}' } })
  await mine.sync.poke()
  await logged(theirs, diaper)
  await theirs.sync.poke()
  await mine.sync.poke('changes')
  return { mine, theirs }
}

check('start over: the first entry is who asked, and the other phone is told', async (at) => {
  const { clover } = at
  const { mine, theirs } = await family(at)
  assert.deepEqual(await mine.startOver(), { ok: false, why: 'late' })
  assert.equal(await mine.askToStartOver(), 60)
  assert.deepEqual(await mine.startOver(), { ok: true })
  await mine.sync.poke('hello')
  assert.equal(mine.state.value.records, 'erasing')
  const refused = await mine.log(diaper)
  assert.equal(!refused.ok && refused.why, 'erasing')
  clover.erased('a000000000000002')
  await mine.sync.poke('hello')
  await mine.sync.poke()
  assert.deepEqual(clover.versions.map((one) => [one.kind, one.d]), [['person', { json: '{"name":"Wren","color":"#aa3355"}', number: 1 }]])
  assert.deepEqual([mine.entries.value.size, mine.state.value.records, mine.waiting.value], [1, 'fine', 0])

  clover.fault = () => 'none'
  await theirs.sync.poke('hello')
  assert.deepEqual([theirs.state.value.records, theirs.state.value.other, theirs.entries.value.size > 0], ['other', 'erased', true])
  assert.ok((await theirs.copyBackup())!.entries >= 1)
  await theirs.forget()
  assert.deepEqual([theirs.entries.value.size > 1, theirs.copy.value?.storeId], [false, 'a000000000000002'])
})

for (const first of ['a file, and then the other phone', 'the other phone alone']) check(`start over, and all back from ${first}`, async (at) => {
  const { clover } = at
  const { mine, theirs } = await family(at)
  const read = await readBackup((await mine.backup()).file)
  assert.ok(read.ok)
  const later = await logged(theirs, { ...diaper, note: 'after the file' })
  await theirs.sync.poke()
  // A restore that was stopped was for what's gone now.
  await mine.restorer.start(ready(await mine.restorer.plan(fileOf([entry(1)]))))
  await mine.restorer.stop()
  await mine.askToStartOver()
  assert.deepEqual(await mine.startOver(), { ok: true })
  assert.equal(mine.restorer.state.value, null)
  clover.erased('a000000000000002')
  await mine.sync.poke('hello')
  await mine.sync.poke()
  clover.fault = () => 'before'
  await theirs.edit(later.id, { note: 'and never sent' })
  clover.fault = () => 'none'
  await theirs.sync.poke('hello')

  const hasFile = first.startsWith('a file')
  if (hasFile) await restored(mine, read.file)
  const plan = ready(await theirs.restorer.planBack())
  assert.equal(plan.summary.adds, hasFile ? 1 : 2)
  assert.equal(clover.latest(later.id), undefined) // Nothing goes before somebody says so.
  assert.deepEqual(await theirs.restorer.start(plan), { ok: true })
  await ended(theirs)
  await theirs.sync.poke()
  assert.deepEqual([theirs.state.value.records, theirs.waiting.value, clover.latest(later.id)?.note], ['fine', 0, 'and never sent'])
  assert.deepEqual(clover.versions.filter((one) => one.rev === 1).map((one) => one.kind).sort(), ['diaper', 'diaper', 'person'])
})

check('start over: a lost answer, a Clover that is busy, and one that says no', async (at) => {
  const { clover, pass } = at
  const { mine } = await family(at)
  await mine.askToStartOver()
  let tries = 0
  clover.fault = (path) => (path === 'erase' ? (['not_saved', 'before', 'after'] as const)[tries++] ?? 'none' : 'none')
  assert.deepEqual(await mine.startOver({ name: 'Wren R' }), { ok: true })
  assert.equal(clover.state, 'erasing')
  clover.erased('a000000000000002')
  await mine.sync.poke('hello')
  await mine.sync.poke()
  assert.match(JSON.stringify(clover.versions[0]?.d), /Wren R/)

  await mine.askToStartOver()
  clover.token = 'another phone asked'
  await assert.rejects(mine.startOver(), { code: 'wrong_token' })
  assert.ok((await mine.log(diaper)).ok, 'nothing was erased, so it can be used')
  await mine.askToStartOver()
  pass(61)
  assert.deepEqual(await mine.startOver(), { ok: false, why: 'late' })
})

check('start over: the page closes before the answer, and nothing was erased', async (at) => {
  const { clover, phone, open, pass } = at
  const [who, browser] = [phone(1), new Browser()]
  const page = await open(who, { browser, pause: () => new Promise(() => {}) })
  await logged(page, { kind: 'person', d: { json: '{"name":"Wren"}' } })
  await page.sync.poke()
  await page.askToStartOver()
  let lost = false
  clover.fault = (path) => (path === 'erase' ? ((lost = true), 'before') : 'none')
  void page.startOver()
  await until(() => lost, 'it asks')
  page.kill()
  const again = await open(who, { browser })
  assert.equal(again.state.value.records, 'erasing')
  // By itself, once the token's time is up
  pass(60)
  await again.sync.poke('hello')
  assert.equal(again.state.value.records, 'erasing')
  pass(1)
  await until(() => again.state.value.records === 'fine', 'it can be used again')
  assert.ok((await again.log(diaper)).ok)
})
