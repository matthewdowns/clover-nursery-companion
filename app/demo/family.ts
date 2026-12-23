// An invented family: Robin and Ash, their baby Wren, and Jo, who helps on Saturdays. Some have Lark as well. Everything they've logged follows
// from the time the page is opened at, so the same minute always shows the same family.
import { isFeed, kinds, singleIds, type SingleKind } from '../src/core/kinds.ts'
import { civil, posixZone, utcOf, zoneMinutes } from '../src/core/time.ts'
import type { Details, Entry, Kind, Settings, ZoneSetting } from '../src/core/types.ts'
import { chance, idFrom } from './chance.ts'
import { daysOf, settled, shifted, type Care, type Habits, type Moment } from './days.ts'
import type { Place } from './phones.ts'
import { morningAiring } from './room.ts'

export const states = [
  'usual', 'feeding', 'asleep', 'empty', 'waiting', 'day4', 'busy', 'nosleep', 'bottle', 'tube', 'see', 'metric', 'away', 'old',
  'noroom', 'new', 'join', 'helper', 'twins', 'twinshelper', 'siblings', 'full',
] as const
export type State = (typeof states)[number]

export interface Family {
  versions: Entry[] // As Clover keeps them, in the order they were saved
  places: Place[] // The phones it knows
  you: Place // This phone. It may not be one of them.
  settings: Partial<Settings>
  began: number // When Clover was set up
  warmth: number // How warm they keep the room, in °C
}

export const codes = { setup: '36206126', helper: '52901846' } // In `new`, and Jo's in `join`

const chicago: ZoneSetting = { name: 'America/Chicago', rule: 'CST6CDT,M3.2.0,M11.1.0' }
const london: ZoneSetting = { name: 'Europe/London', rule: 'GMT0BST,M3.5.0/1,M10.5.0' }
export const homeOf = (state: State) => (state === 'metric' ? london : chicago)

const robin: Place = { phone: 1, person: 1, role: 'parent', in: true, name: "Robin's phone", seen: null }
const ash: Place = { phone: 2, person: 2, role: 'parent', in: true, name: "Ash's phone", seen: null }
const jo: Place = {
  phone: 3, person: 3, role: 'helper', in: true, name: "Jo's phone", may: ['lights', 'bottle', 'diaper', 'sleep', 'tummy'], ends: null, seen: null,
}

// ---- When the page can be opened ----

const isNight = ({ hours }: Moment) => hours >= 20.5 || hours < 6.5
const isDay = ({ hours }: Moment) => hours >= 7 && hours < 19.5
const fedAWhileAgo = ({ fed, done }: Moment, least = 40) => done >= least * 60 && fed <= 150 * 60
const usual = (one: Moment) => fedAWhileAgo(one) && (isNight(one) ? one.slept !== null : !isDay(one) || one.slept === null)
const anyDay = (one: Moment) => fedAWhileAgo(one) && (!isNight(one) || one.slept !== null)
const fits: Partial<Record<State, (one: Moment) => boolean>> = {
  asleep: (one) => fedAWhileAgo(one) && one.slept !== null && one.slept >= 600,
  day4: anyDay,
  busy: anyDay,
  // This phone knows nothing of the last 45 minutes.
  away: (one) => usual(one) && fedAWhileAgo(one, 50) && (!isNight(one) || one.slept! > beforeAway),
}
export const beforeAway = 45 * 60 // How long this phone has been away, in seconds
const intoFeed = 12 * 60 + 20

// The two photos on this phone, see `photos.ts`
export const photos = { morning: `${idFrom(81)}-900x675`, snow: `${idFrom(82)}-900x675` }

export function familyAt(state: State, at: number, zoneSetting: ZoneSetting, days = 14): Family {
  const zone = posixZone(zoneSetting.rule)!
  const { year, month, day } = civil(at, zone)
  const on = (daysAgo: number, hours: number) => utcOf(zone, year, month, day - daysAgo, Math.round(hours * 3600))
  const dateOf = (daysAgo: number) => new Date(Date.UTC(year, month - 1, day - daysAgo)).toISOString().slice(0, 10)

  const metric = state === 'metric'
  const twins = state === 'twins' || state === 'twinshelper'
  const siblings = state === 'siblings' // Lark is new, and Wren was two in June.
  const age = state === 'waiting' ? -21 : state === 'day4' ? 4 : siblings ? 11 : 78
  const born = state === 'day4' ? on(4, 14.6) : on(age, 4.2)
  const isLong = !['empty', 'waiting', 'day4', 'see', 'new', 'siblings'].includes(state)
  const began = isLong ? on(days - 1, 7.5) : state === 'day4' ? born + 2400 : siblings ? on(age - 1, 11.2) : state === 'see' ? at - 5 * 3600 : state === 'waiting' ? on(2, 19) : at - 600
  const until = state === 'away' ? at - beforeAway : at
  const versions: Entry[] = []

  const keep = <K extends Kind>(kind: K, time: number, by: number, d: Details[K], more: Partial<Entry> & { id?: string } = {}): Entry => {
    const loggedAt = Math.min(until, (more.end ?? time) + 5 + Math.floor(40 * chance(20, time)))
    const entry = {
      id: idFrom(21, Object.keys(kinds).indexOf(kind), time, more.child?.[0] ?? 1), kind, at: time, zone: zoneMinutes(zone, time),
      loggedAt, source: 'app', by, phone: by, timeQuality: 'synced', rev: 1, ...more, d,
    } as Entry
    versions.push(entry)
    return entry
  }
  const change = (entry: Entry, by: number, when: number, set: Partial<Entry>) => {
    if (when <= until) versions.push({ ...entry, ...set, rev: entry.rev + 1, editedAt: when, editedBy: by, editedPhone: by } as Entry)
  }
  // Older things were typed in on the first day.
  const firstDay = (kind: Kind, time: number, d: object, more: Partial<Entry> = {}) =>
    time < began ? keep(kind, time, 1, d, { loggedAt: began + 300 + 20 * versions.length, ...more }) : keep(kind, time, 1, d, more)

  // ---- What every screen needs ----

  const settle = <K extends SingleKind | 'person' | 'child'>(kind: K, members: object, id: string, number?: number) =>
    keep(kind, began + versions.length, 1, { json: JSON.stringify(members), ...(number ? { number } : {}) } as Details[K], { id, loggedAt: began + versions.length })
  const share = (kind: SingleKind, members: object) => settle(kind, members, singleIds[kind])
  if (state !== 'new') {
    settle('person', { name: 'Robin', colour: 'marigold', shape: 'round' }, idFrom(22, 1), 1)
    settle('person', { name: 'Ash', colour: 'peony', shape: 'pointed' }, idFrom(22, 2), 2)
    if (isLong) settle('person', { name: 'Jo', colour: 'iris', shape: 'round' }, idFrom(22, 3), 3)
    const due = state === 'waiting' ? dateOf(-21) : state === 'tube' ? dateOf(age - 35) : undefined
    const birth = state === 'waiting' ? { born: null } : { born: dateOf(age), bornAt: state === 'day4' ? 876 : 252 }
    settle('child', { name: 'Wren', ...(siblings ? { born: dateOf(915) } : birth), ...(due ? { due } : {}), ...(twins ? { mark: 'Green hat' } : {}) }, idFrom(23, 1), 1)
    if (twins || siblings) settle('child', { name: 'Lark', ...birth, bornAt: 266, ...(twins ? { mark: 'Yellow hat' } : {}) }, idFrom(23, 2), 2)
    const feeds = state === 'bottle' || state === 'tube' || state === 'see' ? state : 'both'
    const care = { feeds, country: metric ? 'GB' : 'US', room: metric ? [16, 20] : [20, 22.2], ...(state === 'noroom' ? { flowers: false } : {}) }
    share('family', { dayStart: 360, ...care, ...(isLong ? { dedication: `For ${twins ? 'Wren and Lark' : 'Wren'}, from the two at the window.` } : {}) })
    share('units', metric ? { volume: 'ml', temperature: 'C', weight: 'kg', length: 'cm' } : { volume: 'oz', temperature: 'F', weight: 'lb', length: 'in' })
    if (state !== 'empty' && state !== 'waiting') share('display', { off: state === 'tube' ? ['solids'] : ['solids', 'tube'] })
  }
  if (isLong) {
    share('howTo', { cards: howTo(metric) })
    share('contacts', contacts(metric))
  }

  // ---- Days and nights ----

  const habits: Habits = {
    feeds: state === 'bottle' || state === 'tube' ? state : 'both',
    pace: state === 'day4' || siblings ? 'newborn' : state === 'busy' ? 'busy' : 'usual',
    twins, metric, born,
    isJoHere: (utc) => {
      const { weekday, hour } = civil(utc, zone)
      return isLong && (state === 'helper' || state === 'twinshelper' ? utc > at - 5 * 3600 : weekday === 6 && hour >= 9 && hour < 13)
    },
  }
  const walk = isLong ? firstDay('item', began + 200, { name: 'Walk', timed: true }) : null
  const planned = state === 'empty' || state === 'waiting' || state === 'new' ? [] : daysOf(zone, began, at + 86400, habits)
  const lived = state === 'feeding' ? midFeed(planned, at) : settled(planned, at, zone, fits[state] ?? usual)
  for (const { kind, from, to, by, d, child, assumed } of lived) {
    const left = (state === 'nosleep' && kind === 'sleep') || (state === 'see' && (isFeed(kind) || kind === 'pump')) || (kind === 'custom' && !walk)
    if (left || from > until || from < began) continue
    const more = { ...(siblings ? { child: [2] } : child ? { child } : {}), ...(assumed ? { assumed } : {}) }
    if (to === undefined || to <= until) {
      const entry = keep(kind, from, by, (kind === 'custom' ? { what: walk!.id } : d) as Details[typeof kind], { ...more, ...(to === undefined ? {} : { end: to }) })
      if (kind === 'pump') stash(entry)
    } else if (kind === 'sleep' || (state === 'feeding' && kind === 'breast')) {
      // It still goes on, on the side they started with.
      const open = d.sides ? { sides: [{ side: d.sides[0]!.side, at: from }] } : d
      keep(kind, from, by, open as Details[typeof kind], { ...more, running: true, loggedAt: Math.min(until, from + 4) })
    }
  }
  if (state === 'busy') keep('pump', at - 720, 1, {}, { running: true, loggedAt: at - 716 })
  function stash(pump: Entry) {
    const { leftMl = 0, rightMl = 0 } = pump.d as Details['pump']
    const time = pump.end! + 240
    if (time > until) return
    const old = at - time
    const frozen = chance(24, time) < 0.35
    const keepsFor = frozen ? 180 * 86400 : 4 * 86400
    const milk = keep('milk', time, 1, {
      ml: Math.round((leftMl + rightMl) * 10) / 10, where: frozen ? 'freezer' : 'fridge', state: 'ready', from: pump.id, until: time + keepsFor,
    })
    if (!frozen && old > 2 * 86400) change(milk, 2, time + 86400 + 7200, { d: { ...milk.d, state: 'used' } } as Partial<Entry>)
  }

  // ---- Weights, visits, and what they want to keep ----

  const grams = (ounces: number) => {
    const weighed = state === 'tube' ? Math.round(ounces * 0.68) : ounces
    return metric ? 10 * Math.round(weighed * 2.8349523125) : Math.round(weighed * 28.349523125)
  }
  const mm = (inches: number) => (metric ? 5 * Math.round(inches * 5.08) : Math.round(inches * 25.4))
  const birthDay = { grams: grams(118), lengthMm: mm(19.5), headMm: mm(13.5), where: 'visit' }
  if (state === 'day4') {
    firstDay('growth', born + 2700, birthDay)
    firstDay('growth', on(1, 10.2), { grams: grams(110), where: 'visit' })
    keep('note', on(1, 10.4), 1, { question: true }, { note: 'How often should we wake them to feed at night?' })
    keep('first', on(2, 17.25), 2, { title: 'First time home' }, { note: 'It rained the whole way, and they slept through all of it.' })
  }
  if (siblings) {
    const [wrens, larks] = [{ child: [1] }, { child: [2] }]
    firstDay('growth', on(184, 10.3), { grams: grams(452), lengthMm: mm(34.5), where: 'visit' }, wrens)
    firstDay('growth', born + 2700, birthDay, larks)
    keep('growth', on(7, 10.4), 1, { grams: grams(111), where: 'visit' }, larks)
    keep('growth', on(1, 9.8), 1, { grams: grams(119), where: 'visit' }, larks)
    keep('first', on(9, 16.4), 2, { title: 'Met Lark' }, { ...wrens, note: 'Looked for a long while, and then went to fetch the good spoon.' })
    keep('temperature', on(5, 18.3), 1, { value: 99.3, unit: 'F', how: 'ear' }, wrens)
    keep('bath', on(1, 18.6), 2, {}, { ...wrens, end: on(1, 18.9) })
  }
  if (!isLong) return done()

  const visit = firstDay('visit', on(age - 60, 10.5), {
    said: 'Growing well. Keep going with the vitamin D, and a little tummy time every day. The next shots are at four months.',
    next: on(age - 122, 10.5), with: 'Our doctor',
  })
  const weights: [daysOld: number, ounces: number, more: object][] = [
    [0, 118, birthDay], [4, 111, { where: 'visit' }], [14, 121, { where: 'visit' }], [28, 138, { where: 'visit' }],
    [60, 173, { where: 'visit', lengthMm: mm(22.5), headMm: mm(15.1), percentile: '38th', visit: visit.id }], [74, 187, { where: 'home' }],
  ]
  for (const child of twins ? [[1], [2]] : [undefined]) {
    for (const [daysOld, ounces, more] of weights) {
      const time = daysOld ? on(age - daysOld, daysOld === 60 ? 10.75 : 8.4) : born + 2700
      firstDay('growth', time, { ...more, grams: grams(ounces - (child?.[0] === 2 ? 7 : 0)) }, child ? { child } : {})
    }
  }
  const smile = firstDay('first', on(age - 43, 15.6), { title: 'First smile' }, { note: 'At the window, while Ash was singing off key.' })
  if (!twins) {
    firstDay('photo', smile.at, { on: smile.id, file: photos.morning })
    keep('photo', on(1, 10.4), 2, { text: 'Snow on the sill, and a very wide stare', file: photos.snow })
  }
  keep('first', on(3, 11.2), 2, { title: 'Found their own hands' }, { note: 'Both of them, and very surprised about it.' })
  keep('temperature', on(5, 18.3), 1, metric ? { value: 36.8, unit: 'C', how: 'underarm' } : { value: 98.4, unit: 'F', how: 'underarm' })
  keep('note', on(9, 9.8), 2, { pinned: true }, { note: 'Spare clothes are in the second drawer now.' })
  keep('note', on(6, 13.4), 1, { question: true }, { note: 'When do we move up a bottle size?' })
  keep('note', on(2, 20.6), 1, { question: true }, { note: 'Is it fine that some naps are only 40 minutes?' })
  keep('note', on(4, 12.1), 1, {}, { note: 'Sneezed three times in a row and then looked at me as if I had done it.' })
  keep('letter', on(10, 21.2), 1, {
    text: 'Dear Wren, today you held on to my finger for the whole of breakfast. I ate toast with one hand and didn’t mind at all. I hope you’re reading this with jam on your chin. Love, Robin',
    to: 'Wren', opens: on(age - 365, 8),
  })
  const letter = keep('letter', on(7, 14.5), 2, {
    text: 'You got up so quietly this morning that I only noticed when the kettle clicked. Thank you. I’ve got the next one. Ash', to: 'Robin', opens: on(7, 22),
  })
  change(letter, 1, on(6, 2.9), { d: { ...letter.d, openedAt: on(6, 2.9) } } as Partial<Entry>)
  keep('heart', on(3, 14.2), 1, {})
  const night = versions.findLast((one) => one.kind === 'breast' && one.at < on(1, 6) && one.at > on(1, 1))
  keep('heart', on(1, 12.6), 2, { ...(night ? { on: night.id } : {}), text: 'For the three o’clock one.' })
  keep('pressed', on(4, 16), 2, { text: 'Sun in the kitchen, and nobody in a hurry.' })
  const lastMonth = new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7)
  keep('month', on(8, 19.7), 1, { month: lastMonth, text: 'The month of the first smile.' })
  for (const nightsAgo of [4, 1]) {
    const turn = keep('turn', on(nightsAgo, 23.9), 2, { text: nightsAgo === 1 ? 'Bottle’s in the fridge door.' : 'They only want the little boat song.' })
    change(turn, 1, on(nightsAgo - 1, 2.8), { d: { ...turn.d, takenAt: on(nightsAgo - 1, 2.8), takenBy: 1 } } as Partial<Entry>)
  }

  // One that was put right, and one that was a mistake
  const wet = versions.findLast((one) => one.kind === 'diaper' && one.d.what === 'wet' && one.at < at - 14 * 3600)
  if (wet) change(wet, 3 - Math.min(2, wet.by!), wet.loggedAt! + 260, { d: { what: 'both', colour: 'yellow' } } as Partial<Entry>)
  const twice = keep('diaper', on(2, 15.4), 2, { what: 'wet' })
  change(twice, 2, twice.loggedAt! + 40, { removed: true, removedAt: twice.loggedAt! + 40 })
  return done()

  function done(): Family {
    const saved = (one: Entry) => one.editedAt ?? one.loggedAt!
    const known = versions.filter((one) => one.at <= until).sort((a, b) => saved(a) - saved(b) || a.rev - b.rev)
    return {
      versions: known,
      ...whoIsIn(state, at),
      began,
      warmth: metric ? 18.6 : 21.6,
      settings: state === 'new' ? {} : { quietStartMinute: 1320, quietEndMinute: 390, feedingGlow: 'on', airedAt: morningAiring(zone, at) },
    }
  }
}

// The nearest first feed of a time awake, twelve minutes in
function midFeed(planned: Care[], at: number): Care[] {
  const first = planned.filter((one, i) => one.kind === 'breast' && planned.slice(0, i).findLast((old) => old.kind === 'sleep' || isFeed(old.kind))?.kind === 'sleep')
  const shifts = first.map((one) => one.from + intoFeed - at)
  const shift = shifts.reduce((best, one) => (Math.abs(one) < Math.abs(best) ? one : best), Infinity)
  const all = shifted(planned, at, shift)
  const running = all.findLast((one) => one.kind === 'breast' && one.from <= at)!
  return all.map((one) => (one === running ? { ...one, to: at + 600 } : one))
}

// The phones that are in, and which of them this one is
function whoIsIn(state: State, at: number): Pick<Family, 'places' | 'you'> {
  const theirs: Place = { ...ash, seen: at - 260 }
  const stranger: Place = { phone: 0, person: 0, role: 'parent', in: false, name: '', seen: null }
  switch (state) {
    case 'new': return { places: [], you: stranger }
    case 'join': return { places: [theirs, { ...jo, in: false, code: { digits: codes.helper, until: at + 5 * 86400 } }], you: stranger }
    case 'helper':
    case 'twinshelper': {
      const you: Place = { ...jo, ends: (Math.floor(at / 3600) + 4) * 3600 }
      return { places: [{ ...robin, seen: at - 1500 }, theirs, you], you }
    }
    default: {
      const you = { ...robin }
      return { places: ['empty', 'waiting', 'day4', 'see', 'siblings'].includes(state) ? [you, theirs] : [you, theirs, { ...jo, seen: at - 30 * 3600 }], you }
    }
  }
}

const howTo = (metric: boolean) => [
  { title: 'How we do sleep', text: 'On the back, on their own firm flat surface, with nothing else in it.' },
  { title: 'Bottles', text: 'Use the one at the front of the fridge door first. Stand it in warm water, never in the microwave. Wren likes a break halfway.' },
  { title: 'When they fuss', text: 'Try the window seat, then the sling, then a slow walk down the hall. Singing helps, even off key.' },
  {
    title: 'Where things are',
    text: `${metric ? 'Nappies' : 'Diapers'} under the changing table. Spare clothes in the second drawer. The ${metric ? 'pram' : 'stroller'} is by the back door.`,
  },
]

// Numbers that are kept for stories, so none of them reaches anybody
const contacts = (metric: boolean) => {
  const call = (last: string) => (metric ? `020 7946 0${last}` : `(312) 555-0${last}`)
  return {
    doctor: { name: 'Our doctor', phone: call('142') },
    outOfHours: { name: 'Nurse line', phone: call('163') },
    parents: [{ name: 'Robin', phone: call('118') }, { name: 'Ash', phone: call('127') }],
    others: [{ name: 'Jo', phone: call('135') }],
  }
}
