// What this phone keeps: a copy of Clover's records, and the changes that still have to get there.
// It all goes through `run`, one transaction at a time: either everything in it is kept, or nothing.
import type { Change, Entry, Kind, Settings, Told, You, ZoneSetting } from './types.ts'
import type { Waiting } from './model.ts'

export interface Row {
  id: string
  at: number
  kind: Kind | null // Null for a kind only newer firmware knows
  live: 0 | 1
  entry: Entry
}

export interface Meta {
  // Which set of records the copy is of, and where to go on from. `whole` once it has all of them,
  // unless older ones were `trimmed` to make room.
  // `you` is who this phone was there, since joining another Clover changes the one below. `at` is when
  // the copy last had everything.
  store: { storeId: string; next: number; whole: boolean; trimmed?: boolean; you?: You; at?: number }
  you: You
  out: 'ended' | 'removed' // A helper's phone whose copy went with their access. `you` is still who it was.
  // Set just before asking Clover to erase everything, and kept until it's known whether it did. `entry` is
  // the first thing the new records get, and `until` is when Clover stops taking the request.
  startOver: { storeId: string; entry: Extract<Change, { op: 'create' }>['entry']; until: number }
  // The tab that may send, and until when
  sender: { tab: string; until: number }
  // Set once, so a tab notices if the browser threw everything away
  born: string
  settings: Settings
  told: Told
  zone: ZoneSetting // Clover's. Helpers can't read the settings.
  // This phone may have come in as somebody else, so ask who it belongs to.
  asksWho: true
  // Goes up when the text of an entry goes from the copy, until it's gone from a restore kept on this phone too
  dropped: number
}

export interface Tx {
  entry(id: string): Promise<Entry | undefined>
  putEntry(entry: Entry): void
  removeEntry(id: string): void
  entriesFrom(at: number, to?: number): Promise<Entry[]>
  entriesOf(kinds: readonly Kind[]): Promise<Entry[]>
  runningEntries(): Promise<Entry[]>
  countEntries(): Promise<number>
  clearEntries(): void

  queue(): Promise<Waiting[]> // Oldest first
  addWaiting(waiting: Omit<Waiting, 'n'>): Promise<Waiting>
  putWaiting(waiting: Waiting): void
  removeWaiting(n: number): void

  meta<K extends keyof Meta>(name: K): Promise<Meta[K] | undefined>
  setMeta<K extends keyof Meta>(name: K, value: Meta[K]): void
  dropMeta(name: keyof Meta): void
}

export interface Db {
  readonly lasting: boolean // False if it's gone when the page closes
  run<T>(write: boolean, work: (tx: Tx) => Promise<T>): Promise<T>
  close(): void
}

export class PhoneFull extends Error {}

const rowOf = (entry: Entry): Row => ({
  id: entry.id,
  at: entry.at,
  kind: entry.kind,
  live: entry.running && !entry.removed ? 1 : 0,
  entry,
})

const named = (error: unknown) =>
  (error as Error | null)?.name === 'QuotaExceededError' ? new PhoneFull() : error

const version = 1

export const asked = <T>(request: IDBRequest<T>) =>
  new Promise<T>((yes, no) => {
    request.onsuccess = () => yes(request.result)
    request.onerror = () => no(request.error)
  })

function open(factory: IDBFactory, name: string, make: (db: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((yes, no) => {
    const request = factory.open(name, version)
    request.onupgradeneeded = () => make(request.result)
    request.onsuccess = () => yes(request.result)
    request.onerror = () => no(request.error)
    request.onblocked = () => no(new Error('blocked'))
  })
}

class IndexedTx implements Tx {
  #entries: IDBObjectStore
  #queue: IDBObjectStore
  #meta: IDBObjectStore
  constructor(tx: IDBTransaction) {
    this.#entries = tx.objectStore('entries')
    this.#queue = tx.objectStore('queue')
    this.#meta = tx.objectStore('meta')
  }
  async entry(id: string) {
    return ((await asked(this.#entries.get(id))) as Row | undefined)?.entry
  }
  putEntry(entry: Entry) {
    this.#entries.put(rowOf(entry))
  }
  removeEntry(id: string) {
    this.#entries.delete(id)
  }
  async entriesFrom(at: number, to = Infinity) {
    return this.#rows('at', IDBKeyRange.bound(at, to, false, true))
  }
  async entriesOf(kinds: readonly Kind[]) {
    return (await Promise.all(kinds.map((kind) => this.#rows('kind', IDBKeyRange.only(kind))))).flat()
  }
  runningEntries() {
    return this.#rows('live', IDBKeyRange.only(1))
  }
  async #rows(index: string, range: IDBKeyRange) {
    return ((await asked(this.#entries.index(index).getAll(range))) as Row[]).map((row) => row.entry)
  }
  countEntries() {
    return asked(this.#entries.count())
  }
  clearEntries() {
    this.#entries.clear()
  }
  queue() {
    return asked(this.#queue.getAll()) as Promise<Waiting[]>
  }
  async addWaiting(waiting: Omit<Waiting, 'n'>) {
    const n = (await asked(this.#queue.add(waiting))) as number
    return { ...waiting, n }
  }
  putWaiting(waiting: Waiting) {
    this.#queue.put(waiting)
  }
  removeWaiting(n: number) {
    this.#queue.delete(n)
  }
  meta<K extends keyof Meta>(name: K) {
    return asked(this.#meta.get(name)) as Promise<Meta[K] | undefined>
  }
  setMeta<K extends keyof Meta>(name: K, value: Meta[K]) {
    this.#meta.put(value, name)
  }
  dropMeta(name: keyof Meta) {
    this.#meta.delete(name)
  }
}

// One IndexedDB database, opened again whenever the browser drops it
export class Connection {
  #factory: IDBFactory
  #name: string
  #make: (db: IDBDatabase) => void
  #db: IDBDatabase | null = null
  #opening: Promise<IDBDatabase> | null = null
  constructor(factory: IDBFactory, name: string, make: (db: IDBDatabase) => void) {
    this.#factory = factory
    this.#name = name
    this.#make = make
  }

  #open() {
    if (this.#db) return Promise.resolve(this.#db)
    this.#opening ??= open(this.#factory, this.#name, this.#make)
      .then((db) => {
        db.onclose = db.onversionchange = () => this.close()
        return (this.#db = db)
      })
      .finally(() => (this.#opening = null))
    return this.#opening
  }

  async #begin(write: boolean) {
    const start = async () => {
      const db = await this.#open()
      return db.transaction([...db.objectStoreNames], write ? 'readwrite' : 'readonly')
    }
    try {
      return await start()
    } catch {
      // Safari drops the connection of a page that was away. Nothing has been done yet, so ask again.
      this.close()
      return start()
    }
  }

  async run<T>(write: boolean, work: (tx: IDBTransaction) => Promise<T>): Promise<T> {
    const tx = await this.#begin(write)
    const over = new Promise<void>((yes, no) => {
      tx.oncomplete = () => yes()
      tx.onabort = () => no(tx.error ? named(tx.error) : new Error('aborted'))
    })
    over.catch(() => {})
    let result: T
    try {
      result = await work(tx)
    } catch (error) {
      try {
        tx.abort()
      } catch {
        await over // It was over already, and why says more than this error.
      }
      throw named(error)
    }
    await over
    return result
  }

  close() {
    this.#db?.close()
    this.#db = null
  }
}

class IndexedDb implements Db {
  readonly lasting = true
  #at: Connection
  constructor(factory: IDBFactory, name: string) {
    this.#at = new Connection(factory, name, (db) => {
      const entries = db.createObjectStore('entries', { keyPath: 'id' })
      entries.createIndex('at', 'at')
      entries.createIndex('kind', 'kind')
      entries.createIndex('live', 'live')
      db.createObjectStore('queue', { keyPath: 'n', autoIncrement: true })
      db.createObjectStore('meta')
    })
  }
  run<T>(write: boolean, work: (tx: Tx) => Promise<T>) {
    return this.#at.run(write, (tx) => work(new IndexedTx(tx)))
  }
  close() {
    this.#at.close()
  }
}

// For a browser that won't keep anything. The page still works, and says that it doesn't last.
export class MemoryDb implements Db {
  readonly lasting = false
  #entries = new Map<string, Entry>()
  #queue = new Map<number, Waiting>()
  #meta = new Map<string, unknown>()
  #count = 0
  #turn: Promise<unknown> = Promise.resolve()

  run<T>(write: boolean, work: (tx: Tx) => Promise<T>): Promise<T> {
    const next = this.#turn.then(async () => {
      const before = [new Map(this.#entries), new Map(this.#queue), new Map(this.#meta)] as const
      try {
        return await work(this.#tx())
      } catch (error) {
        if (write) [this.#entries, this.#queue, this.#meta] = before
        throw error
      }
    })
    this.#turn = next.catch(() => {})
    return next
  }

  #tx(): Tx {
    const entries = () => [...this.#entries.values()]
    return {
      entry: async (id) => this.#entries.get(id),
      putEntry: (entry) => void this.#entries.set(entry.id, entry),
      removeEntry: (id) => void this.#entries.delete(id),
      entriesFrom: async (at, to = Infinity) => entries().filter((one) => one.at >= at && one.at < to),
      entriesOf: async (kinds) => entries().filter((one) => kinds.includes(one.kind)),
      runningEntries: async () => entries().filter((one) => one.running && !one.removed),
      countEntries: async () => this.#entries.size,
      clearEntries: () => this.#entries.clear(),
      queue: async () => [...this.#queue.values()].sort((a, b) => a.n - b.n),
      addWaiting: async (waiting) => {
        const made = { ...waiting, n: ++this.#count }
        this.#queue.set(made.n, made)
        return made
      },
      putWaiting: (waiting) => {
        this.#count = Math.max(this.#count, waiting.n)
        this.#queue.set(waiting.n, waiting)
      },
      removeWaiting: (n) => void this.#queue.delete(n),
      meta: async <K extends keyof Meta>(name: K) => this.#meta.get(name) as Meta[K] | undefined,
      setMeta: (name, value) => void this.#meta.set(name, value),
      dropMeta: (name) => void this.#meta.delete(name),
    }
  }
  close() {}
}

export async function openDb(factory: IDBFactory | undefined, name = 'clover'): Promise<Db> {
  if (!factory) return new MemoryDb()
  const db = new IndexedDb(factory, name)
  try {
    // A private window may open and then refuse to write.
    await db.run(true, async (tx) => {
      if (!(await tx.meta('born'))) tx.setMeta('born', `${Date.now()}-${Math.random()}`)
    })
    return db
  } catch {
    db.close()
    return new MemoryDb()
  }
}
