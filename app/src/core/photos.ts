// Photos stay on the phone that added them. Clover only keeps the entry a photo belongs to, and what it's called.
import { signal, type ReadonlySignal } from '@preact/signals-core'
import { asked, Connection } from './db.ts'
import { newId } from './id.ts'
import type { Entry } from './types.ts'

export interface Photo {
  name: string
  entry?: string // The entry it belongs to, once that's written
  added: number // In UTC seconds
  small: ArrayBuffer // For lists
}
export interface NewPhoto {
  entry?: string
  full: ArrayBuffer // Both are JPEGs.
  small: ArrayBuffer
}

// The name says how large it is, so a page can leave room for it, also on a phone that doesn't have it.
export const photoName = (width: number, height: number) => `${newId()}-${width}x${height}`
export function photoSize(name = ''): { width: number; height: number } | undefined {
  const [, width, height] = /^[0-9a-f]{16}-(\d{1,5})x(\d{1,5})$/.exec(name) ?? []
  return Number(width) && Number(height) ? { width: Number(width), height: Number(height) } : undefined
}

// When a JPEG says it was taken, by the clock of the place: [2026, 12, 22, 14, 10]. Phones write it into every photo, beside
// the location. Neither is in the copy that Clover keeps.
export function takenAt(file: ArrayBuffer): [year: number, month: number, day: number, hour: number, minute: number] | undefined {
  const view = new DataView(file)
  const text = (at: number, long: number) => String.fromCharCode(...new Uint8Array(file, at, long))
  try {
    if (view.getUint16(0) !== 0xffd8) return
    for (let at = 2; view.getUint8(at) === 0xff && view.getUint8(at + 1) !== 0xda; at += 2 + view.getUint16(at + 2)) {
      if (view.getUint8(at + 1) !== 0xe1 || text(at + 4, 4) !== 'Exif') continue
      const start = at + 10
      const little = text(start, 2) === 'II'
      const find = (list: number, tag: number) => {
        for (let i = view.getUint16(list, little), one = list + 2; i > 0; i--, one += 12) if (view.getUint16(one, little) === tag) return one + 8
        return undefined
      }
      const more = find(start + view.getUint32(start + 4, little), 0x8769)
      const taken = more && find(start + view.getUint32(more, little), 0x9003)
      const parts = taken && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(text(start + view.getUint32(taken, little), 19))
      if (!parts) return
      const [year, month, day, hour, minute] = parts.slice(1).map(Number) as [number, number, number, number, number]
      return year > 1990 && month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour < 24 && minute < 60 ? [year, month, day, hour, minute] : undefined
    }
  } catch {
    // It ends too soon, or isn't what it says it is.
  }
  return undefined
}

const jpeg = (bytes: ArrayBuffer) => new Blob([bytes], { type: 'image/jpeg' })
const day = 86400

export class PhotoBox {
  #at: Connection | null
  #names = signal<ReadonlySet<string> | undefined>(undefined)
  #reading: Promise<void> | undefined

  constructor(factory?: IDBFactory, name = 'clover-photos') {
    this.#at = factory
      ? new Connection(factory, name, (db) => {
          db.createObjectStore('photos', { keyPath: 'name' })
          db.createObjectStore('full')
        })
      : null
  }

  // The ones on this phone. Undefined until `open` has looked.
  get names(): ReadonlySignal<ReadonlySet<string> | undefined> {
    return this.#names
  }

  open(): Promise<void> {
    return (this.#reading ??= this.#look())
  }
  async #look() {
    let names: string[] = []
    try {
      if (this.#at) names = (await this.#at.run(false, (tx) => asked(tx.objectStore('photos').getAllKeys()))) as string[]
    } catch {
      // This browser keeps nothing, or not now.
    }
    this.#names.value = new Set(names)
  }

  // Resolves once the phone has it. Throws if it can't keep it, because it's full or a private window.
  // Its entry comes after it, so there's never one that promises a photo nobody kept. `belongs` ties the two.
  async add(name: string, { entry, full, small }: NewPhoto, added: number): Promise<void> {
    if (!this.#at) throw new Error('notKept')
    await this.#at.run(true, async (tx) => {
      tx.objectStore('photos').put({ name, added, small, ...(entry ? { entry } : {}) } satisfies Photo)
      tx.objectStore('full').put(full, name)
    })
    await this.open()
    this.#names.value = new Set([...(this.#names.value ?? []), name])
  }

  async belongs(name: string, entry: string): Promise<void> {
    await this.#at?.run(true, async (tx) => {
      const photos = tx.objectStore('photos')
      const one = (await asked(photos.get(name))) as Photo | undefined
      if (one) photos.put({ ...one, entry })
    })
  }

  async small(name: string): Promise<Blob | undefined> {
    const one = await this.#read<Photo>('photos', name)
    return one && jpeg(one.small)
  }
  async full(name: string): Promise<Blob | undefined> {
    const one = await this.#read<ArrayBuffer>('full', name)
    return one && jpeg(one)
  }
  async #read<T>(store: 'photos' | 'full', name: string): Promise<T | undefined> {
    try {
      return (await this.#at?.run(false, (tx) => asked(tx.objectStore(store).get(name)))) as T | undefined
    } catch {
      return undefined
    }
  }

  async all(): Promise<Photo[]> {
    try {
      return (await this.#at?.run(false, (tx) => asked(tx.objectStore('photos').getAll()))) as Photo[] ?? []
    } catch {
      return []
    }
  }

  async remove(...names: string[]): Promise<void> {
    if (!names.length) return
    await this.#at?.run(true, async (tx) => {
      for (const name of names) {
        tx.objectStore('photos').delete(name)
        tx.objectStore('full').delete(name)
      }
    })
    await this.open()
    this.#names.value = new Set([...(this.#names.value ?? [])].filter((one) => !names.includes(one)))
  }

  // For a phone that forgets everything
  async clear(): Promise<void> {
    try {
      await this.#at?.run(true, async (tx) => {
        tx.objectStore('photos').clear()
        tx.objectStore('full').clear()
      })
    } catch {
      // Then there was nothing.
    }
    this.#names.value = new Set()
  }

  // A photo goes 30 days after its entry was removed, as everything does. One that was changed for another goes too.
  // So does one that never got an entry. If its entry isn't on this phone, that says nothing about it, so it stays.
  async tidy(find: (ids: string[]) => Promise<Map<string, Entry>>, now: number): Promise<void> {
    const all = await this.all()
    if (!all.length) return
    const entries = await find(all.flatMap((one) => one.entry ?? []))
    const over = all.filter(({ name, entry, added }) => {
      if (!entry) return added < now - day
      const is = entries.get(entry)
      if (!is) return false
      return is.textDropped || (!is.removed && (is.d as { file?: string }).file !== name && added < now - 30 * day)
    })
    await this.remove(...over.map((one) => one.name))
  }
}
