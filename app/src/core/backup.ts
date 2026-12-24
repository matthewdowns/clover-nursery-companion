// Backup files: written from Clover or from this phone's own copy, and read back. The format is in
// docs/v2/api.md.
import { ApiError, type Api, type ErrorCode } from './api.ts'
import type { Tx } from './db.ts'
import { latestTime } from './kinds.ts'
import { activeChanges, byEntry, seen } from './model.ts'
import type { Entry, Settings, You } from './types.ts'

const format = 'clover-backup'
const formatVersion = 1
export const mostFileBytes = 64 * 1024 * 1024 // Several times what Clover can hold

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})

// CRC-32, as in zip
export class Crc {
  #at = -1
  add(bytes: Uint8Array) {
    let at = this.#at
    for (let i = 0; i < bytes.length; i++) at = crcTable[(at ^ bytes[i]!) & 255]! ^ (at >>> 8)
    this.#at = at
  }
  get hex() {
    return ((this.#at ^ -1) >>> 0).toString(16).padStart(8, '0')
  }
}

// ---- Asking Clover for a lot ----

export type Pause = (ms: number) => Promise<void>
export const pause: Pause = (ms) => new Promise((go) => setTimeout(go, ms))

const passing: ErrorCode[] = ['starting', 'erasing', 'wait', 'no_memory', 'not_saved', 'too_slow']
export const mayPass = (error: unknown): error is ApiError =>
  error instanceof ApiError && (error.unanswered || passing.includes(error.code))
export const waitFor = (error: ApiError, tries: number) => (error.retryAfter ?? Math.min(tries, 5)) * 1000

// Asks again when Clover is only starting, busy, or out of reach for a moment.
export async function patiently<T>(ask: () => Promise<T>, rest: Pause, most = 6): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await ask()
    } catch (error) {
      if (!mayPass(error) || tries === most) throw error
      await rest(waitFor(error, tries))
    }
  }
}

// What a backup can do without
async function ifItCan<T>(ask: () => Promise<T>, rest: Pause): Promise<T | undefined> {
  try {
    return await patiently(ask, rest)
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    return undefined
  }
}

// ---- Writing ----

export interface Backup {
  file: Blob
  name: string // For the download
  date: number
  entries: number
  versions: number
  missing: number | null // About how many versions damage has taken from Clover. Null if it can't say.
}

// Made from what this phone has. It only ever holds the latest version of each entry, not what it was before.
export interface PhoneBackup extends Omit<Backup, 'missing'> {
  // False if Clover had more than this phone did: usually older entries. `from` and `to` are the first and last here.
  whole: boolean
  from: number | null
  to: number | null
  copiedAt: number | null // When the copy last had everything
  unsent: number // Entries with changes that never got to Clover. They're in the file, as this phone shows them.
  leftOut: number // Changes that Clover turned down, and that aren't in the file
}

// For what a file from a phone lacks. Readers skip what they don't know in a header.
interface CopyNote {
  whole: boolean
  unsent: number
}

function writer(storeId: string, date: number, settings: Settings | undefined, copy?: CopyNote) {
  const crc = new Crc()
  const parts: Uint8Array<ArrayBuffer>[] = []
  const encoder = new TextEncoder()
  const ids = new Set<string>()
  let count = 0
  const line = (value: unknown) => {
    const bytes = encoder.encode(`${JSON.stringify(value)}\n`)
    parts.push(bytes)
    return bytes
  }
  crc.add(line({ format, version: formatVersion, storeId, date, settings, copy })) // JSON leaves out what's undefined.
  return {
    add(entry: Entry) {
      crc.add(line(entry))
      ids.add(entry.id)
      count++
    },
    end() {
      line({ count, crc32: crc.hex })
      const day = new Date(date * 1000).toISOString().slice(0, 10)
      const file = new Blob(parts, { type: 'application/x-ndjson' })
      return { file, name: `clover-${day}.jsonl`, date, entries: ids.size, versions: count }
    },
  }
}

export interface BackupOptions {
  onProgress?: (part: number) => void // From 0 to 1
}

// Everything Clover has. Throws ApiError, `not_found` if the records were replaced meanwhile.
export async function backupFrom(
  api: Api, date: number, rest: Pause, { onProgress }: BackupOptions = {},
): Promise<Backup> {
  const total = Math.max((await patiently(api.now, rest)).seq, 1)
  const settings = await ifItCan(api.settings, rest)
  let out: ReturnType<typeof writer> | undefined
  let storeId = ''
  for (let since = 0, more = true; more; ) {
    const page = await patiently(() => api.versions(since), rest)
    storeId ||= page.storeId
    if (page.storeId !== storeId) throw new ApiError('not_found', 0, 'Clover was erased meanwhile.')
    out ??= writer(storeId, date, settings)
    for (const one of page.entries) out.add(one)
    more = page.more
    since = page.next
    onProgress?.(more ? Math.min(since / total, 0.99) : 1)
  }
  const health = (await ifItCan(api.health, rest)) as { storage?: { missing?: unknown } } | undefined
  const missing = health?.storage?.missing
  return { ...out!.end(), missing: typeof missing === 'number' ? missing : null }
}

export interface PhoneCopy {
  storeId: string
  you: You | undefined // Who this phone was there
  whole: boolean
  at: number | undefined
  settings: Settings | undefined
  entries: Entry[]
  unsent: number
  leftOut: number
}

// The phone's copy, in the order Clover took it. With `unsent`, waiting changes are in it too, each as the
// version it would have made. A new person or child who was never sent has no number yet.
export async function phoneCopy(tx: Tx, unsent: boolean): Promise<PhoneCopy | null> {
  const store = await tx.meta('store')
  if (!store) return null
  const stored = new Map((await tx.entriesFrom(0)).map((one) => [one.id, one]))
  const out: PhoneCopy = {
    storeId: store.storeId, you: store.you, whole: store.whole, at: store.at, settings: await tx.meta('settings'), entries: [], unsent: 0, leftOut: 0,
  }
  const mine = byEntry(unsent ? await tx.queue() : [])
  const you = store.you
  for (const [id, changes] of mine) {
    const had = stored.get(id)
    const { active } = activeChanges(had, changes)
    out.leftOut += changes.length - active.length
    const now = seen(had, changes)
    if (!now || now.entry === had) continue
    const madeAt = active[active.length - 1]!.madeAt
    const { removedAt: _, ...entry } = now.entry
    const stamps = had
      ? { rev: had.rev + 1, editedAt: madeAt, ...(you ? { editedBy: you.person, editedPhone: you.phone } : {}) }
      : { rev: 1, by: you?.person ?? 0, phone: you?.phone ?? 0 }
    stored.set(id, { ...entry, ...stamps, ...(entry.removed ? { removedAt: madeAt } : {}) } as Entry)
    out.unsent++
  }
  const place = (one: Entry) => one.seq ?? Infinity
  out.entries = [...stored.values()].sort(
    (a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)) || (a.loggedAt ?? a.at) - (b.loggedAt ?? b.at),
  )
  return out
}

export function backupOfCopy(copy: PhoneCopy, date: number): PhoneBackup {
  const out = writer(copy.storeId, date, copy.settings, { whole: copy.whole, unsent: copy.unsent })
  const times = copy.entries.filter((one) => !one.removed).map((one) => one.at)
  for (const one of copy.entries) out.add(one)
  return {
    ...out.end(),
    whole: copy.whole,
    from: times.length ? times.reduce((a, b) => Math.min(a, b)) : null,
    to: times.length ? times.reduce((a, b) => Math.max(a, b)) : null,
    copiedAt: copy.at ?? null,
    unsent: copy.unsent,
    leftOut: copy.leftOut,
  }
}

// ---- Reading ----

export interface BackupFile {
  storeId: string
  date: number
  copy: CopyNote | null // Set if it was made from a phone's copy
  settings?: Partial<Record<keyof Settings, unknown>> | undefined // Clover's own, such as its quiet hours
  versions: Entry[]
  // cutShort: the end is missing, as after a broken download. What's there may still be right.
  // damaged: something in it has changed since it was written.
  // A person has to say that they want to use such a file anyway.
  trouble: 'cutShort' | 'damaged' | null
  unreadable: number // Lines that had to be left out
}
export type ReadResult =
  | { ok: true; file: BackupFile }
  | { ok: false; why: 'notBackup' | 'newer' | 'tooLarge' } // Newer: made by a later version of the app. Update first.

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{16}$/.test(value)

// Null for what no Clover has ever written. Anybody may have made the file, and a time that no calendar has would stop the
// page that shows it.
export function versionIn(value: unknown): Entry | null {
  if (!isObject(value) || !isId(value.id)) return null
  const whole = (one: unknown, least: number, most = Infinity) => Number.isInteger(one) && (one as number) >= least && (one as number) <= most
  const { end = 0, child = [], note = '' } = value
  if (!whole(value.rev, 1) || !whole(value.at, 0, latestTime) || !whole(end, 0, latestTime) || !Number.isInteger(value.zone)) return null
  if (!Array.isArray(child) || typeof note !== 'string') return null
  if (value.kind !== null && (typeof value.kind !== 'string' || value.kind in {})) return null // "constructor" is in every table.
  const { seq: _, short: _short, ...rest } = value // Clover gives it a new place.
  return { by: 0, phone: 0, ...rest, d: isObject(value.d) ? value.d : {} } as unknown as Entry
}

// Reads it a piece at a time, so a wrong file is turned down early and a long one doesn't freeze the page.
export async function readBackup(blob: Blob, { onProgress }: BackupOptions = {}): Promise<ReadResult> {
  if (blob.size > mostFileBytes) return { ok: false, why: 'tooLarge' }
  const piece = 256 * 1024
  const crc = new Crc()
  const words = new TextDecoder('utf-8', { fatal: true })
  let file: BackupFile | undefined
  let footer: { count: unknown; crc32: unknown; crc: string } | undefined
  let after = false // Something came after the last line.

  const parsed = (line: Uint8Array): unknown => {
    try {
      return JSON.parse(words.decode(line))
    } catch {
      return undefined
    }
  }
  const take = (line: Uint8Array, whole: boolean): ReadResult | null => {
    const value = parsed(line)
    if (!file) {
      if (!isObject(value) || value.format !== format || !Number.isInteger(value.version)) return { ok: false, why: 'notBackup' }
      if ((value.version as number) > formatVersion) return { ok: false, why: 'newer' }
      if (!isId(value.storeId)) return { ok: false, why: 'notBackup' }
      const { copy, settings } = value
      file = {
        storeId: value.storeId, date: typeof value.date === 'number' ? value.date : 0, versions: [], trouble: null, unreadable: 0,
        copy: isObject(copy) ? { whole: copy.whole === true, unsent: Number(copy.unsent) || 0 } : null,
        ...(isObject(settings) ? { settings } : {}),
      }
    } else if (footer) {
      after = true
    } else if (isObject(value) && 'crc32' in value && !('id' in value)) {
      footer = { count: value.count, crc32: value.crc32, crc: crc.hex }
    } else {
      const version = versionIn(value)
      if (version) file.versions.push(version)
      else if (whole) file.unreadable++
      // What's left of a line that was cut in two isn't counted. The end is missing anyway.
    }
    crc.add(line)
    return null
  }

  let held: Uint8Array[] = [] // The start of a line that goes on in the next piece
  for (let from = 0; from < blob.size; from += piece) {
    const bytes = new Uint8Array(await blob.slice(from, from + piece).arrayBuffer())
    let start = 0
    for (let end; (end = bytes.indexOf(10, start)) >= 0; start = end + 1) {
      const wrong = take(together(held, bytes.subarray(start, end + 1)), true)
      if (wrong) return wrong
      held = []
    }
    if (start < bytes.length) held.push(bytes.slice(start))
    if (!file) return { ok: false, why: 'notBackup' } // Its first line is short.
    onProgress?.(Math.min((from + piece) / blob.size, 1))
  }
  if (held.length) take(together(held, new Uint8Array()), false)
  if (!file) return { ok: false, why: 'notBackup' }
  const read = file as BackupFile
  const last = footer as { count: unknown; crc32: unknown; crc: string } | undefined
  const right = last && !after && last.crc32 === last.crc && last.count === read.versions.length
  if (!right) read.trouble = last || read.unreadable ? 'damaged' : 'cutShort'
  return { ok: true, file: read }
}

function together(held: Uint8Array[], last: Uint8Array): Uint8Array {
  if (!held.length) return last
  const out = new Uint8Array(held.reduce((sum, one) => sum + one.length, last.length))
  let at = 0
  for (const one of [...held, last]) {
    out.set(one, at)
    at += one.length
  }
  return out
}
