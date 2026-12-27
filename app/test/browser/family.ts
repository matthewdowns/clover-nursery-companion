// Two parents, Robin and Ash, each with a phone that Clover has let in, and Wren, who is eleven weeks old. They come in
// by the API here. The screens for it have a test of their own.
import assert from 'node:assert/strict'
import type { Page } from 'playwright-core'
import { Api } from '../../src/core/api.ts'
import { newId } from '../../src/core/id.ts'
import { singleIds } from '../../src/core/kinds.ts'
import { creation, makeCreated } from '../../src/core/model.ts'
import type { Entry, NewEntry } from '../../src/core/types.ts'
import { patience, zone, type Kit } from './phone.ts'

type Handset = Awaited<ReturnType<Kit['phone']>>
export const home = 'http://clover.local/'

// Clover's API as this phone may use it: the browser asks, with the cookie it was given.
export const apiOf = (page: Page) => new Api({
  fetch: async (url, { method = 'GET', headers = {}, body = null } = {}) => {
    const { status, words, more } = await page.evaluate(async ([path, wish]) => {
      const reply = await fetch(path, wish)
      return { status: reply.status, words: await reply.text(), more: [...reply.headers] }
    }, [String(url), { method, headers: headers as Record<string, string>, body: body as string | null }] as const)
    return new Response(words, { status, headers: more })
  },
})

export const minute = 60
const start = Date.parse('2026-12-22T20:10:00Z') // 2:10 pm there. The phones' own clocks are days off, as they may be.

const startedAt = new WeakMap<Kit['board'], number>()

// The simulator's own clock begins in January each time. This is what the internet tells it: the time in the test, which
// runs on as time does, and `ahead` seconds more.
export async function tellTime(board: Kit['board'], ahead = 0) {
  await board.said(/Wi-Fi: joined/)
  if (!startedAt.has(board)) startedAt.set(board, Date.now())
  board.type(`!ntp ${new Date(start + Date.now() - startedAt.get(board)! + ahead * 1000).toISOString().slice(0, 19)}Z`)
  await board.said(/internet time delivered/)
}

export async function log(api: Api, ...entries: (NewEntry & { id?: string })[]) {
  const time = (await api.hello()).utc!
  const changes = entries.map((one) => ({ op: 'create' as const, entry: creation(makeCreated(one.id ?? newId(), one, one.at ?? time, 0, time)) }))
  const { results } = await api.save(changes)
  assert.deepEqual(results.map(({ result }) => result), entries.map(() => 'saved'))
}

// Everything on Clover of some kinds that hasn't been removed, the newest first
export async function kept(api: Api, ...kinds: Entry['kind'][]) {
  const { entries } = await api.entries({ limit: 200 })
  return entries.filter((one) => kinds.includes(one.kind) && !one.removed).sort((a, b) => b.at - a.at)
}

// The other parts of the app come after Today. A phone that leaves the house or the page before that has none yet.
export const whole = ({ page }: Handset, ...parts: string[]) => page.waitForFunction((parts) => parts.every((part) => ['js', 'css'].every((kind) => performance.getEntriesByType('resource').some(({ name }) => name.includes(`/a/${part}-`) && name.endsWith(kind)))), ['everyone', ...parts])

export async function family({ board, phone }: Kit, shape?: Parameters<Kit['phone']>[0]) {
  const robin = await phone(shape)
  const ash = await phone(shape)
  await tellTime(board)
  await Promise.all([robin, ash].map((one) => one.page.goto(home).then(() => whole(one))))
  const [first, second] = [apiOf(robin.page), apiOf(ash.page)]
  await first.joinWithCode(await board.code(), 'Robin’s phone')
  await first.clock(undefined, zone)
  const { utc: now, timeQuality } = await first.hello()
  assert.ok(now && timeQuality === 'synced')
  const setting = (kind: 'person' | 'child' | 'family' | 'units', members: object) =>
    ({ id: kind === 'person' || kind === 'child' ? newId() : singleIds[kind], kind, at: now, d: { json: JSON.stringify(members) } }) as NewEntry & { id: string }
  await log(
    first,
    setting('person', { name: 'Robin', colour: 'marigold', shape: 'round' }), setting('person', { name: 'Ash', colour: 'peony', shape: 'pointed' }),
    setting('child', { name: 'Wren', born: '2026-10-05' }), setting('family', { feeds: 'both' }), setting('units', { volume: 'oz', temperature: 'F', weight: 'lb', length: 'in' }),
    { kind: 'breast', at: now - 5 * 60 * minute, end: now - 280 * minute, d: { sides: [{ side: 'left', at: now - 300 * minute, end: now - 280 * minute }] } },
    { kind: 'bottle', at: now - 130 * minute, d: { ml: 89, contents: 'formula' } },
  )
  const asked = await second.askToJoin('Ash’s phone') as { request: number; secret: string }
  await first.allow(asked.request, 2)
  await second.checkJoin(asked.request, asked.secret)
  await Promise.all([robin, ash].map(async (one) => {
    await one.page.goto(home)
    await sees(one, /2 h 1\d min ago/)
    await whole(one, 'rest')
  }))
  return { robin, ash, api: first, ashApi: second }
}

export const words = ({ page }: Handset) => page.evaluate(() => (document.querySelector('.app') as HTMLElement | null)?.innerText.replace(/\u2060/g, '').replace(/\s+/g, ' ') ?? '') // "Wi-Fi" is held together by something nobody sees.

// Closed, and opened again. The page loads itself once more if a file was lost on the way, and that may come while the browser
// is still on its way here. Whoever calls this looks at what's on the page next.
export async function closedAndOpened({ page }: Handset) {
  await page.goto('about:blank')
  await page.goto(home, { waitUntil: 'commit' }).catch((error: Error) => { if (!error.message.includes(`interrupted by another navigation to "${home}`)) throw error })
}

// Waits until Today reads like this, and says how long that took.
export async function sees(one: Handset, what: RegExp, within = 15_000) {
  const began = Date.now()
  for (;;) {
    const text = await words(one).catch((error) => `(${error.message})`) // It may be going to another page.
    if (what.test(text)) return Date.now() - began
    if (Date.now() - began > within * patience) throw new Error(`No ${what} in: ${text.slice(0, 600) || await blank(one)}`)
    await one.page.waitForTimeout(40)
  }
}

// What there is where nothing can be read
const blank = async ({ page, wrong }: Handset) => {
  const how = await page.evaluate(async () => {
    const files = performance.getEntriesByType('resource').map((one) => `${one.name.slice(-24)} ${Math.round(one.startTime)} to ${Math.round((one as PerformanceResourceTiming).responseEnd)}`)
    const opens = (name: string) => new Promise<string>((done) => {
      const began = performance.now()
      const ask = indexedDB.open(name)
      for (const what of ['success', 'error', 'blocked', 'upgradeneeded']) ask.addEventListener(what, () => done(`${what} after ${Math.round(performance.now() - began)} ms`))
      setTimeout(() => done('nothing within 3 s'), 3000)
    })
    const app = document.getElementById('app')
    return [
      `open for ${Math.round(performance.now())} ms`, document.readyState, document.visibilityState, `app: ${app?.innerHTML.slice(0, 200) ?? 'none'}`, files.join(', '),
      `clover ${await opens('clover')}`, `another ${await opens('probe')}`,
    ].join('\n')
  }).catch((error: Error) => error.message)
  return `nothing at ${page.url()}\n${how}\n${wrong.join('; ')}`
}

// Until a phone has asked for everything it wants as it opens. The live stream's first word always brings one more round, which can
// take more than a second to begin on a slow machine.
export async function settled(...phones: Handset[]) {
  for (const one of phones) {
    for (let last = ''; ; ) {
      const asked = one.asked().filter((what) => what.includes('/api/'))
      if (!asked.length && last !== 'GET /api/v2/live') break
      last = asked.at(-1) ?? last
      await one.page.waitForTimeout(1000)
    }
  }
}

export const tap = ({ page }: Handset, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first().tap()

// The short forms behind the Log buttons, each saved with its own button. With twins it's about `whom`.
const form = async (one: Handset, opener: string, choice: string | undefined, save: RegExp, whom?: string) => {
  await tap(one, whom ? `${opener} for ${whom}` : opener)
  const sheet = one.page.getByRole('dialog')
  if (choice) await sheet.locator('label').filter({ hasText: new RegExp(`^${choice}$`) }).first().tap()
  await sheet.getByRole('button', { name: save }).tap()
}
export const logDiaper = (one: Handset, what: 'Wet' | 'Dirty' = 'Wet', whom?: string) => form(one, 'Log diaper', what, /^Save (wet|dirty) diaper/, whom)
export const logBottle = (one: Handset) => form(one, 'Log feed', 'Bottle', /^Save bottle/)
export const startFeed = (one: Handset, whom?: string) => form(one, 'Log feed', 'Breast', /^Start feed/, whom)

// Everything a phone keeps, to print when something went missing
export const holds = ({ page }: Handset) => page.evaluate(async () => {
  const said: string[] = [`open for ${Math.round(performance.now() / 1000)} s`]
  const done = <T>(ask: IDBRequest<T>) => new Promise<T>((yes, no) => { ask.onsuccess = () => yes(ask.result); ask.onerror = no })
  for (const { name } of await indexedDB.databases()) {
    const db = await done(indexedDB.open(name!))
    for (const store of db.objectStoreNames) said.push(`${name}, ${store}: ${JSON.stringify(await done(db.transaction(store).objectStore(store).getAll())).slice(-900)}`)
    db.close()
  }
  return said.join('\n')
})
