// A family's phones and a Clover that can be made to fail, for the unit tests
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { NewEntry } from '../src/core/types.ts'
import { FakeClover, type Phone } from './fake.ts'
import { Browser, openPage, type PageOptions } from './page.ts'

export const start = 1798000000

export function home() {
  const clover = new FakeClover(start)
  const clock = { ms: start * 1000 }
  const now = () => clock.ms
  const pages: { kill(): void }[] = []
  const pass = (seconds: number) => {
    clock.ms += seconds * 1000
    clover.utc += seconds
  }
  const pause = async (ms: number) => {
    pass(ms / 1000)
    await new Promise((go) => setImmediate(go))
  }
  const phone = (number: number, more: Partial<Phone> = {}): Phone => ({ phone: number, person: number, role: 'parent', in: true, ...more })
  const open = async (who: Phone, more: Partial<PageOptions> = {}) => {
    const page = await openPage({ browser: new Browser(), fetch: clover.phone(who), openStream: () => ({ close() {} }), now, pause, ...more })
    pages.push(page)
    await page.sync.poke()
    return page
  }
  return {
    clover, clock, phone, open, pass,
    end: () => pages.forEach((one) => one.kill()),
  }
}
export type Home = ReturnType<typeof home>
export type Page = Awaited<ReturnType<Home['open']>>

export const check = (name: string, work: (at: Home) => Promise<void>) =>
  test(name, async () => {
    const at = home()
    try {
      await work(at)
    } finally {
      at.end()
    }
  })

export async function logged(page: Page, wish: NewEntry) {
  const outcome = await page.log(wish)
  assert.ok(outcome.ok, JSON.stringify(outcome))
  return outcome
}
export const shown = (page: Page, id: string) => page.entries.value.get(id)
export const diaper: NewEntry = { kind: 'diaper', d: { what: 'wet' } }
