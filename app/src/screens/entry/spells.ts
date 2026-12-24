// What someone puts right about a feed, a sleep or anything else that lasted, without adding up minutes. A feed at the
// breast is a row of spells that touch, with a change of sides between each two.
import { minutesFrom, type Entry, type EntrySet, type Kind, type NewEntry, type Side, type SideSpell } from '../../core/index.ts'
import { otherSide } from '../../day/log.ts'
import { clamp } from '../../look/day.ts'

type Spell = Required<SideSpell>
export interface Span {
  at: number
  end: number // Now, while it runs
  running: boolean
  sides: Spell[] // Empty, unless it's a feed at the breast
}

const pause = 120 // Seconds between two sides that nobody needs to see

// Undefined for something that only has a time.
export function spanOf(one: Entry, now: number): Span | undefined {
  const end = one.running ? Math.max(now, one.at) : one.end
  if (end === undefined) return undefined
  const all = (one.kind === 'breast' && one.d.sides) || []
  const sides = all.map(({ side, at, end: to = end }, i) => {
    const next = all[i + 1]
    return { side, at: i ? at : one.at, end: next && next.at - to < pause ? next.at : to }
  })
  return { at: one.at, end, running: !!one.running, sides }
}

// What to tell Clover about it. The last side of a running feed stays open.
export function setOf({ at, end, running, sides }: Span): EntrySet<'breast'> {
  const all = sides.map((one, i): SideSpell => (running && i === sides.length - 1 ? { side: one.side, at: one.at } : one))
  return { at, ...(running ? {} : { end }), ...(all.length ? { d: { sides: all } } : {}) }
}

// The places on the line that can be moved: the start, each change of sides, and the end
export const knobsOf = ({ at, end, sides }: Span) => [at, ...sides.slice(1).map((one) => one.at), end]

// Whole minutes for each spell. Those that touch always add up to the length of the feed.
export const minutesOn = ({ sides }: Span): number[] => sides.map((one) => minutesFrom(one.at, one.end))

const least = 60
const coarse = 90 * 60 // From this length on, a minute is too small for a finger.
export const stepOf = ({ at, end }: Span) => (end - at > coarse ? 300 : 60)

const within = (sides: Spell[], at: number, end: number) => {
  const kept = sides.filter((one) => one.end > at && one.at < end)
  return kept.map((one, i) => ({ ...one, at: i ? one.at : at, end: i < kept.length - 1 ? one.end : end }))
}

// One knob somewhere else. The start and the end swallow the sides they pass, and a change of sides stops at the next one.
export function moved(span: Span, knob: number, to: number, most: number): Span {
  const { at, end, sides, running } = span
  const step = stepOf(span)
  // By whole minutes from the other end, so each step changes the number. What lasts long goes by the clock.
  const long = (from: number, till: number) => Math.floor((till - from) / 60 + 1e-6) * 60
  const clock = Math.round(to / step) * step
  if (knob === 0) {
    const first = Math.min(step > 60 ? clock : end - long(to, end), end - least)
    return { ...span, at: first, sides: within(sides, first, end) }
  }
  if (knob < sides.length) {
    const cut = clamp(at + long(at, to), sides[knob - 1]!.at, sides[knob]!.end)
    return { ...span, sides: sides.map((one, i) => (i === knob - 1 ? { ...one, end: cut } : i === knob ? { ...one, at: cut } : one)) }
  }
  if (running && to > end - least / 2) return span
  const last = clamp(step > 60 ? clock : at + long(at, to), at + least, Math.max(most, at + least))
  return { at, end: last, running: false, sides: within(sides, at, last) }
}

// All of it earlier or later, as long as it was
export function shifted(span: Span, to: number, most: number): Span {
  const by = Math.min(Math.round((to - span.at) / 60) * 60, most - span.end)
  const over = <T extends { at: number; end: number }>(one: T): T => ({ ...one, at: one.at + by, end: one.end + by })
  return { ...over(span), sides: span.sides.map(over) }
}

// Two new ends for it. The sides come along if it was as long, or somewhere else altogether.
export function between(span: Span, at: number, end: number, running = false): Span {
  const long = span.end - span.at
  const whole = at >= span.end || end <= span.at || Math.abs(end - at - long) < 30
  const from = whole ? shifted(span, at, Infinity) : span
  return { at, end, running, sides: within(from.sides, at, end) }
}

// A spell that was squeezed to nothing goes, and two on the same side that now touch are one.
export function tidy(span: Span): Span {
  const sides: Spell[] = []
  for (const one of span.sides) {
    const before = sides.at(-1)
    if (one.end - one.at < least / 2) continue
    if (before?.side === one.side && one.at - before.end < least / 2) before.end = one.end
    else sides.push({ ...one })
  }
  if (!sides.length && span.sides[0]) sides.push({ ...span.sides[0] })
  if (sides[0]) sides[0].at = span.at
  if (sides.length) sides.at(-1)!.end = span.end
  return { ...span, sides }
}

// The other side for one spell, or for all of them
export const flipped = (span: Span, which?: number): Span =>
  tidy({ ...span, sides: span.sides.map((one, i) => (which === undefined || which === i ? { ...one, side: otherSide(one.side) } : one)) })

// They changed sides and nobody noted it: half of the last spell, for a start.
export function sideToo(span: Span): Span | undefined {
  const last = span.sides.at(-1)
  if (!last || last.end - last.at < 2 * least) return undefined
  const cut = last.at + Math.floor((last.end - last.at) / 120) * 60
  return { ...span, sides: [...span.sides.slice(0, -1), { ...last, end: cut }, { side: otherSide(last.side), at: cut, end: last.end }] }
}

export const onSide = (span: Span, side: Side): Span => ({ ...span, sides: [{ side, at: span.at, end: span.end }] })

// The stretch of time the line shows: all of it, with room to pull it longer
export function around({ at, end }: Span, now: number): [number, number] {
  const room = Math.max(180, (end - at) * 0.18)
  return [at - room, Math.max(end, Math.min(now, end + room))]
}

// ---- Who had a hand in it ----

// Whether the last change was one, or simply how it ended. A timer that one person starts, switches and ends isn't edited.
export function lastTouch(one: Entry): 'edited' | 'ended' | undefined {
  const { rev, at, by, loggedAt = at, editedAt, editedBy = by, end, running } = one
  if (rev < 2 || editedAt === undefined) return undefined
  const others = editedBy !== by
  if (running) return others ? 'edited' : undefined
  const ended = end !== undefined && loggedAt < end && (Math.abs(editedAt - end) <= 60 || rev <= 1 + Math.max(1, (one.kind === 'breast' && one.d.sides?.length) || 0))
  return ended ? (others ? 'ended' : undefined) : 'edited'
}

// ---- Once more ----

const some: ReadonlySet<Kind> = new Set<Kind>(['bottle', 'tube', 'solids', 'diaper', 'bath', 'tummy', 'custom'])
// Whether the same can be logged again with one tap. Not what lasted, as nobody has said when the second one was.
export const repeats = ({ kind, end, running }: Entry) => some.has(kind) && end === undefined && !running

// The same again, now. What was only true of the first one stays behind.
export function again(one: Entry, now: number): NewEntry {
  const { reaction: _, from: __, ...d } = one.d as Record<string, unknown>
  return { kind: one.kind, at: now, d } as NewEntry
}
