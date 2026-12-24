// What happens between the screens. Each thing that's asked for is a run of its own. A new one ends the one before, and
// so does a cable that comes out.
import { phoneZoneSetting } from '../../app/src/core/time.ts'
import { Cable } from './cable.ts'
import { Chip, NoAnswer, WrongBoard } from './chip.ts'
import { compareVersions, freshStart, tableOf, update, whatIsOn } from './flash.ts'
import { Damaged, manifest, parts } from './parts.ts'
import { Busy, knownBoard, pickBoard, sleep } from './port.ts'
import { placeOf, unplugged, version, view, written, type Kind, type Network, type Side, type View } from './state.ts'
import { reasons } from './words.ts'

let port: SerialPort | undefined // The one in use. There's none while a restart may take it away.
let cable: Cable | undefined
let chip: Chip | undefined
let silent = false // This board doesn't answer as Clover.

// What this page knows of one Clover, and that one can't say itself
let records: string | undefined // The ID of its records, which tells it from any other
let later = false // Its lights aren't soldered on yet.
let testing: Side | undefined
let swapped = false // It's being tested as the other kind than the one that was picked.
let wrote = false // This page put a version on it, and hasn't heard from that one yet.
let before: any // What the one before went by
function forget() {
  records = testing = before = undefined
  later = swapped = wrote = false
}

// What the board and its loader said, for someone who helps from afar
export const log: string[] = []
const heard = (line: string) => {
  if (log.push(line) > 500) log.shift()
}

let turn = 0
class Over extends Error {}
class Way {
  readonly #turn = ++turn
  get over() { return this.#turn !== turn }
  check() { if (this.over) throw new Over() }
  go(next: View) {
    this.check()
    view.value = next
  }
  async wait(ms: number) {
    await sleep(ms)
    this.check()
  }
  async ask(route: string, body?: object, within?: number) {
    const answer = await cable?.ask(route, body, within)
    this.check()
    return answer
  }
}

async function run(work: (way: Way) => Promise<void>) {
  const way = new Way()
  try {
    await work(way)
  } catch (error) {
    if (way.over) return
    heard(String(error))
    if ((error as Error).name === 'NetworkError') return lost()
    way.go(
      error instanceof Busy ? { at: 'busy' }
        : error instanceof Damaged ? { at: 'files' }
          : error instanceof WrongBoard ? { at: 'wrong', chip: error.chip, megabytes: error.megabytes }
            : { at: 'help', why: error instanceof NoAnswer ? 'silent' : 'stopped' },
    )
  }
}

// Lets go of the board. One that's in its loader starts again.
async function hangUp() {
  const [one, other] = [cable, chip]
  port = cable = chip = undefined
  await one?.close()
  await other?.restart()
}

// ---- Finding it ----

export async function find() {
  const at = await knownBoard(port) ?? await pickBoard()
  if (at) await connect(at)
  else view.value = { at: 'help', why: 'list' }
}

const waitsForIt = () => ['hello', 'list', 'help', 'lost', 'wires'].includes(view.value.at) || unplugged.value

// A board that this page knows from before needs no list.
export async function begin() {
  const at = await knownBoard()
  if (at && waitsForIt()) await connect(at)
}

function lost() {
  void run(async (way) => {
    if (view.value.at === 'home') unplugged.value = true
    else if (view.value.at !== 'wires') way.go({ at: 'lost' })
    await hangUp()
  })
}

navigator.serial?.addEventListener('disconnect', (event) => { if (port && event.target === port) lost() })
navigator.serial?.addEventListener('connect', () => { if (waitsForIt()) void begin() })

const connect = (at: SerialPort) => run(async (way) => {
  way.go({ at: 'looking' })
  unplugged.value = false
  await hangUp()
  port = at
  const page = await manifest()
  version.value = page.version
  cable = await Cable.open(at, heard)
  way.check()
  const hello = await greet(way, 4)
  silent = !hello
  if (hello) return met(way, hello)
  await cable?.close()
  cable = undefined
  chip = await Chip.meet(at, heard)
  way.check()
  way.go({ at: 'found', found: { is: await whatIsOn(chip, (await parts(page)).table) } })
})

interface Hello { state: string; version?: string; storeId?: string | null }

// Clover's hello, once it has read its records. A board that runs something else says nothing.
async function greet(way: Way, tries: number): Promise<Hello | undefined> {
  while (tries > 0) {
    const answer = await way.ask('hello', undefined, 900)
    if (answer?.status === 200 && answer.reply.state !== 'starting') return answer.reply
    if (answer?.reply.error?.code === 'damaged') return { state: 'damaged' }
    if (answer) await way.wait(400)
    else tries--
  }
  return undefined
}

async function met(way: Way, { state, version: has, storeId }: Hello) {
  if (records && storeId && storeId !== records) forget()
  records = storeId ?? records
  const order = has === undefined ? 0 : compareVersions(has, version.value)
  // If it's older than what was just written, that one didn't start, and the bootloader took this one again.
  if (order < 0) return way.go(wrote ? { at: 'back' } : { at: 'found', found: { is: 'clover', version: has! } })
  if (state === 'damaged') return way.go({ at: 'found', found: { is: 'damaged' } })
  if (order > 0) return way.go({ at: 'found', found: { is: 'newer', version: has! } })
  await way.ask('keep', {}) // It has read its records, so it works. Without this, a restart could still bring back the old one.
  wrote = false
  await giveBack(way)
  return onward(way)
}

export const goOn = () => run(onward)
export const leave = () => run(async (way) => {
  await hangUp()
  way.go({ at: 'hello' })
})

// To the first thing that's still open
async function onward(way: Way) {
  const device = (await way.ask('device'))?.reply
  if (!device) throw new NoAnswer('Clover stopped responding')
  if (testing) return way.go({ at: 'flower', side: testing, swapped })
  if (!device.lightsKnown && !later) return way.go({ at: 'kinds' })
  // After a start, it takes a moment to join.
  for (let tries = 0; tries < 20; tries++) {
    const wifi = (await way.ask('wifi'))?.reply
    if (wifi?.network?.connected) return way.go({ at: 'home' })
    if (wifi && !wifi.network) return way.go({ at: 'networks' })
    if (wifi && tries === 19) return way.go({ at: 'networks', missed: wifi.network.ssid })
    if (wifi) way.go({ at: 'joining', ssid: wifi.network.ssid })
    await way.wait(1000)
  }
  throw new NoAnswer('Clover stopped responding')
}

// ---- Putting Clover on it ----

// `new` is for a board that has nothing of Clover's, and `fresh` for one whose family wants it gone.
export const install = (mode: 'new' | 'update' | 'fresh') => run(async (way) => {
  const at = port!
  written.value = { part: 0, left: 60 }
  way.go({ at: 'writing', update: mode === 'update' })
  if (mode !== 'update') forget()
  const page = await manifest()
  const all = await parts(page)
  before = mode === 'update' ? (await way.ask('device'))?.reply : undefined
  if (!chip) {
    await cable?.close()
    cable = undefined
    chip = await Chip.meet(at, heard)
    way.check()
  }
  // Looked at again right before anything is written. A Clover whose things this page can't find is never taken for a new board.
  const is = await whatIsOn(chip, all.table)
  if (mode !== 'fresh' && is !== (mode === 'new' ? 'new' : 'clover')) return way.go({ at: 'found', found: { is: is === 'new' ? 'moved' : is } })
  const { at: from, size } = tableOf(all.table).otadata!
  const plan = mode === 'update' ? update(all, await chip.read(from, size), silent) : freshStart(all)
  const began = Date.now()
  await chip.follow(plan, (part) => {
    if (!way.over) written.value = { part, left: (Date.now() - began) / 1000 * (1 - part) / part }
  })
  way.check()
  wrote = true
  silent = false
  await hangUp()
  await met(way, await wake(way))
})

// After a restart the port may stay, or leave and come back as another one.
async function wake(way: Way) {
  const place = placeOf(view.value)
  way.go({ at: 'waking', replug: false, place })
  let last = cable?.port
  for (const began = Date.now(); ;) {
    await way.wait(400)
    const at = await knownBoard(last)
    if (cable && (cable.port !== at || !at.readable)) await hangUp()
    if (at && !cable) cable = await Cable.open(at, heard).catch(() => undefined)
    const hello = cable && await greet(way, 1)
    if (hello) {
      port = at
      return hello
    }
    last = at ?? last
    if (Date.now() - began > 90_000) throw new NoAnswer('Clover didn’t start')
    if (Date.now() - began > 12_000) way.go({ at: 'waking', replug: true, place })
  }
}

async function restart(way: Way) {
  port = undefined
  way.go({ at: 'waking', replug: false, place: placeOf(view.value) })
  await way.ask('restart', {})
  await way.wait(1200) // Its answer leaves half a second before it goes.
  await wake(way)
}

// What a version had built in, the next one has to be told: a family's own build may be followed by the one for everyone.
async function giveBack(way: Way) {
  const now = before && (await way.ask('device'))?.reply
  if (!now) return
  let restarts = false
  for (const part of ['lights', 'room', 'time', 'network']) {
    const apart = Object.entries(before[part]).filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(now[part][name]))
    if (apart.length) restarts = (await way.ask('device', { [part]: Object.fromEntries(apart) }))?.reply.restart || restarts
  }
  before = undefined
  if (restarts) await restart(way)
}

// ---- Lights ----

// As in docs/v2/wiring.md: two flowers of 7 LEDs, with or without a white one in each
const jewels = { plates: [1, 6, 1, 6], milliampsPerChannel: 18, capMilliamps: 150 }
const lights = { white: { ...jewels, byteOrder: 'GRBW' }, colors: { ...jewels, byteOrder: 'GRB' }, none: { plates: [] } }

let picked: Kind | undefined
const tell = (kind: Kind, other: boolean) => run(async (way) => {
  const answer = await way.ask('device', { lights: lights[kind] })
  if (answer?.status !== 200) throw new Error('The light settings weren’t saved')
  picked = kind
  testing = kind === 'none' ? undefined : 'left'
  swapped = other
  if (answer.reply.restart) await restart(way)
  await onward(way)
})
export const tellLights = (kind: Kind) => tell(kind, false)
// They light up, but not as they were told. So they're the other kind, or if they were that already, it's the wires.
export async function otherLights(side: Side) {
  if (swapped) view.value = { at: 'wires', side }
  else await tell(picked === 'colors' ? 'white' : 'colors', true)
}
export const pickLights = () => { view.value = { at: 'kinds' } }

export const lightsLater = () => {
  later = true
  return goOn()
}
export const seen = (side: Side | undefined) => {
  testing = side === 'left' ? 'right' : undefined
  return goOn()
}

// Keeps a flower lit while someone looks at it. The answer ends it.
export function lit(flower: Side) {
  let on = true
  const cue = async (colour: number[], level: number, seconds: number) => cable?.ask('lights/cue', { flower, colour, level, seconds, atNight: true }).catch(() => {})
  void (async () => {
    for (; on; await sleep(4000)) await cue([255, 120, 0, 0], 60, 8)
  })()
  return () => {
    on = false
    void cue([0, 0, 0, 0], 10, 1)
  }
}

// ---- Wi-Fi ----

export const pickNetwork = () => { view.value = { at: 'networks' } }
export const pick = (network: Network | null) => { view.value = { at: 'password', network } }

export const join = (network: Network | null, ssid: string, password: string) => run(async (way) => {
  const again = (problem: string) => way.go({ at: 'password', network, problem })
  way.go({ at: 'joining', ssid })
  const zone = phoneZoneSetting()
  if (zone) await way.ask('device', { time: { timezone: zone.rule } }) // Not worth stopping for: the app puts it right later.
  const answer = await way.ask('wifi', { ...(network?.bytes ? { bytes: network.bytes } : { ssid }), ...(password && { password }) }, 5000)
  if (answer?.status !== 200) return again(answer?.reply.error?.say ?? reasons.silent)
  for (;;) {
    await way.wait(1000)
    const now = (await way.ask('wifi'))?.reply
    const result: string | undefined = now?.try?.result
    if (now?.network?.connected && result !== 'joining') return way.go({ at: 'home' })
    if (result && result !== 'joining' && result !== 'joined') return again(reasons[result as keyof typeof reasons]?.replace('{it}', ssid) ?? reasons.silent)
  }
})

// ---- For a screen that asks by itself ----

export const askOnce = async (route: string) => cable?.ask(route).catch(() => undefined)
export async function ask(route: string) {
  const answer = await askOnce(route)
  return answer?.status === 200 ? answer.reply : undefined
}
