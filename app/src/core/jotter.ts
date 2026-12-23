// New entries on their way into the database, which takes a moment. They're written down at once, so a page that's
// closed right after a tap loses nothing: the next one finds them here.
import type { Created } from './model.ts'

// A place that keeps words as soon as it's given them, as `localStorage` does
export interface Words {
  read(): string | null
  write(words: string | null): void
}

export class Jotter {
  #words: Words | undefined

  constructor(words?: Words) {
    this.#words = words
  }

  all(): Created[] {
    try {
      const all: unknown = JSON.parse(this.#words?.read() ?? '[]')
      return Array.isArray(all) ? all.filter((one) => typeof one?.id === 'string' && typeof one.kind === 'string') : []
    } catch {
      return []
    }
  }

  add(entry: Created) {
    this.#set([...this.all(), entry])
  }

  drop(id: string) {
    const all = this.all()
    if (all.length) this.#set(all.filter((one) => one.id !== id))
  }

  #set(all: Created[]) {
    try {
      this.#words?.write(all.length ? JSON.stringify(all) : null)
    } catch {
      // It's full, or not allowed. The database has it in a moment anyway.
    }
  }
}
