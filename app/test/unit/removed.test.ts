// Text that Clover erased, 30 days after its entry was removed, goes from everywhere on the phone.
import assert from 'node:assert/strict'
import type { BackupFile } from '../../src/core/backup.ts'
import type { Entry } from '../../src/core/types.ts'
import { check, diaper, logged, start, type Page } from '../home.ts'
import { Browser, until } from '../page.ts'

const secret = 'a private note'

// Everything in the browser's storage, as text
async function stored(browser: Browser) {
  let all = ''
  for (const { name } of await browser.factory!.databases()) {
    const db = await new Promise<IDBDatabase>((done, fail) => {
      const asked = browser.factory!.open(name!)
      asked.onsuccess = () => done(asked.result)
      asked.onerror = () => fail(asked.error)
    })
    for (const store of db.objectStoreNames) {
      all += await new Promise<string>((done) => {
        const asked = db.transaction(store).objectStore(store).getAll()
        asked.onsuccess = () => done(JSON.stringify(asked.result))
      })
    }
    db.close()
  }
  return all
}

const fileOf = (versions: Entry[]): BackupFile =>
  ({ storeId: 'a000000000000001', date: start, copy: null, versions, trouble: null, unreadable: 0 })

async function removed(page: Page) {
  const { id } = await logged(page, { ...diaper, note: secret })
  await page.sync.poke()
  const receipt = await page.remove(id)
  assert.ok(receipt.ok)
  await page.sync.poke()
  return { id, receipt: receipt.receipt }
}

check("it goes from the copy, and the entry can't be put back", async ({ clover, phone, open }) => {
  const browser = new Browser()
  const page = await open(phone(1), { browser })
  const { id, receipt } = await removed(page)
  assert.ok((await stored(browser)).includes(secret))
  clover.dropText(id)
  await page.sync.poke('changes')
  assert.ok(!(await stored(browser)).includes(secret))
  assert.deepEqual(await page.putBack(id), { ok: false, why: 'gone' })
  assert.deepEqual(await page.undo(receipt), { ok: false, why: 'gone' })
})

check('it goes from what still waits, on the way in and in the answer to it', async ({ clover, phone, open }) => {
  for (const first of ['hears', 'sends']) {
    const browser = new Browser()
    const page = await open(phone(1), { browser })
    const { id } = await removed(page)
    clover.fault = () => 'before'
    assert.ok((await page.putBack(id)).ok)
    assert.ok((await page.edit(id, { note: `${secret}, changed` })).ok)
    clover.dropText(id)
    // Either the copy hears of it first, or Clover turns the change down first.
    clover.fault = (path, post) => (path === 'changes' && post === (first === 'hears') ? 'before' : 'none')
    await page.sync.poke('changes')
    clover.fault = () => 'none'
    await page.sync.poke('changes')
    assert.ok(!(await stored(browser)).includes(secret), first)
    assert.deepEqual([page.waiting.value, page.held.value, page.entries.value.has(id)], [0, [], false], first)
  }
})

check('it goes from a restore on this phone, at any point of it', async ({ clover, phone, open }) => {
  for (const when of ['before it was sent', 'after it was sent']) {
    const browser = new Browser()
    const who = phone(1)
    const page = await open(who, { browser })
    const { id } = await removed(page)
    const newest = clover.latest(id)!
    // A backup of the same entry from a time when it was longer
    const file = fileOf([...clover.of(id), { ...newest, rev: newest.rev + 1, note: secret } as Entry])
    const plan = await page.restorer.plan(file)
    assert.ok(plan.ok)
    clover.fault = (path) => (path === 'restore' && when.startsWith('before') ? 'before' : 'none')
    assert.deepEqual(await page.restorer.start(plan.ready), { ok: true })
    if (when.startsWith('after')) await until(() => page.restorer.state.value?.state === 'over', 'it ends')
    else await page.restorer.stop()
    assert.ok((await stored(browser)).includes(secret))
    clover.fault = () => 'none'
    clover.dropText(id)
    // The page may close between the copy and the restore, which are two databases.
    const real = page.restorer.dropText
    page.restorer.dropText = async () => {
      throw new Error('closed here')
    }
    const said = console.error
    console.error = () => {}
    await page.sync.poke('changes')
    console.error = said
    page.restorer.dropText = real
    page.kill()
    const next = await open(who, { browser })
    await until(() => next.restorer.state.value !== null, 'the next page looks')
    assert.ok(!(await stored(browser)).includes(secret), when)
    if (when.startsWith('before')) {
      await next.restorer.goOn()
      await until(() => next.restorer.state.value?.state === 'over', 'it goes on')
      assert.equal(next.restorer.state.value?.tally.kept, 1)
    }
    assert.equal(clover.latest(id)?.note, undefined)
    next.kill()
  }
})

check('restoring an older file says that Clover keeps those as they are', async ({ clover, phone, open }) => {
  const browser = new Browser()
  const page = await open(phone(1), { browser })
  const { id } = await removed(page)
  const file = fileOf([...clover.of(id)])
  const early = await page.restorer.plan(file)
  clover.dropText(id)
  const late = await page.restorer.plan(file)
  assert.ok(early.ok && late.ok)
  assert.deepEqual([late.ready.summary.gone, late.ready.items.length], [1, 0])
  for (const plan of [late, early]) {
    assert.ok((await page.restorer.start(plan.ready)).ok)
    await until(() => page.restorer.state.value?.state === 'over', 'it ends')
    await page.sync.poke() // The round in which the copy hears of it may still be running.
    assert.ok(!(await stored(browser)).includes(secret))
    assert.ok(await page.restorer.dismiss())
  }
})
