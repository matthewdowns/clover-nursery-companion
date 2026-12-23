// The queue's own rules, one transaction at a time, in both kinds of storage.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MemoryDb, openDb, type Db } from '../../src/core/db.ts'
import { addChange, claim, mostBytes, settle, takeEntry, tryAgain, type Wish } from '../../src/core/queue.ts'
import type { ChangeResult, Entry, NewEntry } from '../../src/core/types.ts'
import { creation, makeCreated } from '../../src/core/model.ts'
import { Browser } from '../page.ts'

const at = 1798000000
const id = 'a'.repeat(16)
const made = (entryId: string, wish: NewEntry) => makeCreated(entryId, wish, at, 0, at)
const create = (entryId: string, wish: NewEntry = { kind: 'bottle', d: { ml: 60 } }): Wish => ({ op: 'create', entry: creation(made(entryId, wish)) })
const stored = (rev: number, d: object = { ml: 60 }, more: object = {}) =>
  ({ ...made(id, { kind: 'bottle', d }), rev, by: 1, phone: 1, ...more }) as Entry

function queue(db: Db) {
  let now = at * 1000
  const me = (tab: string) => ({ tab, storeId: 's', now, lease: 25_000 })
  return {
    pass: (seconds: number) => void (now += seconds * 1000),
    add: (...wishes: Wish[]) => db.run(true, async (tx) => {
      for (const one of wishes) await addChange(tx, one, at)
    }),
    take: (entry: Entry) => db.run(true, (tx) => takeEntry(tx, entry)),
    claim: (tab = 'one') => db.run(true, (tx) => claim(tx, me(tab))),
    settle: (batch: NonNullable<Awaited<ReturnType<typeof claim>>>, ...results: ChangeResult[]) =>
      db.run(true, (tx) => settle(tx, batch, results)),
    tryAgain: (n: number) => db.run(true, (tx) => tryAgain(tx, n)),
    all: () => db.run(false, (tx) => tx.queue()),
  }
}

const check = (name: string, work: (q: ReturnType<typeof queue>) => Promise<void>) =>
  test(name, async () => {
    for (const db of [await openDb(new Browser().factory), new MemoryDb()]) {
      await db.run(true, async (tx) => tx.setMeta('store', { storeId: 's', next: 0, whole: false }))
      await work(queue(db))
      db.close()
    }
  })

check('only one tab sends at a time, until its turn runs out', async (q) => {
  await q.add(create(id))
  assert.equal((await q.claim('one'))?.length, 1)
  assert.equal(await q.claim('two'), null)
  q.pass(26)
  assert.equal((await q.claim('two'))?.length, 1)
  assert.equal(await q.claim('one'), null)
})

check('a late answer to an older form of a change leaves the newer one waiting', async (q) => {
  await q.add(create(id))
  const slow = (await q.claim('one'))!
  q.pass(26)
  // The second tab heard that Clover was full, and then the person changed the amount.
  await q.settle((await q.claim('two'))!, { id, result: 'full' })
  await q.add({ op: 'edit', id, set: { d: { ml: 90 } } })
  await q.settle(slow, { id, result: 'saved', entry: stored(1) })
  const left = await q.all()
  assert.equal(left.length, 1)
  assert.ok(left[0]!.change.op === 'create' && (left[0]!.change.entry.d as { ml: number }).ml === 90)
})

check("a second edit asks if somebody else changed the same part between", async (q) => {
  await q.take(stored(1))
  await q.add({ op: 'edit', id, set: { note: 'one' } })
  const batch = (await q.claim())!
  await q.add({ op: 'edit', id, set: { d: { ml: 90 } } })
  // The answer to the first shows that the amount isn't what it was when the second was typed.
  await q.settle(batch, { id, result: 'saved', entry: stored(3, { ml: 75 }, { note: 'one' }) })
  const [left] = await q.all()
  assert.deepEqual([left?.held?.why, left?.change.op], ['conflict', 'edit'])
})

check("a second edit goes on if what somebody else changed was another part", async (q) => {
  await q.take(stored(1))
  await q.add({ op: 'edit', id, set: { note: 'one' } })
  const batch = (await q.claim())!
  await q.add({ op: 'edit', id, set: { d: { ml: 90 } } })
  await q.settle(batch, { id, result: 'saved', entry: stored(3, { ml: 60, contents: 'milk' }, { note: 'one' }) })
  const [next] = (await q.claim())!
  assert.ok(next?.change.op === 'edit' && next.change.base === 3)
})

check('what follows a change that was turned down again goes on waiting for it', async (q) => {
  await q.take(stored(1))
  await q.add({ op: 'edit', id, set: { note: 'mine' } })
  const first = (await q.claim())!
  await q.add({ op: 'remove', id })
  await q.settle(first, { id, result: 'conflict', entry: stored(2, { ml: 60 }, { note: 'theirs' }) })
  assert.deepEqual(await q.claim(), [])
  await q.tryAgain(first[0]!.n)
  const again = (await q.claim())!
  assert.deepEqual(again.map((one) => one.change.op), ['edit'])
  await q.settle(again, { id, result: 'conflict', entry: stored(2, { ml: 60 }, { note: 'theirs' }) })
  assert.deepEqual(await q.claim(), [])
  assert.equal((await q.all()).length, 2)
})

check('a batch is never larger than Clover takes, and keeps its order', async (q) => {
  const ids = Array.from({ length: 70 }, (_, i) => i.toString(16).padStart(16, '0'))
  for (const one of ids) await q.add(create(one, { kind: 'letter', d: { text: 'é'.repeat(1500) } }))
  const sent: string[] = []
  for (;;) {
    const batch = (await q.claim())!
    if (!batch.length) break
    const bytes = new TextEncoder().encode(JSON.stringify({ changes: batch.map((one) => one.change) })).length
    assert.ok(bytes <= mostBytes && batch.length <= 50, `${bytes} bytes`)
    sent.push(...batch.map((one) => one.id))
    await q.settle(batch, ...batch.map((one) => ({ id: one.id, result: 'saved' as const })))
  }
  assert.deepEqual(sent, ids)
})
