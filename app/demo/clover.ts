// A whole Clover inside the page. It answers all of docs/v2/api.md from memory, so the real app runs with no hardware.
// The room and the night follow from the time and the entries alone, so the same moment always looks the same.
import { earliestTime, isFeed, isSingle, kinds, latestTime, round, singleIds, wrongField } from '../src/core/kinds.ts'
import type { OpenStream } from '../src/core/live.ts'
import { familyOf } from '../src/core/shared.ts'
import { civil, posixZone } from '../src/core/time.ts'
import type {
  Change, ChangeResult, Cue, Entry, FlowerName, Hello, Kind, Lights, LiveEvent, Now, Reading, Room, Settings, TimeQuality,
} from '../src/core/types.ts'
import { FakeClover } from '../test/fake.ts'
import { no, yes } from './answers.ts'
import { chance, idFrom } from './chance.ts'
import { Flowers, wrongCue, wrongWish } from './lights.ts'
import { Phones, type Place } from './phones.ts'
import { Radio } from './radio.ts'
import { airOf, measures, morningAiring, type Measure } from './room.ts'
import { wrongSetting } from './settings.ts'
import { forCare, says, shortened } from './shown.ts'

export type Readings = Partial<Record<Measure, number | Reading> & Pick<Room, 'stuffy' | 'airedAt'>>
export type Mishap = 'full' | 'not_saved' | 'refused'

const day = 86400
const stuffyAbove = 1200
const minutesFor = 3 * day // Older readings only come by the quarter of an hour.
const mostSteps = 1500
const logBytes = 1441792
const decimals: Record<Measure, number> = { co2Ppm: 0, temperatureC: 1, humidityPercent: 0, vocIndex: 0, noxIndex: 0, lux: 1 }

const onHotspot = ['GET wifi', 'GET wifi/networks', 'POST wifi', 'POST clock', 'POST handover']
const whileErasing = [
  'GET settings', 'POST settings', 'GET health', 'POST clock', 'GET wifi', 'GET wifi/networks', 'POST wifi', 'POST restart',
  'GET access', 'GET lights', 'POST lights', 'POST lights/cue',
]
const forHelpers = ['GET now', 'GET doses', 'GET shift', 'POST changes']
const forLights = ['GET lights', 'POST lights', 'POST lights/cue']

const newestFirst = (a: Entry, b: Entry) => b.at - a.at || (a.id < b.id ? 1 : -1)
const numberIn = (query: URLSearchParams, name: string, without: number) => (query.has(name) ? Math.max(0, Math.floor(Number(query.get(name))) || 0) : without)
const limitIn = (query: URLSearchParams, without: number, most: number) => {
  const limit = numberIn(query, 'limit', without)
  return limit === 0 || limit > most ? most : limit
}

export class DemoClover extends FakeClover {
  readonly phones = new Phones()
  readonly flowers = new Flowers()
  readonly radio: Radio
  sensors: 'all' | 'none' | 'old' = 'all' // Old: they stopped an hour ago.
  readings: Readings = {} // In place of the room's own
  warmth = 21.6 // How warm the room is kept, in °C
  since = 0 // When it was set up. The room has no history from before.
  usedBytes = 0 // By more than its entries
  hotspot: 'off' | 'on' | 'held' = 'off' // Held: someone held the button.
  away = false // From this phone
  mishaps: Mishap[] = [] // What becomes of the next saves
  ashSays: 'yes' | 'no' | null = null // To this phone, when it asks to join
  ashTakes = 5000 // Milliseconds
  haste = 1 // Whatever takes a moment is over this many times sooner.
  #clock: () => number
  #timers = new Set<ReturnType<typeof setTimeout>>()
  #down = false
  #waking = false
  #startedAt: number
  #restarts = 0
  #eraseToken = { token: '', phone: 0, until: 0 }
  #look = ''
  #heardBy: Place | null = null

  // The clock is in whole seconds, UTC.
  constructor(clock: () => number) {
    super(clock())
    this.#clock = clock
    this.#startedAt = this.utc - 9 * day
    this.radio = new Radio(clock, (ms, act) => this.#later(ms, act))
  }

  // A phone at home loses it while it tries another network.
  get reachable() {
    return !this.away && !this.#down && !(this.radio.trying && this.hotspot === 'off')
  }

  // ---- What goes on by itself ----

  run() {
    let seconds = 0
    const timer: any = setInterval(() => {
      this.tick()
      if (++seconds % 15 === 0) this.tell('room')
    }, 1000)
    timer.unref?.() // A test may end while it runs.
    this.#timers.add(timer)
  }

  tick() {
    this.utc = this.#clock()
    this.flowers.settle(this.utc)
    this.flowers.keepNight(this.settings.nightLight === 'on' && this.#isQuiet())
    this.#tellLights()
    this.#dropGone()
  }

  close() {
    for (const one of this.#timers) clearTimeout(one)
    this.dropStreams()
  }

  #later(ms: number, act: () => void) {
    const timer: any = setTimeout(() => {
      this.#timers.delete(timer)
      this.utc = this.#clock()
      act()
    }, ms / this.haste)
    timer.unref?.()
    this.#timers.add(timer)
  }

  #restart() {
    this.#later(700, () => {
      this.#down = true
      this.dropStreams()
      this.flowers.change({ scene: 'off' }, this.utc)
      this.radio.restarted()
      this.phones.forget()
      this.#later(3500, () => {
        this.#down = false
        this.#waking = true
        this.#startedAt = this.utc
        this.#restarts++
        this.#later(1500, () => {
          this.#waking = false
          this.tell('store')
        })
      })
    })
  }

  // ---- The phones around it ----

  override phone(who: Place): typeof fetch {
    const ask = super.phone(who)
    return async (input, init) => {
      if (!this.reachable) throw new TypeError('Load failed')
      this.tick()
      who.seen = this.utc
      try {
        return await ask(input, init)
      } catch (error) {
        console.error(error) // A mistake in here. The app would only say that Clover can't be reached.
        throw error
      }
    }
  }

  live(who: Place): OpenStream {
    return (url, heard, lost) => {
      if (!this.reachable || this.#waking || !this.phones.isIn(who, this.utc)) {
        setTimeout(lost)
        return { close() {} }
      }
      this.#heardBy = who
      this.#grant = JSON.stringify([who.may, who.ends])
      return this.stream(url, (event) => this.#hears(who, event) && heard(event), lost)
    }
  }
  #grant = '' // What the helper who listens may do, and until when
  #hears(who: Place, event: LiveEvent) {
    if (event === 'access' && who.role === 'helper') {
      const was = this.#grant
      return (this.#grant = JSON.stringify([who.may, who.ends])) !== was
    }
    if (event === 'settings' || event === 'health' || event === 'access') return who.role === 'parent'
    return event !== 'lights' || this.phones.may(who, 'lights')
  }
  // A phone's stream closes when it's removed or its time is up.
  #dropGone() {
    if (this.#heardBy && !this.phones.isIn(this.#heardBy, this.utc)) this.dropStreams()
  }

  // Another phone asks to join. It looks every few seconds for an answer, as a real one does.
  async ask(name: string) {
    const phone: Place = { phone: 0, person: 0, role: 'parent', in: false, name, seen: null }
    const { request, secret } = await this.phones.join(phone, { name }, this.utc).json()
    this.tell('access')
    const look = () => {
      const reply = this.phones.join(phone, { request, secret }, this.utc)
      if (phone.in) this.tell('access')
      else if (reply.ok) this.#later(3000, look)
    }
    this.#later(3000, look)
  }

  #join(who: Place, body: any): Response {
    const reply = this.phones.join(who, body, this.utc)
    if (!reply.ok || body.request !== undefined && !who.in) return reply
    this.tell('access')
    const asked = this.phones.list(this.utc).requests.at(-1)
    if (!who.in && asked && this.ashSays) {
      const does = this.ashSays === 'yes' ? 'allow' : 'refuse'
      this.#later(this.ashTakes, () => this.phones.letIn(does, { request: asked.request, person: 1 }, this.utc, this.#isPerson))
    }
    return reply
  }

  #isPerson = (number: number) => this.all().some((one) => one.kind === 'person' && !one.removed && one.d.number === number)

  // ---- Answers ----

  override answer(path: string, query: URLSearchParams, body: any, who: Place): Response {
    const { utc, phones } = this
    const asked = `${body === undefined ? 'GET' : 'POST'} ${path}`
    if (asked === 'GET hello') return yes(this.#hello(who))
    if (this.#waking) return no('starting')
    if (asked === 'POST join') return this.state === 'erasing' ? no('erasing') : this.#join(who, body)
    if (!phones.isIn(who, utc)) {
      if (this.hotspot === 'off' || !onHotspot.includes(asked)) return no(this.#isOver(who) ? 'ended' : 'not_joined')
      if (phones.claimed && this.hotspot !== 'held') return no('hold_button')
    } else if (who.role !== 'parent' && !forHelpers.includes(asked) && !(forLights.includes(asked) && phones.may(who, 'lights'))) {
      return no('not_allowed')
    }
    if (this.state === 'erasing' && !whileErasing.includes(asked)) return no('erasing')
    switch (asked) {
      case 'GET now': return yes(this.#now(who))
      case 'GET doses': return yes({ utc: this.#time, doses: this.#doses(who) })
      case 'GET shift': return yes(this.#shift(who))
      case 'GET changes': return query.get('versions') === 'all' ? super.answer(path, query, body, who) : yes(this.#changes(query))
      case 'POST changes': return this.#save(body.changes, who)
      case 'GET entries': return this.#entries(query)
      case 'POST restore': return super.answer(path, query, body, who)
      case 'GET room/history': return this.#history(query)
      case 'GET health': return yes(this.#health())
      case 'GET access': return yes(phones.list(utc))
      case 'GET settings': return yes(this.#allSettings())
      case 'POST settings': return this.#change(body)
      case 'POST clock': return this.#setClock(body)
      case 'GET lights': return yes(this.#lights())
      case 'POST lights': return this.#light(body)
      case 'POST lights/cue': return this.#cue(body)
      case 'GET wifi': return yes(this.radio.read(this.#hotspotNow()))
      case 'GET wifi/networks': return yes(this.radio.networks())
      case 'POST wifi': {
        const wrong = this.radio.join(body)
        if (wrong) return no('bad_request', wrong)
        if (this.hotspot === 'off') this.#later(200, () => this.dropStreams())
        return yes(this.radio.read(this.#hotspotNow()))
      }
      case 'POST handover': return this.#handover()
      case 'POST restart': {
        this.#restart()
        return yes({ restarting: true })
      }
      case 'POST erase': return this.#erase(body, who)
    }
    const id = /^entries\/([0-9a-f]{16})\/history$/.exec(path)?.[1]
    if (id && body === undefined) return this.#versionsOf(id, numberIn(query, 'since', 0))
    if (path.startsWith('access/') && body !== undefined) {
      const reply = phones.letIn(path.slice(7), body, utc, this.#isPerson)
      if (reply.ok) this.tell('access')
      this.#dropGone()
      return reply
    }
    return no('not_found')
  }

  #isOver = (who: Place) => who.in && this.phones.isOver(who, this.utc)

  get #time() {
    return this.timeQuality === 'unknown' ? null : this.utc
  }

  #hello(who: Place): Hello {
    const closed = this.#waking || this.state === 'erasing'
    return {
      api: 2,
      version: '2.0.0-demo',
      storeId: closed ? null : this.storeId,
      storeOrigin: closed ? null : this.previousStoreId ? 'erased' : 'new',
      previousStoreId: closed ? null : this.previousStoreId,
      state: this.#waking ? 'starting' : this.state,
      claimed: this.#waking ? null : this.phones.claimed || this.versions.length > 0,
      utc: this.#time,
      timeQuality: this.timeQuality as TimeQuality,
      addresses: ['192.168.1.50'],
      you: this.phones.isIn(who, this.utc) ? this.phones.you(who) : null,
      ...(this.#isOver(who) ? { ended: true, ends: who.ends ?? null } : {}),
    }
  }

  #now(who: Place): Now {
    const parent = who.role === 'parent'
    const show = parent ? shortened : forCare
    const all = this.all().filter((one) => !one.removed)
    const newest = (fits: (kind: Kind) => boolean, child?: number) =>
      all.filter((one) => fits(one.kind) && one.at <= this.utc + 3600 && (!child || (one.child ?? [1]).includes(child))).sort(newestFirst)[0]
    const last = (fits: (kind: Kind) => boolean) => {
      const one = newest(fits)
      return one ? show(one) : null
    }
    const pump = (kind: Kind) => kind === 'pump'
    const isDiaper = (kind: Kind) => kind === 'diaper'
    const isSleep = (kind: Kind) => kind === 'sleep'
    const said = [isFeed, isDiaper, isSleep].map((fits) => newest(fits)?.id)
    const theirs = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((child) => [isFeed, isDiaper, isSleep].map((fits) => newest(fits, child)))
    const also = [...new Set(theirs)].filter((one) => !!one && !said.includes(one.id)).map((one) => show(one!))
    return {
      seq: this.versions.length,
      utc: this.#time,
      timeQuality: this.timeQuality as TimeQuality,
      zone: this.zone,
      room: this.#room(),
      running: all.filter((one) => one.running && (parent || isFeed(one.kind) || one.kind === 'sleep')).map(show),
      last: {
        feed: last(isFeed), diaper: last(isDiaper), sleep: last(isSleep),
        ...(parent ? { pump: last(pump) } : {}),
      },
      ...(also.length ? { also } : {}),
      night: this.#night(),
      ...(this.phones.may(who, 'lights') ? { lights: this.#lights() } : {}),
      ...(parent ? { entries: all.length, storage: this.#storage() } : {}),
    }
  }

  #storage = () => ({ used: Math.min(logBytes, this.usedBytes + 16384 + 220 * this.versions.length), total: logBytes })

  #doses(who: Place): Entry[] {
    const recent = this.all().filter((one) => one.kind === 'medicine' && !one.removed && one.at + day > this.utc)
    return recent.sort(newestFirst).map((one) => (who.role === 'parent' ? one : forCare(one)))
  }

  #shift(who: Place) {
    const shared: Kind[] = ['child', 'units', 'howTo', 'contacts', ...(this.phones.may(who, 'custom') ? (['item'] as const) : [])]
    const all = this.all().filter((one) => !one.removed)
    return {
      seq: this.versions.length,
      country: familyOf(all.find((one) => one.kind === 'family')).country, colour: familyOf(all.find((one) => one.kind === 'family')).colour,
      quietStartMinute: this.settings.quietStartMinute, quietEndMinute: this.settings.quietEndMinute,
      shared: all.filter((one) => shared.includes(one.kind) || (one.kind === 'person' && one.d.number === who.person)).map(forCare),
      entries: all.filter((one) => this.#isOwn(one, who)).sort(newestFirst).slice(0, 200),
    }
  }

  // Logged by this phone within a day, and by no other phone since
  #isOwn = ({ id, phone, loggedAt = 0 }: Entry, who: Place) =>
    phone === who.phone && this.utc < loggedAt + day && this.of(id).every((one) => (one.editedPhone ?? phone) === phone)

  #changes(query: URLSearchParams) {
    const since = numberIn(query, 'since', 0)
    const limit = limitIn(query, 200, 500)
    const lastPlace = new Map(this.versions.map((one, i) => [one.id, i]))
    const changed = this.versions.flatMap((one, i) => (i >= since && lastPlace.get(one.id) === i ? [{ ...one, seq: i + 1 }] : []))
    const entries = changed.slice(0, limit)
    const more = changed.length > limit
    return { storeId: this.storeId, entries, next: more ? entries.at(-1)!.seq : this.versions.length, more }
  }

  #versionsOf(id: string, since: number): Response {
    if (!this.latest(id)) return no('not_found', 'Entry not found.')
    const versions = this.versions.map((one, i) => ({ ...one, seq: i + 1 })).filter((one) => one.id === id && one.seq > since)
    return yes({ versions, next: versions.at(-1)?.seq ?? since, more: false })
  }

  #entries(query: URLSearchParams): Response {
    const kind = query.get('kind')
    const child = numberIn(query, 'child', 0)
    const text = query.get('text') ?? ''
    const [, beforeAt, beforeId] = /^(\d+)-([0-9a-f]{16})$/.exec(query.get('before') ?? '') ?? []
    if (kind !== null && !(kind in kinds)) return no('bad_request', 'Unknown entry type.')
    if (query.has('child') && (child < 1 || child > 8)) return no('bad_request', 'Child not found.')
    if (query.has('before') && !beforeId) return no('bad_request', 'Page not found.')
    const [from, to, limit] = [numberIn(query, 'from', 0), numberIn(query, 'to', Infinity), limitIn(query, 50, 200)]
    const seqs = new Map(this.versions.map((one, i) => [one.id, i + 1]))
    const found = this.all()
      .filter((one) => !one.removed && one.at >= from && one.at <= to && (kind === null || one.kind === kind))
      .filter((one) => !child || (one.child ?? [1]).includes(child))
      .filter((one) => !beforeId || one.at < Number(beforeAt) || (one.at === Number(beforeAt) && one.id < beforeId))
      .filter((one) => !text || says(one, text))
      .sort(newestFirst)
    const entries = found.slice(0, limit).map((one) => ({ ...one, seq: seqs.get(one.id) }))
    const last = entries.at(-1)
    return yes({ entries, next: found.length > limit && last ? `${last.at}-${last.id}` : null })
  }

  // ---- Saving ----

  #save(changes: unknown, who: Place): Response {
    if (!Array.isArray(changes)) return no('bad_request', 'Invalid list of changes.')
    if (this.state === 'damaged') return no('damaged')
    if (changes.length > 50) return no('too_many')
    const mishap = this.mishaps.shift()
    if (mishap === 'not_saved') return no('not_saved')
    const before = this.versions.length
    const unsaved = new Set<string>()
    const results = (changes as Change[]).map((change): ChangeResult => {
      const id = change.op === 'create' ? change.entry.id : change.id
      if (mishap) return { id, result: mishap, ...(mishap === 'refused' ? { field: 'at' } : {}) }
      if (change.op !== 'create' && unsaved.has(id)) return { id, result: 'skipped' }
      const result = this.apply(change, who)
      if (change.op === 'create' && result.result !== 'saved' && result.result !== 'same') unsaved.add(id)
      return result
    })
    if (this.versions.length > before) this.tell()
    this.#tellLights()
    return yes({ seq: this.versions.length, results })
  }

  override apply(change: Change, who: Place): ChangeResult {
    const id = change.op === 'create' ? change.entry.id : change.id
    const turnedDown = this.#turnedDown(change, id, who)
    if (turnedDown) return { id, ...turnedDown }
    const before = this.versions.length
    const done = super.apply(change, who)
    const show = (one: Entry) => (who.role === 'parent' || this.#isOwn(one, who) ? one : forCare(one))
    if (this.versions.length === before) return { ...done, ...(done.entry ? { entry: show(done.entry) } : {}) }
    const made = this.versions.at(-1)!
    const field = wrongField(made)
    if (field) {
      this.versions.pop()
      this.room++
      return { id, result: 'refused', field }
    }
    if (made.child?.join() === '1') delete made.child // The first child is the usual one, and isn't stored.
    if (change.op === 'create') {
      Object.assign(made, { loggedAt: made.loggedAt ?? this.utc, timeQuality: this.timeQuality, source: made.source ?? 'app' })
    } else {
      made.editedAt = this.utc
      if (change.op === 'remove') made.removedAt = this.utc
      else delete made.removedAt
    }
    return { id, result: 'saved', seq: this.versions.length, entry: structuredClone(show(made)) }
  }

  // What Clover won't even try, before it looks at the change itself
  #turnedDown(change: Change, id: string, who: Place): Pick<ChangeResult, 'result' | 'field'> | null {
    const is = this.latest(id)
    if (change.op === 'create') {
      const { kind } = change.entry
      if (!(kind in kinds) || (who.role !== 'parent' && !this.phones.may(who, kind))) return { result: 'refused', field: 'kind' }
      const fits = isSingle(kind) ? id === singleIds[kind] : /^[0-9a-f]{16}$/.test(id) && id >= '0000000000010000'
      return fits ? null : { result: 'refused', field: 'id' }
    }
    if (who.role === 'parent') return null
    if (is && change.op === 'stop' && (isFeed(is.kind) || is.kind === 'sleep') && this.phones.may(who, is.kind)) return null
    if (is?.phone !== who.phone) return { result: 'unknown' }
    return this.#isOwn(is, who) ? null : { result: 'refused', field: 'id' }
  }

  // Erasing takes a while, and says when it's over.
  #erase({ token }: { token?: unknown }, who: Place): Response {
    const { utc } = this
    if (token === undefined) {
      this.#eraseToken = { token: idFrom(utc, 60) + idFrom(utc, 61), phone: who.phone, until: utc + 60 }
      return yes({ token: this.#eraseToken.token, seconds: 60 })
    }
    if (token !== this.#eraseToken.token || who.phone !== this.#eraseToken.phone || utc > this.#eraseToken.until) return no('wrong_token')
    this.#eraseToken.token = ''
    this.state = 'erasing'
    this.tell('store')
    this.#later(4000, () => {
      this.erased(idFrom(this.utc, 62))
      this.phones.keepOnly(who)
      this.room = Infinity
      this.usedBytes = 0
      this.tell('store')
      this.tell('access')
    })
    return yes({ state: 'erasing' })
  }

  // ---- The room ----

  get #zone() {
    return posixZone(this.zone.rule)!
  }

  #air(from: number, to = from) {
    const sleeps = this.all().filter((one) => one.kind === 'sleep' && !one.removed).map((one) => [one.at, one.end ?? Infinity] as const)
    const airings = new Set([this.settings.airedAt])
    for (let back = 0, at = Infinity; at > from - 2 * day; back++) airings.add((at = morningAiring(this.#zone, to, back)))
    return airOf({ zone: this.#zone, sleeps, airings: [...airings], warmth: this.warmth + this.settings.temperatureOffsetC }, from, to)
  }

  #room(): Room {
    const age = (this.utc % 5) + (this.sensors === 'old' ? 3600 : 0)
    const air = this.#air(this.utc - age)(this.utc - age)
    const read = (name: Measure): Reading => {
      const set = this.readings[name]
      if (typeof set === 'object') return set
      if (set === undefined && this.sensors === 'none') return { value: null, quality: 'missing', age: null }
      return { value: round(set ?? air[name], decimals[name]), quality: 'good', age: set === undefined ? age : 0 }
    }
    const all = Object.fromEntries(measures.map((name) => [name, read(name)])) as Record<Measure, Reading>
    return {
      ...all,
      stuffy: this.readings.stuffy ?? (all.co2Ppm.quality === 'good' && all.co2Ppm.value! > stuffyAbove),
      airedAt: this.readings.airedAt ?? (this.settings.airedAt || null),
    }
  }

  #history(query: URLSearchParams): Response {
    const { utc } = this
    const step = numberIn(query, 'step', 60)
    if (step !== 60 && step !== 900) return no('bad_request', 'The step must be 60 or 900 seconds.')
    const to = Math.min(numberIn(query, 'to', utc), utc)
    const from = Math.floor(numberIn(query, 'from', to - day) / step) * step
    const steps = Math.max(0, Math.ceil((to - from) / step))
    const count = Math.min(steps, mostSteps)
    // It was unplugged for a while five days ago.
    const gap = Math.floor(utc / day) * day - 5 * day + 5 * 3600
    const known = (at: number) =>
      this.sensors !== 'none' && at >= this.since && at <= utc - (this.sensors === 'old' ? 3600 : 0) &&
      (step === 900 || at > utc - minutesFor) && (at < gap || at >= gap + 2700)
    const air = this.#air(from, to)
    const points = Array.from({ length: count }, (_, i) => {
      const at = Math.min(from + i * step + step / 2, to)
      return known(at) ? air(at) : null
    })
    const value = (name: Measure, raw: number) => (name === 'humidityPercent' ? Math.round(raw * 2) / 2 : round(raw, decimals[name]))
    const columns = measures.map((name) => [name, points.map((one) => one && value(name, one[name]))])
    return yes({ from, step, ...Object.fromEntries(columns), next: steps > count ? from + count * step : null })
  }

  #isQuiet() {
    const { hour, minute } = civil(this.utc, this.#zone)
    const { quietStartMinute: start, quietEndMinute: end } = this.settings
    const now = hour * 60 + minute
    return start <= end ? now >= start && now < end : now >= start || now < end
  }

  #night(): Now['night'] {
    const { lux } = this.#room()
    const { darkLux, lightLux } = this.settings
    if (lux.quality === 'good' && lux.age! < 300 && lux.value! < (darkLux + lightLux) / 2) return { on: true, why: 'dark_room' }
    return this.#isQuiet() ? { on: true, why: 'quiet_hours' } : { on: false }
  }

  // ---- The flowers ----

  #lights = (): Lights =>
    this.flowers.read(this.utc, { night: this.#night().on, feeding: this.#inUse(), limitPercent: this.settings.nightLimitPercent })

  // The sides being fed on. After two hours somebody forgot to stop.
  #inUse(): FlowerName[] {
    if (this.settings.feedingGlow === 'off') return []
    const running = this.all().filter((one) => one.running && !one.removed && isFeed(one.kind))
    return running.flatMap((one): FlowerName[] => {
      const last = one.kind === 'breast' ? one.d.sides?.at(-1) : undefined
      if (this.utc - (last?.at ?? one.at) > 7200) return []
      return last ? (last.end === undefined ? [last.side] : []) : ['left', 'right']
    })
  }

  // Says so if they look different than they did.
  #tellLights() {
    const look = JSON.stringify(this.#lights(), (name, value) => (name === 'offInSeconds' ? value !== null : value))
    if (this.#look && look !== this.#look) this.tell('lights')
    this.#look = look
  }

  #light(wish: object): Response {
    const wrong = wrongWish(wish)
    if (wrong) return no('bad_request', wrong)
    this.flowers.change(wish, this.utc)
    this.#tellLights()
    return yes(this.#lights())
  }

  #cue(cue: Cue): Response {
    const wrong = wrongCue(cue)
    if (wrong) return no('bad_request', wrong)
    const { on, why } = this.#night()
    if (on && !cue.atNight) return yes({ shown: false, why })
    const shown = this.flowers.cue(cue)
    this.#tellLights()
    this.#later((cue.seconds ?? 4) * 1000, () => {
      shown.end()
      this.#tellLights()
    })
    return yes({ shown: true })
  }

  // ---- The box itself ----

  #allSettings = (): Settings => ({ zone: this.zone, ...this.settings })

  #change(wish: object): Response {
    const wrong = wrongSetting(wish, this.settings)
    if (wrong) return no('bad_request', wrong)
    const { zone, ...rest } = wish as Partial<Settings>
    if (zone) this.zone = { name: zone.name, rule: zone.rule }
    Object.assign(this.settings, rest)
    this.flowers.setNightLevel(this.settings.nightLightLevel)
    this.tell('settings')
    this.tick()
    return yes(this.#allSettings())
  }

  #setClock({ utc, zone }: { utc?: any; zone?: unknown }): Response {
    if (utc !== undefined && !(Number.isInteger(utc) && utc >= earliestTime && utc <= latestTime)) return no('bad_request', 'Invalid time.')
    const set = zone === undefined ? null : this.#change({ zone })
    if (set && !set.ok) return set
    const { timeQuality } = this
    if (timeQuality === 'unknown' && utc !== undefined) this.timeQuality = 'phone'
    return yes({ timeQuality })
  }

  #hotspotNow = () => (this.hotspot === 'off' ? null : { held: this.hotspot === 'held', left: this.hotspot === 'held' ? 900 : null })

  #handover(): Response {
    if (this.hotspot === 'off') return no('not_allowed', "This needs a connection to Clover's own Wi-Fi.")
    const { code, left } = this.phones.handover(this.utc)
    return yes({ code, link: `http://clover.local/#join=${code}`, left })
  }

  #health() {
    const { utc, sensors } = this
    const sensor = sensors === 'all' ? { state: 'ok', errors: 0 } : sensors === 'none' ? { state: 'absent', errors: 0 } : { state: 'faulty', errors: 3 }
    const { used, total } = this.#storage()
    return {
      version: '2.0.0-demo',
      upSeconds: utc - this.#startedAt,
      restartReason: this.#restarts ? 'restart' : 'power on',
      slowestLoopMicros: 4200 + Math.floor(1500 * chance(63, Math.floor(utc / 60))),
      timeQuality: this.timeQuality,
      parts: { pod: sensor, voc: sensor, light: sensor, clock: { state: 'ok', errors: 0 } },
      power: { millivolts: 5040, lightCapPercent: 100 },
      wifi: { address: '192.168.1.50', signalDbm: -55 },
      storage: {
        state: this.state, readOnly: 'no', entries: this.all().length, used, total, badBytes: 0, lostFiles: 0, missing: 0,
        flashUsed: used + 98304, flashTotal: 1507328,
      },
      memory: { free: 143000, freePsram: 7900000 },
    }
  }
}
