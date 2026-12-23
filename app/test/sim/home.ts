// A family on the simulator, for the tests beside this file
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ApiError } from '../../src/core/api.ts'
import type { Entry, NewEntry } from '../../src/core/types.ts'
import { Board, Phone } from './board.ts'

export type Page = Awaited<ReturnType<Phone['open']>>
export const diaper: NewEntry = { kind: 'diaper', d: { what: 'wet' } }

export interface Home {
  board: Board
  wren: Phone
  page: Page
  open(phone: Phone, more?: Parameters<Phone['open']>[0]): Promise<Page>
  second(): Promise<{ ash: Phone; other: Page }>
}

// A Clover that Wren has joined, with Wren and Ash in it as people
export const check = (name: string, work: (home: Home) => Promise<void>) =>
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

export async function logged(page: Page, wish: NewEntry) {
  const outcome = await page.log(wish)
  assert.ok(outcome.ok, JSON.stringify(outcome))
  return outcome
}

export async function saved(page: Page) {
  for (let i = 0; i < 40 && page.waiting.value; i++) {
    await page.sync.poke()
    if (page.waiting.value) await new Promise((go) => setTimeout(go, 100))
  }
  assert.deepEqual([page.waiting.value, page.held.value], [0, []])
}
export const shown = (page: Page, id: string) => page.entries.value.get(id)

// Everything Clover has, asked for from the start
export async function everything(page: Page) {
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
