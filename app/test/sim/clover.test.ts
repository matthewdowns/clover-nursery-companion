// The app's core against the real firmware.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Api, ApiError } from '../../src/core/api.ts'
import { kinds } from '../../src/core/kinds.ts'
import { sameContent } from '../../src/core/model.ts'
import type { Entry, NewEntry } from '../../src/core/types.ts'
import { random, until } from '../page.ts'
import { Board, Phone } from './board.ts'

type Page = Awaited<ReturnType<Phone['open']>>
const diaper: NewEntry = { kind: 'diaper', d: { what: 'wet' } }

interface Home {
  board: Board
  wren: Phone
  page: Page
  open(phone: Phone, more?: Parameters<Phone['open']>[0]): Promise<Page>
  second(): Promise<{ ash: Phone; other: Page }>
}

// A Clover that Wren has joined, with Wren and Ash in it as people
const check = (name: string, work: (home: Home) => Promise<void>) =>
  test(name, { timeout: 120_000 }, async () => {
    const board = await Board.start()
    const pages: Page[] = []
    const open: Home['open'] = async (phone, more) => {
      const page = await phone.open(more)
      pages.push(page)
      await page.sync.poke()
      return page
    }
    try {
      const wren = new Phone(board)
      const page = await open(wren)
      assert.deepEqual([page.state.value.access, page.state.value.claimed], ['notJoined', false])
      await page.join({ code: await board.code(), name: "Wren's phone" })
      assert.equal(page.state.value.access, 'joined')
      for (const called of ['Wren', 'Ash']) await logged(page, { kind: 'person', d: { json: JSON.stringify({ name: called }) } })
      await saved(page)
      const second = async () => {
        const ash = new Phone(board)
        const other = await open(ash)
        const asked = await other.join({ name: "Ash's phone" })
        assert.ok(asked.waiting)
        const { requests } = await page.api.access()
        assert.equal(requests[0]?.phrase, asked.phrase)
        assert.ok((await other.checkJoin(asked.request, asked.secret)).waiting)
        await page.api.allow(asked.request, 2)
        assert.ok(!(await other.checkJoin(asked.request, asked.secret)).waiting)
        assert.equal(other.state.value.access, 'joined')
        return { ash, other }
      }
      await work({ board, wren, page, open, second })
    } finally {
      for (const one of pages) one.kill()
      await board.kill()
    }
  })

async function logged(page: Page, wish: NewEntry) {
  const outcome = await page.log(wish)
  assert.ok(outcome.ok, JSON.stringify(outcome))
  return outcome
}

async function saved(page: Page) {
  for (let i = 0; i < 40 && page.waiting.value; i++) {
    await page.sync.poke()
    if (page.waiting.value) await new Promise((go) => setTimeout(go, 100))
  }
  assert.deepEqual([page.waiting.value, page.held.value], [0, []])
}
const shown = (page: Page, id: string) => page.entries.value.get(id)

// Everything Clover has, asked for from the start
async function everything(page: Page) {
  const all = new Map<string, Entry>()
  for (let since = 0, more = true; more; ) {
    const got = await page.api.changes(since).catch(async (error: ApiError) => {
      if (error.code !== 'starting') throw error
      await new Promise((go) => setTimeout(go, 50))
      return null
    })
    if (!got) continue
    for (const one of got.entries) all.set(one.id, one)
    more = got.more
    since = got.next
  }
  return all
}

check('joining: a wrong code, a lost reply, and a second parent', async ({ board, page, wren, second }) => {
  assert.equal(page.state.value.you?.role, 'parent')
  const stranger = new Phone(board)
  const api = new Api({ origin: board.origin, fetch: stranger.fetch })
  await assert.rejects(api.joinWithCode('00000000'), (error: ApiError) => error.code === 'wrong_code' && error.status === 403 && error.say !== '')
  await assert.rejects(api.now(), (error: ApiError) => error.code === 'not_joined')
  const { other } = await second()
  assert.deepEqual([other.state.value.you?.person, other.state.value.you?.role], [2, 'parent'])
  // A helper's code still works when Clover's first answer to it is lost.
  const { code } = await page.api.invite({ name: 'Jo', person: 2, may: ['bottle'] })
  stranger.loss = () => 'after'
  await assert.rejects(api.joinWithCode(code), (error: ApiError) => error.unanswered)
  stranger.loss = () => 'none'
  const reply = await api.joinWithCode(code)
  assert.ok(!reply.waiting && reply.role === 'helper')
  assert.ok(wren.cookie)
})

check('two phones: each hears of the other at once', async ({ wren, page, open, second }) => {
  const { ash, other } = await second()
  page.kill()
  other.kill()
  const [mine, theirs] = [await open(wren, { openStream: wren.stream, tab: 'w' }), await open(ash, { openStream: ash.stream, tab: 'a' })]
  await until(() => mine.state.value.link === 'live' && theirs.state.value.link === 'live', 'both are live')
  const { id } = await logged(mine, { kind: 'bottle', running: true })
  await until(() => shown(theirs, id)?.save === 'saved', 'Ash sees it')
  assert.equal(theirs.running.value[0]?.entry.by, 1)
  const refused = await theirs.log({ kind: 'bottle', running: true })
  assert.equal(!refused.ok && refused.why, 'running')
  assert.ok((await theirs.stop(id, shown(theirs, id)!.entry.at + 1)).ok)
  await until(() => shown(mine, id)?.entry.running === undefined && shown(mine, id)?.save === 'saved', 'Wren sees it stop')
  assert.equal(shown(mine, id)?.entry.editedBy, 2)
  assert.equal(mine.running.value.length, 0)
})

check('every action does here what it does on Clover', async ({ page }) => {
  const at = page.now() - 3000
  const { id } = await logged(page, { kind: 'breast', at, running: true, d: { sides: [{ side: 'left', at }] } })
  const steps: (() => ReturnType<Page['stop']>)[] = [
    () => page.switchSide(id, 'right', at + 600),
    () => page.stop(id, at + 900),
    () => page.keepGoing(id),
    () => page.startedAt(id, at - 60),
    () => page.stoppedAt(id, at + 300),
    () => page.edit(id, { note: 'By the window. <b>Not bold</b>', d: { latch: 'good' } }),
    () => page.edit(id, { note: null }),
    () => page.remove(id),
    () => page.putBack(id),
    () => page.share('units', { volume: 'oz' }),
    () => page.share('family', { dayStart: 300 }),
    () => page.log({ kind: 'temperature', d: { value: 98.6, unit: 'F', how: 'ear' } }),
    () => page.log({ kind: 'growth', d: { grams: 3415, lengthMm: 508 } }),
    () => page.log({ kind: 'bottle', at, end: at + 600, d: { ml: 88.7, contents: 'mixed' } }),
  ]
  for (const [i, step] of steps.entries()) {
    const done = await step()
    assert.ok(done.ok, `step ${i}: ${JSON.stringify(done)}`)
    const before = shown(page, done.id)?.entry ?? done.receipt.after
    await saved(page)
    const is = (await everything(page)).get(done.id)!
    assert.equal(Boolean(is.removed), Boolean(before.removed), `step ${i}`)
    if (!is.removed) assert.ok(sameContent(is, before), `step ${i}: ${JSON.stringify(is)} should be ${JSON.stringify(before)}`)
  }
  assert.equal(page.units.value.volume, 'oz')
})

check('the largest text of every kind is taken by both', async ({ page }) => {
  for (const [kind, rule] of Object.entries(kinds)) {
    for (const [name, field] of Object.entries(rule.fields)) {
      if (field.is !== 'text' || name === 'json' || name === 'month') continue
      const wish = { kind, d: { [name]: 'é'.repeat(Math.floor(field.most / 2)) } } as unknown as NewEntry
      await logged(page, wish)
      const long = await page.log({ kind, d: { [name]: 'x'.repeat(field.most + 1) } } as unknown as NewEntry)
      assert.equal(!long.ok && long.why, 'field', `${kind}.${name}`)
    }
  }
  await saved(page)
})

check('logged offline, then sent when Clover is back', async ({ wren, page, open, second }) => {
  const { other } = await second()
  wren.loss = () => 'before'
  const at = page.now() - 2000
  const feed = await logged(page, { kind: 'bottle', at, running: true, d: { ml: 90 } })
  await page.stop(feed.id, at + 900)
  const ids = [feed.id]
  for (let i = 0; i < 60; i++) ids.push((await logged(page, { ...diaper, at: at + i, note: `offline ${i}` })).id)
  await page.sync.poke()
  assert.deepEqual([page.state.value.link, page.waiting.value, shown(page, ids[1]!)?.save], ['away', 61, 'waiting'])
  // The phone is put away and opened again before Clover can be reached.
  page.kill()
  wren.loss = () => 'none'
  const again = await open(wren)
  await saved(again)
  assert.ok(ids.every((id) => shown(again, id)?.save === 'saved'))
  await other.sync.poke('changes')
  assert.ok(ids.every((id) => shown(other, id)))
  assert.equal(shown(other, feed.id)?.entry.end, at + 900)
})

check('when answers are lost, sending again saves nothing twice', async ({ wren, page }) => {
  let lost = 0
  wren.loss = (path, post) => (post && path.endsWith('changes') && lost++ < 3 ? 'after' : 'none')
  const { id } = await logged(page, { ...diaper, note: 'once' })
  await page.edit(id, { note: 'twice' })
  await saved(page)
  assert.ok(lost > 3)
  const same = [...(await everything(page)).values()].filter((one) => one.kind === 'diaper')
  assert.deepEqual(same.map((one) => [one.id, one.note]), [[id, 'twice']])
  const { versions } = await page.api.history(id)
  assert.equal(versions.length, same[0]!.rev)
})

check('two phones change the same entry', async ({ page, second }) => {
  const { other } = await second()
  const { id } = await logged(page, { kind: 'bottle', d: { ml: 60 } })
  await saved(page)
  await other.sync.poke('changes')
  await other.edit(id, { note: 'warm' })
  await saved(other)
  await page.edit(id, { d: { ml: 80 } })
  await saved(page)
  assert.equal(shown(page, id)?.entry.note, 'warm')
  await other.edit(id, { d: { ml: 100 } })
  await other.sync.poke()
  const held = shown(other, id)?.held
  assert.equal(held?.held?.why, 'conflict')
  await other.keepMine(held!.n)
  await saved(other)
  const is = (await everything(page)).get(id)!
  assert.deepEqual([is.kind === 'bottle' && is.d.ml, is.note], [100, 'warm'])
})

check('a phone that was taken out', async ({ ...home }) => {
  const { page, second } = home
  const { ash, other } = await second()
  other.kill()
  const live = await home.open(ash, { openStream: ash.stream })
  await until(() => live.state.value.link === 'live', 'live')
  await page.api.removePhone(live.state.value.you!.phone)
  await until(() => live.state.value.access === 'removed', 'it finds out by itself', 15_000)
  const refused = await live.log(diaper)
  assert.equal(!refused.ok && refused.why, 'notJoined')
  await assert.rejects(page.api.removePhone(1), (error: ApiError) => error.code === 'last_parent')
})

check('a helper', async ({ board, page, open }) => {
  await logged(page, { kind: 'note', note: 'only for parents' })
  await saved(page)
  const { code, phone } = await page.api.invite({ name: 'Jo', person: 2, may: ['bottle'] })
  const jo = new Phone(board)
  const theirs = await open(jo)
  await theirs.join({ code })
  assert.equal(theirs.state.value.you?.role, 'helper')
  assert.ok(![...theirs.entries.value.values()].some((one) => one.entry.kind === 'note'))
  const { id } = await logged(theirs, { kind: 'bottle', d: { ml: 60 } })
  await saved(theirs)
  const may = await logged(theirs, diaper)
  await theirs.sync.poke()
  assert.deepEqual([shown(theirs, may.id)?.save, shown(theirs, may.id)?.held?.held?.field], ['notSaved', 'kind'])
  await page.api.changePhone(phone, { ends: page.now() + 2 })
  board.type('!wait 5')
  await new Promise((go) => setTimeout(go, 200))
  await theirs.sync.poke('hello')
  assert.equal(theirs.state.value.access, 'ended')
  await until(() => !shown(theirs, id), "the helper's copy is gone")
})

check('every live place taken: it asks in turn instead', async ({ board, wren, page, open }) => {
  page.kill()
  const others = [1, 2, 3, 4].map((n) => {
    const phone = new Phone(board)
    phone.cookie = wren.cookie
    return phone.stream(`${board.origin}/api/v2/live?tab=t${n}`, () => {}, () => {})
  })
  const mine = await open(wren, { openStream: wren.stream, tab: 'fifth' })
  try {
    await until(() => mine.state.value.link === 'polling' || mine.state.value.link === 'live', 'it finds a way', 15_000)
    const { id } = await logged(mine, diaper)
    await saved(mine)
    assert.equal(shown(mine, id)?.save, 'saved')
  } finally {
    for (const one of others) one.close()
  }
})

check('the power is cut in the middle of saving, again and again', async ({ board, wren, page, open }) => {
  const dice = random(7)
  let mine = page
  const ids = new Set<string>()
  const confirmed = new Map<string, number>()
  let [cuts, partly] = [0, 0]
  for (let round = 0; round < 100 && (cuts < 12 || !partly); round++) {
    wren.loss = () => 'before'
    for (let i = 0; i < 40; i++) ids.add((await logged(mine, { ...diaper, note: `round ${round}, ${i} ${'x'.repeat(dice.below(900))}` })).id)
    await mine.sync.poke()
    // The plug is pulled soon after the save has set off: before, during or after the write.
    let cut: Promise<unknown> | undefined
    wren.loss = (path, post) => {
      if (post && path.endsWith('changes') && !cut) {
        cut = new Promise((go) => setTimeout(go, 2 ** dice.below(5) - 1)).then(() => board.kill())
      }
      return 'none'
    }
    await mine.sync.poke()
    if (mine.waiting.value) cuts++
    await cut
    for (const { entry, save } of mine.entries.value.values()) if (save === 'saved') confirmed.set(entry.id, entry.rev)
    if (dice.chance(0.3)) {
      mine.kill()
      wren.loss = () => 'before'
      mine = await open(wren)
    }
    wren.loss = () => 'none'
    await board.boot()
    // What was said to be saved is there after the cut.
    const there = await everything(mine)
    for (const [id, rev] of confirmed) assert.ok((there.get(id)?.rev ?? 0) >= rev, `${id} was lost in round ${round}`)
    if (there.size > confirmed.size) partly++
    await saved(mine)
  }
  assert.ok(cuts >= 12, `only ${cuts} cuts came before the answer`)
  assert.ok(partly > 0, 'no cut came after some of it was on flash')
  const there = [...(await everything(mine)).values()].filter((one) => one.kind === 'diaper')
  assert.deepEqual(there.map((one) => one.id).sort(), [...ids].sort())
  assert.ok(there.every((one) => one.rev === 1))
})

check('another Clover at the same address', async ({ wren, page, open }) => {
  const { id } = await logged(page, diaper)
  await saved(page)
  wren.loss = () => 'before'
  const waits = await logged(page, { ...diaper, note: 'waits' })
  page.kill()
  const board = await Board.start()
  const moved = new Phone(board)
  // The simulator's clock isn't today's, and what's older than two weeks isn't loaded by itself.
  const now = () => Date.now() - page.phoneClockOff * 1000
  const elsewhere = { browser: wren.browser, fetch: moved.fetch, origin: board.origin, now }
  try {
    const mine = await open(wren, elsewhere)
    assert.equal(mine.state.value.records, 'other')
    assert.ok(shown(mine, id))
    await mine.sync.startAgain({ keepWaiting: true })
    await mine.join({ code: await board.code() })
    await saved(mine)
    const there = [...(await everything(mine)).values()]
    assert.deepEqual(there.map((one) => one.id), [waits.id])
    assert.equal(shown(mine, id), undefined)
  } finally {
    await board.kill()
  }
})

check('two phones and random losses and power cuts', async ({ board, wren, page, open, second }) => {
  const { ash, other } = await second()
  const dice = random(Number(process.env.FUZZ_SEED ?? 11))
  const phones = [{ phone: wren, page }, { phone: ash, page: other }]
  const ids = new Set<string>()
  for (const { phone } of phones) phone.loss = () => (dice.chance(0.35) ? dice.pick(['before', 'after'] as const) : 'none')
  for (let step = 0; step < 150; step++) {
    const one = dice.pick(phones)
    const what = dice.below(20)
    const all = [...one.page.entries.value.values()].filter(({ entry }) => ids.has(entry.id))
    const entry = all.length ? dice.pick(all).entry : undefined
    if (what < 7) ids.add((await logged(one.page, { ...diaper, note: `step ${step}` })).id)
    else if (what < 10 && entry) await one.page.edit(entry.id, { note: `edited ${step}` })
    else if (what === 10 && entry) await one.page.remove(entry.id)
    else if (what < 13) {
      const done = await one.page.log({ kind: 'bottle', running: true, note: `step ${step}` })
      if (done.ok) ids.add(done.id)
    } else if (what < 15 && entry?.running) await one.page.stop(entry.id)
    else if (what < 18) await one.page.sync.poke('changes')
    else if (what === 18) {
      one.page.kill()
      one.page = await open(one.phone)
    } else {
      const sending = one.page.sync.poke()
      await new Promise((go) => setTimeout(go, dice.below(5)))
      await board.kill()
      await sending
      await board.boot()
    }
  }
  for (const { phone } of phones) phone.loss = () => 'none'
  // A person decides about whatever was turned down.
  await until2(phones.map((one) => one.page), async (mine) => {
    await mine.sync.poke('hello', 'changes')
    const held = mine.held.value[0]
    if (!held) return mine.waiting.value === 0
    if (held.held!.why === 'running') await mine.stopOther(held.n)
    else if (!(await mine.keepMine(held.n))) {
      if (held.change.op === 'create') ids.delete(held.id)
      await mine.letGo(held.n)
    }
    return false
  })
  const there = await everything(phones[0]!.page)
  const mine = [...there.values()].filter((one) => one.kind === 'diaper' || one.kind === 'bottle')
  for (const id of ids) {
    // One that was removed before it was ever sent never got there.
    assert.ok(there.has(id) || phones.every((one) => !shown(one.page, id)), `${id} was lost`)
  }
  assert.ok(mine.every((one) => ids.has(one.id)))
  for (const { page: one } of phones) {
    await one.sync.poke('changes')
    const seen = [...one.entries.value.values()].map(({ entry, save }) => `${entry.id} ${entry.rev} ${save}`).sort()
    assert.deepEqual(seen, [...there.values()].filter((entry) => !entry.removed).map((entry) => `${entry.id} ${entry.rev} saved`).sort())
  }
})

async function until2(pages: Page[], settle: (page: Page) => Promise<boolean>) {
  for (let round = 0; round < 100; round++) {
    let done = true
    for (const one of pages) if (!(await settle(one))) done = false
    if (done) return
    await new Promise((go) => setTimeout(go, 50))
  }
  throw new Error(`it never settles: ${JSON.stringify(pages.map((one) => [one.state.value.link, one.held.value, one.waiting.value]))}`)
}
