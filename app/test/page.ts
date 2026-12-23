// Opens the core as a browser tab would, on a fake IndexedDB that outlives it.
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { Api } from '../src/core/api.ts'
import { MemoryDb, openDb, type Db } from '../src/core/db.ts'
import { newId } from '../src/core/id.ts'
import type { Words } from '../src/core/jotter.ts'
import type { OpenStream, Tabs } from '../src/core/live.ts'
import { Shelf } from '../src/core/shelf.ts'
import { Clover } from '../src/core/store.ts'

// One phone's browser: its storage, and the messages between its tabs
export class Browser {
  factory: IDBFactory | undefined = new IDBFactory()
  #tabs = new Set<() => void>()

  tabs(tab = newId()) {
    return (on: { told(): void }): Tabs => {
      this.#tabs.add(on.told)
      return {
        tab,
        tell: () => {
          for (const one of this.#tabs) if (one !== on.told) queueMicrotask(one)
        },
        close: () => void this.#tabs.delete(on.told),
      }
    }
  }
}

export interface PageOptions {
  browser: Browser
  fetch: typeof fetch
  openStream: OpenStream
  firstWithin?: number
  now?: () => number
  tab?: string
  db?: Db
  origin?: string
  language?: string
  pause?: (ms: number) => Promise<void>
  words?: Words
}

// A page that's killed: its timers and requests come to nothing, but what it stored stays.
export async function openPage(options: PageOptions): Promise<Clover & { kill(): void }> {
  let dead = false
  const never = new Promise<never>(() => {})
  const clover = new Clover({
    api: new Api({
      origin: options.origin ?? '',
      fetch: async (input, init) => {
        if (dead) return never
        try {
          const reply = await options.fetch(input, init)
          return dead ? never : reply
        } catch (error) {
          if (dead) return never
          throw error
        }
      },
    }),
    db: options.db ?? (options.browser.factory ? await openDb(options.browser.factory) : new MemoryDb()),
    tabs: options.browser.tabs(options.tab),
    openStream: (url, heard, lost) => options.openStream(url, (event) => void (dead || heard(event)), () => void (dead || lost())),
    ...(options.firstWithin ? { firstWithin: options.firstWithin } : {}),
    language: options.language ?? 'en-GB',
    shelf: new Shelf(options.browser.factory),
    ...(options.pause ? { pause: options.pause } : {}),
    ...(options.words ? { words: options.words } : {}),
    ...(options.now ? { now: options.now } : {}),
  })
  await clover.open()
  return Object.assign(clover, {
    kill() {
      dead = true
      clover.close()
    },
  })
}

export async function until(ready: () => boolean | Promise<boolean>, what: string, ms = 5000) {
  const end = Date.now() + ms
  while (!(await ready())) {
    if (Date.now() > end) throw new Error(`never happened: ${what}`)
    await new Promise((go) => setTimeout(go, 5))
  }
}

// Repeats with the same seed, so a failure can be run again.
export function random(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    chance: (of: number) => next() < of,
    below: (n: number) => Math.floor(next() * n),
    pick: <T>(from: readonly T[]) => from[Math.floor(next() * from.length)]!,
  }
}
