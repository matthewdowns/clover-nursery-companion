// Holds a restore while it's under way, so a reload or a flat battery doesn't end it. It's apart from the
// phone's copy: filling this one up must never cost the other anything.
import type { BackupFile } from './backup.ts'
import { asked, Connection } from './db.ts'
import type { Item, Numbers } from './plan.ts'
import type { Entry } from './types.ts'

// added, updated: it's on Clover now. here: it was already. kept: Clover has something else and keeps it.
// refused: Clover can't take it. leftOut: the person said so.
export const ends = ['added', 'updated', 'here', 'kept', 'refused', 'leftOut'] as const
export type End = (typeof ends)[number]

// One entry of the backup. Its versions are dropped once it's over.
export interface Row extends Item {
  i: number
  // None: it hasn't been sent. again: send it once more. asks: it can't run beside `other`, so a person
  // decides. settle: `change` lets what's in the backup win.
  state?: End | 'again' | 'asks' | 'settle'
  field?: string // Of a `refused` one: what was wrong with it
  thinned?: number // Versions that couldn't be kept, though the latest was
  other?: Entry
}

export type Pausing =
  | 'full' // Clover has no room.
  | 'damaged' // Clover can't write.
  | 'notSaving' // It couldn't write, again and again.
  | 'notAllowed' // This phone isn't a parent's any more.
  | 'otherClover' // It has other records than when this began, so this can't go on.
  | 'stopped' // By the person
  | 'failed' // Something else, in this app or this phone's storage

export interface Job {
  key: string // Its own, so a tab notices if it's another one
  storeId: string // Of the Clover it goes to
  from: string // The records it came from
  back: boolean // From this phone's own copy
  numbers: Numbers
  settings?: BackupFile['settings'] // The old Clover's own, for a new one
  count: number
  next: number // The first row that hasn't been sent
  tally: Record<End, number>
  thinned: number // Entries that lost some of their versions
  state: 'going' | 'asking' | 'paused' | 'over'
  why?: Pausing
  holder?: { tab: string; until: number } // The tab that's sending
}

export interface Space {
  job(): Promise<Job | undefined>
  putJob(job: Job): void
  rows(from: number, most: number): Promise<Row[]>
  marked(state: NonNullable<Row['state']>): Promise<Row[]>
  put(row: Row): void
  clear(): void
}

class IndexedSpace implements Space {
  #jobs: IDBObjectStore
  #rows: IDBObjectStore
  constructor(tx: IDBTransaction) {
    this.#jobs = tx.objectStore('job')
    this.#rows = tx.objectStore('rows')
  }
  job() {
    return asked(this.#jobs.get('job')) as Promise<Job | undefined>
  }
  putJob(job: Job) {
    this.#jobs.put(job, 'job')
  }
  rows(from: number, most: number) {
    return asked(this.#rows.getAll(IDBKeyRange.lowerBound(from), most)) as Promise<Row[]>
  }
  marked(state: string) {
    return asked(this.#rows.index('state').getAll(IDBKeyRange.only(state))) as Promise<Row[]>
  }
  put(row: Row) {
    this.#rows.put(row)
  }
  clear() {
    this.#jobs.clear()
    this.#rows.clear()
  }
}

class MemorySpace implements Space {
  #job: Job | undefined
  #rows: Row[] = []
  job = async () => this.#job
  putJob = (job: Job) => void (this.#job = job)
  rows = async (from: number, most: number) => this.#rows.slice(from, from + most)
  marked = async (state: string) => this.#rows.filter((one) => one.state === state)
  put = (row: Row) => void (this.#rows[row.i] = row)
  clear = () => {
    this.#job = undefined
    this.#rows = []
  }
}

export class Shelf {
  #at: Connection | null
  #memory: MemorySpace | null = null
  #turn: Promise<unknown> = Promise.resolve()

  constructor(factory?: IDBFactory, name = 'clover-restore') {
    this.#at = factory
      ? new Connection(factory, name, (db) => {
          db.createObjectStore('job')
          db.createObjectStore('rows', { keyPath: 'i' }).createIndex('state', 'state')
        })
      : null
  }

  // False if a restore has to be started again after a reload. That's safe: nothing is added twice.
  get lasting() {
    return this.#at !== null && this.#memory === null
  }

  run<T>(write: boolean, work: (space: Space) => Promise<T>): Promise<T> {
    if (this.#at && !this.#memory) return this.#at.run(write, (tx) => work(new IndexedSpace(tx)))
    const memory = (this.#memory ??= new MemorySpace())
    const next = this.#turn.then(() => work(memory))
    this.#turn = next.catch(() => {})
    return next
  }

  // The job comes last, so half of a restore is never taken for a whole one.
  async begin(rows: Row[], job: Job) {
    const fill = async () => {
      await this.run(true, async (space) => space.clear())
      for (let i = 0; i < rows.length; i += 500) {
        await this.run(true, async (space) => rows.slice(i, i + 500).forEach((one) => space.put(one)))
      }
      await this.run(true, async (space) => space.putJob(job))
    }
    this.#memory = null
    try {
      await fill()
    } catch (error) {
      if (!this.lasting) throw error
      await this.run(true, async (space) => space.clear()).catch(() => {})
      this.#memory = new MemorySpace() // The phone is full, or keeps nothing.
      await fill()
    }
  }

  // The same, for looking when there may be nothing to look at
  async job(): Promise<Job | undefined> {
    try {
      return await this.run(false, (space) => space.job())
    } catch {
      return undefined
    }
  }

  close() {
    this.#at?.close()
  }
}
