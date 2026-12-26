// What screens can count on, with a Clover that can be made to fail in one exact way.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MemoryDb, openDb, PhoneFull, type Db, type Tx } from '../../src/core/db.ts'
import { phoneZone } from '../../src/core/time.ts'
import type { Entry, LiveEvent } from '../../src/core/types.ts'
import { check, diaper, logged, shown, start, type Page } from '../home.ts'
import { Browser, until } from '../page.ts'

check('an entry waits, then is saved, and only then says so', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  clover.fault = () => 'before'
  const { id } = await logged(page, diaper)
  await page.sync.poke()
  assert.equal(shown(page, id)?.save, 'waiting')
  assert.deepEqual([page.waiting.value, page.state.value.link], [1, 'away'])
  clover.fault = () => 'none'
  await page.sync.poke()
  assert.equal(shown(page, id)?.save, 'saved')
  assert.equal(page.waiting.value, 0)
  assert.equal(clover.versions.length, 1)
})

check('a page that was open for a while changes only what this person changed, and asks if the other parent changed the same', async ({ clover, phone, open }) => {
  const [robin, ash] = [await open(phone(1)), await open(phone(2))]
  const { id } = await logged(robin, { kind: 'temperature', d: { value: 38.1, unit: 'C', how: 'ear' } })
  await robin.sync.poke()
  await ash.sync.poke('changes')
  const was = shown(robin, id)!.entry
  assert.ok((await ash.edit(id, { d: { how: 'underarm' } })).ok)
  await ash.sync.poke()
  await robin.sync.poke('changes')

  // Its page sends all its fields.
  await robin.edit(id, { d: { value: 38.4, unit: 'C', how: 'ear' } }, was)
  await robin.sync.poke()
  assert.deepEqual(clover.latest(id)?.d, { value: 38.4, unit: 'C', how: 'underarm' })
  assert.equal(shown(robin, id)?.save, 'saved')
  const { length } = clover.versions
  assert.equal((await robin.edit(id, { at: was.at, d: { value: 38.1, unit: 'C', how: 'ear' } }, was)).ok, true)
  await robin.sync.poke()
  assert.equal(clover.versions.length, length, 'with nothing changed on it, a page sends nothing')

  await robin.edit(id, { d: { value: 38.9 } }, was)
  assert.deepEqual([shown(robin, id)?.save, shown(robin, id)?.held?.held?.why], ['notSaved', 'conflict'])
  assert.equal((shown(robin, id)?.entry as Entry<'temperature'>).d.value, 38.4, 'until somebody decides, it stays as it is')
  assert.equal(await robin.keepMine(shown(robin, id)!.held!.n), true)
  await robin.sync.poke()
  assert.deepEqual(clover.latest(id)?.d, { value: 38.9, unit: 'C', how: 'underarm' })
})

check('when the answer is lost, sending it again saves nothing twice', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  let lost = 0
  clover.fault = (path, post) => (post && path === 'changes' && lost++ < 2 ? 'after' : 'none')
  const { id } = await logged(page, diaper)
  await page.edit(id, { note: 'after the first try' })
  for (let i = 0; i < 4; i++) await page.sync.poke()
  assert.equal(clover.all().length, 1)
  assert.equal(clover.latest(id)?.note, 'after the first try')
  assert.equal(shown(page, id)?.save, 'saved')
})

check('a page that was closed while it was sending goes on after a reload', async ({ clover, phone, open, pass }) => {
  const browser = new Browser()
  const who = phone(1)
  const page = await open(who, { browser })
  clover.fault = (_path, post) => (post ? 'after' : 'none')
  const { id } = await logged(page, diaper)
  await until(() => clover.versions.length === 1, 'Clover has it')
  page.kill()
  clover.fault = () => 'none'
  pass(30)
  const again = await open(who, { browser })
  assert.equal(shown(again, id)?.save, 'saved')
  assert.equal(clover.versions.length, 1)
})

check('a page that was closed right after a tap loses nothing', async ({ clover, phone, open }) => {
  let text: string | null = '{"nonsense":'
  const words = { read: () => text, write: (next: string | null) => void (text = next) }
  const [browser, who] = [new Browser(), phone(1)]
  const disk = await openDb(browser.factory!)
  let stuck = false
  const db: Db = { lasting: true, close: () => disk.close(), run: (write, work) => (stuck && write ? new Promise(() => {}) : disk.run(write, work)) }
  const page = await open(who, { browser, words, db })
  await logged(page, diaper)
  assert.equal(text, null)
  stuck = true
  void page.log({ kind: 'bottle', d: { ml: 60 } })
  page.kill()
  const again = await open(who, { browser, words })
  await again.sync.poke()
  assert.deepEqual(clover.all().map(({ kind }) => kind).sort(), ['bottle', 'diaper'])
  assert.equal(text, null)
  await open(who, { browser, words })
  assert.equal(clover.versions.length, 2)
})

check('what was changed right before a page was closed is changed on the next one, once', async ({ clover, phone, open }) => {
  let text: string | null = null
  const words = { read: () => text, write: (next: string | null) => void (text = next) }
  const [browser, who] = [new Browser(), phone(1)]
  const disk = await openDb(browser.factory!)
  let stuck = false
  const db: Db = { lasting: true, close: () => disk.close(), run: (write, work) => (stuck && write ? new Promise(() => {}) : disk.run(write, work)) }
  const page = await open(who, { browser, words, db })
  const ids: string[] = []
  for (const wish of [{ kind: 'bottle', d: { ml: 90 } }, { kind: 'sleep', running: true }, { ...diaper, note: 'mine' }, { ...diaper, note: 'back' }, { kind: 'breast', running: true, d: { sides: [{ side: 'left', at: page.now() }] } }] as const) {
    ids.push((await logged(page, wish as never)).id)
    if (wish.kind === 'sleep') await page.stop(ids[1]!) // Only one thing runs at a time.
  }
  const [bottle, sleep, gone, back, feed] = ids as [string, string, string, string, string]
  await page.keepGoing(sleep)
  await page.remove(back)
  await page.sync.poke()
  assert.equal(text, null)
  const before = clover.versions.length

  stuck = true
  void page.edit(bottle, { d: { ml: 60 }, note: 'Slowly' })
  void page.stop(sleep)
  void page.remove(gone)
  void page.putBack(back)
  void page.switchSide(feed, 'right')
  const jotted = text
  page.kill()

  const again = await open(who, { browser, words })
  await again.sync.poke()
  const is = (id: string) => clover.latest(id)!
  assert.deepEqual([(is(bottle) as Entry<'bottle'>).d.ml, is(bottle).note, is(sleep).running ?? false, is(gone).removed, is(back).removed ?? false], [60, 'Slowly', false, true, false])
  assert.deepEqual((is(feed) as Entry<'breast'>).d.sides?.map(({ side }) => side), ['left', 'right'])
  assert.deepEqual([text, clover.versions.length], [null, before + 5])

  // One that was kept just before the page closed is still in the notes, and isn't done again.
  text = jotted
  again.kill()
  await (await open(who, { browser, words })).sync.poke()
  assert.deepEqual([text, clover.versions.length], [null, before + 5])
})

check('three tabs send each change once and show the same', async ({ clover, phone, open }) => {
  const browser = new Browser()
  const who = phone(1)
  const tabs = [await open(who, { browser }), await open(who, { browser }), await open(who, { browser })]
  const ids: string[] = []
  for (let i = 0; i < 9; i++) ids.push((await logged(tabs[i % 3]!, { ...diaper, note: `${i}` })).id)
  await Promise.all(tabs.map((one) => one.sync.poke()))
  await until(() => tabs.every((one) => one.waiting.value === 0), 'the queue empties')
  assert.equal(clover.versions.length, 9)
  for (const tab of tabs) {
    await until(() => ids.every((id) => shown(tab, id)?.save === 'saved'), 'every tab says saved')
  }
})

check('the same tile tapped twice is one entry', async ({ clover, clock, phone, open }) => {
  const page = await open(phone(1))
  const [one, two] = await Promise.all([page.log(diaper), page.log(diaper)])
  assert.ok(one.ok && two.ok && one.id === two.id)
  clock.ms += 2000
  assert.notEqual((await logged(page, diaper)).id, one.id)
  await page.sync.poke()
  assert.equal(clover.all().length, 2)
})

check('quick taps on + are all counted', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const { id } = await logged(page, { kind: 'bottle', d: { ml: 60 } })
  const more = (now: Entry) => ({ d: { ml: (now as Entry<'bottle'>).d.ml! + 10 } })
  await Promise.all([page.edit(id, more), page.edit(id, more), page.edit(id, more)])
  await page.sync.poke()
  assert.deepEqual(clover.latest(id)?.d, { ml: 90 })
})

check('undo takes back only what it did', async ({ clover, phone, open }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  const { id, receipt } = await logged(page, { kind: 'bottle', d: { ml: 60 } })
  await page.sync.poke()
  const edit = await page.edit(id, { d: { ml: 90 } })
  await page.sync.poke()
  await other.sync.poke('changes')
  assert.ok((await other.edit(id, { note: 'by the window' })).ok)
  await other.sync.poke()
  await page.sync.poke('changes')
  assert.ok(edit.ok && (await page.undo(edit.receipt)).ok)
  await page.sync.poke()
  const is = clover.latest(id)!
  assert.deepEqual([is.kind === 'bottle' && is.d.ml, is.note], [60, 'by the window'])
  // The amount has changed since, and that isn't this undo's to take back.
  const again = await page.undo(edit.receipt)
  assert.equal(!again.ok && again.why, 'changed')
  assert.ok((await page.undo(receipt)).ok)
  assert.equal(shown(page, id), undefined)
  await page.sync.poke()
  assert.equal(clover.latest(id)?.removed, true)
  assert.ok((await page.putBack(id)).ok)
  await page.sync.poke()
  assert.equal(shown(page, id)?.save, 'saved')
})

check('what someone sets is no longer assumed, and undo makes it so again', async ({ clover, phone, open }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  const { id } = await logged(page, { kind: 'bottle', assumed: ['ml', 'contents'], d: { ml: 60, contents: 'milk' } })
  const isAssumed = async (names: string[] | undefined, why: string) => {
    assert.deepEqual(shown(page, id)?.entry.assumed, names, `here, ${why}`)
    await page.sync.poke()
    assert.equal(shown(page, id)?.save, 'saved', why)
    assert.deepEqual(clover.latest(id)?.assumed, names, `at Clover, ${why}`)
  }
  await isAssumed(['ml', 'contents'], 'as it was logged')
  assert.ok((await page.edit(id, { note: 'warm', d: { ml: undefined } })).ok)
  await isAssumed(['ml', 'contents'], 'after a note')
  // The same amount again is someone saying that it's right.
  assert.ok((await page.edit(id, { d: { ml: 60 } })).ok)
  await isAssumed(['contents'], 'after its amount was confirmed')
  const last = await page.edit(id, { d: { contents: 'formula' } })
  await isAssumed(undefined, 'after what was in it was set')
  assert.ok(last.ok && (await page.undo(last.receipt)).ok)
  await isAssumed(['contents'], 'after an undo')
  // Meanwhile the other phone wrote something else.
  await other.sync.poke('changes')
  assert.ok((await page.edit(id, { d: { contents: 'donor' } })).ok)
  assert.ok((await other.edit(id, { note: 'by the window' })).ok)
  await other.sync.poke()
  await isAssumed(undefined, 'after a note from another phone')
  assert.equal(clover.latest(id)?.note, 'by the window')
})

check('two parents each correct something assumed in the same bottle, and nobody has to choose', async ({ clover, phone, open }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  const { id } = await logged(page, { kind: 'bottle', assumed: ['at', 'ml', 'contents'], d: { ml: 60, contents: 'milk' } })
  await page.sync.poke()
  await other.sync.poke('changes')
  // Both look at the same version. The first answer to this phone gets lost, so its second change has to wait for it.
  let lost = true
  clover.fault = (path, post) => {
    if (path !== 'changes' || !post || !lost) return 'none'
    lost = false
    return 'after'
  }
  assert.ok((await page.edit(id, { d: { ml: 90 } })).ok)
  await page.sync.poke()
  assert.ok((await page.edit(id, { note: 'sleepy' })).ok)
  assert.ok((await other.edit(id, { d: { contents: 'formula' } })).ok)
  await other.sync.poke()
  await page.sync.poke()
  assert.ok((await page.edit(id, { at: start - 60 })).ok)
  for (const one of [page, other, page]) await one.sync.poke()
  await other.sync.poke('changes')
  for (const one of [page, other]) {
    const is = shown(one, id)!
    assert.deepEqual([is.save, is.entry.kind === 'bottle' && is.entry.d, is.entry.at, is.entry.note, is.entry.assumed], ['saved', { ml: 90, contents: 'formula' }, start - 60, 'sleepy', undefined])
  }
})

check('a side that Clover suggested stays assumed when the feed began earlier', async ({ phone, open }) => {
  const page = await open(phone(1))
  const at = page.now()
  const { id } = await logged(page, { kind: 'breast', at, running: true, assumed: ['sides'], d: { sides: [{ side: 'left', at }] } })
  assert.ok((await page.startedAt(id, at - 300)).ok)
  const is = shown(page, id)!.entry
  assert.deepEqual([is.at, is.kind === 'breast' && is.d.sides, is.assumed], [at - 300, [{ side: 'left', at: at - 300 }], ['sides']])
  assert.ok((await page.edit(id, { d: { sides: [{ side: 'right', at: at - 300 }] } })).ok)
  assert.equal(shown(page, id)!.entry.assumed, undefined)
})

check('an entry undone before it was sent never reaches Clover, even if it is told twice', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  clover.fault = () => 'before'
  const { receipt } = await logged(page, diaper)
  await page.undo(receipt)
  clover.fault = () => 'none'
  await page.sync.poke()
  await page.sync.poke()
  assert.deepEqual(clover.all().filter((one) => !one.removed), [])
  assert.equal(page.entries.value.size, 0)
})

check('a feed: sides, a late start, stopping and going on', async ({ clover, phone, open, pass }) => {
  const page = await open(phone(1))
  const at = page.now()
  const { id } = await logged(page, { kind: 'breast', at, running: true, d: { sides: [{ side: 'left', at }] } })
  await page.sync.poke()
  pass(600)
  assert.ok((await page.switchSide(id, 'right')).ok)
  pass(300)
  assert.ok((await page.startedAt(id, at - 300)).ok)
  assert.ok((await page.stop(id)).ok)
  assert.equal(page.running.value.length, 0)
  await page.sync.poke()
  await page.sync.poke()
  const sides = [{ side: 'left', at: at - 300, end: at + 600 }, { side: 'right', at: at + 600, end: at + 900 }]
  const is = () => {
    const one = clover.latest(id)!
    return [one.at, one.end, one.running ?? false, one.kind === 'breast' && one.d.sides]
  }
  assert.deepEqual(is(), [at - 300, at + 900, false, sides])
  assert.ok((await page.keepGoing(id)).ok)
  await page.sync.poke()
  assert.deepEqual(is(), [at - 300, undefined, true, [sides[0], { side: 'right', at: at + 600 }]])
  // Stopped at a time before the second side began.
  assert.ok((await page.stoppedAt(id, at + 400)).ok)
  await page.sync.poke()
  assert.deepEqual(is(), [at - 300, at + 400, false, [{ side: 'left', at: at - 300, end: at + 400 }]])
})

check("what doesn't fit is turned down here, and nothing is kept", async ({ phone, open }) => {
  const page = await open(phone(1))
  const why = async (outcome: ReturnType<Page['log']>) => {
    const one = await outcome
    return one.ok ? 'ok' : one.why
  }
  assert.equal(await why(page.log({ ...diaper, at: page.now() + 600 })), 'future')
  assert.equal(await why(page.log({ kind: 'bottle', d: { ml: 5000 } })), 'field')
  const { id } = await logged(page, { kind: 'sleep', running: true })
  assert.equal(await why(page.log({ kind: 'sleep', running: true, note: 'another' })), 'running')
  assert.equal(await why(page.stop(id, page.now() - 60)), 'field')
  assert.equal(await why(page.stop('f'.repeat(16))), 'gone')
  assert.equal(page.entries.value.size, 1)
})

check('two feeds started apart: Clover keeps the first, and a person decides', async ({ clover, phone, open, pass }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  const first = await logged(other, { kind: 'bottle', running: true })
  await other.sync.poke()
  pass(60)
  const mine = await logged(page, { kind: 'bottle', running: true })
  await page.sync.poke()
  assert.equal(shown(page, mine.id)?.save, 'notSaved')
  const held = page.held.value[0]!
  assert.deepEqual([held.held?.why, held.held?.entry?.id], ['running', first.id])
  assert.equal(await page.stopOther(held.n), true)
  for (let i = 0; i < 3; i++) await page.sync.poke()
  assert.deepEqual([shown(page, first.id)?.entry.running, shown(page, mine.id)?.save], [undefined, 'saved'])
  assert.equal(clover.latest(mine.id)?.running, true)
})

check('a feed in the way can be stopped although it began later than now, by a clock that was wrong', async ({ clover, phone, open }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  const at = page.now() + 50
  const first = await logged(other, { kind: 'breast', at, running: true, d: { sides: [{ side: 'left', at }] } })
  await other.sync.poke()
  const mine = await logged(page, { kind: 'bottle', running: true })
  await page.sync.poke()
  assert.equal(await page.stopOther(page.held.value[0]!.n), true)
  for (let i = 0; i < 3; i++) await page.sync.poke()
  assert.deepEqual([clover.latest(first.id)?.end, clover.latest(mine.id)?.running, page.held.value.length], [at, true, 0])
})

check('a feed that was in the way stops mattering once this one is over', async ({ clover, phone, open, pass }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  await logged(other, { kind: 'bottle', running: true })
  await other.sync.poke()
  const mine = await logged(page, { kind: 'bottle', running: true })
  await page.sync.poke()
  assert.equal(page.held.value.length, 1)
  pass(300)
  assert.ok((await page.stop(mine.id)).ok)
  await page.sync.poke()
  assert.equal(shown(page, mine.id)?.save, 'saved')
  assert.equal(clover.latest(mine.id)?.end, start + 300)
})

check('two edits: different parts merge, and the same part asks', async ({ clover, phone, open }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  const { id } = await logged(page, { kind: 'bottle', d: { ml: 60 } })
  await page.sync.poke()
  await other.sync.poke('changes')
  await other.edit(id, { note: 'warm' })
  await other.sync.poke()
  await page.edit(id, { d: { ml: 80 } })
  await page.sync.poke()
  assert.equal(shown(page, id)?.save, 'saved')
  assert.equal(shown(page, id)?.entry.note, 'warm')
  await other.edit(id, { d: { ml: 100 } })
  await other.sync.poke()
  assert.equal(shown(other, id)?.save, 'notSaved')
  // It shows what Clover has, and keeps what was typed beside it.
  const seen = shown(other, id)!
  assert.equal(seen.entry.kind === 'bottle' && seen.entry.d.ml, 80)
  const { change } = seen.held!
  assert.deepEqual(change.op === 'edit' && change.set, { d: { ml: 100 } })
  assert.equal(await other.keepMine(seen.held!.n), true)
  await other.sync.poke()
  const is = clover.latest(id)!
  assert.deepEqual([is.kind === 'bottle' && is.d.ml, is.note], [100, 'warm'])
})

check('one Clover refuses is set aside, and the rest go on', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const bad = await logged(page, { ...diaper, note: 'refuse me' })
  const good = await logged(page, diaper)
  await page.sync.poke()
  await page.sync.poke()
  assert.deepEqual([shown(page, bad.id)?.save, shown(page, good.id)?.save], ['notSaved', 'saved'])
  assert.equal(shown(page, bad.id)?.held?.held?.field, 'note')
  // Putting it right is enough.
  assert.ok((await page.edit(bad.id, { note: 'better' })).ok)
  await page.sync.poke()
  assert.equal(shown(page, bad.id)?.save, 'saved')
  assert.equal(clover.latest(bad.id)?.note, 'better')
})

check("a full Clover keeps them waiting and says it's full", async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  clover.room = 1
  const first = await logged(page, diaper)
  const second = await logged(page, { ...diaper, note: 'two' })
  await page.sync.poke()
  await page.sync.poke()
  assert.deepEqual([shown(page, first.id)?.save, shown(page, second.id)?.save], ['saved', 'waiting'])
  assert.equal(page.state.value.records, 'full')
  clover.room = 10
  await page.sync.poke()
  assert.equal(shown(page, second.id)?.save, 'saved')
  assert.equal(page.state.value.records, 'fine')
})

check('damaged records can be read, and nothing is lost', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const { id } = await logged(page, diaper)
  await page.sync.poke()
  clover.state = 'damaged'
  const two = await logged(page, { ...diaper, note: 'two' })
  await page.sync.poke()
  assert.equal(page.state.value.records, 'damaged')
  assert.deepEqual([shown(page, id)?.save, shown(page, two.id)?.save], ['saved', 'waiting'])
})

check('another Clover gets nothing until a person says so', async ({ clover, phone, open, pass }) => {
  const page = await open(phone(1))
  const old = await logged(page, diaper)
  await page.sync.poke()
  clover.fault = () => 'before'
  const waits = await logged(page, { ...diaper, note: 'waits' })
  await page.edit(old.id, { note: 'only for the old one' })
  await page.sync.poke()
  clover.fault = () => 'none'
  clover.storeId = 'b000000000000002'
  clover.versions = []
  pass(60)
  await page.sync.poke()
  assert.equal(page.state.value.records, 'other')
  assert.deepEqual([clover.versions.length, page.waiting.value], [0, 2])
  const refused = await page.log({ ...diaper, note: 'now' })
  assert.equal(!refused.ok && refused.why, 'otherClover')
  await page.sync.startAgain({ keepWaiting: true })
  await page.sync.poke()
  assert.deepEqual([...page.entries.value.values()].map((one) => [one.entry.id, one.save]), [[waits.id, 'saved']])
  assert.equal(page.state.value.records, 'fine')
})

check('a phone that was taken out keeps what waited, and says so', async ({ clover, phone, open }) => {
  const who = phone(1)
  const page = await open(who)
  clover.fault = () => 'before'
  const { id } = await logged(page, diaper)
  await page.sync.poke()
  who.in = false
  clover.fault = () => 'none'
  await page.sync.poke()
  await page.sync.poke('hello')
  assert.equal(page.state.value.access, 'removed')
  assert.equal(shown(page, id)?.save, 'waiting')
  const refused = await page.log({ ...diaper, note: 'later' })
  assert.equal(!refused.ok && refused.why, 'notJoined')
  // Joined again as somebody else on the phone.
  Object.assign(who, { in: true, phone: 9, person: 2 })
  await page.sync.poke('hello')
  assert.deepEqual([page.state.value.access, shown(page, id)?.save, clover.latest(id)?.by], ['joined', 'saved', 2])
})

check("a helper sees its own entries, and they go when its time is over", async ({ clover, phone, open }) => {
  const parent = await open(phone(1))
  await logged(parent, diaper)
  await parent.sync.poke()
  const who = phone(2, { role: 'helper' })
  const page = await open(who)
  assert.equal(page.entries.value.size, 0)
  const { id } = await logged(page, diaper)
  await page.sync.poke()
  assert.equal(shown(page, id)?.save, 'saved')
  assert.ok(!clover.asked.includes('GET history'))
  Object.assign(who, { in: false, ended: true })
  await page.sync.poke('hello')
  assert.equal(page.state.value.access, 'ended')
  await until(() => page.entries.value.size === 0, "the helper's copy is gone")
})

check('a long log comes in pages, and today comes first', async ({ clover, phone, open }) => {
  const first = await open(phone(1))
  for (let i = 0; i < 450; i++) {
    clover.apply({ op: 'create', entry: { id: i.toString(16).padStart(16, '0'), kind: 'diaper', at: start - i * 600, zone: 0, source: 'app', d: {} } as never }, phone(1))
  }
  clover.asked = []
  const page = await open(phone(2))
  assert.equal(page.entries.value.size, 450)
  assert.equal(page.whole.value, true)
  assert.equal(clover.asked.filter((one) => one === 'GET changes').length, 3)
  assert.ok(clover.asked.indexOf('GET entries') < clover.asked.indexOf('GET changes'))
  await first.sync.poke('changes')
  assert.equal(first.entries.value.size, 450)
})

check('a stretch long past is read without letting it into the entries', async ({ clover, phone, open }) => {
  const day = 86400
  const [who, name] = [phone(1), (i: number) => i.toString(16).padStart(16, '0')]
  const kept = (i: number) => clover.apply({ op: 'create', entry: { id: name(i), kind: 'diaper', at: start - i * day, zone: 0, source: 'app', d: {} } as never }, who)
  for (let i = 1; i <= 60; i++) kept(i)
  const page = await open(who)
  const inside = page.entries.value.size
  const days = async (from: number, to: number) => {
    const { entries, all } = await page.between(start - from * day, start - to * day)
    return { all, days: entries.map((one) => (start - one.at) / day) }
  }
  assert.deepEqual(await days(43, 39), { all: true, days: [40, 41, 42, 43] })
  assert.equal(page.entries.value.size, inside)

  // Changes that Clover hasn't heard of yet count: one moves out, one moves in, and one is gone.
  clover.fault = () => 'before'
  await page.edit(name(40), { at: start - 20 * day })
  await page.edit(name(50), { at: start - 41.5 * day })
  await page.remove(name(43))
  assert.deepEqual(await days(43, 39), { all: true, days: [41, 41.5, 42] })
})

check('the newest one before a time is found, however long before it was', async ({ clover, phone, open }) => {
  const [who, db, day] = [phone(1), new MemoryDb(), 86400]
  const kept = (kind: string, ago: number) =>
    clover.apply({ op: 'create', entry: { id: ago.toString(16).padStart(16, '0'), kind, at: start - ago * day, zone: 0, source: 'app', d: {} } as never }, who)
  kept('diaper', 900)
  for (let ago = 800; ago > 500; ago--) kept('heart', ago)
  const before = async (page: Page, ago: number) => {
    const { entry, all } = await page.newestBefore(start - ago * day, (one) => one.kind === 'diaper')
    return { all, ago: entry && (start - entry.at) / day }
  }
  let page = await open(who, { db })
  for (const whole of [true, false]) {
    assert.equal(page.whole.value, whole)
    assert.deepEqual(await before(page, 20), { all: true, ago: 900 })
    assert.deepEqual(await before(page, 900), { all: true, ago: undefined })
    page.kill()
    await db.run(true, async (tx) => tx.setMeta('store', { ...(await tx.meta('store'))!, whole: false, trimmed: true }))
    page = await open(who, { db })
  }
  clover.fault = () => 'before'
  assert.equal((await before(page, 20)).all, false)
})

check('without everything on the phone, a stretch long past comes from Clover', async ({ clover, phone, open }) => {
  const day = 86400
  const who = phone(1)
  const db = new MemoryDb()
  const first = await open(who, { db })
  for (let i = 0; i < 450; i++) {
    clover.apply({ op: 'create', entry: { id: i.toString(16).padStart(16, '0'), kind: 'diaper', at: start - 30 * day - i * 600, zone: 0, source: 'app', d: {} } as never }, who)
  }
  await first.sync.poke('changes')
  await db.run(true, async (tx) => {
    tx.clearEntries()
    tx.setMeta('store', { ...(await tx.meta('store'))!, whole: false, trimmed: true })
  })
  first.kill()
  const page = await open(who, { db })
  assert.equal(page.whole.value, false)
  const { entries, all } = await page.between(start - 32 * day, start - 29 * day)
  assert.deepEqual([all, entries.length, entries[0]!.at], [true, 289, start - 30 * day])
  assert.equal(await db.run(false, (tx) => tx.countEntries()), 0)
  clover.fault = () => 'before'
  assert.deepEqual(await page.between(start - 32 * day, start - 29 * day), { entries: [], all: false })
})

check('a Clover with less than before is copied again', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const ids: string[] = []
  for (let i = 0; i < 4; i++) ids.push((await logged(page, { ...diaper, note: `${i}` })).id)
  await page.sync.poke()
  await page.sync.poke('changes')
  clover.versions.length = 2
  await page.sync.poke('changes')
  await until(() => page.entries.value.size === 2, 'the lost ones are gone')
  for (const id of ids) assert.equal(shown(page, id)?.save, clover.latest(id) ? 'saved' : undefined)
})

check('live: hears changes, opens again, and asks in turn when all places are taken', async ({ clover, phone, open }) => {
  const [page, other] = [await open(phone(1), { openStream: clover.stream }), await open(phone(2))]
  await until(() => page.state.value.link === 'live', 'live')
  const { id } = await logged(other, diaper)
  await until(() => shown(page, id)?.save === 'saved', 'it hears of an entry')
  clover.liveFull = true
  clover.dropStreams()
  await until(() => page.state.value.link !== 'live', 'it notices')
  await until(() => page.state.value.link === 'polling', 'it asks in turn')
  assert.ok(clover.asked.includes('GET now'))
})

check('live: a phone that was asleep hears of new quiet hours', async ({ clover, phone, open }) => {
  const page = await open(phone(1), { openStream: clover.stream })
  await until(() => page.state.value.link === 'live', 'live')
  page.sync.setVisible(false)
  clover.settings.quietStartMinute = 1200
  page.sync.setVisible(true)
  await until(() => page.state.value.settings?.quietStartMinute === 1200, 'the new quiet hours')
})

check('live: what changes while Clover is answering is asked for again', async ({ clover, phone, open }) => {
  const who = phone(1)
  let answered = (_path: string) => {}
  const page = await open(who, {
    openStream: clover.stream,
    fetch: async (input, init) => {
      const answer = await clover.phone(who)(input, init)
      answered(String(input))
      return answer
    },
  })
  await until(() => page.state.value.link === 'live', 'live')
  const twice = (event: LiveEvent, path: string, change: (n: number) => void) => {
    answered = (asked) => {
      if (!asked.includes(path)) return
      answered = () => {}
      change(2)
      clover.tell(event)
    }
    change(1)
    clover.tell(event)
  }
  twice('lights', '/now', (n) => { clover.zone = { name: `Zone ${n}`, rule: 'UTC0' } })
  await until(() => page.state.value.now?.zone?.name === 'Zone 2', 'what is now')
  twice('settings', '/settings', (n) => { clover.settings.quietStartMinute = 1200 + n })
  await until(() => page.state.value.settings?.quietStartMinute === 1202, 'the settings')
})

check("live: a stream that never says anything doesn't keep a phone waiting", async ({ clover, phone, open }) => {
  clover.liveSilent = true
  const [page, other] = [await open(phone(1), { openStream: clover.stream, firstWithin: 200 }), await open(phone(2))]
  const { id } = await logged(other, diaper)
  await until(() => page.state.value.link === 'polling', 'it asks in turn')
  await until(() => shown(page, id)?.save === 'saved', 'it hears of an entry')
  clover.settings.quietStartMinute = 1200
  await until(() => page.state.value.settings?.quietStartMinute === 1200, 'it hears of new quiet hours', 8000)
})

check('old days that a screen asked for are let go again, and come back when somebody asks', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const old = await logged(page, { ...diaper, at: page.now() - 60 * 86400 })
  const late = await logged(page, diaper)
  await page.sync.poke()
  assert.equal(await page.loadFrom(page.now() - 61 * 86400), true)
  assert.ok(shown(page, old.id) && shown(page, late.id))
  await page.unload()
  assert.deepEqual([shown(page, old.id), shown(page, late.id)?.save, page.loadedFrom.value], [undefined, 'saved', Infinity])
  clover.fault = () => 'before'
  assert.equal(await page.loadFrom(page.now() - 61 * 86400), true, 'this phone has them')
  assert.ok(shown(page, old.id))
})

check('a new Clover runs on UTC until a phone says where it is, and until then the phone’s own zone counts', async ({ clover, phone, open }) => {
  clover.zone = { name: '', rule: 'UTC0' }
  const page = await open(phone(1))
  await page.sync.poke('now')
  assert.deepEqual([page.state.value.zone, page.zone.value], [clover.zone, phoneZone])
  clover.zone = { name: 'Atlantic/Reykjavik', rule: 'UTC0' }
  await page.sync.poke('now')
  assert.equal(page.zone.value.offsetAt(page.now()), 0)
  assert.notEqual(page.zone.value, phoneZone)
})

check('a Clover without the time is given it by a parent', async ({ clover, phone, open }) => {
  clover.timeQuality = 'unknown'
  await open(phone(2, { role: 'helper' }))
  assert.ok(!clover.asked.includes('POST clock'))
  const page = await open(phone(1))
  assert.ok(clover.asked.includes('POST clock'))
  assert.equal(page.state.value.timeQuality, 'phone')
})

check("with a phone whose clock is a year ahead, Clover's time counts", async ({ clover, clock, phone, open }) => {
  const first = await open(phone(1))
  await logged(first, diaper)
  await first.sync.poke()
  clock.ms += 365 * 86400_000
  const page = await open(phone(2))
  assert.equal(page.phoneClockOff, 365 * 86400)
  assert.equal(page.entries.value.size, 1)
  const { id } = await logged(page, diaper)
  await page.sync.poke()
  assert.equal(shown(page, id)?.entry.at, clover.utc)
})

check('a tap while Clover puts a fast clock right is now, and not still to come', async ({ clover, clock, phone, open }) => {
  const page = await open(phone(1))
  clock.ms += 600_000
  const at = page.now()
  const tapped = page.log({ kind: 'breast', at, running: true, d: { sides: [{ side: 'left', at }] } })
  const later = page.log({ ...diaper, at: at + 600 })
  clock.ms -= 600_000
  const done = await tapped
  assert.ok(done.ok, JSON.stringify(done))
  await page.sync.poke()
  const { entry } = shown(page, done.id)!
  assert.deepEqual([entry.at, entry.loggedAt, entry.kind === 'breast' && entry.d.sides], [clover.utc, clover.utc, [{ side: 'left', at: clover.utc }]])
  assert.equal(((await later) as { why?: string }).why, 'future', 'what was planned for later stays that')
})

check('shared settings change one member at a time', async ({ phone, open }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  assert.ok((await page.share('units', { volume: 'oz', later: 'kept' })).ok)
  await page.sync.poke()
  await other.sync.poke('changes')
  assert.equal(other.units.value.volume, 'oz')
  assert.ok((await other.share('units', { weight: 'lb' })).ok)
  await other.sync.poke()
  await page.sync.poke('changes')
  assert.deepEqual([page.units.value.volume, page.units.value.weight], ['oz', 'lb'])
  assert.ok((await page.share('family', { dayStart: 300 })).ok)
  assert.equal(page.dayStart.value, 300)
})

check('entries that may be the same event are pointed out', async ({ phone, open }) => {
  const [page, other] = [await open(phone(1)), await open(phone(2))]
  const at = page.now()
  const theirs = await logged(other, { ...diaper, at: at - 800 })
  const feed = await logged(other, { kind: 'bottle', at: at - 1000, d: { ml: 90 } })
  await logged(other, { kind: 'note', at: at - 60, note: 'Two notes are two notes' })
  await logged(other, { kind: 'medicine', at: at - 60, d: { name: 'Tylenol' } })
  await other.sync.poke()
  const mine = await logged(page, { ...diaper, at })
  const ids = (one: { id: string }, on = page) => on.alike(one.id).map(({ id }) => id)
  await page.sync.poke('changes')
  assert.deepEqual(ids(mine), [theirs.id])
  assert.deepEqual(ids(await logged(page, { kind: 'bottle', at, d: { ml: 90 } })), [], 'more than a quarter of an hour later')
  assert.deepEqual(ids(await logged(page, { kind: 'bottle', at: at - 400, d: { ml: 90 } })), [feed.id])
  assert.deepEqual(ids(await logged(page, { kind: 'note', at, note: 'And one more' })), [])
  assert.deepEqual(ids(await logged(page, { kind: 'medicine', at, d: { name: 'Vitamin D' } })), [])
  assert.equal(ids(await logged(page, { kind: 'medicine', at, d: { name: 'tylenol ' } })).length, 1)
  // The other phone isn't asked as well, or both could take theirs away.
  await page.sync.poke()
  await other.sync.poke('changes')
  assert.deepEqual([ids(mine, other).length, ids(theirs, other).length], [1, 0])
})

// ---- The phone's storage ----

check('without storage the app works, and says nothing is kept', async ({ clover, phone, open }) => {
  const browser = new Browser()
  browser.factory = undefined
  const page = await open(phone(1), { browser })
  assert.equal(page.storage.value, 'notAllowed')
  const { id } = await logged(page, diaper)
  await page.sync.poke()
  assert.equal(shown(page, id)?.save, 'saved')
  assert.equal(clover.versions.length, 1)
})

// Real storage which refuses to write once there's too much, as a full phone does.
class Tight implements Db {
  readonly lasting = true
  full = false
  #db: Db
  constructor(db: Db) {
    this.#db = db
  }
  run<T>(write: boolean, work: (tx: Tx) => Promise<T>) {
    return this.#db.run(write, async (tx) => {
      const no = () => {
        if (this.full) throw new PhoneFull()
      }
      const tight = new Proxy(tx, {
        get(from, name) {
          const is = Reflect.get(from, name) as (...all: unknown[]) => unknown
          if (typeof is !== 'function') return is
          return (...all: unknown[]) => {
            if (name === 'addWaiting' || name === 'putEntry' || name === 'putWaiting') no()
            return is.apply(from, all)
          }
        },
      })
      return work(tight)
    })
  }
  close() {
    this.#db.close()
  }
}

check('a full phone goes on in memory, says so, and sends nothing twice later', async ({ clover, phone, open }) => {
  const browser = new Browser()
  const db = new Tight(await openDb(browser.factory))
  const who = phone(1)
  const page = await open(who, { browser, db })
  clover.fault = () => 'before'
  const kept = await logged(page, { ...diaper, note: 'kept' })
  assert.equal(page.storage.value, 'kept')
  db.full = true
  const late = await logged(page, { ...diaper, note: 'only in memory' })
  assert.equal(page.storage.value, 'full')
  clover.fault = () => 'none'
  await page.sync.poke()
  await page.sync.poke()
  assert.deepEqual([shown(page, kept.id)?.save, shown(page, late.id)?.save], ['saved', 'saved'])
  page.kill()
  const again = await open(who, { browser })
  assert.equal(clover.versions.length, 2)
  assert.equal(again.waiting.value, 0)
})

check('storage cleared under an open page keeps what was waiting', async ({ clover, phone, open }) => {
  const browser = new Browser()
  const page = await open(phone(1), { browser })
  clover.fault = () => 'before'
  const { id } = await logged(page, diaper)
  const wiped = await openDb(browser.factory)
  await wiped.run(true, async (tx) => {
    for (const one of await tx.queue()) tx.removeWaiting(one.n)
    tx.clearEntries()
    for (const name of ['born', 'store', 'you', 'settings', 'sender'] as const) tx.dropMeta(name)
  })
  clover.fault = () => 'none'
  const two = await logged(page, { ...diaper, note: 'two' })
  await page.sync.poke()
  await page.sync.poke()
  assert.deepEqual([shown(page, id)?.save, shown(page, two.id)?.save], ['saved', 'saved'])
  assert.equal(clover.versions.length, 2)
})

test('a transaction that fails leaves nothing behind, in both kinds of storage', async () => {
  for (const db of [await openDb(new Browser().factory), new MemoryDb()]) {
    const made = { id: 'a', change: { op: 'remove' as const, id: 'a', base: 1 }, sent: false, v: 1, madeAt: 1 }
    await db.run(true, (tx) => tx.addWaiting(made))
    await assert.rejects(
      db.run(true, async (tx) => {
        await tx.addWaiting(made)
        for (const one of await tx.queue()) tx.removeWaiting(one.n)
        throw new Error('stop')
      }),
      /stop/,
    )
    assert.equal((await db.run(false, (tx) => tx.queue())).length, 1)
  }
})
