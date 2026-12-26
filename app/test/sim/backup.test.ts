// Backup, restore and start over against the real firmware.
import assert from 'node:assert/strict'
import { readBackup, type BackupFile } from '../../src/core/backup.ts'
import { atFirst, type Ready, type Unready } from '../../src/core/restore.ts'
import { singleIds } from '../../src/core/kinds.ts'
import { familyOf } from '../../src/core/shared.ts'
import type { Entry, NewEntry } from '../../src/core/types.ts'
import { random, until, type PageOptions } from '../page.ts'
import { Board, Phone } from './board.ts'
import { check, diaper, everything, logged, saved, shown, type Home, type Page } from './home.ts'

const person = (name: string): NewEntry => ({ kind: 'person', d: { json: JSON.stringify({ name }) } })

async function fileOf(page: Page, blob?: Blob): Promise<BackupFile> {
  const read = await readBackup(blob ?? (await page.backup()).file)
  assert.ok(read.ok)
  assert.equal(read.file.trouble, null)
  return read.file
}
function ready(got: { ok: true; ready: Ready } | Unready): Ready {
  assert.ok(got.ok, JSON.stringify(got))
  return got.ready
}
const ended = (page: Page) => until(() => !['going', undefined].includes(page.restorer.state.value?.state), 'the restore ends', 60_000)
async function restored(page: Page, file: BackupFile) {
  assert.deepEqual(await page.restorer.start(ready(await page.restorer.plan(file))), { ok: true })
  await ended(page)
  return page.restorer.state.value!
}

// The same versions, but for their place in the log and the phones, which a new Clover doesn't know
function same(before: Entry[], after: Entry[], but: (entry: Entry) => boolean = () => false) {
  const lines = (all: Entry[]) =>
    new Map(
      all.filter((one) => !but(one)).map((one) => {
        const { seq: _, phone: _phone, editedPhone: _edited, ...rest } = one
        return [`${one.id} ${one.rev}`, JSON.stringify(Object.entries(rest).sort())]
      }),
    )
  const [first, then] = [lines(before), lines(after)]
  assert.deepEqual([...then.keys()].sort(), [...first.keys()].sort())
  for (const [key, line] of first) assert.equal(then.get(key), line)
}

// A few weeks in a house: every kind of entry, with edits, removals, and a feed that's still going
async function lived(page: Page, days = 20) {
  const now = page.now()
  await logged(page, { kind: 'child', d: { json: '{"name":"Robin"}' } })
  await saved(page)
  await page.share('family', { dayStart: 300, colour: 'violet' })
  await page.share('units', { volume: 'oz' })
  await page.share('units', { weight: 'lb' })
  const ids: string[] = []
  for (let day = 0; day < days; day++) {
    const at = now - 3600 - day * 86400
    ids.push((await logged(page, { kind: 'bottle', at, end: at + 900, d: { ml: 90 + day, contents: 'formula' } })).id)
    ids.push((await logged(page, { kind: 'sleep', at: at - 7200, end: at - 3600, note: 'In the crib. Très calme' })).id)
    ids.push((await logged(page, { ...diaper, at: at - 100 })).id)
    ids.push((await logged(page, { kind: 'breast', at: at - 20000, end: at - 19000, d: { sides: [{ side: 'left', at: at - 20000, end: at - 19400 }, { side: 'right', at: at - 19400, end: at - 19000 }] } })).id)
  }
  await logged(page, { kind: 'temperature', d: { value: 98.6, unit: 'F', how: 'ear' } })
  await logged(page, { kind: 'medicine', d: { name: 'Drops', givenBy: 2 } } as NewEntry)
  await saved(page)
  for (const [i, id] of ids.entries()) {
    if (i % 3 === 0) await page.edit(id, { note: `changed ${i}` })
    if (i % 9 === 0) await page.remove(id)
  }
  await saved(page)
  for (const [i, id] of ids.entries()) if (i % 18 === 0) await page.putBack(id)
  for (let i = 0; i < 130; i++) {
    await page.edit(ids[1]!, { note: `again ${i}` })
    await saved(page)
  }
  await logged(page, { kind: 'pump', running: true })
  await saved(page)
}

// Another Clover, with a phone in it
async function fresh(home: Home, name: string, more: Partial<PageOptions> = {}, phone?: Phone) {
  const board = await Board.start()
  phone ??= new Phone(board)
  const now = () => Date.now() - home.page.phoneClockOff * 1000
  const page = await home.open(phone, { now, ...more })
  await page.join({ code: await board.code(), name })
  await page.sync.poke()
  assert.equal(page.state.value.access, 'joined')
  return { board, phone, page }
}

check('there and back: a new Clover has every version the old one had', async (home) => {
  const { page, second } = home
  const { other } = await second()
  await lived(page)
  await other.sync.poke('changes')
  for (const { entry } of [...other.entries.value.values()].filter((one) => one.entry.kind === 'sleep').slice(0, 5)) {
    await other.edit(entry.id, { note: 'Ash was here' })
  }
  await saved(other)
  const night = { quietStartMinute: 1200, darkLux: 2.5, nightLight: 'on', nightLightLevel: 30, feedingGlow: 'on' } as const
  await page.api.setSettings({ ...night, temperatureOffsetC: -1.5 }) // The last is this board's own.
  const file = await fileOf(page)
  assert.ok(file.versions.length > 200)
  // On the Clover it came from, nothing happens.
  const here = await restored(page, file)
  assert.deepEqual([here.tally.here, here.tally.added, here.tally.updated, here.tally.kept], [here.count, 0, 0, 0])
  same(file.versions, (await fileOf(page)).versions)

  const { board, page: mine } = await fresh(home, "Wren's phone")
  try {
    const first = await mine.api.settings()
    assert.deepEqual(first, { ...first, ...atFirst })
    // Somebody opened the settings before the restore, and changed nothing.
    await mine.share('family', { dayStart: 360 })
    await saved(mine)
    const plan = ready(await mine.restorer.plan(file, { you: 1 }))
    assert.equal(plan.askYou, false)
    assert.deepEqual(plan.people.map((one) => [one.name, one.from, one.to]), [['Wren', 1, 1], ['Ash', 2, 2]])
    assert.equal(plan.summary.running, 1)
    assert.deepEqual(await mine.restorer.start(plan), { ok: true })
    await ended(mine)
    const got = mine.restorer.state.value!
    assert.deepEqual([got.state, got.thinned, got.asks.length], ['over', 0, 0])
    assert.deepEqual([got.tally.kept, got.tally.refused, got.tally.updated], [0, 0, 1])
    const after = await fileOf(mine)
    same(file.versions, after.versions, (one) => one.kind === 'family')
    assert.ok(after.versions.every((one) => one.phone === 0 || one.kind === 'family'))
    await mine.sync.poke('changes')
    assert.deepEqual([mine.dayStart.value, mine.units.value.volume, mine.units.value.weight], [300, 'oz', 'lb'])
    assert.equal(familyOf(mine.single('family')).colour, 'violet')
    assert.deepEqual(await mine.api.settings(), { ...first, ...night })
    // It stays the phone's own Clover: what's logged next is kept as usual.
    await logged(mine, diaper)
    await saved(mine)
  } finally {
    await board.kill()
  }
})

check('the power is cut again and again during a restore', async (home) => {
  await lived(home.page, 80)
  const file = await fileOf(home.page)
  const { board, phone, page } = await fresh(home, "Wren's phone")
  const dice = random(Number(process.env.FUZZ_SEED ?? 5))
  const now = () => Date.now() - home.page.phoneClockOff * 1000
  let mine = page
  let cuts = 0
  try {
    let cut: Promise<unknown> | undefined
    phone.loss = (path, post) => {
      if (post && path.endsWith('restore') && !cut && cuts < 12 && dice.chance(0.9)) {
        cuts++
        cut = new Promise((go) => setTimeout(go, dice.below(5))).then(() => board.kill())
      }
      return dice.chance(0.1) ? 'after' : 'none'
    }
    const pause = () => new Promise<void>((go) => setTimeout(go, 20))
    mine.kill()
    mine = await home.open(phone, { now, pause })
    for (let tries = 0; ; tries++) {
      const got = await mine.restorer.plan(file, { you: 1 }).catch(() => null)
      if (got && (await mine.restorer.start(ready(got)).catch(() => null))?.ok) break
      assert.ok(tries < 20)
    }
    for (let i = 0; i < 2000 && mine.restorer.state.value?.state !== 'over'; i++) {
      await new Promise((go) => setTimeout(go, 10))
      if (mine.restorer.state.value?.state === 'paused') assert.fail(mine.restorer.state.value.why)
      if (!cut) continue
      await cut
      if (dice.chance(0.5)) {
        mine.kill()
        await board.boot()
        mine = await home.open(phone, { now, pause })
        await mine.restorer.look()
      } else await board.boot()
      cut = undefined
    }
    phone.loss = () => 'none'
    assert.equal(mine.restorer.state.value?.state, 'over')
    assert.ok(cuts >= 2, `only ${cuts} cuts`)
    const { tally, thinned } = mine.restorer.state.value!
    assert.deepEqual([tally.kept, tally.refused, thinned], [0, 0, 0])
    same(file.versions, (await fileOf(mine)).versions)
  } finally {
    await board.kill()
  }
})

check("a file from a phone's copy, with changes that were never sent", async (home) => {
  const { page, wren, board } = home
  await lived(page)
  await page.sync.poke('changes')
  const all = await everything(page)
  await board.kill()
  wren.loss = () => 'before'
  const waits = await logged(page, { ...diaper, note: 'after it broke' })
  const backup = (await page.copyBackup())!
  assert.deepEqual([backup.whole, backup.unsent, backup.entries, backup.versions], [true, 1, all.size + 1, all.size + 1])
  const file = await fileOf(page, backup.file)
  assert.deepEqual(file.copy, { whole: true, unsent: 1 })
  const next = await fresh(home, "Wren's phone")
  try {
    const got = await restored(next.page, file)
    assert.deepEqual([got.state, got.tally.added, got.tally.kept, got.tally.refused], ['over', all.size + 1, 0, 0])
    const there = await everything(next.page)
    same([...all.values()], [...there.values()].filter((one) => one.id !== waits.id))
    assert.equal(there.get(waits.id)?.note, 'after it broke')
  } finally {
    await next.board.kill()
  }
})

check('put your entries back, on a Clover where somebody else is first', async (home) => {
  const { page, wren } = home
  await lived(page, 10)
  await page.sync.poke('changes')
  const all = await everything(page)
  const feed = [...all.values()].find((one) => one.kind === 'bottle' && !one.removed)!
  wren.loss = () => 'before'
  await page.edit(feed.id, { note: 'never got there' })
  page.kill()

  const { board, page: jo } = await fresh(home, "Jo's phone")
  try {
    for (const name of ['Jo', 'Pip', 'Wren']) await logged(jo, person(name))
    await saved(jo)
    // Wren's phone keeps its storage, and joins as person 3.
    const moved = new Phone(board)
    const now = () => Date.now() - page.phoneClockOff * 1000
    const mine = await home.open(moved, { browser: wren.browser, now })
    const asked = await mine.join({ name: "Wren's phone" })
    assert.ok(asked.waiting)
    await jo.api.access()
    await mine.checkJoin(asked.request, asked.secret)
    await jo.api.allow(asked.request, 3)
    await mine.checkJoin(asked.request, asked.secret)
    assert.deepEqual([mine.state.value.access, mine.state.value.other], ['joined', 'different'])
    const refused = await mine.log(diaper)
    assert.equal(!refused.ok && refused.why, 'otherClover')

    const plan = ready(await mine.restorer.planBack())
    assert.deepEqual(plan.people.map((one) => [one.name, one.to]), [['Wren', 3], ['Ash', 4]])
    await mine.restorer.start(plan)
    await ended(mine)
    const got = mine.restorer.state.value!
    assert.deepEqual([got.state, got.tally.refused, got.tally.kept], ['over', 0, 0])
    await saved(mine)
    assert.deepEqual([mine.state.value.records, mine.state.value.other], ['fine', null])
    const there = await everything(mine)
    for (const one of all.values()) {
      if (one.kind === 'person') continue
      const is = there.get(one.id)!
      assert.deepEqual([is.at, is.kind, is.by, is.removed], [one.at, one.kind, one.by === 1 ? 3 : 4, one.removed])
    }
    assert.equal(there.get(feed.id)?.note, 'never got there')
    const medicine = [...there.values()].find((one) => one.kind === 'medicine')
    assert.equal((medicine?.d as { givenBy: number }).givenBy, 4)
    assert.deepEqual([...there.values()].filter((one) => one.kind === 'person').map((one) => one.kind === 'person' && one.d.number).sort(), [1, 2, 3, 4])
  } finally {
    await board.kill()
  }
})

check('start over, with a second phone looking on, and then the backup again', async (home) => {
  const { page, second, open, wren } = home
  const { ash, other } = await second()
  await lived(page, 5)
  const file = await fileOf(page)
  other.kill()
  ash.loss = (path, post) => (post && path.endsWith('changes') ? 'before' : 'none')
  const theirs = await open(ash, { openStream: ash.stream, tab: 'a' })
  await until(() => theirs.state.value.caughtUp && theirs.state.value.link === 'live', 'Ash is live')
  await logged(theirs, { ...diaper, note: 'only on this phone' })
  await assert.rejects(page.api.erase('0'.repeat(32)), { code: 'wrong_token', status: 403 })
  await page.askToStartOver()
  assert.deepEqual(await page.startOver(), { ok: true })
  await until(() => theirs.state.value.access === 'removed' && theirs.state.value.other === 'erased', 'Ash hears of it', 20_000)
  await until(() => page.state.value.records === 'fine' && page.waiting.value === 0 && page.entries.value.size === 1, 'Wren starts again', 20_000)
  const there = [...(await everything(page)).values()]
  assert.deepEqual(there.map((one) => [one.kind, one.rev]), [['person', 1]])
  assert.match(JSON.stringify(there[0]!.d), /Wren/)
  assert.equal(page.state.value.you?.person, 1)

  // Nothing is gone from Ash's phone until Ash says so.
  assert.equal(theirs.waiting.value, 1)
  const theirFile = await fileOf(theirs, (await theirs.copyBackup())!.file)
  assert.ok(theirFile.versions.some((one) => one.note === 'only on this phone'))
  assert.deepEqual(theirFile.copy, { whole: true, unsent: 1 })
  ash.loss = () => 'none'
  await theirs.forget()
  assert.deepEqual([theirs.state.value.access, theirs.state.value.records, theirs.entries.value.size, theirs.waiting.value], ['notJoined', 'fine', 0, 0])

  // A change of heart. This phone is known from before, so its number is kept.
  const got = await restored(page, file)
  assert.deepEqual([got.state, got.tally.kept, got.tally.refused], ['over', 0, 0])
  same(file.versions, (await fileOf(page)).versions, (one) => one.kind === 'person' && one.by === 1 && JSON.stringify(one.d).includes('Wren'))
  assert.ok((await everything(page)).get(singleIds.units))
  assert.ok(wren.cookie)
})

check('the power is cut while it starts over', async (home) => {
  const { board, wren } = home
  const dice = random(Number(process.env.FUZZ_SEED ?? 3))
  let { page } = home
  let interrupted = 0
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < 20; i++) await logged(page, { ...diaper, note: `round ${round}, ${i}` })
    await saved(page)
    const before = (await page.api.hello()).storeId
    let cut: Promise<unknown> | undefined
    wren.loss = (path, post) => {
      if (post && path.endsWith('erase') && !cut) cut = new Promise((go) => setTimeout(go, dice.below(8))).then(() => board.kill())
      return 'none'
    }
    await page.askToStartOver().catch(() => null)
    await cut // Only the second call is of interest.
    if (cut) {
      cut = undefined
      wren.loss = () => 'none'
      await board.boot()
      await until2(async () => (await page.api.hello()).storeId === before)
      await page.askToStartOver()
      wren.loss = (path, post) => {
        if (post && path.endsWith('erase') && !cut) cut = new Promise((go) => setTimeout(go, dice.below(8))).then(() => board.kill())
        return 'none'
      }
    }
    const asked = page.startOver().catch(() => null)
    await until2(async () => cut !== undefined)
    await cut
    if (dice.chance(0.5)) {
      page.kill()
      await board.boot()
      page = await home.open(wren)
    } else {
      await board.boot()
      await asked
    }
    wren.loss = () => 'none'
    // Either it was erased, and Wren is all there is, or it wasn't, and everything is.
    await until2(async () => {
      board.type('!wait 61')
      await page.sync.poke('hello', 'changes')
      const { records, now } = page.state.value
      return records === 'fine' && page.waiting.value === 0 && now !== null
    })
    const hello = await page.api.hello()
    const there = [...(await everything(page)).values()]
    if (hello.storeId === before) assert.ok(there.filter((one) => one.kind === 'diaper').length >= 20)
    else {
      interrupted++
      assert.equal(hello.previousStoreId, before)
      assert.deepEqual(there.map((one) => one.kind), ['person'])
    }
    assert.ok((await page.log({ ...diaper, note: 'it can be used' })).ok)
    await saved(page)
  }
  assert.ok(interrupted > 0, 'no cut came after it began')
})

async function until2(ready: () => Promise<boolean>) {
  for (let i = 0; i < 400; i++) {
    if (await ready().catch(() => false)) return
    await new Promise((go) => setTimeout(go, 50))
  }
  throw new Error('it never settles')
}

check('what runs on both, and a helper with a file', async (home) => {
  const { page, board } = home
  const feed = await logged(page, { kind: 'bottle', running: true })
  await saved(page)
  const file = await fileOf(page)
  const next = await fresh(home, "Wren's phone")
  try {
    const mine = await logged(next.page, { kind: 'bottle', running: true })
    await saved(next.page)
    const got = await restored(next.page, file)
    assert.deepEqual([got.state, got.asks.length, got.asks[0]?.other?.id], ['asking', 1, mine.id])
    const at = shown(page, feed.id)!.entry.at
    assert.equal(await next.page.restorer.answer(got.asks[0]!.i, { end: at + 1 }), true)
    await ended(next.page)
    assert.equal(next.page.restorer.state.value?.state, 'over')
    const is = (await everything(next.page)).get(feed.id)!
    assert.deepEqual([is.end, is.rev, is.running], [at + 1, 2, undefined])
  } finally {
    await next.board.kill()
  }
  const { code } = await page.api.invite({ name: 'Jo', person: 2, may: ['bottle'] })
  const theirs = await home.open(new Phone(board))
  await theirs.join({ code })
  assert.deepEqual(await theirs.restorer.plan(file), { ok: false, why: 'notAllowed' })
  await assert.rejects(theirs.askToStartOver(), { code: 'not_allowed' })
})
