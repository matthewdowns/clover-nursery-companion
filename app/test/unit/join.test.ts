// Coming in with a link's code, saying who the phone belongs to, and inviting a helper.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError } from '../../src/core/api.ts'
import { takeCode } from '../../src/core/link.ts'
import { check, diaper, logged, start } from '../home.ts'
import { Browser } from '../page.ts'

const code = '80417735'
const stranger = { in: false, person: 0 }
const people = (names: string[]) =>
  names.map((name, i) => ({
    id: `${i + 1}`.padStart(16, '0'), kind: 'person', at: start, zone: 0, loggedAt: start, by: 1, phone: 1, rev: 1,
    d: { number: i + 1, json: JSON.stringify({ name }) },
  })) as never[]

test('the code is taken out of the address at once, whether it can be used or not', () => {
  const open = (hash: string) => {
    const left: string[] = []
    const history = { state: 7, replaceState: (state: unknown, _: string, url: string) => left.push(`${state} ${url}`) }
    return [takeCode({ location: { hash, pathname: '/', search: '?a=1' }, history } as never), ...left]
  }
  assert.deepEqual(open(`#join=${code}`), [code, '7 /?a=1'])
  assert.deepEqual(open('#join=<b>'), [null, '7 /?a=1'])
  assert.deepEqual(open('#join=804177351'), [null, '7 /?a=1'])
  assert.deepEqual(open('#history'), [null])
  assert.deepEqual(open(''), [null])
})

check("a link's code lets a new family's phone in, and doesn't ask who it is", async ({ clover, phone, open }) => {
  Object.assign(clover, { claimed: false, code })
  const page = await open(phone(1, stranger))
  await page.useCode(code)
  assert.deepEqual([page.linkJoin.value, page.state.value.access, page.asksWho.value], [{ state: 'in' }, 'joined', false])
  await page.useCode('11111111')
  assert.deepEqual([page.linkJoin.value, clover.joins], [null, 1])
})

check('it tries again until Clover answers, also when the lost answer was a yes', async ({ clover, phone, open }) => {
  for (const loss of ['before', 'after'] as const) {
    Object.assign(clover, { claimed: false, code, joins: 0 })
    const page = await open(phone(1, stranger))
    let left = 3
    clover.fault = (path) => (path === 'join' && left-- > 0 ? loss : 'none')
    await page.useCode(code)
    assert.deepEqual([page.linkJoin.value, page.state.value.access], [{ state: 'in' }, 'joined'], loss)
  }
})

check('it stops for a code that was used, and when the code is too old', async ({ clover, phone, open, clock }) => {
  const page = await open(phone(1, stranger))
  await page.useCode(code)
  const how = page.linkJoin.value
  assert.ok(how?.state === 'failed' && how.error.code === 'wrong_code')
  assert.equal(clover.joins, 1)
  clover.fault = () => 'before'
  const from = clock.ms
  await page.useCode(code)
  assert.equal(page.linkJoin.value?.state, 'failed')
  assert.ok(clock.ms - from < 600_000 && clock.ms - from > 400_000, `${clock.ms - from}`)
})

check('a phone let in by the button asks who it is, through a lost answer and a reload', async ({ clover, phone, open }) => {
  clover.versions.push(...people(['Wren', 'Ash']))
  clover.code = code
  const who = phone(3, stranger)
  const browser = new Browser()
  const page = await open(who, { browser })
  clover.fault = (path) => (path === 'join' ? 'after' : 'none')
  await assert.rejects(page.join({ code }), (error: ApiError) => error.unanswered)
  assert.equal(page.asksWho.value, false) // It doesn't know that it's in.
  page.kill()
  const next = await open(who, { browser })
  assert.deepEqual([next.asksWho.value, next.state.value.you?.person], [true, 1])
  clover.fault = (path) => (path === 'access/change' ? 'after' : 'none')
  await assert.rejects(next.iAm(2), (error: ApiError) => error.unanswered)
  assert.equal(next.asksWho.value, true)
  clover.fault = () => 'none'
  await next.iAm(2)
  assert.deepEqual([next.asksWho.value, next.state.value.you?.person], [false, 2])
  next.kill()
  assert.equal((await open(who, { browser })).asksWho.value, false)
})

check('an invite sends the time first if Clover has none, once', async ({ clover, phone, open }) => {
  const page = await open(phone(1))
  const wish = { name: 'Jo', person: 3, may: ['bottle'] } as const
  clover.timeQuality = 'unknown'
  assert.equal((await page.invite(wish as never)).code, '12345678')
  assert.equal(clover.asked.filter((one) => one === 'POST clock').length, 1)
  clover.timeQuality = 'unknown'
  clover.fault = (path) => (path === 'clock' ? 'not_saved' : 'none')
  await assert.rejects(page.invite(wish as never), (error: ApiError) => error.code === 'no_time')
  assert.equal(clover.asked.filter((one) => one === 'POST access/invite').length, 4)
})

check("a helper's phone goes by Clover's zone, also after a reload with no Clover", async ({ clover, phone, open }) => {
  clover.zone = { name: 'Asia/Kathmandu', rule: '<+0545>-5:45' }
  const browser = new Browser()
  const jo = phone(4, { role: 'helper' })
  const page = await open(jo, { browser })
  const { id } = await logged(page, diaper)
  assert.equal(page.entries.value.get(id)?.entry.zone, 345)
  page.kill()
  clover.fault = () => 'before'
  const next = await open(jo, { browser })
  assert.deepEqual([next.state.value.zone?.name, next.zone.value.offsetAt(start)], ['Asia/Kathmandu', 345 * 60])
  await next.sync.forget()
  assert.equal(next.state.value.zone, null)
})
