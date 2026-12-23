// Puts a backup's entries on Clover: from a file, or from this phone's own copy. What to send is planned and
// kept first, so it can stop anywhere and go on later. Sending something twice is safe.
import { signal, type ReadonlySignal } from '@preact/signals-core'
import { ApiError, type Api } from './api.ts'
import { mayPass, patiently, versionIn, waitFor, type BackupFile, type Pause, type PhoneCopy } from './backup.ts'
import { newId } from './id.ts'
import { stopped } from './model.ts'
import { makePlan, winning, type Choices, type Here, type Numbers, type Plan, type Source } from './plan.ts'
import { mostBytes, mostChanges } from './queue.ts'
import { membersOf, unitsOf } from './shared.ts'
import { ends, type End, type Job, type Pausing, type Row, type Shelf, type Space } from './shelf.ts'
import { defaultDayStart } from './time.ts'
import type { Entry, RestoreResult, You } from './types.ts'

// A plan to show somebody before anything is sent
export interface Ready extends Plan {
  back: boolean // From this phone's copy, not a file
  file: Omit<BackupFile, 'versions'>
  source: Source
  here: Here
  choices: Choices
  next: number // How far this Clover's records had come
}

export type Unready =
  | { ok: false; why: 'notAllowed' } // This phone isn't a parent's, here or where the copy came from.
  | { ok: false; why: 'otherClover' } // The phone's copy is of another Clover, or this isn't the one it was planned for.
  | { ok: false; why: 'nothing' } // There's no copy to put back.
  | { ok: false; why: 'erasing' }
  | { ok: false; why: 'restoring' } // One is on its way already.
  | { ok: false; why: 'changed' } // Someone joined or was added meanwhile, and that changes who is who. Plan it again.
  | { ok: false; why: 'trouble' } // The file is cut short or damaged, and nobody has said to use it anyway.

export interface Restoring {
  // going: by itself, after a reload too. asking: each of `asks` needs an answer. paused: `why` says what's
  // in the way, and `goOn` tries again.
  state: Job['state']
  why?: Pausing
  back: boolean
  part: number // From 0 to 1
  count: number // Entries in all
  tally: Record<End, number>
  thinned: number // Entries that Clover has, but without some of what they were before
  asks: Row[] // Never ended in the backup, and something else runs here
  waiting: boolean // Clover isn't answering. It goes on when it does.
  lasting: boolean // False if it has to be started again after a reload
}

export interface RestorerOptions {
  api: Api
  shelf: Shelf
  rest: Pause
  now: () => number // Seconds, by Clover's clock
  millis: () => number
  tab: () => string
  you: () => You | null
  language: string
  // Whether it may start at all
  mayStart(back: boolean): Promise<Unready | null>
  copy(): Promise<PhoneCopy | null>
  // Entries from the phone's copy are on Clover, but for those in `lost`.
  movedBack(from: string, numbers: Numbers, lost: Map<string, 'conflict' | 'unknown'>): Promise<void>
  tell(): void // Other tabs, that there's news
  over(): void
}

// How long a page may send before it says again that it's still there. An app that was closed never says so, and whoever
// opens it again waits this long at most. If two pages do send the same, it costs nothing but time.
const lease = 6000
// Clover's own settings that go along to another one, as they are at first (firmware/Clover/src/Device.h). The others
// belong to the board and its Wi-Fi, or come from the phone.
export const atFirst = {
  quietStartMinute: 1140, quietEndMinute: 420, darkLux: 5, lightLux: 15, altitudeM: 0, nightLimitPercent: 7,
  nightLight: 'off', nightLightLevel: 16, feedingGlow: 'off',
} as const
const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length
const good = (one: RestoreResult | undefined) => one?.result === 'saved' || one?.result === 'same'
const isEnd = (state: Row['state']): state is End => (ends as readonly unknown[]).includes(state)

export class Restorer {
  readonly state: ReadonlySignal<Restoring | null>
  #state = signal<Restoring | null>(null)
  #at: RestorerOptions
  #running: Promise<void> | null = null
  #again = false
  #closed = false
  #checked = false // It's still the same Clover, and this phone is still a parent's.
  #waiting = false
  #most = mostChanges // Entries in a request. One, after one that Clover couldn't read.
  #timer: ReturnType<typeof setTimeout> | undefined

  constructor(options: RestorerOptions) {
    this.#at = options
    this.state = this.#state
  }

  close() {
    this.#closed = true
    clearTimeout(this.#timer)
    this.#at.shelf.close()
  }

  // ---- Before anything is sent ----

  // What restoring this file would do. Throws ApiError.
  async plan(file: BackupFile, choices: Choices = {}): Promise<{ ok: true; ready: Ready } | Unready> {
    const { versions, ...about } = file
    return this.#plan({ storeId: file.storeId, versions }, about, false, choices)
  }

  // The same for "Put your entries back", when this phone's copy is of another Clover, or of what a parent erased
  async planBack(choices: Choices = {}): Promise<{ ok: true; ready: Ready } | Unready> {
    const no = await this.#at.mayStart(true)
    if (no) return no
    const copy = await this.#at.copy()
    if (!copy) return { ok: false, why: 'nothing' }
    if (copy.you && copy.you.role !== 'parent') return { ok: false, why: 'notAllowed' }
    const { storeId, whole, unsent } = copy
    const about = { storeId, date: copy.at ?? 0, copy: { whole, unsent }, settings: copy.settings, trouble: null, unreadable: 0 }
    const versions = copy.entries.map(versionIn).filter((one) => one !== null)
    return this.#plan({ storeId, versions, you: copy.you?.person }, about, true, choices)
  }

  // The plan with other people or children chosen. Asks Clover nothing.
  choose(ready: Ready, choices: Choices): Ready {
    return { ...ready, ...makePlan(ready.source, ready.here, choices), choices }
  }

  async #plan(source: Source, file: Ready['file'], back: boolean, choices: Choices): Promise<{ ok: true; ready: Ready } | Unready> {
    const { api, rest, language } = this.#at
    const no = await this.#at.mayStart(back)
    if (no) return no
    const hello = await patiently(api.hello, rest)
    if (hello.state === 'erasing') return { ok: false, why: 'erasing' }
    if (hello.you?.role !== 'parent') return { ok: false, why: 'notAllowed' }
    if (!hello.storeId) throw new ApiError('starting', 503, 'Clover is starting.')
    const used = await this.#people()
    const entries = new Map<string, Entry>()
    const next = await this.#take(entries, hello.storeId, 0)
    if (next === null) return { ok: false, why: 'otherClover' }
    const untouched = { family: { dayStart: defaultDayStart }, units: { ...unitsOf(undefined, language) } }
    const { storeId, previousStoreId } = hello
    const here: Here = { storeId, previousStoreId, entries, you: hello.you.person, used, untouched }
    return { ok: true, ready: { ...makePlan(source, here, choices), choices, back, file, source, here, next } }
  }

  // Adds what Clover has from there on, and says how far that is. Null if it's another one by now.
  async #take(entries: Map<string, Entry>, storeId: string, next: number): Promise<number | null> {
    const { api, rest } = this.#at
    for (let more = true; more; ) {
      const page = await patiently(() => api.changes(next), rest)
      if (page.storeId !== storeId) return null
      for (const one of page.entries) entries.set(one.id, one)
      ;({ more, next } = page)
    }
    return next
  }

  // The people that phones here belong to
  async #people() {
    const { phones } = await patiently(this.#at.api.access, this.#at.rest)
    return phones.map((one) => one.person ?? 0).filter((n) => n > 0)
  }

  // Keeps the plan and starts. It's safe to close the page once this returns. Throws ApiError.
  async start(shown: Ready, { anyway = false } = {}): Promise<{ ok: true } | Unready> {
    if (shown.file.trouble && !anyway) return { ok: false, why: 'trouble' }
    const { shelf } = this.#at
    const no = await this.#at.mayStart(shown.back)
    if (no) return no
    // Someone may have picked a flower meanwhile, or logged a feed. It's still what was agreed to if everyone is who they were.
    const entries = new Map(shown.here.entries)
    if ((await this.#take(entries, shown.here.storeId, shown.next)) === null) return { ok: false, why: 'otherClover' }
    const ready = this.choose({ ...shown, here: { ...shown.here, entries, used: await this.#people() } }, shown.choices)
    if (JSON.stringify(ready.numbers) !== JSON.stringify(shown.numbers)) return { ok: false, why: 'changed' }
    const job: Job = {
      key: newId(), storeId: ready.here.storeId, from: ready.source.storeId, back: ready.back, numbers: ready.numbers,
      count: ready.items.length, next: 0, thinned: 0, state: 'going', ...(ready.isNew && ready.file.settings ? { settings: ready.file.settings } : {}),
      tally: { added: 0, updated: 0, here: ready.already, kept: ready.summary.gone, refused: 0, leftOut: ready.summary.leftOut },
    }
    await shelf.begin(ready.items.map((one, i) => ({ ...one, i, ...(one.change ? { state: 'settle' as const } : {}) })), job)
    this.#fresh()
    await this.#show(job)
    this.#at.tell()
    void this.go()
    return { ok: true }
  }

  // ---- While it's going ----

  // Reads how it stands, and goes on if nobody else is. For a page that just opened, or another tab's news.
  async look() {
    const job = await this.#at.shelf.job()
    if (this.#closed) return
    await this.#show(job)
    if (job?.state === 'going') void this.go()
  }

  stop = () => this.#become((job) => (job.state === 'going' ? { ...job, state: 'paused', why: 'stopped' } : null))
  goOn = () => this.#become((job) => (job.state === 'paused' ? { ...job, state: 'going' } : null))

  // For one of `asks`. Send it again, once what was in the way has stopped. Or leave it out, or say when it
  // ended. False if it can't have ended then.
  async answer(i: number, how: 'again' | 'leaveOut' | { end: number }): Promise<boolean> {
    const { now, shelf, you } = this.#at
    const done = await shelf.run(true, async (space) => {
      const job = await space.job()
      const [row] = await space.rows(i, 1)
      if (!job || row?.i !== i || row.state !== 'asks') return false
      if (how === 'leaveOut') {
        space.put({ ...row, state: 'leftOut', versions: row.versions.slice(-1) })
        job.tally.leftOut++
      } else if (how === 'again') {
        space.put({ ...row, state: 'again' })
      } else {
        const last = row.versions[row.versions.length - 1]!
        const ended = how.end <= now() + 60 ? stopped(last, how.end) : null
        if (!ended) return false
        const by = you()
        const version = { ...ended, rev: last.rev + 1, editedAt: now(), editedBy: by?.person, editedPhone: by?.phone } as Entry
        space.put({ ...row, state: 'again', versions: [...row.versions, version] })
      }
      space.putJob({ ...job, state: job.state === 'asking' ? 'going' : job.state })
      return true
    })
    if (done) await this.#news()
    return done
  }

  // How each of these entries ended up, for the list at the end. `versions` has the last one from the backup.
  rows = (state: End): Promise<Row[]> => this.#at.shelf.run(false, (space) => space.marked(state))

  // Forgets it. False while it's going.
  async dismiss(): Promise<boolean> {
    const done = await this.#at.shelf.run(true, async (space) => {
      if ((await space.job())?.state === 'going') return false
      space.clear()
      return true
    })
    if (done) {
      this.#state.value = null
      this.#at.tell()
    }
    return done
  }

  // Whatever state it's in, for a phone that forgets everything
  async drop() {
    await this.#at.shelf.run(true, async (space) => space.clear())
    this.#state.value = null
    this.#at.tell()
  }

  // Drops text from what's kept here that Clover has erased. `find` gives those of these entries that lost theirs,
  // as they are now.
  async dropText(find: (ids: ReadonlySet<string>) => Promise<ReadonlyMap<string, Entry>>) {
    const { shelf } = this.#at
    if (!(await shelf.job())) return
    const ids = new Set<string>()
    await shelf.run(false, (space) =>
      eachRow(space, (row) => {
        ids.add(row.id)
        if (row.other) ids.add(row.other.id)
      }),
    )
    const dropped = await find(ids)
    if (!dropped.size) return
    await shelf.run(true, async (space) => {
      const job = await space.job()
      if (!job) return
      await eachRow(space, (row) => {
        const mine = dropped.get(row.id)
        const other = dropped.get(row.other?.id ?? '')
        if (!mine && !other) return
        const ended = isEnd(row.state)
        const next = mine ? { ...over(row, ended ? (row.state as End) : 'kept'), versions: [mine] } : { ...row }
        if (other) next.other = other
        if (mine && !ended) job.tally.kept++
        space.put(next)
      })
      if (job.state === 'asking' && !(await space.marked('asks')).length) job.state = 'going'
      space.putJob(job)
    })
    await this.#news()
  }

  #fresh() {
    this.#checked = false
    this.#waiting = false
    this.#most = mostChanges
  }

  async #become(change: (job: Job) => Job | null) {
    await this.#at.shelf.run(true, async (space) => {
      const job = await space.job()
      const after = job && change(job)
      if (!after) return
      if (after.state === 'going') delete after.why
      delete after.holder
      space.putJob(after)
    })
    await this.#news()
  }

  async #news() {
    this.#fresh()
    this.#at.tell()
    await this.look()
  }

  async #show(job: Job | undefined) {
    if (!job) {
      this.#state.value = null
      return
    }
    const asks = job.state === 'asking' ? await this.#at.shelf.run(false, (space) => space.marked('asks')) : []
    this.#state.value = {
      state: job.state, back: job.back, part: job.count ? job.next / job.count : 1, count: job.count, tally: job.tally,
      thinned: job.thinned, asks, waiting: this.#waiting, lasting: this.#at.shelf.lasting, ...(job.why ? { why: job.why } : {}),
    }
  }

  // Resolves once it's over, or can't go on by itself.
  go(): Promise<void> {
    if (this.#closed) return Promise.resolve()
    this.#again = true
    this.#running ??= (async () => {
      try {
        while (this.#again && !this.#closed) {
          this.#again = false
          await this.#work()
        }
      } finally {
        this.#running = null
      }
    })()
    return this.#running
  }

  async #work() {
    clearTimeout(this.#timer)
    let job: Job | null = null
    for (let tries = 0; !this.#closed; ) {
      try {
        const turn = await this.#turn()
        if (typeof turn === 'number') {
          this.#timer = setTimeout(() => void this.look(), turn)
          return
        }
        if (!turn) return
        job = turn
        if (!this.#checked) {
          const why = await this.#check(job)
          if (why) return await this.#pause(job, why)
          this.#checked = true
        }
        this.#waiting = false
        const why = await this.#step(job)
        if (why) return await this.#pause(job, why)
        tries = 0
      } catch (error) {
        if (this.#closed) return
        this.#checked = false
        tries++
        const why = this.#reason(error, tries)
        if (why) {
          if (why === 'failed') console.error(error)
          return await this.#pause(job, why)
        }
        this.#waiting = true
        if (job) await this.#show(job)
        await this.#at.rest(waitFor(error as ApiError, tries))
      }
    }
  }

  // Why it can't go on after an error, or null if it's worth another try
  #reason(error: unknown, tries: number): Pausing | null {
    if (!(error instanceof ApiError)) return 'failed'
    if (error.code === 'full' || error.code === 'damaged') return error.code
    if (error.code === 'not_saved' || error.code === 'no_memory') return tries < 6 ? null : 'notSaving'
    // `hello` says next time whether this phone was taken out.
    if (error.status === 401 || error.status === 403) return tries < 3 ? null : 'failed'
    return mayPass(error) ? null : 'failed'
  }

  // The job, if this tab may send. Or for how many milliseconds that's still another one's to do.
  #turn(): Promise<Job | number | null> {
    const { millis, shelf, tab } = this.#at
    return shelf.run(true, async (space) => {
      const job = await space.job()
      if (job?.state !== 'going') return null
      const { holder } = job
      const now = millis()
      // A time far ahead comes from a clock that was put back.
      if (holder && holder.tab !== tab() && holder.until > now && holder.until < now + 4 * lease) return holder.until - now
      job.holder = { tab: tab(), until: now + lease }
      space.putJob(job)
      return job
    })
  }

  async #check(job: Job): Promise<Pausing | null> {
    const hello = await this.#at.api.hello()
    if (!hello.storeId) throw new ApiError(hello.state === 'erasing' ? 'erasing' : 'starting', 503, '')
    if (hello.storeId !== job.storeId) return 'otherClover'
    return hello.you?.role === 'parent' ? null : 'notAllowed'
  }

  async #pause(job: Job | null, why: Pausing) {
    this.#waiting = false
    try {
      if (!job) throw new Error('This phone can\'t read its own restore.')
      await this.#at.shelf.run(true, async (space) => {
        const now = await space.job()
        if (!now || now.key !== job.key || now.state !== 'going') return
        const { holder: _, ...rest } = now
        space.putJob({ ...rest, state: 'paused', why })
      })
      await this.#show(await this.#at.shelf.job())
    } catch (error) {
      console.error(error)
      // The phone can't even keep that. The next page goes on from the last batch.
      if (this.#state.value) this.#state.value = { ...this.#state.value, state: 'paused', why }
    }
    this.#at.tell()
  }

  // One request's worth. Says why if that's the end of it for now.
  async #step(job: Job): Promise<Pausing | null> {
    const { api, shelf } = this.#at
    const { settles, agains, rows } = await shelf.run(false, async (space) => ({
      settles: await space.marked('settle'),
      agains: await space.marked('again'),
      rows: job.next < job.count ? await space.rows(job.next, this.#most) : [],
    }))
    const [setting] = settles
    if (setting) {
      const [result] = (await api.save([setting.change!])).results
      if (result?.result === 'full') return 'full'
      const won = result?.result === 'saved' || result?.result === 'same'
      await this.#settle(job, [over(setting, won ? 'updated' : 'kept')])
      return null
    }
    if (agains[0]) return this.#alone(job, agains[0], job.next)
    if (!rows.length) {
      await this.#finish(job)
      return null
    }
    if (!job.next && job.settings) await this.#bring(job.settings)

    const batch: Row[] = []
    let bytes = 20
    let versions = 0
    for (const row of rows) {
      bytes += bytesOf(row.versions) + 1
      versions += row.versions.length
      if (bytes > mostBytes || versions > mostChanges) break
      batch.push(row)
    }
    if (batch.length < 2) return this.#alone(job, rows[0]!, job.next + 1)
    let results
    try {
      results = await this.#send(batch.flatMap((row) => row.versions))
    } catch (error) {
      if (!unreadable(error)) throw error
      this.#most = 1 // It says only that something in there can't be read. So find it.
      return null
    }
    const settled: Row[] = []
    let at = 0
    for (const row of batch) {
      const mine = results.slice(at, (at += row.versions.length))
      if (mine.some((one) => one.result === 'full')) break
      settled.push(this.#judged(row, mine))
    }
    if (settled.length) await this.#settle(job, settled, job.next + settled.length)
    return settled.length < batch.length ? 'full' : null
  }

  // The old Clover's own settings, where nobody has touched this one's
  async #bring(settings: NonNullable<Job['settings']>) {
    const { api } = this.#at
    try {
      const here = await api.settings()
      const names = Object.keys(atFirst) as (keyof typeof atFirst)[]
      const theirs = names.filter((name) => here[name] === atFirst[name] && (settings[name] ?? atFirst[name]) !== atFirst[name])
      if (theirs.length) await api.setSettings(Object.fromEntries(theirs.map((name) => [name, settings[name]])))
    } catch (error) {
      if (mayPass(error)) throw error // One that this Clover can't use keeps nothing the family wrote from coming back.
    }
  }

  async #send(versions: Entry[]): Promise<RestoreResult[]> {
    const { results } = await this.#at.api.restore(versions)
    if (results.length !== versions.length) throw new ApiError('strange', 200, '')
    return results
  }

  // One entry by itself. If it has more versions than fit in a request, it goes in several, each starting
  // with the last version that got there.
  async #alone(job: Job, row: Row, next: number): Promise<Pausing | null> {
    const left = [...row.versions]
    let skipped = 0 // Versions that couldn't be kept
    let last: Entry | undefined // The last one that Clover has
    let result: RestoreResult | undefined
    while (left.length) {
      const sent = last ? [last] : []
      const first = sent.length
      let bytes = 20 + bytesOf(sent)
      for (const one of left) {
        bytes += bytesOf(one) + 1
        if (sent.length > first && (sent.length === mostChanges || bytes > mostBytes)) break
        sent.push(one)
      }
      const more = sent.length - first < left.length
      if (more) {
        const turn = await this.#turn()
        if (typeof turn === 'number' || turn?.key !== job.key) return null // It was stopped meanwhile.
      }
      let results
      try {
        results = (await this.#send(sent)).slice(first)
      } catch (error) {
        if (!unreadable(error)) throw error
        result = { result: 'refused', field: error.code }
        break
      }
      if (results.some((one) => one.result === 'full')) return 'full'
      const runs = results.findIndex((one) => one.result === 'running')
      // It ended, but too far on to be in the same request. So what's between is left out.
      const end = runs < 0 ? -1 : left.findIndex((one, i) => i > runs && (!one.running || one.removed))
      const fine = results.slice(0, runs < 0 ? undefined : runs)
      for (const [i, one] of fine.entries()) {
        if (good(one)) last = left[i]!
        else skipped++
      }
      if (runs >= 0 && (end > runs + 1 || end >= results.length)) {
        skipped += end - runs - 1
        left.splice(runs + 1, end - runs - 1)
        left.splice(0, runs)
        continue
      }
      result = results[results.length - 1]
      if (runs >= 0) {
        result = results[runs]
        break
      }
      left.splice(0, results.length)
      // Clover may have a later one already, sent before the power went, with a gap where this one was.
      const there = result?.result === 'kept' ? left.findIndex((one) => one.rev === result?.entry?.rev) : 0
      if (there < 0) break
      skipped += there
      left.splice(0, there)
    }
    const done = this.#judged(row, [result!])
    if (skipped && (done.state === 'added' || done.state === 'updated')) done.thinned = skipped
    await this.#settle(job, [done], next)
    return null
  }

  // How an entry ended up. Its last version decides, since that's what people see.
  #judged(row: Row, results: RestoreResult[]): Row {
    const result = results[results.length - 1]!
    const lost = results.filter((one) => !good(one)).length
    if (good(result)) {
      const newest = row.versions[row.versions.length - 1]!.rev
      const state = !row.was ? 'added' : row.was < newest ? 'updated' : 'here'
      return { ...over(row, state), ...(lost && state !== 'here' ? { thinned: lost } : {}) }
    }
    if (result.result === 'running') return { ...row, state: 'asks', ...(result.entry ? { other: result.entry } : {}) }
    if (result.result !== 'kept') return { ...over(row, 'refused'), field: result.field ?? '' }
    const here = result.entry
    if (row.mayWin && here?.rev === 1) {
      const json = winning(row.versions[row.versions.length - 1]!, here, this.#untouched(row))
      if (json) return { ...row, state: 'settle', change: { op: 'edit', id: row.id, base: 1, set: { d: { json } } } }
    }
    if (here?.textDropped) return { ...over(row, 'kept'), versions: [here], other: here }
    const equal = here && row.mayWin && JSON.stringify(membersOf(here)) === JSON.stringify(membersOf(row.versions.at(-1)))
    return { ...over(row, equal ? 'here' : 'kept'), ...(here ? { other: here } : {}) }
  }

  #untouched = (row: Row): Record<string, unknown> =>
    row.kind === 'family' ? { dayStart: defaultDayStart } : row.kind === 'units' ? { ...unitsOf(undefined, this.#at.language) } : {}

  // Notes what became of these, and that everything before `next` has been sent, in one go.
  async #settle(job: Job, rows: Row[], next = job.next) {
    const after = await this.#at.shelf.run(true, async (space) => {
      const now = await space.job()
      if (!now || now.key !== job.key || now.next !== job.next) return null // Another tab was faster.
      for (const row of rows) {
        const [was] = await space.rows(row.i, 1)
        if (isEnd(was?.state)) continue // Such as one whose text went meanwhile
        space.put(row)
        if (isEnd(row.state)) now.tally[row.state]++
        if (row.thinned) now.thinned++
      }
      now.next = Math.max(next, now.next)
      space.putJob(now)
      return now
    })
    if (after) await this.#show(after)
    this.#at.tell()
  }

  async #finish(job: Job) {
    const { shelf } = this.#at
    const { asks, conflicts, unknown } = await shelf.run(false, async (space) => ({
      asks: await space.marked('asks'),
      conflicts: job.back ? await space.marked('kept') : [],
      unknown: job.back ? [...(await space.marked('refused')), ...(await space.marked('leftOut'))] : [],
    }))
    if (!asks.length && job.back) {
      const lost = new Map<string, 'conflict' | 'unknown'>()
      for (const { id } of conflicts) lost.set(id, 'conflict')
      for (const { id } of unknown) lost.set(id, 'unknown')
      await this.#at.movedBack(job.from, job.numbers, lost)
    }
    await shelf.run(true, async (space) => {
      const now = await space.job()
      if (!now || now.key !== job.key || now.state !== 'going') return
      const { holder: _, ...rest } = now
      space.putJob({ ...rest, state: asks.length ? 'asking' : 'over' })
    })
    await this.#show(await shelf.job())
    this.#at.tell()
    this.#at.over()
  }
}

async function eachRow(space: Space, work: (row: Row) => void) {
  for (let i = 0; ; ) {
    const rows = await space.rows(i, 500)
    if (!rows.length) return
    rows.forEach(work)
    i = rows[rows.length - 1]!.i + 1
  }
}

// Once it's settled, only the last version is kept, to show.
const over = (row: Row, state: End): Row => {
  const { change: _, mayWin: _mayWin, ...rest } = row
  return { ...rest, state, versions: row.versions.slice(-1) }
}

const unreadable = (error: unknown): error is ApiError =>
  error instanceof ApiError && (error.status === 400 || error.status === 413)
