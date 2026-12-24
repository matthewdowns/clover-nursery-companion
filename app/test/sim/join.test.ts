// Setting up over the hotspot, coming in by a link or a held button, and text that Clover erases later.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Api, ApiError } from '../../src/core/api.ts'
import { readBackup } from '../../src/core/backup.ts'
import { until } from '../page.ts'
import { Board, Phone } from './board.ts'
import { check, diaper, logged, saved, shown } from './home.ts'

const codeOf = (code: string) => (error: ApiError) => error.code === code
const rest = (ms: number) => new Promise((go) => setTimeout(go, ms))

// Asks until the answer is one worth having. `starting` passes.
async function once<T>(ask: () => Promise<T>, fits: (answer: T) => unknown, what: string): Promise<T> {
  let last: unknown
  for (const end = Date.now() + 30_000; Date.now() < end; await rest(50)) {
    try {
      const answer = await ask()
      if (fits(answer)) return answer
      last = answer
    } catch (error) {
      last = error
    }
  }
  throw new Error(`never happened: ${what}. Last: ${last instanceof Error ? last.message : JSON.stringify(last)}`)
}

test('a new Clover: its Wi-Fi over the hotspot, then in at home with the code from the link', { timeout: 120_000 }, async () => {
  const board = await Board.start()
  const wren = new Phone(board)
  const page = await wren.open()
  try {
    const setup = new Api({ origin: 'http://192.168.71.1', fetch: board.hotspot })
    board.type('wifi forget')
    await board.said(/Setup hotspot on/)
    board.type('!network "Oak House" acorns-and-rain -50 2.4')
    const near = await once(setup.networks, (got) => !got.scanning && got.networks.length > 1, 'it finds the network')
    assert.equal(near.networks[0]!.ssid, 'Oak House')
    const tried = async () => (await setup.wifi()).try?.result
    assert.equal((await setup.joinNetwork({ ssid: 'Oak House', password: 'not-the-one' })).try?.result, 'joining')
    assert.equal(await once(tried, (got) => got !== 'joining', 'the first try ends'), 'wrong_password')
    await setup.joinNetwork({ ssid: 'Oak House', password: 'acorns-and-rain' })
    assert.equal(await once(tried, (got) => got !== 'joining', 'the second try ends'), 'joined')
    assert.ok((await setup.wifi()).network?.connected)
    const { code, link } = await setup.handover()
    assert.equal(link, `http://clover.local/#join=${code}`)

    // Its first answer is lost, and the page goes on by itself.
    let left = 1
    wren.loss = (path) => (path.endsWith('/join') && left-- > 0 ? 'after' : 'none')
    await page.useCode(code)
    assert.deepEqual([page.linkJoin.value, page.state.value.access, page.asksWho.value], [{ state: 'in' }, 'joined', false])
    await assert.rejects(setup.handover(), codeOf('hold_button'))

    assert.ok((await page.api.restart()).restarting)
    await board.restarted()
    await once(page.api.wifi, (got) => got.network?.ssid === 'Oak House', 'it still knows its network')
  } finally {
    page.kill()
    await board.kill()
  }
})

check('a phone let in by the button says whose it is, and only then logs', async ({ board, page, open }) => {
  const mine = [...page.entries.value.values()].find(({ entry }) => entry.kind === 'person' && entry.d.number === 2)
  assert.ok(mine)
  const setup = new Api({ origin: 'http://192.168.71.1', fetch: board.hotspot })
  board.type('!press 10.5')
  await once(setup.wifi, (got) => got.hotspot?.held, 'the button was held')
  const { code } = await setup.handover()
  const ash = new Phone(board)
  const other = await open(ash)
  await other.useCode(code)
  assert.deepEqual([other.linkJoin.value, other.asksWho.value, other.state.value.you?.person], [{ state: 'in' }, true, 1])
  other.kill()
  const next = await open(ash)
  assert.equal(next.asksWho.value, true)
  await next.iAm(2)
  assert.deepEqual([next.asksWho.value, next.state.value.you?.person], [false, 2])
  const { id } = await logged(next, diaper)
  await saved(next)
  assert.equal(shown(next, id)?.entry.by, 2)
  const late = new Phone(board)
  const third = await open(late)
  await third.useCode(code)
  const how = third.linkJoin.value
  assert.ok(how?.state === 'failed' && how.error.code === 'wrong_code')
})

check('an invite on a Clover without the time, and the zone on the phone of a helper', async ({ board, page, open }) => {
  board.type('!coincell dead')
  board.type('!reset power')
  await board.restarted()
  const { timeQuality } = await once(page.api.hello, (got) => got.state === 'ready', 'it has started')
  assert.equal(timeQuality, 'unknown')
  await assert.rejects(page.api.invite({ name: 'Jo', person: 2, may: ['diaper'] }), codeOf('no_time'))
  const { code } = await page.invite({ name: "Jo's phone", person: 2, may: ['diaper'] })
  const jo = await open(new Phone(board))
  await jo.join({ code })
  assert.deepEqual([jo.state.value.you?.role, jo.asksWho.value, jo.state.value.settings], ['helper', false, null])
  assert.deepEqual(jo.state.value.zone, (await page.api.settings()).zone)
})

check('a phone takes back its request to come in', async ({ board, page, open }) => {
  const ash = await open(new Phone(board))
  const asked = await ash.join({ name: "Ash's phone" })
  assert.ok(asked.waiting)
  assert.equal((await page.api.access()).requests.length, 1)
  await ash.cancelJoin(asked.request, asked.secret)
  assert.deepEqual((await page.api.access()).requests, [])
  await assert.rejects(page.api.allow(asked.request, 2), codeOf('not_found'))
})

check('a helper takes an entry back and puts it back, and hears at once when a parent changes their access', async ({ board, page, open }) => {
  const { code, phone } = await page.invite({ name: "Jo's phone", person: 2, may: ['diaper'], ends: page.now() + 3600 })
  const theirs = new Phone(board)
  const jo = await open(theirs, { openStream: theirs.stream, tab: 'jo' })
  await jo.join({ code })
  const { id } = await logged(jo, diaper)
  await saved(jo)
  const here = async () => !(await page.api.changes(0)).entries.find((one) => one.id === id)?.removed
  assert.ok((await jo.remove(id)).ok)
  await saved(jo)
  await jo.sync.poke('changes')
  assert.ok(!(await here()))
  assert.ok((await jo.putBack(id)).ok)
  await saved(jo)
  assert.ok(await here())

  await until(() => jo.state.value.link === 'live', 'Jo listens')
  const ends = page.now() + 7200
  await page.api.changePhone(phone, { may: ['diaper', 'bottle'], ends })
  await until(() => !!jo.state.value.you?.may?.includes('bottle') && jo.state.value.you.ends === ends, 'Jo hears of it')
  const over = page.now() + 2
  await page.api.changePhone(phone, { ends: over })
  await until(() => jo.state.value.access === 'ended' && jo.state.value.you?.ends === over, 'Jo hears that it ended, and when', 15_000)

  // Opened again where Clover can't be reached, the phone still knows.
  jo.kill()
  theirs.loss = () => 'before'
  const again = await open(theirs, { openStream: theirs.stream, tab: 'jo again' })
  await until(() => again.state.value.link === 'away', 'Clover is out of reach')
  assert.deepEqual([again.state.value.access, again.state.value.you?.ends], ['ended', over])
  theirs.loss = () => 'none'
  await page.api.changePhone(phone, { ends: page.now() + 3600 })
  await again.sync.poke('hello')
  await until(() => again.state.value.access === 'joined', 'Jo is in again', 15_000)
})

check('text that Clover erased goes from the phone, and an older backup of it stays out', async ({ board, page }) => {
  const { id } = await logged(page, { ...diaper, note: 'a private note' })
  await saved(page)
  const backup = await page.backup()
  assert.ok((await page.remove(id)).ok)
  await saved(page)
  // It looks for old text once it can trust the time, so it starts without any.
  const later = page.now() + 31 * 86400
  board.type('!coincell dead')
  board.type('!reset power')
  await board.restarted()
  await board.said(/joined Wi-Fi/)
  board.type(`!ntp ${new Date(later * 1000).toISOString().slice(0, 19)}Z`)
  const asked = async () => (await page.api.changes(0)).entries.find((one) => one.id === id)
  const now = await once(asked, (got) => got?.textDropped, 'its text goes')
  assert.ok(now?.removed && !now.note)
  // Then it writes the file again and sweeps, for about half a second. It answers all the while.
  for (const end = Date.now() + 1_000; Date.now() < end; await rest(10)) await asked()
  await page.sync.poke('hello', 'changes')
  assert.deepEqual(await page.putBack(id), { ok: false, why: 'gone' })
  const [refused] = (await page.api.save([{ op: 'putBack', id, base: now.rev }])).results
  assert.deepEqual([refused?.result, refused?.field], ['refused', 'textDropped'])

  const read = await readBackup(backup.file)
  assert.ok(read.ok)
  const plan = await page.restorer.plan(read.file)
  assert.ok(plan.ok)
  assert.equal(plan.ready.summary.gone, 1)
  assert.ok((await page.restorer.start(plan.ready)).ok)
  await until(() => page.restorer.state.value?.state === 'over', 'the restore ends', 20_000)
  assert.deepEqual([page.restorer.state.value?.tally.kept, page.restorer.state.value?.tally.added], [1, 0])
  assert.ok(!(await (await page.backup()).file.text()).includes('a private note'))
})
