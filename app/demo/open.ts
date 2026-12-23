// Puts the pretend Clover, its family and the app's own core together, with nothing kept on the visitor's phone.
import { Api } from '../src/core/api.ts'
import { MemoryDb } from '../src/core/db.ts'
import { creation, makeCreated } from '../src/core/model.ts'
import { Clover } from '../src/core/store.ts'
import { civil, phoneZone, phoneZoneSetting, posixZone, ruleFor, utcOf, zoneMinutes, type Zone } from '../src/core/time.ts'
import type { Change, ChangeResult, NewEntry, ZoneSetting } from '../src/core/types.ts'
import { DemoClover, type Mishap, type Readings } from './clover.ts'
import { idFrom } from './chance.ts'
import { Album, hang } from './photos.ts'
import { beforeAway, codes, familyAt, homeOf, states, type State } from './family.ts'

export interface Choices {
  state?: string
  at?: string // 2026-12-22T03:12, or only 03:12. By the family's clocks.
  zone?: string // A name such as Europe/Paris, or a POSIX rule
  still?: boolean // The clock stands still, except for `move`.
  days?: number // How many days the family has logged. 14 if it's left out.
}

export interface Demo {
  state: State
  clover: Clover
  home: DemoClover
  opened: Promise<void> // Once there's something to show
  ready: Promise<void> // Once the app has heard everything from Clover
  move(seconds: number): Promise<void> // The clock jumps, and whatever was due happens.
  away(on: boolean): Promise<void> // Whether this phone can reach Clover
  ash: {
    log(wish: NewEntry): Promise<string> // The other parent logs something, on their own phone.
    change(change: Change): Promise<ChangeResult>
  }
  reading(readings: Readings | null): Promise<void> // Changes the room. Null gives it back.
  fault(what: Mishap, times?: number): void // What becomes of the next saves
  close(): void
}

function zoneNamed(name: string, year: number): ZoneSetting | null {
  if (posixZone(name)) return { name, rule: name }
  try {
    const clock = new Intl.DateTimeFormat('en-GB', {
      timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    })
    const offsetAt = (utc: number) => {
      const part = Object.fromEntries(clock.formatToParts(utc * 1000).map((one) => [one.type, Number(one.value)]))
      return Date.UTC(part.year!, part.month! - 1, part.day!, part.hour!, part.minute!, part.second!) / 1000 - utc
    }
    const rule = ruleFor({ offsetAt }, year)
    return rule ? { name, rule } : null
  } catch {
    return null // There's no such zone.
  }
}

// In milliseconds. Without a time, it's as late there as it is on this phone.
function startOf(at: string | undefined, zone: Zone): number {
  const now = Date.now()
  const here = civil(Math.floor(now / 1000), phoneZone)
  const [, year, month, day, hour, minute, second] = /^(?:(\d{4})-(\d\d)-(\d\d)[T ])?(\d\d?):(\d\d)(?::(\d\d))?$/.exec(at ?? '') ?? []
  if (hour === undefined && at) console.warn(`There's no such time: ${at}`)
  const seconds = hour === undefined ? here.hour * 3600 + here.minute * 60 + here.second : Number(hour) * 3600 + Number(minute) * 60 + Number(second ?? 0)
  const utc = utcOf(zone, Number(year ?? here.year), Number(month ?? here.month), Number(day ?? here.day), seconds)
  return utc * 1000 + (hour === undefined ? now % 1000 : 0)
}

async function until(done: () => boolean, ms = 4000) {
  for (const end = Date.now() + ms; !done() && Date.now() < end; ) await new Promise((go) => setTimeout(go, 10))
}

export function openDemo(choices: Choices = {}): Demo {
  const state = states.find((one) => one === (choices.state || 'usual')) ?? 'usual'
  if (choices.state && state !== choices.state) console.warn(`There's no such state: ${choices.state}`)
  const wanted = choices.zone ? zoneNamed(choices.zone, new Date().getFullYear()) : null
  if (choices.zone && !wanted) console.warn(`There's no such zone: ${choices.zone}`)
  // A new Clover has no zone. It gets this phone's, once somebody sets it up.
  const setting = wanted ?? (state === 'new' ? phoneZoneSetting() : null) ?? homeOf(state)
  const opensAt = startOf(choices.at, posixZone(setting.rule)!)

  let moved = state === 'away' ? -beforeAway * 1000 : 0
  const loadedAt = Date.now()
  const now = () => opensAt + moved + (choices.still ? 0 : Date.now() - loadedAt)
  const utc = () => Math.floor(now() / 1000)

  const family = familyAt(state, Math.floor(opensAt / 1000), setting, choices.days)
  const home = new DemoClover(utc)
  home.storeId = idFrom(70)
  home.versions = family.versions
  home.zone = state === 'new' ? { name: '', rule: 'UTC0' } : setting
  home.warmth = family.warmth
  home.since = family.began
  home.phones.add(...family.places)
  Object.assign(home.settings, family.settings)
  if (state === 'new') home.phones.setupCode = codes.setup
  if (state === 'join') home.ashSays = 'yes'
  if (state === 'old') home.sensors = 'old'
  if (state === 'noroom') home.sensors = 'none'
  if (state === 'full') Object.assign(home, { room: 0, usedBytes: 1400000 - 220 * home.versions.length })

  const { you } = family
  const album = new Album()
  const clover = new Clover({
    api: new Api({ fetch: home.phone(you) }),
    db: Object.assign(new MemoryDb(), { lasting: true }), // Or the app would say that nothing is kept.
    photos: album,
    tabs: () => ({ tab: idFrom(71), tell() {}, close() {} }),
    openStream: home.live(you),
    now,
  })
  const its = () => clover.state.value
  const hears = async (event: 'room' | 'change', done: () => boolean) => {
    home.tell(event)
    if (home.reachable && its().access === 'joined') await until(done, 2000)
  }

  const caughtUp = () => its().access === 'notJoined' || (its().caughtUp && its().link === 'live' && its().now !== null)
  const cut = async (on: boolean) => {
    home.away = on
    if (on) home.dropStreams()
    await clover.sync.poke('hello')
    await until(() => (on ? its().link === 'away' : its().link === 'live'))
  }

  const opened = (async () => {
    home.run()
    await clover.open()
    hang(album, family).catch(() => {}) // Whoever leaves the page meanwhile doesn't need the photos.
    if (state !== 'away') return
    await until(caughtUp)
    moved += beforeAway * 1000
    await cut(true)
    await clover.log({ kind: 'diaper', at: utc() - 240, d: { what: 'wet' } })
  })()
  const ready = opened.then(async () => {
    if (state === 'away') return
    await until(caughtUp)
    if (state !== 'full') return
    await clover.log({ kind: 'diaper', d: { what: 'wet' } })
    await until(() => its().records === 'full')
  })

  const change = async (wish: Change): Promise<ChangeResult> => {
    const phone = home.phones.places.find((one) => one.person === 2 && one.in)
    if (!phone) throw new Error("Ash isn't in.")
    home.tick()
    const reply = await home.answer('changes', new URLSearchParams(), { changes: [wish] }, phone).json()
    const [result] = (reply.results ?? []) as ChangeResult[]
    if (result?.result !== 'saved') throw new Error(`Clover didn't save it: ${JSON.stringify(result ?? reply.error)}`)
    await hears('change', () => (clover.entries.value.get(result.id!)?.entry.rev ?? 0) >= result.entry!.rev || result.entry!.removed === true)
    return result
  }

  return {
    state, clover, home, opened, ready,
    async move(seconds) {
      moved += seconds * 1000
      home.tick()
      await hears('room', () => (its().now?.utc ?? 0) >= home.utc)
    },
    away: cut,
    ash: {
      change,
      async log(wish) {
        const time = wish.at ?? utc()
        const zone = zoneMinutes(posixZone(home.zone.rule)!, time)
        const { id } = await change({ op: 'create', entry: creation(makeCreated(idFrom(72, utc(), home.versions.length), wish, time, zone, utc())) })
        return id!
      },
    },
    async reading(readings) {
      home.readings = readings ? { ...home.readings, ...readings } : {}
      home.tick()
      const before = its().now
      await hears('room', () => its().now !== before)
    },
    fault(what, times = 1) {
      for (let i = 0; i < times; i++) home.mishaps.push(what)
    },
    close() {
      clover.close()
      home.close()
    },
  }
}
