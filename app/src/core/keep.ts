// Keeps going when the phone's storage doesn't: when it's full, broken, or cleared under an open page.
import { MemoryDb, PhoneFull, type Db, type Tx } from './db.ts'
import type { Waiting } from './model.ts'

// kept: it's on the phone and survives a reload.
// notAllowed: the browser keeps nothing, as in some private windows.
// full: there was no room, so new changes are only in this page.
// broken: storage failed for another reason, with the same result.
export type StorageState = 'kept' | 'notAllowed' | 'full' | 'broken'

const isStorageError = (error: unknown) =>
  error instanceof PhoneFull ||
  (error as Error | null)?.name === 'AbortError' ||
  (typeof DOMException === 'function' && error instanceof DOMException) ||
  (error as Error | null)?.message === 'aborted'

export class Keep implements Db {
  state: StorageState
  onState: () => void = () => {}
  storeId: string | undefined // Which records Clover has, once it has said so
  #db: Db
  #disk: Db | null = null // The full one, for clearing what has been sent since
  #left: number[] = []
  #now: () => number
  #born: string | undefined
  #mirror: Waiting[] = [] // The queue as this page last saw it

  constructor(db: Db, now: () => number) {
    this.#db = db
    this.#now = now
    this.state = db.lasting ? 'kept' : 'notAllowed'
  }
  get lasting() {
    return this.#db.lasting
  }

  async run<T>(write: boolean, work: (tx: Tx) => Promise<T>): Promise<T> {
    if (!this.#db.lasting) return this.#run(write, work)
    try {
      return await this.#run(write, work)
    } catch (error) {
      if (!isStorageError(error)) throw error
      if (error instanceof PhoneFull && (await this.#makeRoom())) {
        try {
          return await this.#run(write, work)
        } catch (again) {
          if (!isStorageError(again)) throw again
        }
      }
      await this.#toMemory(error instanceof PhoneFull ? 'full' : 'broken')
      return this.#run(write, work)
    }
  }

  async #run<T>(write: boolean, work: (tx: Tx) => Promise<T>): Promise<T> {
    let queue: Waiting[] = []
    let cleared = false
    const result = await this.#db.run(write, async (tx) => {
      if (write) await this.#checkBorn(tx)
      else cleared = this.#born !== undefined && (await tx.meta('born')) !== this.#born
      const out = await work(tx)
      queue = await tx.queue()
      return out
    })
    if (cleared) {
      // Only a write can put back what was waiting, and it must, before that's forgotten here too.
      await this.#run(true, async () => {})
      return this.#run(write, work)
    }
    this.#mirror = queue
    if (write && this.#disk) await this.#clearSent()
    return result
  }

  // The browser may clear everything while the page is open. What was waiting is still here.
  async #checkBorn(tx: Tx) {
    const born = await tx.meta('born')
    this.#born ??= born ?? `${this.#now()}`
    if (born === this.#born) return
    if (born === undefined) tx.setMeta('born', this.#born)
    else this.#born = born
    const there = new Set((await tx.queue()).map((one) => one.n))
    for (const one of this.#mirror) if (!there.has(one.n)) tx.putWaiting(one)
  }

  // Drops the oldest part of the copy. Clover still has it.
  async #makeRoom(): Promise<boolean> {
    try {
      return await this.#db.run(true, async (tx) => {
        const old = await tx.entriesFrom(0, this.#now() - 14 * 86400)
        const used = new Set((await tx.queue()).map((one) => one.id))
        const free = old.filter((one) => !one.running && !used.has(one.id))
        for (const one of free) tx.removeEntry(one.id)
        const store = await tx.meta('store')
        // Unless Clover has other records now. Then this may be the only copy.
        if (store && this.storeId && store.storeId !== this.storeId) return false
        if (store) tx.setMeta('store', { ...store, whole: false, trimmed: true })
        return free.length > 0
      })
    } catch {
      return false
    }
  }

  async #toMemory(state: StorageState) {
    const disk = this.#db
    const memory = new MemoryDb()
    const copy = async (from: Tx, into: Tx) => {
      // Marked as sent, so they stay as they are on the disk, in case that's what the next page sends.
      for (const one of await from.queue()) into.putWaiting(one.held ? one : { ...one, sent: true })
      for (const one of await from.entriesFrom(0)) into.putEntry(one)
      for (const name of ['store', 'you', 'out', 'settings', 'zone', 'startOver', 'asksWho', 'dropped'] as const) {
        const value = await from.meta(name)
        if (value) into.setMeta(name, value)
      }
    }
    try {
      await memory.run(true, (into) => disk.run(false, (from) => copy(from, into)))
      this.#disk = disk
      this.#left = this.#mirror.map((one) => one.n)
    } catch {
      // It can't be read either. The queue is still here, and Clover has the rest.
      await memory.run(true, async (into) => {
        for (const one of this.#mirror) into.putWaiting(one)
      })
      disk.close()
    }
    this.#db = memory
    this.state = state
    this.onState()
  }

  // A full phone can still delete. Otherwise the next page would send these again.
  async #clearSent() {
    const waiting = new Set(this.#mirror.map((one) => one.n))
    const gone = this.#left.filter((n) => !waiting.has(n))
    if (!gone.length) return
    try {
      await this.#disk!.run(true, async (tx) => {
        for (const n of gone) tx.removeWaiting(n)
      })
      this.#left = this.#left.filter((n) => waiting.has(n))
    } catch {
      // Sending a change twice is safe.
    }
  }

  close() {
    this.#db.close()
    this.#disk?.close()
  }
}
