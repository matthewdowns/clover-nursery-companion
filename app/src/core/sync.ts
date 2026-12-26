// Keeps the phone's copy in step with Clover, and gets waiting changes there. One round runs at a
// time. Anything that happens meanwhile only asks for another.
import { ApiError, type Api } from './api.ts'
import type { Db, Meta, Tx } from './db.ts'
import type { OpenStream } from './live.ts'
import { addChange, claim, mostChanges, settle, takeEntry, type Sender } from './queue.ts'
import { dayAt, phoneZone, posixZone, ruleOf, type Clock } from './time.ts'
import type { Change, Entry, Hello, LiveEvent, Now, Settings, TimeQuality, Told, You, ZoneSetting } from './types.ts'

// connecting: nothing heard yet. live: changes come as they happen. polling: Clover's four live places
// are taken, so it's asked every few seconds. waking: Clover is starting. away: it can't be reached.
export type Link = 'connecting' | 'live' | 'polling' | 'waking' | 'away'

// joined: it was in when last heard. removed: it was, and a parent took it out, or it lost its token.
export type Access = 'unknown' | 'joined' | 'notJoined' | 'removed' | 'ended'

// Whether Clover can keep records.
// other: this is a different Clover, or one that was erased, and `other` says which. Nothing is sent until
// the person has chosen: `startAgain`, `forget`, or putting the entries back.
// erasing: a parent has started over. It takes up to a few minutes.
// notSaving: it couldn't write. The changes are still on the phone, and are sent again.
export type Records = 'fine' | 'full' | 'damaged' | 'notSaving' | 'other' | 'erasing'

export interface SyncState {
  link: Link
  access: Access
  you: You | null
  claimed: boolean | null // False on a Clover nobody has joined yet
  records: Records
  other: 'erased' | 'different' | null // Erased: by a parent, and it's the one this phone knew.
  caughtUp: boolean // False until everything since the last visit has come in
  heardAt: number | null // When Clover last answered
  timeQuality: TimeQuality | null
  now: Now | null
  settings: Settings | null
  told: Told | null // On a helper's phone, instead of the settings
  zone: ZoneSetting | null // Clover's, once it has said so
}

export interface SyncOptions {
  api: Api
  db: Db
  clock: Clock
  millis: () => number // The phone's own clock
  tab: () => string
  openStream: OpenStream
  firstWithin?: number | undefined // How long a new stream may stay silent
  onState(change: Partial<SyncState>): void
  onStore(storeId: string): void // Which records Clover has now
  onKept(): Promise<void> // The copy or the queue changed. Resolves once that's on show.
  onEvent?(event: LiveEvent): void
}

const retryAfter = 5_000
const reopenAfter = 2_000
const tryLiveAfter = 15_000
// A live stream says something at once, and then every 15 s.
const firstWithin = 8_000
const quietAfter = 35_000
const lease = 25_000 // Longer than a save may take
const freshFor = 30_000

type Need = 'hello' | 'changes' | 'now' | 'settings'

export class Sync {
  state: SyncState = {
    link: 'connecting', access: 'unknown', you: null, claimed: null, records: 'fine', other: null,
    caughtUp: false, heardAt: null, timeQuality: null, now: null, settings: null, told: null, zone: null,
  }
  #at: SyncOptions
  #needs = new Set<Need>(['hello', 'changes', 'now', 'settings'])
  #storeId: string | null = null
  #lastAnswer = 0 // Milliseconds, 0 after a failure
  #running: Promise<void> | null = null
  #again = false
  #stopped = false
  #visible = true
  #timer: ReturnType<typeof setTimeout> | undefined
  #unsure: ReturnType<typeof setTimeout> | undefined // Set while nobody knows if Clover is starting over
  #waits = 0 // Until when Clover asked to be left alone
  #stream: { close(): void } | null = null
  #streamHeard = 0
  #tryLiveAt = 0
  #watch: ReturnType<typeof setTimeout> | undefined
  #single = false // One change at a time, to find one that Clover can't read
  #seq = -1

  constructor(options: SyncOptions) {
    this.#at = options
  }

  // Reads what was kept, so there's something to show before Clover answers.
  async start() {
    const { you, out, settings, told, zone } = await this.#at.db.run(false, async (tx) => ({
      you: await tx.meta('you'),
      out: await tx.meta('out'),
      settings: await tx.meta('settings'),
      told: await tx.meta('told'),
      zone: await tx.meta('zone'),
    }))
    this.#say({ ...(you ? { you, access: out ?? ('joined' as const) } : {}), settings: settings ?? null, told: told ?? null, zone: zone ?? null })
    this.poke()
  }

  stop() {
    this.#stopped = true
    clearTimeout(this.#timer)
    clearTimeout(this.#unsure)
    this.#closeStream()
  }

  // Resolves once the round it asked for is over. It never fails: `state` says how it went.
  poke(...needs: Need[]): Promise<void> {
    for (const one of needs) this.#needs.add(one)
    if (this.#stopped) return Promise.resolve()
    if (this.#running) {
      this.#again = true
      return this.#running
    }
    this.#running = (async () => {
      try {
        do {
          this.#again = false
          await this.#round()
        } while (this.#again && !this.#stopped)
      } finally {
        this.#running = null
      }
    })()
    return this.#running
  }

  setVisible(visible: boolean) {
    if (visible === this.#visible) return
    this.#visible = visible
    if (visible) {
      this.#lastAnswer = 0
      void this.poke('hello', 'changes', 'now')
    } else {
      this.#closeStream()
    }
  }

  // The tab got a new ID, so its place in the live stream isn't its own any more.
  renamed() {
    this.#closeStream()
    void this.poke()
  }

  #say(change: Partial<SyncState>) {
    const old = this.state
    this.state = { ...old, ...change }
    this.#at.onState(change)
  }

  #later(after: number) {
    clearTimeout(this.#timer)
    if (!this.#stopped) this.#timer = setTimeout(() => void this.poke(), after)
  }

  async #ask<T>(asked: Promise<T>): Promise<T> {
    const answer = await asked
    this.#lastAnswer = this.#at.millis()
    this.#say({ heardAt: this.#at.clock.now() })
    return answer
  }

  // What changes while Clover is answering is asked for again. So the need is over before that, not after.
  async #meet<T>(need: Need, ask: () => Promise<T>): Promise<T> {
    this.#needs.delete(need)
    try {
      return await this.#ask(ask())
    } catch (error) {
      this.#needs.add(need)
      throw error
    }
  }

  async #round() {
    clearTimeout(this.#timer)
    const { db } = this.#at
    try {
      const waiting = (await db.run(false, (tx) => tx.queue())).filter((one) => !one.held).length
      // A page nobody is looking at only stays awake for what's still waiting.
      if (!this.#visible && !waiting) return
      const wait = this.#waits - this.#at.millis()
      if (wait > 0) return this.#later(wait)
      if (!this.#storeId || this.#at.millis() - this.#lastAnswer > freshFor) this.#needs.add('hello')
      if (this.#needs.has('hello') && !(await this.#hello())) return
      if (this.state.access !== 'joined' || this.state.records === 'other') return
      const first = !(await db.run(false, (tx) => tx.meta('store')))
      const parent = this.state.you?.role === 'parent'
      if (first && parent) await this.#today()
      try {
        await this.#send()
      } catch (error) {
        // A Clover that can't take records can still be read.
        if (!(error instanceof ApiError) || !['damaged', 'full', 'not_saved', 'no_memory'].includes(error.code)) throw error
        this.#failed(error)
      }
      if (this.#needs.has('now')) await this.#now()
      if (this.#needs.has('settings') && parent) {
        const settings = await this.#meet('settings', () => this.#at.api.settings())
        await db.run(true, async (tx) => tx.setMeta('settings', settings))
        this.#say({ settings })
        await this.#zone(settings.zone)
      }
      if (this.#needs.has('changes')) {
        if (parent) await this.#catchUp()
        else if (this.state.you?.role === 'helper') await this.#shift()
        else this.#needs.delete('changes')
      }
      if (this.#visible && !this.#stream) this.#listen()
      // Without a stream nobody tells this phone anything, so it has to ask. It isn't always worth another try yet.
      if (this.#visible && !this.#stream && !this.#stopped) this.#say({ link: 'polling' })
      const asks = this.#visible && this.state.link === 'polling'
      if (asks) this.#needs.add('now').add('settings') // `now` tells about new entries, but not about settings.
      if (asks && this.state.you?.role === 'helper') this.#needs.add('hello') // Nor about what a helper may do.
      if (asks || (await db.run(false, (tx) => tx.queue())).some((one) => !one.held)) this.#later(retryAfter)
    } catch (error) {
      if (!(error instanceof ApiError)) {
        if (this.#stopped) return
        console.error(error) // A mistake in the app. The queue is as it was.
        return this.#later(retryAfter)
      }
      this.#failed(error)
    }
  }

  #failed(error: ApiError) {
    this.#lastAnswer = 0
    if (error.unanswered) {
      this.#say({ link: 'away' })
      this.#closeStream()
      return this.#later(retryAfter)
    }
    if (error.status === 401 || error.code === 'not_allowed') {
      // `hello` says which it is: removed, over, or allowed less than before.
      this.#needs.add('hello')
      return this.#later(this.state.access === 'joined' && error.status === 401 ? 0 : retryAfter)
    }
    if (error.code === 'erasing') {
      this.#needs.add('hello')
      this.#say({ records: 'erasing' })
    } else if (error.code === 'damaged') this.#say({ records: 'damaged' })
    else if (error.code === 'full') this.#say({ records: 'full' })
    else if (error.code === 'not_saved' || error.code === 'no_memory') this.#say({ records: 'notSaving' })
    else if (error.status === 503) this.#say({ link: 'waking' })
    const after = (error.retryAfter ?? retryAfter / 1000) * 1000
    if (error.code === 'wait') this.#waits = this.#at.millis() + after
    this.#later(after)
  }

  // False if there's no going on from here.
  async #hello(): Promise<boolean> {
    const { api, clock, db } = this.#at
    const hello = await this.#ask(api.hello())
    clock.heard(hello.utc, hello.timeQuality)
    if (!hello.storeId) {
      this.#say(hello.state === 'erasing' ? { records: 'erasing' } : { link: 'waking' })
      this.#later(reopenAfter)
      return false
    }
    const storeId = (this.#storeId = hello.storeId)
    this.#at.onStore(storeId)
    const before = await db.run(true, async (tx) => {
      const you = await tx.meta('you')
      if (await this.#startedOver(tx, hello)) return { you, store: undefined, cleared: true }
      const store = await tx.meta('store')
      if (hello.you) tx.setMeta('you', hello.you)
      const known = store?.storeId === storeId
      const was = known ? hello.you : (store?.you ?? you)
      if (store && was) tx.setMeta('store', { ...store, you: was })
      // A helper's copy is a parent's to give. Another role sees other things, so it starts its copy again.
      const over = !hello.you && you?.role === 'helper' && known
      if (hello.you) tx.dropMeta('out')
      else if (over || (await tx.meta('out'))) {
        // The phone may be opened again where Clover can't be asked.
        tx.setMeta('out', hello.ended ? 'ended' : 'removed')
        if (you && hello.ended) tx.setMeta('you', { ...you, ends: hello.ends ?? null })
      }
      const changed = hello.you && you && hello.you.role !== you.role && (known || !store)
      if (over || changed) {
        tx.clearEntries()
        tx.dropMeta('store')
        tx.dropMeta('settings')
        tx.dropMeta('told')
        tx.dropMeta('zone')
      }
      return { you, store: over || changed ? undefined : store, cleared: Boolean(over || changed) }
    })
    if (before.cleared) {
      this.#needs.add('changes').add('now').add('settings')
      this.#say({ now: null, settings: null, told: null, zone: null, caughtUp: false })
      await this.#at.onKept()
    }
    this.#needs.delete('hello')
    const other =
      !before.store || before.store.storeId === storeId ? null : before.store.storeId === hello.previousStoreId ? 'erased' : 'different'
    const access: Access = hello.you ? 'joined' : hello.ended ? 'ended' : before.you ? 'removed' : 'notJoined'
    const { link, records } = this.state
    const back = link !== 'live' && link !== 'polling'
    if (back) this.#tryLiveAt = 0 // The stream may have failed because Clover was gone.
    this.#say({
      access,
      // The end may have been moved while this phone wasn't listening.
      you: hello.you ?? (before.you && hello.ended ? { ...before.you, ends: hello.ends ?? null } : before.you) ?? null,
      claimed: hello.claimed,
      timeQuality: hello.timeQuality,
      records: other ? 'other' : this.#unsure ? 'erasing' : hello.state === 'damaged' ? 'damaged' : records === 'full' || records === 'notSaving' ? records : 'fine',
      other,
      ...(back ? { link: 'connecting' as const } : {}),
    })
    if (access !== 'joined' || other) {
      this.#closeStream()
      return false
    }
    if (hello.timeQuality === 'unknown') await this.giveTime()
    return true
  }

  // Whether Clover did what this phone asked: erase everything. If so, the copy goes too, and the new records
  // start with who this is.
  async #startedOver(tx: Tx, hello: Hello): Promise<boolean> {
    clearTimeout(this.#unsure)
    this.#unsure = undefined
    const asked = await tx.meta('startOver')
    if (!asked) return false
    const done = hello.storeId !== asked.storeId && hello.previousStoreId === asked.storeId && hello.you !== null
    // The request may still be on its way, so ask again once its time is up.
    const left = asked.until - this.#at.clock.now()
    if (!done && hello.storeId === asked.storeId && left >= 0 && left <= 60) {
      if (!this.#stopped) this.#unsure = setTimeout(() => void this.poke('hello'), (left + 1) * 1000)
      return false
    }
    tx.dropMeta('startOver')
    if (!done) return false
    for (const one of await tx.queue()) tx.removeWaiting(one.n)
    tx.clearEntries()
    for (const name of ['store', 'out', 'sender', 'settings', 'told', 'zone', 'asksWho', 'dropped'] as const) tx.dropMeta(name)
    tx.setMeta('you', hello.you!)
    await addChange(tx, { op: 'create', entry: asked.entry }, this.#at.clock.now())
    return true
  }

  // For a Clover that has no idea what time it is. It takes a moment to use it.
  async giveTime() {
    if (this.state.you?.role !== 'parent') return
    try {
      await this.#at.api.clock(Math.floor(this.#at.millis() / 1000))
      this.#say({ timeQuality: 'phone' })
    } catch (error) {
      if (!(error instanceof ApiError) || error.unanswered) throw error
    }
  }

  #me(): Sender {
    return { tab: this.#at.tab(), storeId: this.#storeId!, now: this.#at.millis(), lease }
  }

  async #send() {
    const { api, db } = this.#at
    let sent = false
    try {
      for (;;) {
        const queue = await db.run(false, (tx) => tx.queue())
        if (!queue.some((one) => !one.held)) {
          if (this.state.records === 'full' || this.state.records === 'notSaving') this.#say({ records: 'fine' })
          return
        }
        const first = !(await db.run(false, (tx) => tx.meta('store')))
        if (first) await this.#name()
        const batch = await db.run(true, (tx) => claim(tx, this.#me(), this.#single ? 1 : mostChanges))
        if (!batch) return // Another tab is sending.
        sent = true
        if (!batch.length) return
        let results
        try {
          results = (await this.#ask(api.save(batch.map((one) => one.change)))).results
        } catch (error) {
          if (!(error instanceof ApiError) || (error.status !== 400 && error.status !== 413)) throw error
          if (batch.length > 1) {
            this.#single = true
            continue
          }
          // This one can't be read, whatever is wrong with it. The rest can still go.
          results = [{ result: 'refused' as const, field: error.code }]
          this.#single = false
        }
        const settled = await db.run(true, (tx) => settle(tx, batch, results))
        await this.#at.onKept()
        const full = settled.full
        if (full || this.state.records !== 'damaged') this.#say({ records: full ? 'full' : 'fine' })
        // Whatever still fits has gone. The rest waits for room.
        if (full && batch.length === results.filter((one) => one.result === 'full').length) return
      }
    } finally {
      if (sent) await this.#release()
    }
  }

  #release() {
    const { db, tab } = this.#at
    return db.run(true, async (tx) => {
      if ((await tx.meta('sender'))?.tab === tab()) tx.dropMeta('sender')
    })
  }

  // The queue belongs to a set of records from the first time it's sent.
  #name() {
    return this.#at.db.run(true, async (tx) => {
      if (!(await tx.meta('store'))) tx.setMeta('store', this.#fresh(this.#storeId!))
    })
  }

  #fresh = (storeId: string): Meta['store'] => ({ storeId, next: 0, whole: false, ...(this.state.you ? { you: this.state.you } : {}) })

  // The first time, today comes before the rest of the log.
  async #today() {
    const { api, clock, db } = this.#at
    const zone = posixZone(ruleOf(this.state.zone)) ?? phoneZone
    const page = await this.#ask(api.entries({ from: dayAt(clock.now(), zone).from, limit: 200 }))
    await db.run(true, async (tx) => {
      for (const one of page.entries) await takeEntry(tx, one)
    })
    await this.#name()
    await this.#at.onKept()
  }

  async #now() {
    const { api, clock } = this.#at
    const now = await this.#meet('now', () => api.now())
    const timeQuality = now.timeQuality ?? this.state.timeQuality
    clock.heard(now.utc, timeQuality ?? 'unknown')
    if (now.seq !== this.#seq) {
      this.#seq = now.seq
      this.#needs.add('changes')
    }
    this.#say({ now, timeQuality })
    if (now.zone) await this.#zone(now.zone)
  }

  // It comes with `now` as well as the settings, for helpers.
  async #zone(zone: ZoneSetting) {
    const { zone: known } = this.state
    if (known?.name === zone.name && known.rule === zone.rule) return
    await this.#at.db.run(true, async (tx) => tx.setMeta('zone', zone))
    this.#say({ zone })
  }

  async #catchUp() {
    const { api, db } = this.#at
    for (;;) {
      this.#needs.delete('changes')
      const since = (await db.run(false, (tx) => tx.meta('store')))?.next ?? 0
      let page
      try {
        page = await this.#ask(api.changes(since))
      } catch (error) {
        this.#needs.add('changes')
        throw error
      }
      if (page.storeId !== this.#storeId) {
        this.#needs.add('changes')
        this.#needs.add('hello')
        this.#again = true
        return
      }
      const lost = page.next < since
      await db.run(true, async (tx) => {
        const store = (await tx.meta('store')) ?? this.#fresh(page.storeId)
        if (store.storeId !== page.storeId) return
        if (lost) {
          // Clover has less than it had. A copy of what it lost would only look saved, so start it again.
          tx.clearEntries()
          tx.setMeta('store', this.#fresh(page.storeId))
          return
        }
        for (const one of page.entries) await takeEntry(tx, one)
        // Another tab may have gone further already.
        if (store.next === since) {
          const at = page.more ? {} : { at: this.#at.clock.now() }
          tx.setMeta('store', { ...store, ...at, next: page.next, whole: !page.more && !store.trimmed })
        }
      })
      if (page.entries.length || lost) await this.#at.onKept()
      if (!page.more && !lost) break
      // Filling in a long log takes a while. What's logged meanwhile goes first.
      await this.#send()
    }
    if (!this.state.caughtUp) this.#say({ caughtUp: true })
  }

  // A helper can't ask what changed, only for what it may see now. So that replaces the copy.
  async #shift() {
    const { api, db } = this.#at
    this.#needs.delete('changes')
    let shift
    try {
      shift = await this.#ask(api.shift())
    } catch (error) {
      this.#needs.add('changes')
      throw error
    }
    const now = this.state.now
    const others = [...(now?.running ?? []), ...Object.values(now?.last ?? {}).filter((one) => one !== null), ...(now?.also ?? [])] as Entry[]
    const { country = null, colour = null, quietStartMinute, quietEndMinute } = shift
    const told = { country, colour, quietStartMinute, quietEndMinute }
    await this.#name()
    await db.run(true, async (tx) => {
      tx.setMeta('told', told)
      const mine = new Set([...shift.shared, ...shift.entries].map((one) => one.id))
      const keep = new Set([...mine, ...others.map((one) => one.id), ...(await tx.queue()).map((one) => one.id)])
      // The list leaves out what was taken back. Whoever did that may still want it again.
      const back = (one: Entry) => one.removed && one.by === this.state.you?.person && this.#at.clock.now() - (one.loggedAt ?? one.at) < 86400
      for (const one of await tx.entriesFrom(0)) if (!keep.has(one.id) && !back(one)) tx.removeEntry(one.id)
      for (const one of [...shift.shared, ...shift.entries]) await takeEntry(tx, one)
      for (const one of others) if (!mine.has(one.id)) await takeEntry(tx, one)
    })
    this.#say({ told })
    await this.#at.onKept()
    if (!this.state.caughtUp) this.#say({ caughtUp: true })
  }

  // ---- Live ----

  #closeStream() {
    clearTimeout(this.#watch)
    this.#stream?.close()
    this.#stream = null
    this.#streamHeard = 0
    if (this.state.link === 'live') this.#say({ link: 'connecting' })
  }

  #listen() {
    if (this.#stopped || this.#at.millis() < this.#tryLiveAt) return
    const stream = this.#at.openStream(
      this.#at.api.url('live', { tab: this.#at.tab() }),
      (event) => {
        if (this.#stream === stream) this.#heard(event)
      },
      () => {
        if (this.#stream === stream) this.#lost()
      },
    )
    this.#stream = stream
    this.#watchStream()
  }

  // A power cut ends the stream without a word, and one that was asked for just then may never begin.
  #watchStream() {
    clearTimeout(this.#watch)
    this.#watch = setTimeout(() => this.#lost(), this.#streamHeard ? quietAfter : (this.#at.firstWithin ?? firstWithin))
  }

  #heard(event: LiveEvent) {
    const first = !this.#streamHeard
    this.#streamHeard = this.#at.millis()
    this.#lastAnswer = this.#streamHeard
    this.#watchStream()
    this.#say({ link: 'live', heardAt: this.#at.clock.now() })
    this.#at.onEvent?.(event)
    if (event === 'store') void this.poke('hello', 'changes', 'now', 'settings')
    else if (event === 'change') void this.poke('changes', first ? 'settings' : 'now') // Nobody told this phone about those while it wasn't listening.
    else if (event === 'settings') void this.poke('settings', 'now')
    else if (event === 'room' || event === 'lights') void this.poke('now')
    else if (event === 'access' && this.state.you?.role === 'helper') void this.poke('hello', 'now')
  }

  #lost() {
    const worked = this.#streamHeard > 0
    this.#closeStream()
    if (!this.#visible) return
    if (!worked) {
      // It can't be told why. If `now` answers, all four places are taken.
      this.#tryLiveAt = this.#at.millis() + tryLiveAfter
      this.#say({ link: 'polling' })
    }
    this.#needs.add('now').add('changes')
    this.#lastAnswer = 0
    this.#later(worked ? reopenAfter : 0)
  }

  // ---- Starting again ----

  // Once the copy's entries have been put back on another Clover. All that waited goes there too, with the
  // numbers `moved` gives it, and the copy starts again from what's there. An entry in `lost` isn't there
  // as this phone had it, so a person decides about changes to it.
  async moveOver(from: string, moved: (change: Change) => Change, lost: ReadonlyMap<string, 'conflict' | 'unknown'>) {
    await this.#at.db.run(true, async (tx) => {
      if ((await tx.meta('store'))?.storeId !== from) return // It was done before the page closed.
      for (const one of await tx.queue()) {
        const why = one.change.op === 'create' ? undefined : lost.get(one.id)
        tx.putWaiting({ ...one, change: moved(one.change), sent: false, v: one.v + 1, ...(why ? { held: { why } } : {}) })
      }
      tx.clearEntries()
      tx.dropMeta('store')
      tx.dropMeta('sender')
    })
    await this.#over()
  }

  async #over() {
    this.#seq = -1
    this.#say({ records: 'fine', other: null, caughtUp: false, now: null })
    await this.#at.onKept()
    await this.poke('hello', 'changes', 'now', 'settings')
  }

  // For a different or erased Clover. With `keepWaiting`, new entries that never got to the old one are
  // kept and go to this one. Changes to entries it doesn't have can't.
  async startAgain({ keepWaiting }: { keepWaiting: boolean }) {
    await this.#at.db.run(true, async (tx) => {
      const made = new Set<string>()
      for (const one of await tx.queue()) {
        const isNew = one.change.op === 'create'
        if (keepWaiting && (isNew || made.has(one.id))) {
          made.add(one.id)
          const { held: _, ...rest } = one
          tx.putWaiting({ ...rest, change: unbased(rest.change), sent: false, v: one.v + 1 })
        } else {
          tx.removeWaiting(one.n)
        }
      }
      tx.clearEntries()
      tx.dropMeta('store')
      tx.dropMeta('sender')
    })
    await this.#over()
  }

  // Takes everything about Clover off this phone, with what's still waiting.
  async forget() {
    this.#closeStream()
    await this.#at.db.run(true, async (tx) => {
      for (const one of await tx.queue()) tx.removeWaiting(one.n)
      tx.clearEntries()
      for (const name of ['store', 'you', 'out', 'sender', 'settings', 'told', 'zone', 'startOver', 'asksWho', 'dropped'] as const) tx.dropMeta(name)
    })
    this.#seq = -1
    this.#say({ access: 'unknown', you: null, now: null, settings: null, told: null, zone: null, caughtUp: false, records: 'fine', other: null })
    await this.#at.onKept()
    await this.poke('hello', 'changes', 'now', 'settings')
  }
}

const unbased = (change: Change): Change => ('base' in change ? { ...change, base: 0 } : change)
