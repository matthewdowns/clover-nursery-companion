// What somebody just did, on its way into the database, which takes a moment. It's written down at once, so a page that's
// closed right after a tap loses nothing: the next one finds it here.
import type { Entry } from './types.ts'
import type { Created } from './model.ts'
import type { Wish } from './queue.ts'

// A place that keeps words as soon as it's given them, as `localStorage` does
export interface Words {
  read(): string | null
  write(words: string | null): void
}

// Something done to an entry that was there, with the entry as it was then, unless it was deleted. A new entry is kept as it is.
export interface Done {
  id: string
  done: Exclude<Wish, { op: 'create' }>
  to?: Entry
}
type Jot = Created | Done
export const isDone = (one: Jot): one is Done => 'done' in one

export class Jotter {
  #words: Words | undefined

  constructor(words?: Words) {
    this.#words = words
  }

  all(): Jot[] {
    try {
      const all: unknown = JSON.parse(this.#words?.read() ?? '[]')
      return Array.isArray(all) ? all.filter((one) => typeof one?.id === 'string' && (typeof one.kind === 'string' || !!one.done)) : []
    } catch {
      return []
    }
  }

  add(one: Jot) {
    this.#set([...this.all(), one])
  }

  drop(id: string) {
    const all = this.all()
    if (all.length) this.#set(all.filter((one) => one.id !== id))
  }

  #set(all: Jot[]) {
    try {
      this.#words?.write(all.length ? JSON.stringify(all) : null)
    } catch {
      // It's full, or not allowed. The database has it in a moment anyway.
    }
  }
}
