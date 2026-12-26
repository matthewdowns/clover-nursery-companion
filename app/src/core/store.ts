// What screens use. They read signals and call the actions, and never touch the rest of the core.
import { computed, signal, type ReadonlySignal, type Signal } from '@preact/signals-core'
import { ApiError, type Api } from './api.ts'
import {
  backupFrom, backupOfCopy, mayPass, pause, phoneCopy, waitFor, type Backup, type BackupOptions, type Pause, type PhoneBackup,
} from './backup.ts'
import type { Db, Tx } from './db.ts'
import { newId } from './id.ts'
import { Keep, type StorageState } from './keep.ts'
import { canRun, childrenOf, isSingle, lastingKinds, rounded, runningGroup, singleIds, wrongField, type SingleKind } from './kinds.ts'
import type { OpenStream, Tabs } from './live.ts'
import {
  byEntry, changed, creation, edited, makeCreated, noLater, onlyNew, partsBetween, partsOf, partValue, seen, setBack, sidesOf, type Seen, type Waiting,
} from './model.ts'
import { addChange, based, keepMine, letGo, reopened, stopOther, takeEntry, tryAgain, type Wish } from './queue.ts'
import { isDone, Jotter, type Done, type Words } from './jotter.ts'
import { PhotoBox } from './photos.ts'
import { movedChange } from './plan.ts'
import { Restorer, type Unready } from './restore.ts'
import { dayStartOf, membersOf, unitsOf, type Members } from './shared.ts'
import { Shelf } from './shelf.ts'
import { Sync, type SyncState } from './sync.ts'
import { sidesWithin } from './timers.ts'
import { Clock, dayAt, phoneZone, posixZone, ruleOf, zoneMinutes, type Day, type Zone } from './time.ts'
import type { Entry, EntrySet, JoinReply, Kind, LiveEvent, NewEntry, Side } from './types.ts'
import type { Units } from './units.ts'

// Why an action did nothing. Nothing was kept, so the screen should leave what was typed where it is.
export type Refusal =
  | { ok: false; why: 'future' } // The time is still to come.
  | { ok: false; why: 'field'; field: string } // It doesn't fit, such as an end before the start.
  | { ok: false; why: 'running'; other: Entry } // One is running already: offer to stop it.
  | { ok: false; why: 'gone' } // The entry isn't here, was removed, or has already stopped.
  | { ok: false; why: 'changed' } // Someone changed it since, so undoing would undo theirs.
  | { ok: false; why: 'notJoined' }
  | { ok: false; why: 'otherClover' }
  | { ok: false; why: 'erasing' } // A parent is starting over.

// startOver: `name` if nobody knows what this person is called, so ask. `late` if the minute is up: ask
// Clover again. `unsure` if it never answered: `state` shows what became of it.
export type StartedOver = { ok: true } | { ok: false; why: 'name' | 'late' | 'restoring' | 'unsure' }

// The copy on this phone, for "Your data"
export interface CopyState {
  storeId: string
  whole: boolean // It has everything that Clover had `at` that time.
  at: number | null
}

// What an action did, for `undo`
export interface Receipt {
  id: string
  before: Entry | null
  after: Entry
}

// `ok` means it's kept here and will be sent, not that Clover has it. `entries` says when it does, and
// `storage` whether "here" survives a reload.
export type Outcome = { ok: true; id: string; receipt: Receipt } | Refusal

// How it goes with the code from a link. failed: `error` says why, such as `wrong_code` for one that's been used
// or is too old.
export type LinkJoin = { state: 'going' | 'in' } | { state: 'failed'; error: ApiError }

export interface CloverOptions {
  api: Api
  db: Db
  tabs: (on: { told(): void; renamed(): void }) => Tabs
  openStream: OpenStream
  firstWithin?: number // How long a new stream may stay silent, in milliseconds
  shelf?: Shelf // Holds a restore. In memory if it's left out.
  photos?: PhotoBox // Keeps nothing if it's left out.
  words?: Words // For new entries on their way into the database
  pause?: Pause
  language?: string
  now?: () => number // Milliseconds
}

const windowDays = 14
const sameTap = 1_500
const codeLasts = 600_000
const timeTaken = 500 // Milliseconds. Clover answers before it uses the time it's given.

// Stored entries by ID, and the older ones that a waiting change is about
async function withQueued(tx: Tx, entries: readonly Entry[], queue: readonly Waiting[]) {
  const stored = new Map(entries.map((one) => [one.id, one]))
  for (const { id } of queue) {
    const one = stored.has(id) ? undefined : await tx.entry(id)
    if (one) stored.set(id, one)
  }
  return stored
}

// The same with the waiting changes made, newest first. Removed ones are left out.
function onShow(stored: ReadonlyMap<string, Entry>, queue: readonly Waiting[]): Seen[] {
  const mine = byEntry([...queue])
  const out: Seen[] = []
  for (const id of new Set([...stored.keys(), ...mine.keys()])) {
    const one = seen(stored.get(id), mine.get(id) ?? [])
    // Newer firmware may keep kinds that this app can't show.
    if (one?.entry.kind && !one.entry.removed) out.push(one)
  }
  return out.sort((a, b) => b.entry.at - a.entry.at || (a.entry.id < b.entry.id ? 1 : -1))
}

export class Clover {
  readonly api: Api
  readonly sync: Sync
  readonly restorer: Restorer // Restoring a backup, and "Put your entries back"
  readonly photos: PhotoBox // The pictures on this phone
  #rest: Pause
  #eraseWith: { token: string; until: number } | null = null
  #keep: Keep
  #clock: Clock
  #jotter: Jotter
  #tabs: Tabs
  #millis: () => number
  #state: Signal<SyncState>
  #events = new Set<(event: LiveEvent) => void>()
  #always = new Set<Kind>(lastingKinds)
  #loadedFrom = signal(Infinity) // What a screen asked for, if that's more than the last two weeks
  #lastOff = 0
  #dirty = false
  #reading: Promise<void> | null = null
  #lastTap = { what: '', at: 0, outcome: null as Promise<Outcome> | null }

  acted: (receipt: Receipt) => void = () => {} // Told of everything that's done on this page

  #closed = false
  #code = '' // From a link, while it's being used. It's never kept.

  #storage: Signal<StorageState>
  #stored = signal<ReadonlyMap<string, Entry>>(new Map())
  #queue = signal<readonly Waiting[]>([])
  #whole = signal(false)
  #copy = signal<CopyState | null>(null)
  #opened = signal(false)
  #asksWho = signal(false)
  #linkJoin = signal<LinkJoin | null>(null)

  // ---- What to read ----

  // How things stand between this phone and Clover: see SyncState.
  readonly state: ReadonlySignal<SyncState>
  readonly storage: ReadonlySignal<StorageState>
  readonly opened: ReadonlySignal<boolean> // False until the phone's own copy has been read
  readonly loadedFrom: ReadonlySignal<number> // Infinity while it's the last two weeks
  // Every loaded entry by ID, newest first, with how far it got. Removed ones are left out.
  readonly entries: ReadonlySignal<ReadonlyMap<string, Seen>>
  readonly running: ReadonlySignal<Seen[]>
  // Changes on their way to Clover
  readonly waiting: ReadonlySignal<number>
  // Changes Clover turned down. Each needs a person: `keepMine`, `letGo`, `tryAgain`, `stopOther`, or an edit.
  readonly held: ReadonlySignal<Waiting[]>
  readonly zone: ReadonlySignal<Zone> // Clover's. The phone's own if it isn't known yet.
  readonly dayStart: ReadonlySignal<number>
  readonly units: ReadonlySignal<Units>
  readonly whole: ReadonlySignal<boolean> // The phone's copy has everything Clover has
  readonly copy: ReadonlySignal<CopyState | null>
  // Ask "Who's this phone?" before anything else, then call `iAm`. It came in as person 1, whoever that is.
  readonly asksWho: ReadonlySignal<boolean>
  readonly linkJoin: ReadonlySignal<LinkJoin | null> // Null unless the page was opened with a code

  constructor(options: CloverOptions) {
    this.api = options.api
    this.#millis = options.now ?? Date.now
    this.#clock = new Clock(this.#millis)
    this.#jotter = new Jotter(options.words)
    this.#keep = new Keep(options.db, () => this.now())
    this.#keep.onState = () => (this.#storage.value = this.#keep.state)
    this.#storage = signal(this.#keep.state)
    this.#tabs = options.tabs({ told: () => void this.#told(), renamed: () => this.sync.renamed() })
    this.sync = new Sync({
      api: options.api,
      db: this.#keep,
      clock: this.#clock,
      millis: this.#millis,
      tab: () => this.#tabs.tab,
      openStream: options.openStream,
      firstWithin: options.firstWithin,
      onState: () => {
        this.#state.value = this.sync.state
        // The last two weeks aren't the same ones if the phone's clock was wrong.
        if (Math.abs(this.#clock.off - this.#lastOff) < 60) return
        this.#lastOff = this.#clock.off
        void this.#read()
      },
      onStore: (storeId) => (this.#keep.storeId = storeId),
      onKept: () => this.#kept(),
      onEvent: (event) => {
        for (const one of this.#events) one(event)
      },
    })
    this.#state = signal(this.sync.state)

    this.state = this.#state
    this.storage = this.#storage
    this.opened = this.#opened
    this.loadedFrom = this.#loadedFrom
    this.whole = this.#whole
    this.copy = this.#copy
    this.linkJoin = this.#linkJoin
    this.asksWho = computed(() => {
      const { access, you } = this.#state.value
      return this.#asksWho.value && access === 'joined' && you?.role === 'parent'
    })
    this.entries = computed(() => new Map(onShow(this.#stored.value, this.#queue.value).map((one) => [one.entry.id, one])))
    this.running = computed(() => [...this.entries.value.values()].filter((one) => one.entry.running))
    this.waiting = computed(() => this.#queue.value.filter((one) => !one.held).length)
    this.held = computed(() => this.#queue.value.filter((one) => one.held))
    // The rule on its own first, so a new reading from the room doesn't look like a new zone.
    const rule = computed(() => ruleOf(this.#state.value.zone))
    this.zone = computed(() => posixZone(rule.value) ?? phoneZone)
    this.dayStart = computed(() => dayStartOf(this.single('family')))
    const language = options.language ?? globalThis.navigator?.language ?? ''
    this.units = computed(() => unitsOf(this.single('units'), language))
    this.#rest = options.pause ?? pause
    this.photos = options.photos ?? new PhotoBox()
    this.restorer = new Restorer({
      api: options.api,
      shelf: options.shelf ?? new Shelf(),
      rest: this.#rest,
      now: this.now,
      millis: this.#millis,
      tab: () => this.#tabs.tab,
      you: () => this.state.value.you,
      language,
      mayStart: (back) => this.#mayRestore(back),
      copy: () => this.#keep.run(false, (tx) => phoneCopy(tx, false)),
      movedBack: (from, numbers, lost) => this.sync.moveOver(from, (change) => movedChange(change, numbers), lost),
      tell: () => this.#tabs.tell(),
      over: () => void this.sync.poke('changes', 'now'),
    })
  }

  async open() {
    await this.#read()
    this.#opened.value = true
    await this.sync.start()
    if (this.state.value.access === 'joined') {
      for (const one of this.#jotter.all()) {
        await this.#keepDoing(isDone(one) ? one.done.id : one.id, isDone(one) ? (now) => stillToDo(now, one) : (now) => (now ? null : { op: 'create', entry: one }))
        this.#jotter.drop(one.id)
      }
    }
    void this.#dropText().then(() => this.restorer.look())
  }

  close() {
    this.#closed = true
    this.sync.stop()
    this.restorer.close()
    this.#tabs.close()
    this.#keep.close()
  }

  // Clover's time in UTC seconds, or the phone's if Clover isn't sure either
  now = () => this.#clock.now()

  // How wrong the phone's own clock is, in seconds
  get phoneClockOff() {
    return this.#clock.off
  }

  today = (): Day => dayAt(this.now(), this.zone.value, this.dayStart.value)

  // One of the shared settings, as it looks now
  single = (kind: SingleKind): Entry | undefined => this.entries.value.get(singleIds[kind])?.entry

  onEvent(heard: (event: LiveEvent) => void): () => void {
    this.#events.add(heard)
    return () => void this.#events.delete(heard)
  }

  // ---- The copy ----

  async #told() {
    await this.#read()
    await this.restorer.look()
  }

  async #kept() {
    this.#tabs.tell()
    await this.#read()
    await this.#dropText()
  }

  // A restore is kept apart from the copy, so text that Clover erased goes from there in a second step. The copy
  // says so until that's done, even if the page closes in between.
  async #dropText() {
    const dropped = await this.#keep.run(false, (tx) => tx.meta('dropped'))
    if (!dropped) return
    try {
      await this.restorer.dropText((ids) => this.#find(ids, (one) => !!one.textDropped))
    } catch (error) {
      return console.error(error) // Next time, then.
    }
    await this.#keep.run(true, async (tx) => {
      if ((await tx.meta('dropped')) === dropped) tx.dropMeta('dropped')
    })
  }

  #find(ids: Iterable<string>, wanted = (_: Entry) => true) {
    return this.#keep.run(false, async (tx) => {
      const out = new Map<string, Entry>()
      for (const id of ids) {
        const one = await tx.entry(id)
        if (one && wanted(one)) out.set(id, one)
      }
      return out
    })
  }

  // Reads everything on show again. Always the whole of it, so two reads can't leave an old one on top.
  #read(): Promise<void> {
    this.#dirty = true
    this.#reading ??= (async () => {
      try {
        while (this.#dirty) {
          this.#dirty = false
          await this.#keep.run(false, async (tx) => {
            const queue = await tx.queue()
            const from = Math.min(this.#loadedFrom.peek(), this.now() - windowDays * 86400)
            const lists = [await tx.entriesFrom(from), await tx.entriesOf([...this.#always]), await tx.runningEntries()]
            const stored = await withQueued(tx, lists.flat(), queue)
            const store = await tx.meta('store')
            this.#asksWho.value = (await tx.meta('asksWho')) ?? false
            this.#stored.value = stored
            this.#queue.value = queue
            this.#whole.value = store?.whole ?? false
            this.#copy.value = store ? { storeId: store.storeId, whole: store.whole, at: store.at ?? null } : null
          })
        }
      } finally {
        this.#reading = null
      }
    })()
    return this.#reading
  }

  // Also keeps every entry of these kinds in `entries`, whatever its age.
  async loadKinds(...kinds: Kind[]): Promise<void> {
    for (const one of kinds) this.#always.add(one)
    await this.#read()
  }

  // Makes sure entries from this time on are in `entries`. False if only what the phone had is.
  async loadFrom(from: number): Promise<boolean> {
    if (from < this.#loadedFrom.peek()) {
      this.#loadedFrom.value = from
      await this.#read()
    }
    return this.#ask({ from }, (entries) => this.#take(entries))
  }

  // Lets go of what a screen asked for that nobody looks at anymore. With a year of entries, every tap would take longer.
  async unload(): Promise<void> {
    if (this.#loadedFrom.peek() === Infinity) return
    this.#loadedFrom.value = Infinity
    await this.#read()
  }

  // The entries from one time until another, newest first, without keeping them in `entries`: years of them are read
  // bit by bit this way. `all` is false if only what the phone had is there.
  async between(from: number, to: number): Promise<{ entries: Entry[]; all: boolean }> {
    const asked: Entry[] = []
    const all = await this.#ask({ from, to }, (entries) => void asked.push(...entries))
    const entries = await this.#keep.run(false, async (tx) => {
      const queue = await tx.queue()
      const stored = await withQueued(tx, [...asked, ...(await tx.entriesFrom(from, to))], queue)
      return onShow(stored, queue).map((one) => one.entry).filter((one) => one.at >= from && one.at < to)
    })
    return { entries, all }
  }

  // The newest entry before this time that fits, however long before it was. `all` is false if Clover couldn't be asked.
  async newestBefore(to: number, fits: (one: Entry) => boolean): Promise<{ entry: Entry | undefined; all: boolean }> {
    let entry: Entry | undefined
    const all = await this.#ask({ to }, (entries) => !!(entry = entries.find(fits)))
    // The phone's copy may hold years, so it's read as far back as it takes.
    for (let span = 50 * 86400; !entry && this.#whole.value && span < to; span *= 2) entry = (await this.between(to - span, to)).entries.find(fits)
    return { entry, all }
  }

  // Asks Clover for entries that the phone's copy may not have, until `take` has enough. False if it should have been
  // asked, but can't be.
  async #ask(which: { from?: number; to?: number }, take: (entries: Entry[]) => unknown): Promise<boolean> {
    if (this.state.value.records === 'other') return this.#whole.value // Clover's entries aren't these.
    if (this.#whole.value || this.state.value.you?.role !== 'parent') return true
    try {
      let before: string | number | undefined
      do {
        const page = await this.api.entries({ ...which, limit: 200, ...(before === undefined ? {} : { before }) })
        if ((await take(page.entries)) === true) break
        before = page.next ?? undefined
      } while (before !== undefined)
      return true
    } catch (error) {
      if (error instanceof ApiError) return false
      throw error
    }
  }

  async #take(entries: Entry[]) {
    await this.#keep.run(true, async (tx) => {
      for (const one of entries) await takeEntry(tx, one)
    })
    await this.#kept()
  }

  // ---- Actions. Each is kept on the phone before it returns, then goes to Clover by itself. ----
  // "Now" is read as late as possible, since hearing from Clover can put this phone's clock right meanwhile.

  // `at` is now unless it's given. The same tile tapped twice in a moment is one entry.
  log(wish: NewEntry): Promise<Outcome> {
    const what = JSON.stringify(wish)
    const at = this.#millis()
    const last = this.#lastTap
    if (last.outcome && last.what === what && at - last.at < sameTap) return last.outcome
    const outcome = this.#log(wish)
    this.#lastTap = { what, at, outcome }
    void outcome.then((one) => {
      if (!one.ok && this.#lastTap.outcome === outcome) this.#lastTap.outcome = null
    })
    return outcome
  }

  #log(wish: NewEntry): Promise<Outcome> {
    const id = isSingle(wish.kind) ? singleIds[wish.kind] : newId()
    const tapped = this.now()
    const at = wish.at ?? tapped
    const made = makeCreated(id, wish, at, zoneMinutes(this.zone.value, at), tapped)
    made.d = rounded(made.kind, made.d) as never
    const entry = creation(made)
    if (!isSingle(wish.kind) && this.state.value.access === 'joined') this.#jotter.add(entry)
    return this.#keepDoing(id, () => ({ op: 'create', entry: creation(noLater(made, tapped, this.now())) })).finally(() => this.#jotter.drop(id))
  }

  // A step up or down is worked out from the entry as it is by then, so two quick taps are two steps.
  // `was` is the entry as it stood on a page that has been open for a while. Only what differs from it is changed, so
  // that what somebody else put right meanwhile stays.
  edit = (id: string, set: EntrySet | ((now: Entry) => EntrySet), was?: Entry): Promise<Outcome> =>
    this.#act(id, (now) => {
      if (!now) return null
      const wanted = typeof set === 'function' ? set(now) : set
      return { op: 'edit', id, ...(was ? { was, set: fullSet(now, onlyNew(was, roundedSet(now, wanted))) } : { set: fullSet(now, wanted) }) }
    })

  remove = (id: string): Promise<Outcome> => this.#act(id, (now) => (now ? { op: 'remove', id } : null))
  // One that Clover never took is only in `entry` once it's removed.
  putBack = (id: string, entry?: Entry): Promise<Outcome> => {
    const make = (now: Entry | null): Wish | null => (now?.removed ? { op: 'putBack', id } : !now && entry?.rev === 0 ? { op: 'create', entry: creation(entry) } : null)
    return this.state.value.access === 'joined' ? this.#jotted({ id: newId(), done: { op: 'putBack', id } }, make) : this.#keepDoing(id, make)
  }

  stop = (id: string, at?: number): Promise<Outcome> =>
    this.#act(id, (now) => {
      if (!now?.running) return null
      const end = at ?? this.now()
      const sides = sidesOf(now)
      const last = sides[sides.length - 1]
      // It ended before the last side began, so that side goes too.
      if (last && end < (last.end ?? last.at)) return { op: 'edit', id, set: fullSet(now, { end }) }
      return { op: 'stop', id, end }
    })

  switchSide = (id: string, side: Side, at?: number): Promise<Outcome> =>
    this.#act(id, (now) => (now?.running ? { op: 'switch', id, side, at: at ?? this.now() } : null))

  // For one stopped by accident
  keepGoing = (id: string): Promise<Outcome> =>
    this.#act(id, (now) => {
      if (!now || now.running) return null
      const sides = sidesOf(now)
      return { op: 'edit', id, set: { running: true, ...(sides.length ? { d: { sides: sidesOf(reopened(now)) } } : {}) } as EntrySet }
    })

  startedAt = (id: string, at: number): Promise<Outcome> => this.edit(id, { at })
  stoppedAt = (id: string, end: number): Promise<Outcome> =>
    this.entries.value.get(id)?.entry.running ? this.stop(id, end) : this.edit(id, { end })

  // Takes back what one action did, and nothing anyone did since.
  undo({ id, before, after }: Receipt): Promise<Outcome> {
    if (!before) return this.remove(id)
    if (!before.removed && after.removed) return this.putBack(id)
    if (before.removed && !after.removed) return this.remove(id)
    const mine = partsBetween(before, after)
    return this.#act(id, (now) => {
      if (!now) return null
      const still = mine.filter((part) => partValue(now, part) === partValue(after, part))
      if (!still.length) return { ok: false, why: 'changed' }
      return { op: 'edit', id, set: setBack(before, still) }
    })
  }

  // Changes members of a shared setting and leaves the rest as they are.
  share(kind: SingleKind, members: Members): Promise<Outcome> {
    const id = singleIds[kind]
    return this.#act(id, (now) => {
      const json = JSON.stringify({ ...membersOf(now ?? undefined), ...members })
      if (now) return { op: 'edit', id, set: { d: { json } } as EntrySet }
      const at = this.now()
      return { op: 'create', entry: creation(makeCreated(id, { kind, d: { json } }, at, zoneMinutes(this.zone.value, at), at)) }
    })
  }

  // Entries that may be the same event, logged on another phone within a quarter of an hour. Only the later of two has
  // any. If both phones asked, each could take its own away.
  alike(id: string): Entry[] {
    const mine = this.entries.value.get(id)?.entry
    if (!mine) return []
    const me = this.state.value.you?.phone
    return [...this.entries.value.values()]
      .map((one) => one.entry)
      .filter(
        (one) =>
          one.id !== id && sameEvent(one, mine) && one.rev > 0 && one.phone !== undefined && one.phone !== (mine.phone ?? me) &&
          mine.at - one.at <= 900 && (one.at < mine.at || (one.at === mine.at && one.id < mine.id)) && childrenOf(one).some((n) => childrenOf(mine).includes(n)),
      )
  }

  // Before anything that takes a moment, it's written down as it looks from here.
  #act(id: string, make: (now: Entry | null) => Wish | Refusal | null): Promise<Outcome> {
    const to = this.entries.value.get(id)?.entry
    const done = to && !isSingle(to.kind) && this.state.value.access === 'joined' ? make(to) : null
    if (!to || !done || 'ok' in done || done.op === 'create') return this.#keepDoing(id, make)
    return this.#jotted({ id: newId(), done, to }, make)
  }

  #jotted(one: Done, make: (now: Entry | null) => Wish | Refusal | null): Promise<Outcome> {
    this.#jotter.add(one)
    return this.#keepDoing(one.done.id, make).finally(() => this.#jotter.drop(one.id))
  }

  // Works out a change from what's on the phone at this moment, not from what a screen last drew.
  async #keepDoing(id: string, make: (now: Entry | null) => Wish | Refusal | null): Promise<Outcome> {
    const { access, records } = this.state.value
    if (records === 'other') return { ok: false, why: 'otherClover' }
    if (records === 'erasing') return { ok: false, why: 'erasing' }
    if (access !== 'joined') return { ok: false, why: 'notJoined' }
    const outcome = await this.#keep.run(true, async (tx): Promise<Outcome> => {
      if (await tx.meta('startOver')) return { ok: false, why: 'erasing' }
      const queue = await tx.queue()
      const before = seen(await tx.entry(id), queue.filter((one) => one.id === id))?.entry ?? null
      const wish = make(before)
      if (!wish) return { ok: false, why: 'gone' }
      if ('ok' in wish) return wish
      if (before?.textDropped) return { ok: false, why: 'gone' }
      if (wish.op !== 'create' && wish.op !== 'putBack' && before?.removed) return { ok: false, why: 'gone' }
      const wrong = await this.#wrong(tx, queue, before, wish)
      if (wrong) return wrong
      if (before && wish.op === 'edit' && wish.was && !partsOf(wish.set).length) return { ok: true, id, receipt: { id, before, after: before } }
      const after = changed(wish.op === 'create' ? undefined : before!, based(wish, 0))!
      await addChange(tx, wish, this.now())
      return { ok: true, id, receipt: { id, before, after } }
    })
    if (outcome.ok) {
      this.#tabs.tell()
      await this.#read()
      this.acted(outcome.receipt)
      void this.sync.poke()
    }
    return outcome
  }

  async #wrong(tx: Tx, queue: Waiting[], before: Entry | null, wish: Wish): Promise<Refusal | null> {
    if (wish.op === 'create' && before && !before.removed) return { ok: false, why: 'changed' }
    if (wish.op === 'remove') return null
    const after = changed(wish.op === 'create' ? undefined : (before ?? undefined), based(wish, 0))
    if (!after) return { ok: false, why: 'field', field: wish.op === 'stop' ? 'end' : 'at' }
    const soon = this.now() + 60
    if (after.at > soon || (after.end ?? 0) > soon || (wish.op === 'switch' && wish.at > soon)) return { ok: false, why: 'future' }
    const field = wrongField(after)
    if (field) return { ok: false, why: 'field', field }
    if (!after.running || (before?.running && !before.removed)) return null
    const group = canRun(after.kind) && runningGroup(after.kind)
    if (!group) return null
    const mine = byEntry(queue)
    const ids = new Set([...(await tx.runningEntries()).map((one) => one.id), ...mine.keys()])
    for (const id of ids) {
      const other = id === after.id ? undefined : seen(await tx.entry(id), mine.get(id) ?? [])?.entry
      if (!other?.running || other.removed || runningGroup(other.kind) !== group) continue
      if (childrenOf(other).some((n) => childrenOf(after).includes(n))) return { ok: false, why: 'running', other }
    }
    return null
  }

  // ---- What a person can do about a change Clover turned down, by its `n` ----

  tryAgain = (n: number) => this.#settle((tx) => tryAgain(tx, n))
  // Drops this phone's change. For a new entry Clover never took, that's the end of it.
  letGo = (n: number) => this.#settle((tx) => letGo(tx, n))
  // False if it no longer makes sense, such as switching sides in a feed that's over.
  keepMine = (n: number) => this.#settle((tx) => keepMine(tx, n))
  // Stops what was in the way, then sends this one again. False if there's nothing in the way anymore.
  stopOther = (n: number, end = this.now()) => this.#settle((tx) => stopOther(tx, n, end, this.now()))

  async #settle<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    const result = await this.#keep.run(true, work)
    this.#tabs.tell()
    await this.#read()
    void this.sync.poke()
    return result
  }

  // ---- Copies, restore and start over ----

  // Everything Clover has, as a file to download. Throws ApiError.
  backup = (options?: BackupOptions): Promise<Backup> => backupFrom(this.api, this.now(), this.#rest, options)

  // The same from this phone's copy, for when Clover is gone or was erased. What it lacks is in the result.
  // Null if there's no copy, or the phone isn't a parent's.
  async copyBackup(): Promise<PhoneBackup | null> {
    const copy = await this.#keep.run(false, (tx) => phoneCopy(tx, true))
    if (!copy || (copy.you ?? this.state.value.you)?.role !== 'parent') return null
    return backupOfCopy(copy, this.now())
  }

  async #mayRestore(back: boolean): Promise<Unready | null> {
    const { access, other, records, you } = this.state.value
    if (records === 'erasing' || (await this.#keep.run(false, (tx) => tx.meta('startOver')))) return { ok: false, why: 'erasing' }
    if (access !== 'joined' || you?.role !== 'parent') return { ok: false, why: 'notAllowed' }
    if (back && !other) return { ok: false, why: 'nothing' }
    if (!back && other) return { ok: false, why: 'otherClover' }
    return (await this.#restoring()) ? { ok: false, why: 'restoring' } : null
  }

  async #restoring() {
    const { state } = this.restorer.state.value ?? {}
    return state === 'going' || state === 'asking'
  }

  // The first of two steps. Nothing is erased yet. Returns the seconds there are for the second one, and
  // throws ApiError. Offer a download before this.
  async askToStartOver(): Promise<number> {
    const { token, seconds } = await this.api.askToErase()
    this.#eraseWith = { token, until: this.now() + seconds }
    return seconds
  }

  // Erases everything on Clover, and the copy and waiting changes on this phone. The first thing written after
  // is this person, with the name given or the one they had. Throws ApiError if Clover says no.
  async startOver({ name }: { name?: string } = {}): Promise<StartedOver> {
    const storeId = this.#keep.storeId
    const key = this.#eraseWith
    if (!key || !storeId || this.now() >= key.until) return { ok: false, why: 'late' }
    if (await this.#restoring()) return { ok: false, why: 'restoring' }
    const mine = [...this.entries.value.values()].find(({ entry }) => entry.kind === 'person' && entry.d.number === this.state.value.you?.person)
    const members = { ...membersOf(mine?.entry), ...(name?.trim() ? { name: name.trim() } : {}) }
    if (!members.name) return { ok: false, why: 'name' }
    const at = this.now()
    const entry = creation(
      makeCreated(newId(), { kind: 'person', d: { json: JSON.stringify(members) } }, at, zoneMinutes(this.zone.value, at), at),
    )
    await this.#keep.run(true, async (tx) => tx.setMeta('startOver', { storeId, entry, until: key.until }))
    this.#tabs.tell()
    const outcome = await this.#erase(key.token, key.until, storeId)
    if (outcome instanceof ApiError) {
      // Still there, so nobody is told that it's starting over.
      await this.#keep.run(true, async (tx) => tx.dropMeta('startOver'))
      this.#tabs.tell()
      await this.sync.poke('hello')
      throw outcome
    }
    this.#eraseWith = null
    if (outcome) {
      await this.restorer.drop() // A restore that was stopped was for what's gone.
      await this.photos.clear()
    }
    void this.sync.poke('hello')
    return outcome ? { ok: true } : { ok: false, why: 'unsure' }
  }

  // Asks until there's an answer or the time is up. The token works once, so asking twice is safe.
  // True once it's erasing, false if nobody knows, and the error if Clover did nothing.
  async #erase(token: string, until: number, storeId: string): Promise<boolean | ApiError> {
    let unsure = false
    for (let tries = 1; ; tries++) {
      try {
        await this.api.erase(token)
        return true
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        if (error.code === 'erasing') return true
        unsure ||= error.unanswered
        const passes = error.unanswered || ['starting', 'not_saved', 'no_memory', 'wait'].includes(error.code)
        if (!passes) {
          // Its token may have been used by a request whose answer was lost.
          const began = unsure ? await this.#began(storeId) : false
          if (began !== null) return began || error
        }
        const wait = waitFor(error, tries)
        if (this.now() + wait / 1000 >= until) return unsure ? false : error
        await this.#rest(wait)
      }
    }
  }

  // Whether these records are being erased, or were. Null if Clover doesn't say.
  async #began(storeId: string): Promise<boolean | null> {
    try {
      const hello = await this.api.hello()
      if (hello.state === 'erasing' || hello.previousStoreId === storeId) return true
      return hello.storeId === storeId ? false : null
    } catch (error) {
      if (error instanceof ApiError) return null
      throw error
    }
  }

  // Takes the copy, what's waiting, the photos and any restore off this phone. For one whose records a parent erased, once
  // its person has been told and offered `copyBackup`.
  async forget() {
    await this.restorer.drop()
    await this.photos.clear()
    await this.sync.forget()
  }

  // Takes away the photos whose entries are gone. Once a day is enough.
  tidyPhotos = () => this.photos.tidy((ids) => this.#find(ids), this.now())

  // ---- Joining ----

  // With a code, or by asking the other parent. If it's `waiting`, show the phrase and call `checkJoin`
  // every few seconds. Throws ApiError.
  async join(how: { code: string; name?: string } | { name: string }): Promise<JoinReply> {
    if (!('code' in how)) {
      await this.#askWho(false) // The parent who lets it in says whose it is.
      return this.#joined(await this.api.askToJoin(how.name))
    }
    // A code for a parent on a Clover that has a family is one from a held button. That's noted before it's sent,
    // so a lost answer or a reload can't lose it.
    await this.sync.poke('hello')
    if (this.state.value.access !== 'joined') await this.#askWho(this.state.value.claimed !== false)
    return this.#joined(await this.api.joinWithCode(how.code, how.name))
  }
  checkJoin = async (request: number, secret: string) => this.#joined(await this.api.checkJoin(request, secret))
  cancelJoin = (request: number, secret: string) => this.api.cancelJoin(request, secret)

  // Clover only counts the phone as in once it has used its token, so it's used straight away.
  async #joined<T extends { waiting?: true | undefined }>(reply: T): Promise<T> {
    if (!reply.waiting) await this.#useToken()
    return reply
  }
  async #useToken() {
    await this.sync.poke('hello', 'changes', 'now', 'settings')
    if (this.state.value.you?.role === 'helper') await this.#askWho(false) // It was an invite.
  }

  // Joins with the code from a link, again and again until there's an answer. `linkJoin` shows how it goes.
  // Does nothing on a phone that's in already.
  async useCode(code: string): Promise<void> {
    const until = this.#millis() + codeLasts
    this.#code = code
    const over = () => this.#closed || this.#code !== code
    const end = (how: LinkJoin | null) => {
      if (over()) return
      this.#code = ''
      this.#linkJoin.value = how
    }
    this.#linkJoin.value = { state: 'going' }
    await this.sync.poke('hello')
    if (this.state.value.access === 'joined') return end(null)
    for (let tries = 1; !over(); tries++) {
      try {
        await this.join({ code })
        return end({ state: 'in' })
      } catch (error) {
        if (!(error instanceof ApiError)) throw error
        // The answer to an earlier try was lost, but it did let the phone in.
        if (error.code === 'joined') {
          await this.#useToken()
          return end({ state: 'in' })
        }
        const wait = waitFor(error, tries)
        if (!mayPass(error) || this.#millis() + wait >= until) return end({ state: 'failed', error })
        await this.#rest(wait)
      }
    }
  }

  async #askWho(asks: boolean) {
    await this.#keep.run(true, async (tx) => (asks ? tx.setMeta('asksWho', true) : tx.dropMeta('asksWho')))
    this.#tabs.tell()
    await this.#read()
  }

  // Says which person this phone belongs to, by the `number` of their entry. For somebody new, log them first and
  // wait for Clover to give them one. Throws ApiError. It's safe to call again.
  async iAm(person: number): Promise<void> {
    const { you } = this.state.value
    if (!you) return
    if (you.person !== person) await this.api.changePhone(you.phone, { person })
    await this.#askWho(false)
    await this.sync.poke('hello')
  }

  // A code for a helper's phone. Throws ApiError. It runs out after a week, so Clover has to know the time.
  async invite(wish: Parameters<Api['invite']>[0]): ReturnType<Api['invite']> {
    try {
      return await this.api.invite(wish)
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'no_time') throw error
      await this.sync.giveTime()
      await this.#rest(timeTaken)
      return this.api.invite(wish)
    }
  }
}

// What a page that was closed hadn't kept yet, if it hadn't
function stillToDo(now: Entry | null, { done, to }: Done): Wish | null {
  if (!now) return null
  switch (done.op) {
    case 'edit': return to && !now.removed && partsBetween(now, edited(now, onlyNew(to, done.set))).length ? { ...done, set: onlyNew(to, done.set), was: done.was ?? to } : null
    case 'stop': return now.running ? done : null
    case 'switch': return now.running && !sidesOf(now).some((one) => one.side === done.side && one.at === done.at) ? done : null
    case 'remove': return now.removed ? null : done
    case 'putBack': return now.removed ? done : null
  }
}

// What happens once, though both parents may write it down
const events = new Set<Kind>(['breast', 'bottle', 'tube', 'solids', 'diaper', 'sleep', 'medicine', 'temperature', 'bath', 'tummy', 'custom'])
function sameEvent(a: Entry, b: Entry): boolean {
  if (a.kind === 'medicine' && b.kind === 'medicine') return a.d.name?.trim().toLowerCase() === b.d.name?.trim().toLowerCase()
  if (a.kind === 'custom' && b.kind === 'custom') return a.d.what === b.d.what
  return a.kind === b.kind && events.has(a.kind)
}

// What someone sets is no longer assumed.
function told(now: Entry, set: EntrySet): { assumed?: string[] | null } {
  const given: Record<string, unknown> = { ...set, ...set.d }
  const left = now.assumed?.filter((name) => given[name] === undefined)
  return !left || left.length === now.assumed?.length ? {} : { assumed: left.length ? left : null }
}

const roundedSet = (now: Entry, set: EntrySet) => (set.d ? { ...set, d: rounded(now.kind, set.d) } : set) as EntrySet

// Clover takes the start, end and sides as one, so they're sent together.
function fullSet(now: Entry, set: EntrySet): EntrySet {
  const out = { ...told(now, set), ...roundedSet(now, set) } as EntrySet
  const { d } = out
  const moved = set.at !== undefined || (set.end !== undefined && set.end !== null)
  const sides = sidesOf(now)
  if (!moved || !sides.length || (d && 'sides' in d)) return out
  const after = edited(now, out)
  return { ...out, d: { ...d, sides: sidesWithin(sides, after.at, after.end) } } as EntrySet
}
