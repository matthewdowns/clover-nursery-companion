// The demo's pretend Clover and its invented family, held to the app's own rules and to its core.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { codes, familyAt, homeOf, states, type State } from '../../demo/family.ts'
import { openDemo, type Choices, type Demo } from '../../demo/open.ts'
import { ApiError } from '../../src/core/api.ts'
import { childrenOf, isFeed, isSingle, runningGroup, singleIds, wrongField } from '../../src/core/kinds.ts'
import { personOf } from '../../src/core/shared.ts'
import { civil, posixZone, utcOf } from '../../src/core/time.ts'
import type { Entry } from '../../src/core/types.ts'
import { until } from '../page.ts'

const times = ['00:20', '03:12', '06:10', '07:45', '10:30', '14:32', '18:05', '21:40']
const date = '2026-12-22'

function open(t: TestContext, choices: Choices = {}): Demo {
  const demo = openDemo({ at: `${date}T14:32`, still: true, ...choices })
  demo.home.haste = 100
  t.after(() => demo.close())
  return demo
}
const its = (demo: Demo) => demo.clover.state.value
const refusal = (code: string) => (error: unknown) => error instanceof ApiError && error.code === code
const stillThere = (versions: Entry[]) => [...new Map(versions.map((one) => [one.id, one])).values()].filter((one) => !one.removed)

function eachMoment(check: (state: State, at: number, hour: number, name: string) => void) {
  for (const state of states) {
    const zone = posixZone(homeOf(state).rule)!
    for (const time of times) {
      const [hour, minute] = time.split(':').map(Number) as [number, number]
      check(state, utcOf(zone, 2026, 12, 22, hour * 3600 + minute * 60), hour + minute / 60, `${state} at ${time}`)
    }
  }
}

test('Clover would take every entry the family has, and none lies in the future', () => {
  eachMoment((state, at, _, name) => {
    const { versions } = familyAt(state, at, homeOf(state))
    const latest = state === 'away' ? at - 2700 : at
    for (const one of versions) {
      assert.equal(wrongField(one), null, `${name}: ${JSON.stringify(one)}`)
      assert.ok(isSingle(one.kind) ? one.id === singleIds[one.kind] : one.id > '0000000000010000', `${name}: ${one.id}`)
      assert.ok(Math.max(one.at, one.end ?? 0, one.loggedAt!, one.editedAt ?? 0) <= latest, `${name}: ${one.kind} is still to come`)
      assert.ok(one.rev === 1 ? one.loggedAt! >= one.at : one.editedAt! >= one.loggedAt!, `${name}: ${one.kind} was logged too soon`)
    }
    assert.equal(new Set(versions.map((one) => `${one.id} ${one.rev}`)).size, versions.length, `${name}: an ID was used twice`)
    assert.deepEqual(familyAt(state, at, homeOf(state)).versions, versions)
  })
})

test('the days are believable, whatever the time is', () => {
  eachMoment((state, at, hour, name) => {
    const all = stillThere(familyAt(state, at, homeOf(state)).versions)
    const feeds = all.filter((one) => isFeed(one.kind)).sort((a, b) => a.at - b.at)
    const last = feeds.at(-1)
    const asleep = all.find((one) => one.kind === 'sleep' && one.running)
    if (state === 'feeding') assert.deepEqual([last?.running, at - last!.at], [true, 740], name)
    else if (last) assert.ok(at - (last.end ?? last.at) >= 2400 && at - last.at <= 9000, `${name}: fed ${at - last.at} s ago`)
    if (last && state !== 'feeding' && state !== 'nosleep' && (hour >= 20.5 || hour < 6.5)) assert.ok(asleep, `${name}: awake`)
    if (state === 'asleep') assert.ok(asleep && at - asleep.at >= 600, `${name}: awake`)
    // One at a time for each child, also when nothing runs
    for (const child of [1, 2]) for (const group of ['feed', 'sleep', 'pump']) {
      const mine = all.filter((one) => runningGroup(one.kind) === group && childrenOf(one).includes(child)).sort((a, b) => a.at - b.at)
      mine.forEach((one, i) => assert.ok(!mine[i + 1] || (one.end ?? (one.running ? Infinity : one.at)) <= mine[i + 1]!.at, `${name}: two of ${group} at once`))
    }
  })
})

test('each state has what its name says', () => {
  const at = utcOf(posixZone(homeOf('usual').rule)!, 2026, 12, 22, 14.5 * 3600)
  const of = (state: State) => stillThere(familyAt(state, at, homeOf(state)).versions)
  const count = (state: State, kind: Entry['kind'], hours = 24 * 13) => of(state).filter((one) => one.kind === kind && one.at > at - hours * 3600).length
  const json = (state: State, kind: 'family' | 'child' | 'units') => of(state).flatMap((one) => (one.kind === kind ? [JSON.parse(one.d.json!)] : []))
  for (const state of ['empty', 'waiting'] as const) assert.ok(of(state).every((one) => ['person', 'child', 'family', 'units'].includes(one.kind)), state)
  assert.deepEqual([json('waiting', 'child')[0].born, json('waiting', 'child')[0].due], [null, '2027-01-12'])
  assert.deepEqual(of('new'), [])
  assert.equal(count('nosleep', 'sleep'), 0)
  assert.deepEqual([count('bottle', 'breast'), count('tube', 'breast')], [0, 0])
  assert.ok(count('tube', 'tube') > 80)
  assert.deepEqual([json('see', 'family')[0].feeds, of('see').filter((one) => isFeed(one.kind)).length], ['see', 0])
  assert.deepEqual([json('metric', 'units')[0].volume, homeOf('metric').name], ['ml', 'Europe/London'])
  assert.deepEqual(json('twins', 'child').map((one) => one.mark), ['Green hat', 'Yellow hat'])
  assert.deepEqual(json('siblings', 'child').map((one) => [one.name, one.born]), [['Wren', '2024-06-20'], ['Lark', '2026-12-11']])
  assert.ok(of('siblings').every((one) => !['breast', 'bottle', 'sleep', 'diaper'].includes(one.kind) || one.child?.join() === '2'))
  const busy = of('busy').filter((one) => isFeed(one.kind) && one.at > at - 10 * 86400).length / 10
  assert.ok(busy > 13 && busy < 16, `${busy} feeds a day`)
  const whats = new Set(of('day4').flatMap((one) => (one.kind === 'diaper' ? [one.d.what] : [])))
  assert.deepEqual([...whats].sort(), ['both', 'dirty', 'unknown', 'wet'])
  assert.ok(count('day4', 'growth') >= 2)
  // Two weeks of the usual family have nearly everything that can be logged.
  const kinds = new Set(of('usual').map((one) => one.kind))
  for (const one of [
    'breast', 'bottle', 'pump', 'diaper', 'sleep', 'medicine', 'temperature', 'bath', 'tummy', 'note', 'custom', 'growth', 'letter', 'first',
    'heart', 'pressed', 'month', 'turn', 'visit', 'milk', 'item', 'person', 'child', 'family', 'units', 'howTo', 'contacts', 'display',
  ] as const) assert.ok(kinds.has(one), one)
  assert.deepEqual(new Set(of('usual').filter((one) => one.at > at - 86400).map((one) => one.by)), new Set([1, 2]))
})

test('`now` has every member the document names, and the same moment always answers the same', async (t) => {
  const reading = ['value', 'quality', 'age']
  // In `away` the app has logged one itself, with an ID by chance.
  const plain = (now: object) => JSON.parse(JSON.stringify(now, (name, value) => (name === 'id' ? undefined : value)))
  for (const state of states) {
    await Promise.all(times.map(async (time) => {
      const [demo, again] = [1, 2].map(() => open(t, { state, at: `${date}T${time}` })) as [Demo, Demo]
      await Promise.all([demo.ready, again.ready])
      const name = `${state} at ${time}`
      const joined = state !== 'new' && state !== 'join'
      assert.equal(its(demo).access, joined ? 'joined' : 'notJoined', name)
      if (!joined) {
        await assert.rejects(demo.clover.api.now(), refusal('not_joined'))
        return
      }
      if (state === 'away') await Promise.all([demo.away(false), again.away(false)])
      const now = await demo.clover.api.now()
      assert.deepEqual(plain(await again.clover.api.now()), plain(now), name)
      const parent = state !== 'helper' && state !== 'twinshelper'
      const more = ['lights', ...(parent ? ['entries', 'storage'] : []), ...(state === 'twins' || state === 'twinshelper' ? ['also'] : [])]
      const members = ['seq', 'utc', 'timeQuality', 'zone', 'room', 'running', 'last', 'night', ...more]
      assert.deepEqual(Object.keys(now).sort(), members.sort(), name)
      assert.deepEqual(Object.keys(now.last!), ['feed', 'diaper', 'sleep', ...(parent ? ['pump'] : [])])
      const { stuffy, airedAt, ...readings } = now.room!
      assert.deepEqual([typeof stuffy, typeof airedAt], ['boolean', 'number'])
      assert.deepEqual(Object.keys(readings), ['co2Ppm', 'temperatureC', 'humidityPercent', 'vocIndex', 'noxIndex', 'lux'])
      for (const one of Object.values(readings)) assert.deepEqual([Object.keys(one), one.quality], [reading, state === 'noroom' ? 'missing' : 'good'])
      assert.ok(now.running!.every((one) => !('loggedAt' in one)) && now.running!.length <= 2)
      // Without a light sensor only quiet hours count, and they begin at ten.
      if (time < '06' || (time > '20' && state !== 'old' && state !== 'noroom')) assert.equal(now.night.on, true, name)
      for (const one of [demo, again]) one.close()
    }))
  }
})

test('the app catches up, logs a diaper, hears of what Ash logs, and turns on a flower', async (t) => {
  const demo = open(t)
  await demo.ready
  const { clover, home } = demo
  assert.deepEqual([its(demo).link, its(demo).caughtUp, clover.storage.value], ['live', true, 'kept'])
  assert.ok(clover.entries.value.size > 300)

  const mine = await clover.log({ kind: 'diaper', d: { what: 'wet' } })
  assert.ok(mine.ok)
  await until(() => clover.waiting.value === 0, 'the diaper is saved')
  assert.equal(home.latest(mine.id)!.by, 1)

  const theirs = await demo.ash.log({ kind: 'bottle', d: { ml: 88.7 } })
  assert.deepEqual(clover.entries.value.get(theirs)?.entry.by, 2)
  await demo.ash.change({ op: 'remove', id: theirs, base: 1 })
  await until(() => !clover.entries.value.has(theirs), 'it goes again')

  assert.equal(its(demo).now!.lights!.flowers.left.showing, 0)
  await clover.api.setLights({ flower: 'left', scene: 'steady', offInMinutes: 15 })
  await until(() => its(demo).now!.lights!.flowers.left.showing === 40, 'the flower is on')
  await demo.move(600)
  assert.equal(its(demo).now!.lights!.flowers.left.offInSeconds, 300)
  await demo.move(301)
  assert.equal(its(demo).now!.lights!.flowers.left.scene, 'off')
})

test('at night a flower shows little, and the side in use glows', async (t) => {
  const demo = open(t, { state: 'feeding', at: `${date}T02:55` })
  await demo.ready
  const { lights, night } = its(demo).now!
  const feed = demo.clover.running.value[0]!.entry
  const side = feed.kind === 'breast' ? feed.d.sides![0]!.side : 'left'
  assert.deepEqual([night.why, lights!.flowers[side]!.why], ['dark_room', 'feeding'])
  const bright = await demo.clover.api.setLights({ scene: 'steady', colour: [255, 255, 255, 255], level: 100 })
  assert.equal(bright.limitedBy, 'night')
  assert.ok(bright.flowers.left.showing < 50)
  assert.deepEqual(await demo.clover.api.cue({ colour: [255, 0, 80, 0] }), { shown: false, why: 'dark_room' })
  demo.home.haste = 1 // So it's still there when the next line looks
  assert.deepEqual(await demo.clover.api.cue({ colour: [255, 0, 80, 0], atNight: true, seconds: 1 }), { shown: true })
  assert.equal((await demo.clover.api.lights()).flowers.left.why, 'cue')
  await until(() => its(demo).now!.lights!.flowers.left.why === undefined, 'the cue is over')
})

test('the room changes on demand, and its history leads up to now', async (t) => {
  const demo = open(t)
  await demo.ready
  const { api } = demo.clover
  await demo.reading({ co2Ppm: 1450, temperatureC: { value: null, quality: 'warming', age: null } })
  const { co2Ppm, temperatureC, stuffy } = its(demo).now!.room!
  assert.deepEqual([co2Ppm.value, stuffy, temperatureC.quality], [1450, true, 'warming'])
  await demo.reading(null)
  const { room, utc } = its(demo).now!
  assert.equal(room!.stuffy, false)

  const minutes = await api.roomHistory({})
  assert.deepEqual([minutes.co2Ppm.length, minutes.lux.length, minutes.step, minutes.next], [1440, 1440, 60, null])
  assert.ok(Math.abs(minutes.co2Ppm.at(-1)! - room!.co2Ppm.value!) < 30)
  const weeks = await api.roomHistory({ from: utc! - 14 * 86400, step: 900 })
  assert.ok(weeks.temperatureC[0] === null && weeks.temperatureC.at(-1) !== null)
  assert.ok(Math.max(...weeks.co2Ppm.map((one) => one ?? 0)) < 1200)
  const first = await api.roomHistory({ from: utc! - 3 * 86400 })
  assert.deepEqual([first.co2Ppm.length, first.next], [1500, first.from + 1500 * 60])
  await assert.rejects(api.roomHistory({ step: 61 as never }), refusal('bad_request'))
})

test('it can be out of reach, start again, or fail to save', async (t) => {
  const demo = open(t)
  const { clover, home } = demo
  await demo.ready
  await demo.away(true)
  assert.equal(its(demo).link, 'away')
  await clover.log({ kind: 'diaper', d: { what: 'wet' } })
  assert.equal(clover.waiting.value, 1)
  await demo.away(false)
  await until(() => clover.waiting.value === 0, 'what waited is saved')

  demo.fault('refused')
  await clover.log({ kind: 'note', note: 'Hello' })
  await until(() => clover.held.value.length === 1, 'the note is turned down')
  demo.fault('full')
  await clover.log({ kind: 'bath' })
  await until(() => its(demo).records === 'full', 'it says that Clover is full')
  await clover.sync.poke()
  assert.equal(its(demo).records, 'fine')
  demo.fault('not_saved')
  await clover.log({ kind: 'tummy' })
  await until(() => its(demo).records === 'notSaving', 'it says that nothing is saved')

  assert.deepEqual(await clover.api.restart(), { restarting: true })
  await until(() => !home.reachable, 'Clover restarts')
  await until(() => its(demo).link === 'live' && home.reachable, 'it comes back', 9000)
  assert.equal((await clover.api.health()).restartReason, 'restart')
})

test('a parent looks after the phones, and others can ask to come in', async (t) => {
  const demo = open(t)
  await demo.ready
  const { api } = demo.clover
  const phones = (await api.access()).phones.map((one) => [one.phone, one.role, one.name])
  assert.deepEqual(phones, [[1, 'parent', 'Robin'], [2, 'parent', 'Ash'], [3, 'helper', 'Jo']])
  const { phone, code } = await api.invite({ name: 'Night nurse', person: 3, may: ['diaper', 'lights'] })
  assert.match(code, /^\d{8}$/)
  const invited = (await api.access()).phones.find((one) => one.phone === phone)!
  assert.deepEqual([invited.waiting, invited.may, invited.seen], [true, ['lights', 'diaper'], null])
  assert.match((await api.makeKey({ name: 'Shortcut', may: ['room'] })).key, /^[0-9a-f]{32}$/)
  await api.removePhone(phone)
  await assert.rejects(api.invite({ name: 'Nobody', person: 9, may: [] }), refusal('bad_request'))
  await api.removePhone(2)
  await assert.rejects(api.removePhone(1), refusal('last_parent'))

  await demo.home.ask('Kitchen tablet')
  const { requests } = await api.access()
  assert.deepEqual([requests.length, requests[0]!.name], [1, 'Kitchen tablet'])
  await api.allow(requests[0]!.request, 2)
  await until(() => demo.home.phones.places.some((one) => one.name === 'Kitchen tablet' && one.in), 'it comes in')
})

test('a phone that was removed is out at once, and so is a helper whose time is up', async (t) => {
  const [removed, helper] = [open(t), open(t, { state: 'helper' })]
  await Promise.all([removed.ready, helper.ready])
  const { home } = removed
  assert.ok(home.answer('access/remove', new URLSearchParams(), { phone: 1 }, home.phones.find(2)!).ok)
  await until(() => its(removed).access === 'removed', 'Robin finds out')
  await helper.move(5 * 3600)
  await until(() => its(helper).access === 'ended', 'Jo finds out')
})

test('a phone comes in with a code, or when Ash says so', async (t) => {
  const asking = open(t, { state: 'join' })
  await asking.ready
  const reply = await asking.clover.join({ name: 'New phone' })
  assert.ok(reply.waiting && /^[a-z]+ [a-z]+$/.test(reply.phrase))
  await until(() => asking.home.phones.list(asking.home.utc).requests.length === 0, 'Ash says yes')
  assert.deepEqual(await asking.clover.checkJoin(reply.request, reply.secret), { role: 'parent', person: 1, phone: 4 })
  await until(() => its(asking).caughtUp, 'it catches up')
  assert.ok(asking.clover.entries.value.size > 300)

  const refused = open(t, { state: 'join' })
  refused.home.ashSays = 'no'
  await refused.ready
  const other = await refused.clover.join({ name: 'New phone' })
  await until(() => refused.home.phones.list(refused.home.utc).requests.length === 0, 'Ash says no')
  await assert.rejects(refused.clover.checkJoin(other.waiting ? other.request : 0, other.waiting ? other.secret : ''), refusal('refused'))

  const invited = open(t, { state: 'join' })
  await invited.ready
  await assert.rejects(invited.clover.join({ code: '11111111' }), refusal('wrong_code'))
  assert.deepEqual(await invited.clover.join({ code: codes.helper }), { role: 'helper', person: 3, phone: 3 })
})

test('a new Clover takes its first phone and a family', async (t) => {
  const demo = open(t, { state: 'new', zone: 'Europe/Paris' })
  await demo.ready
  const { clover, home } = demo
  assert.deepEqual([its(demo).claimed, home.zone.rule], [false, 'UTC0'])
  await assert.rejects(clover.join({ name: 'Phone' }), refusal('not_allowed'))
  await clover.join({ code: codes.setup, name: 'Phone' })
  await until(() => its(demo).caughtUp && its(demo).link === 'live', 'it catches up')
  await clover.api.setSettings({ zone: { name: 'Europe/Paris', rule: 'CET-1CEST,M3.5.0,M10.5.0/3' } })
  await until(() => its(demo).zone?.name === 'Europe/Paris', 'the zone is set')
  assert.deepEqual([civil(clover.now(), clover.zone.value).hour, civil(clover.now(), clover.zone.value).minute], [14, 32])
  const person = await clover.log({ kind: 'person', d: { json: '{"name":"Robin"}' } })
  assert.ok(person.ok)
  await until(() => clover.waiting.value === 0, 'Robin is saved')
  assert.equal((home.latest(person.id) as Entry<'person'>).d.number, 1)
})

test("a helper's phone may do what a parent ticked", async (t) => {
  const demo = open(t, { state: 'helper' })
  await demo.ready
  const { clover } = demo
  assert.deepEqual([its(demo).you!.role, its(demo).you!.may], ['helper', ['lights', 'bottle', 'diaper', 'sleep', 'tummy', 'note']])
  await assert.rejects(clover.api.settings(), refusal('not_allowed'))
  const { shared, entries } = await clover.api.shift()
  assert.deepEqual(shared.map((one) => one.kind).sort(), ['child', 'contacts', 'howTo', 'person', 'units'])
  // Its own name, the country for the numbers to call, and the quiet hours. The family's other words stay with the parents.
  assert.equal(personOf(shared.find((one) => one.kind === 'person') as Entry<'person'>).name, 'Jo')
  assert.deepEqual(its(demo).told, { country: 'US', colour: 'terracotta', quietStartMinute: 1320, quietEndMinute: 390 })
  assert.ok(entries.length > 2 && entries.every((one) => one.by === 3))
  assert.ok(its(demo).now!.last!.feed && !('by' in its(demo).now!.last!.feed!))
  const save = async (change: object) => (await clover.api.save([change as never])).results[0]!
  const at = clover.now()
  const own = await save({ op: 'create', entry: { id: 'abcdef0000000001', kind: 'diaper', at, zone: -360, d: { what: 'wet' } } })
  assert.deepEqual([own.result, own.entry!.by, own.entry!.loggedAt], ['saved', 3, at])
  const medicine = await save({ op: 'create', entry: { id: 'abcdef0000000002', kind: 'medicine', at, zone: -360, d: {} } })
  assert.deepEqual([medicine.result, medicine.field], ['refused', 'kind'])
  const theirs = demo.home.all().find((one) => one.kind === 'breast')!
  assert.deepEqual(await save({ op: 'remove', id: theirs.id, base: 1 }), { id: theirs.id, result: 'unknown' })
})

test('older entries come page by page, with their history and a search', async (t) => {
  const demo = open(t, { days: 31 })
  await demo.ready
  const { api } = demo.clover
  const all: Entry[] = []
  for (let before: string | number | undefined; ; ) {
    const page = await api.entries({ limit: 200, ...(before === undefined ? {} : { before }) })
    all.push(...page.entries)
    if (page.next === null) break
    before = page.next
  }
  const there = stillThere(demo.home.versions).length
  assert.deepEqual([all.length, new Set(all.map((one) => one.id)).size], [there, there])
  assert.ok(all.every((one, i) => !i || one.at <= all[i - 1]!.at))
  assert.deepEqual((await api.entries({ text: 'WAS SINGING', kind: 'first' })).entries.map((one) => one.note), ['On the changing table, while Ash was singing.'])
  const changed = all.find((one) => one.kind === 'diaper' && one.rev === 2)!
  const { versions } = await api.history(changed.id)
  assert.deepEqual(versions.map((one) => [one.rev, one.d]), [[1, { ...versions[0]!.d }], [2, { what: 'both', colour: 'yellow' }]])
  await assert.rejects(api.history('abcdef0000000001'), refusal('not_found'))
  const backup = await demo.clover.backup()
  assert.deepEqual([backup.versions, backup.missing], [demo.home.versions.length, 0])
})

test('the box finds networks, joins one, and can be started over', async (t) => {
  const demo = open(t)
  await demo.ready
  const { api } = demo.clover
  assert.deepEqual(await api.networks(), { scanning: true, age: null, networks: [] })
  await until(() => !demo.home.radio.networks().scanning, 'the scan is over')
  const { networks } = await api.networks()
  assert.ok(networks.length > 3 && networks.every((one, i) => !i || one.signal <= networks[i - 1]!.signal))
  assert.equal((await api.joinNetwork({ ssid: 'Blackbird', password: 'wrong password' })).try!.result, 'joining')
  await until(() => demo.home.reachable, 'the try is over')
  assert.deepEqual(await api.wifi(), {
    network: { ssid: 'Oak House', connected: true, signal: -55, address: '192.168.1.50' }, try: { ssid: 'Blackbird', result: 'wrong_password' }, hotspot: null,
  })
  await assert.rejects(api.handover(), refusal('not_allowed'))

  const before = demo.home.storeId
  await demo.clover.askToStartOver()
  assert.deepEqual(await demo.clover.startOver({ name: 'Robin' }), { ok: true })
  await until(() => demo.home.storeId !== before && demo.clover.entries.value.size === 1, 'only Robin is left', 9000)
  assert.deepEqual([its(demo).records, (await api.access()).phones.length], ['fine', 1])
})

test("the address says when it is, by the family's clocks", (t) => {
  const at = (choices: Choices) => open(t, choices).clover.now()
  assert.equal(at({}), Date.UTC(2026, 11, 22, 20, 32) / 1000)
  assert.equal(at({ state: 'metric' }), Date.UTC(2026, 11, 22, 14, 32) / 1000)
  assert.equal(at({ zone: 'Asia/Kathmandu' }), Date.UTC(2026, 11, 22, 8, 47) / 1000)
  assert.equal(at({ zone: 'JST-9' }), Date.UTC(2026, 11, 22, 5, 32) / 1000)
  // Without a time it's as late there as it is here.
  const now = new Date()
  const there = civil(at({ at: undefined, zone: 'JST-9' }), posixZone('JST-9')!)
  const later = there.hour * 60 + there.minute - now.getHours() * 60 - now.getMinutes()
  assert.ok([0, 1].includes((later + 1440) % 1440), `${later} minutes later`)
})

test('the note of a handoff says how much milk is in the fridge, and what it is', () => {
  const said = (state: State) => familyAt(state, Date.parse(`${date}T18:32Z`) / 1000, homeOf(state)).versions.flatMap((one) => (one.kind === 'turn' && /fridge/.test(one.d.text ?? '') ? [one.d.text] : []))
  assert.deepEqual([said('usual')[0], said('metric')[0]], ['3 oz of breast milk in the fridge.', '90 ml of breast milk in the fridge.'])
})
